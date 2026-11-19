# Distributed transcoding (per-window)

Any replica answers any request. Each transcode window (today's `Head`) is placed on one node. Postgres holds window state and the ready set; storage only holds bytes.

## 1. Model

- **Rendition**: `(sha, kind, idx, quality, profile)`, key `rkey` = hash of those. Profile is part of every URL.
- **Window**: one ffmpeg run producing `[start, end)` of one rendition, on one node, ≤ 50 segments.
- **Ready**: `renditions.ready @> n` in Postgres.
- **Storage**: bytes only, `<sha>/<kind><idx>/<quality>/<profile>/init.mp4` and `seg-<n>.mp4`.
- **Node**: one process, holds `pg_advisory_lock(1, lock_key)` on a dedicated connection. Live ⇔ lock held.

## 2. Schema

```sql
create table gocoder.nodes(
  id       text primary key,          -- <hostname>-<random>, new on every start
  lock_key int  not null unique,
  profiles jsonb not null,            -- {"h264-vaapi-ab12": 100, "h264-x264-cd34": 10}
  slots    int  not null,
  draining bool not null default false
);

create view gocoder.live_nodes as
  select n.* from gocoder.nodes n
  join pg_locks l on l.locktype = 'advisory' and l.granted
                 and l.classid = 1 and l.objid = n.lock_key;

create table gocoder.renditions(
  rkey       bigint primary key,
  sha        varchar(40) not null references gocoder.info(sha) on delete cascade,
  kind       text not null, idx int not null, quality text not null, profile text not null,
  init_hash  bytea,                   -- not null = init published (hash of stsd + tkhd + mdhd)
  ready      int4multirange not null default '{}',
  updated_at timestamptz not null default now()
);

create table gocoder.windows(
  id         bigserial primary key,
  rkey       bigint not null references gocoder.renditions on delete cascade,
  node       text not null,
  start      int not null,
  "end"      int not null,            -- can be lowered by a newer window
  cursor     int not null,            -- last emitted segment (start - 1 initially)
  created_at timestamptz not null default now()
);

alter table gocoder.videos add keyframes_done bool not null default false, add keyframes_node text;
alter table gocoder.audios add keyframes_done bool not null default false, add keyframes_node text;
```

NOTIFY channels (sent inside the writing transaction, so delivered at commit):

| Channel | Payload | Sent when |
|---|---|---|
| `kyoo_assign` | `node_id,window_id` | a window is planned |
| `kyoo_ready` | `rkey,n` (`n = -1` for init) | a segment/init is marked ready |
| `kyoo_window` | `rkey` | a window row is deleted (stopped, fenced, dead, stuck) |

## 3. Node lifecycle

1. Start: compute profiles (§8) → take node lock → insert `nodes` row → `LISTEN kyoo_assign, kyoo_ready, kyoo_window` → `delete from windows where node = $me`.
2. Lock connection lost: kill all local ffmpeg, wake all local waiters (they re-claim) → reconnect → step 1.
3. Crash: Postgres drops the lock; its windows stop counting everywhere.
4. SIGTERM: `draining = true` (no new windows) → let running windows finish → exit.

## 4. Segment request (any replica)

1. `select ready @> $n from renditions where rkey = $rkey` (PK read). True → serve from storage → prefetch (5).
2. False → claim transaction (§5).
3. Wait (event-driven, no polling). Register a local waiter on `(rkey, N)`, then block on:
   - `kyoo_ready` for `(rkey, N)` → serve.
   - `kyoo_window` for `rkey` → re-run the claim.
   - node-down for the node running the covering window (see below) → re-run the claim.
   - timer at `created_at + 15s` if the covering window hasn't started (`cursor = start − 1`) → re-run the claim (it deletes stuck windows).
   - 60s total → error.

   Register the waiter before the claim's final ready read to avoid missing a `kyoo_ready` sent in between.

   Node-down: per watched node, one goroutine on its own connection blocks on `pg_advisory_lock_shared(1, lock_key)`. It returns only when that node's exclusive lock is released (crash, connection drop), then unlocks and wakes the waiters depending on it. Started lazily for nodes running a window a local waiter depends on, stopped when none remain.
4. Init: same with `init_hash is not null` as the ready check (claims segment 0 if needed, like today's `GetInit`).
5. Prefetch (video only, as `prerareNextSegements`): claim the first of `N+1…N+10` not ready and not within the distance rule.
6. URL profile has no live node → `503` (§8).

## 5. Claim transaction

```
begin;
select pg_advisory_xact_lock($rkey);
insert into renditions(rkey, sha, kind, idx, quality, profile) values (…) on conflict do nothing;
with d as (
  delete from windows where rkey = $rkey
    and (node not in (select id from live_nodes)
         or (cursor = start - 1 and created_at < now() - '15s'))  -- dead or stuck
  returning 1)
select pg_notify('kyoo_window', $rkey::text) where exists (select 1 from d);
select ready from renditions where rkey = $rkey;
select id, start, "end", cursor from windows where rkey = $rkey;
```

Then in Go (today's `GetSegment` / `run()` rules):

1. `ready @> N` → commit, done.
2. Covered: some window with `cursor + 1 <= N < end` and `time(N) − time(cursor + 1) <= 60s` → commit, wait.
3. New window: `start = N`, `end = min(N + 50, length − (keyframes_done ? 0 : 2), first ready > N, first live cursor + 1 > N)`.
   First ready > N = `lower(ready * int4multirange(int4range(N + 1, null)))`.
4. Truncate windows covering N: `update windows set "end" = N`.
5. Node: audio/`copy` → the requester itself; video → placement (§6).
6. `insert into windows …` + `pg_notify('kyoo_assign', node || ',' || id)` (delivered at commit).

## 6. Placement

```sql
select n.id from gocoder.live_nodes n
where not n.draining and n.profiles ? $profile
  and (select count(*) from gocoder.windows w where w.node = n.id) < n.slots
order by (n.profiles ->> $profile)::int desc,
         (select count(*) from gocoder.windows w where w.node = n.id)::float / n.slots,
         md5($rkey::text || $start || n.id)
limit 1;
```

No row → `503`.

## 7. Window execution (assigned node)

1. On `kyoo_assign` for itself: load the row (gone → ignore). Slots full → delete the row + `pg_notify('kyoo_window', rkey)` (waiters re-plan).
2. Start ffmpeg exactly like today's `run()` with `start`/`end`, output to scratch.
3. Init: hash its `stsd` → `update renditions set init_hash = $h where rkey = $rkey and init_hash is null returning true`.
   - Updated → publish `init.mp4` before committing, then `pg_notify('kyoo_ready', rkey || ',-1')`.
   - Not updated → compare with the stored `init_hash`; mismatch → kill, delete the window, drop the profile from its own `nodes.profiles`, log an error.
4. For each emitted segment `n` (skip `n < start` and the padding segment, as today):
   ```sql
   with w as (update gocoder.windows set cursor = $n where id = $id returning "end")
   select w."end", r.ready @> $n as was_ready, r.ready @> ($n + 1) as next_ready
   from w join gocoder.renditions r on r.rkey = $rkey;
   ```
   - No row → fenced → stop.
   - `was_ready` → stop (don't publish).
   - Publish `seg-n.mp4`, then in one transaction:
     `update renditions set ready = ready + int4multirange(int4range($n, $n + 1)), updated_at = now() where rkey = $rkey`
     + `pg_notify('kyoo_ready', rkey || ',' || n)`.
   - Stop if `next_ready` or `n + 1 >= end`.
5. On stop / ffmpeg exit: SIGINT ffmpeg if running, delete the window row + `pg_notify('kyoo_window', rkey)`.

Publish always happens before marking ready, so ready in Postgres ⇒ file exists.

## 8. Profiles

A profile identifies an encoder setup whose outputs are interchangeable: same init (codec config) for the same rendition, so segments from different nodes can share one `init.mp4`.

### Id

`<codec>-<encoder>-<hash8>`, e.g. `h264-vaapi-3f2a9c01`, `h264-x264-81bd0e4f`, `aac-aac-0c7d11a2`, `copy-copy-5e90b3d7`.

`hash8` = first 8 hex of sha256 over, in order:

1. **Encoder args**: the quality-independent part of the ffmpeg command for this profile — today `HwAccel.DecodeFlags`, `HwAccel.EncodeFlags`, `ScaleFilter`, `NoResizeFilter` and the fixed flags from `getTranscodeArgs` (`-forced-idr 1`, `-strict -2`), excluding paths/devices (`-vaapi_device …`) and per-quality values (size, bitrates, `-force_key_frames`).
2. **Software versions**: `libavcodec`, `libavformat` and `libavfilter` versions from `ffmpeg -version`, plus the encoder library's (`x264` build from `ffmpeg -h encoder=libx264`).
3. **Hardware identity** (hw encoders only):
   - vaapi/qsv: driver name + version from `vainfo` (`vaQueryVendorString`) and PCI `vendor:device` of the render node (`/sys/class/drm/renderD*/device/{vendor,device}`).
   - nvenc: GPU name + driver version (`nvidia-smi --query-gpu=name,driver_version`).
4. **Probe output**: the `stsd` box of the init produced by a 1-frame encode of `-f lavfi -i testsrc2=size=1280x720:rate=24` with the full args of a fixed quality (720p). This catches anything the inputs above miss (driver quirks, build flags).

For `copy` and `aac` only (1) and (2) apply.

### Which profiles a node has

Computed at startup, each probe in (4) must succeed to be advertised:

| Profile | When | Default priority |
|---|---|---|
| hw (`h264-vaapi`, `h264-qsv`, `h264-nvenc`, later `hevc-*`) | `GOCODER_HWACCEL` set and the probe encode succeeds | 100 |
| `h264-x264` | always | 10 |
| `aac-aac`, `copy-copy` | always | 0 (always local, never placed) |

`GOCODER_PRIORITY` overrides the hw priority (per Helm pool). A failed hw probe logs an error and the node only advertises the CPU/cheap profiles.

### Use

- Master: per quality, the profile = highest-priority profile among live nodes for the codec, baked into the variant URI (`0/720p/<profile>/index.m3u8`). Ties: profile with the most live nodes, then id.
- Fallback: CPU profile listed as a redundant variant (same `BANDWIDTH`/`RESOLUTION`/`CODECS`); main profile `503` → player switches.
- HEVC: separate variants in the master, `CODECS` from the profile.

## 9. Keyframes

- `keyframes_done` → read from the database.
- Else `keyframes_node` live → read partial list from the database (playlists use `length − 2`; the `EVENT` playlist is re-polled).
- Else claim `update … set keyframes_node = $me where keyframes_node is null or keyframes_node not in (select id from live_nodes)` → extract locally, append each chunk to the database.

## 10. Storage

| | Shared FS (RWX) | S3 |
|---|---|---|
| Scratch | `/cache/.tmp/<node>/` | local `emptyDir` |
| Publish | `rename()` into final path | `PutObject` |
| Serve | `c.File` | presigned 302 or proxy |

Cleanup (every 10 min, node holding `pg_try_advisory_xact_lock(0, 1)`): renditions with no windows and `updated_at < now() − 4h` → delete storage prefix → delete row.

## 11. Code impact

- `stream.go`: `segments`, `heads`, `initEncoderId` gone. `GetSegment` = ready read + claim. `run()` split into claim (requester) and execution (assignee).
- `tracker.go`: only feeds `/streams` viewers; all kill logic gone.
- `transcode_status.go`: reads `windows` + `renditions.ready` (cluster-wide).
- `keyframes.go`: append chunks to the database, `keyframes_done`, `Scan` stops forcing `IsDone`.
- `hwaccel.go`: list of profiles (id, args, priority) computed at startup (§8) instead of one global.
- `transcoder.go`: no startup wipe; node lifecycle.
- Chart: `pools[]` (gpu, cpu…), RWX or S3 cache, `RollingUpdate`, `terminationGracePeriodSeconds: 60`.

## 12. Trade-offs

- Orphan windows: after a seek or quality switch the old window encodes up to 50 more segments (today: killed after a > 100-segment jump).
- First-segment latency: claim transaction + ffmpeg start (no polling; wake-up via NOTIFY).
- Node-down watchers: one extra connection per (local node, watched node) pair while a local waiter depends on it.
- Database load: one PK read per segment request; two small statements per emitted segment; one claim per miss. The `renditions` row is updated by every window of that rendition — fine for a few concurrent windows.
