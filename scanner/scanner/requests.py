from asyncio import CancelledError, Event, TaskGroup, sleep
from logging import getLogger
from traceback import TracebackException

from asyncpg import Pool
from opentelemetry import trace
from pydantic import TypeAdapter

from .client import KyooClient
from .models.metadataid import MetadataId
from .models.request import Request, RequestRet
from .models.videos import Resource
from .providers.provider import Provider, ProviderError

logger = getLogger(__name__)
tracer = trace.get_tracer("kyoo.scanner")


class RequestCreator:
	def __init__(self, pool: Pool):
		self._pool = pool

	async def enqueue(self, requests: list[Request]):
		ret = await self._pool.fetchmany(
			"""
			insert into scanner.requests(kind, title, year, external_id, videos, show_id, priority)
				values ($1, $2, $3, $4, $5, $6, $7)
			on conflict (kind, title, year)
				do update set
					videos = requests.videos || excluded.videos,
					show_id = coalesce(excluded.show_id, requests.show_id),
					priority = greatest(excluded.priority, requests.priority),
					external_id = case
						when excluded.external_id = '{}'::jsonb then requests.external_id
						else excluded.external_id
					end,
					-- retry failed requests
					status = case
						when requests.status = 'failed' then 'pending'
						else requests.status
					end,
					error = case when requests.status = 'failed' then null else requests.error end
			returning
				pk::text as id
			""",
			[
				[
					x["kind"],
					x["title"],
					x["year"],
					x["external_id"],
					x["videos"],
					x["show_id"],
					x["priority"],
				]
				for x in TypeAdapter(list[Request]).dump_python(requests)
			],
		)
		_ = await self._pool.execute("notify scanner_requests")
		return [
			RequestRet(
				id=x["id"],
				kind=req.kind,
				title=req.title,
				year=req.year,
				status="pending",
				videos=[v.id for v in req.videos],
				error=None,
				started_at=None,
			)
			for req, x in zip(requests, ret)
		]

	async def clear_failed(self):
		_ = await self._pool.execute(
			"""
			delete from scanner.requests
			where status = 'failed'
			"""
		)


class RequestProcessor:
	def __init__(
		self,
		pool: Pool,
		client: KyooClient,
		providers: Provider,
	):
		self._pool = pool
		self._client = client
		self._providers = providers
		self._processing = False

	@tracer.start_as_current_span("listen_requests")
	async def listen(self, tg: TaskGroup):
		closed = Event()

		def process(*_):
			_ = tg.create_task(self.process_all())

		def terminated(*_):
			closed.set()

		while True:
			closed.clear()
			try:
				async with self._pool.acquire(timeout=10) as db:
					try:
						db.add_termination_listener(terminated)
						await db.add_listener("scanner_requests", process)

						logger.info("Listening for requests")
						# notifications sent while we were not listening are lost,
						# process everything that is already pending.
						process()
						_ = await closed.wait()
						logger.warning("Lost connection to the database")
					except CancelledError:
						logger.info("Stopped listening for requsets")
						await db.remove_listener("scanner_requests", process)
						db.remove_termination_listener(terminated)
						raise
			except Exception as e:
				logger.error("Couldn't listen for requests, retrying in 5s", exc_info=e)
				await sleep(5)

	async def process_all(self):
		if self._processing:
			return
		self._processing = True
		try:
			found = True
			while found:
				try:
					found = await self.process_request()
				except Exception as e:
					# the db is probably unreachable, we'll process remaining requests
					# on the next notify (or when the listener reconnects).
					logger.error(
						"Failed to process one of the metadata request", exc_info=e
					)
					found = False
		finally:
			self._processing = False

	@tracer.start_as_current_span("process video")
	async def process_request(self):
		cur = await self._pool.fetchrow(
			"""
			update
				scanner.requests
			set
				status = 'running',
				started_at = now()::timestamptz
			where
				pk in (
					select
						pk
					from
						scanner.requests
					where
						status = 'pending'
						or (
							status = 'running'
							and now() - started_at > interval '30 minutes'
						)
					order by
						priority desc
					limit 1
					for update
						skip locked)
			returning
				*
			"""
		)
		if cur is None:
			return False
		request = Request.model_validate(cur)

		span = trace.get_current_span()
		span.update_name(f"process {request.title}")
		logger.info(f"Starting to process {request.title}")
		try:
			show = await self._run_request(request)
			finished = await self._pool.fetchrow(
				"""
				delete from scanner.requests
				where pk = $1
				returning
					videos
				""",
				request.pk,
			)
			if (
				request.kind != "collection"
				and finished
				and finished["videos"] != request.videos
			):
				videos = TypeAdapter(list[Request.Video]).validate_python(
					finished["videos"]
				)
				await self._client.link_videos(
					"movie" if request.kind == "movie" else "serie",
					show.slug,
					videos,
				)
		except Exception as e:
			span.set_status(trace.Status(trace.StatusCode.ERROR))
			span.record_exception(e)
			if type(e) == ProviderError:
				logger.error(str(e))
			else:
				logger.error("Couldn't process request", exc_info=e)
			_ = await self._pool.execute(
				"""
				update
					scanner.requests
				set
					status = 'failed',
					error = $2
				where
					pk = $1
				""",
				request.pk,
				{
					"title": type(e).__name__,
					"message": str(e),
					"traceback": [
						line
						for part in TracebackException.from_exception(e).format()
						for line in part.split("\n")
						if line.strip()
					],
				},
			)
		return True

	async def _run_request(self, request: Request) -> Resource:
		if request.kind == "collection":
			collection = await self._providers.get_collection(request.external_id)
			if collection is None:
				raise ProviderError(
					f"Couldn't find a collection with ids {request.external_id}."
				)
			collection.id = request.show_id
			ret = await self._client.upsert_collection(collection)
			# only fetch what's missing, existing items are refreshed on their own schedule.
			existing = {
				x
				for show in await self._client.get_collection_shows(ret.id)
				for x in MetadataId.map_dict(show.external_id).items()
			}
			missing = [
				x
				for x in collection.items
				if existing.isdisjoint(x.external_id.items())
			]
			if missing:
				logger.info(
					f"Queuing {len(missing)} missing items of collection {ret.slug}."
				)
				_ = await RequestCreator(self._pool).enqueue(
					[
						Request(
							kind="movie" if x.kind == "movie" else "episode",
							title=x.title,
							year=x.year,
							external_id=x.external_id,
							videos=[],
						)
						for x in missing
					]
				)
			return ret

		if request.kind == "movie":
			movie = await self._providers.find_movie(
				request.title,
				request.year,
				request.external_id,
			)
			movie.id = request.show_id
			movie.videos = [x.id for x in request.videos]
			return await self._client.upsert_movie(movie)

		serie = await self._providers.find_serie(
			request.title,
			request.year,
			request.external_id,
		)
		serie.id = request.show_id
		for vid in request.videos:
			for ep in vid.episodes:
				entry = next(
					(
						x
						for x in serie.entries
						if (ep.season is None and x.order == ep.episode)
						or (
							x.season_number == ep.season
							and x.episode_number == ep.episode
						)
					),
					None,
				)
				if entry is None:
					logger.warning(
						f"Couldn't match entry for {serie.slug} {ep.season or 'abs'}-e{ep.episode}."
					)
					continue
				entry.videos.append(vid.id)
		return await self._client.upsert_serie(serie)
