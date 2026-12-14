ALTER TABLE "kyoo"."entries" DROP CONSTRAINT "entries_showPk_seasonNumber_episodeNumber_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "entry_episode_number" ON "kyoo"."entries" USING btree ("show_pk","season_number","episode_number") WHERE "kyoo"."entries"."kind" = 'episode';--> statement-breakpoint

update kyoo.entries e set season_number = (
	select ep.season_number from kyoo.entries ep
	where ep.show_pk = e.show_pk and ep.kind = 'episode' and ep.season_number > 0
	order by ep.order > e.order, abs(ep.order - e.order)
	limit 1
)
where e.kind in ('movie', 'special');--> statement-breakpoint

update kyoo.seasons s set
	entries_count = c.entries,
	available_count = c.available
from (
	select
		s.pk,
		count(e.pk) as entries,
		count(e.pk) filter (where exists (select 1 from kyoo.entry_video_join j where j.entry_pk = e.pk)) as available
	from kyoo.seasons s
	left join kyoo.entries e on e.show_pk = s.show_pk
		and (e.season_number = 0 or e.kind in ('movie', 'special'))
	where s.season_number = 0
	group by s.pk
) c
where c.pk = s.pk;
