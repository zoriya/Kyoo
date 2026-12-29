import os
from asyncio import sleep
from datetime import datetime, timezone
from logging import getLogger
from types import TracebackType
from typing import Literal

from aiohttp import ClientResponse, ClientResponseError, ClientSession
from asyncpg import Connection
from pydantic import TypeAdapter
from standardwebhooks import WebhookAsymmetric

from .models.collection import Collection
from .models.movie import Movie
from .models.page import Page
from .models.request import Request
from .models.serie import Serie
from .models.show import Show
from .models.videos import (
	For,
	Resource,
	Video,
	VideoCreated,
	VideoInfo,
	VideoLink,
)
from .models.webhook import WebhookKey
from .utils import Singleton

logger = getLogger(__name__)


class KyooClient(metaclass=Singleton):
	def __init__(self) -> None:
		self._client = ClientSession(
			base_url=os.environ.get("KYOO_URL", "http://api:3567/api") + "/",
			headers={
				"User-Agent": "kyoo scanner v5",
				"Content-type": "application/json",
			},
		)
		self._webhook: WebhookAsymmetric | None = None
		if api_key := os.environ.get("KYOO_APIKEY"):
			self._client.headers["X-API-KEY"] = api_key

	async def login(self, db: Connection):
		if "X-API-KEY" in self._client.headers:
			return
		async with ClientSession(
			base_url=os.environ.get("AUTH_SERVER", "http://auth:4568")
		) as auth:
			# other scanner instances might claim the key at the same time,
			# the loser will get a 409 and find the key in the db on the next try.
			for attempt in range(10):
				try:
					token = await db.fetchval("select token from scanner.apikey")
					if token is not None:
						async with auth.get(
							"/auth/jwt", headers={"X-API-KEY": token}
						) as r:
							if r.status == 403:
								logger.warning(
									"Stored apikey has been revoked, claiming a new one"
								)
								_ = await db.execute(
									"delete from scanner.apikey where token = $1", token
								)
								token = None
							else:
								await self.raise_for_status(r)
					if token is None:
						async with auth.delete("/auth/keys/scanner/lazy") as r:
							if r.status == 404:
								raise RuntimeError(
									"No lazy `scanner` apikey defined in the auth service. Set `KEIBI_APIKEY_SCANNER=lazy` in auth's env or give an apikey to the scanner via `KYOO_APIKEY`."
								)
							if r.status == 409:
								raise RuntimeError(
									"The `scanner` apikey has already been claimed. If it's not stored in the scanner's database, delete the `scanner` apikey (from the admin page) so it can be claimed again."
								)
							await self.raise_for_status(r)
							token = (await r.json())["token"]
						_ = await db.execute(
							"insert into scanner.apikey(token) values ($1)", token
						)
					self._client.headers["X-API-KEY"] = token
					return
				except Exception as e:
					if attempt == 9:
						raise
					logger.warning(
						f"Could not get an apikey ({e}), retrying in {2**attempt}s"
					)
					await sleep(2**attempt)

	async def __aenter__(self):
		return self

	async def __aexit__(
		self,
		exc_type: type[BaseException] | None,
		exc_value: BaseException | None,
		traceback: TracebackType | None,
	):
		await self._client.close()

	async def raise_for_status(self, r: ClientResponse):
		if r.status >= 400:
			raise ClientResponseError(
				r.request_info,
				r.history,
				status=r.status,
				message=await r.text(),
				headers=r.headers,
			)

	async def get_videos_info(self) -> VideoInfo:
		async with self._client.get("videos/guesses") as r:
			await self.raise_for_status(r)
			return VideoInfo(**await r.json())

	async def create_videos(self, videos: list[Video]) -> list[VideoCreated]:
		if len(videos) == 0:
			return []
		async with self._client.post(
			"videos",
			data=TypeAdapter(list[Video]).dump_json(videos, by_alias=True),
		) as r:
			await self.raise_for_status(r)
			return TypeAdapter(list[VideoCreated]).validate_json(await r.text())

	async def delete_videos(self, videos: list[str] | set[str]):
		async with self._client.delete(
			"videos",
			data=TypeAdapter(list[str] | set[str]).dump_json(videos, by_alias=True),
		) as r:
			await self.raise_for_status(r)

	async def upsert_movie(self, movie: Movie) -> Resource:
		# the slug isn't sent on updates to keep the existing one
		async with (
			self._client.put(
				f"movies/{movie.id}",
				data=movie.model_dump_json(by_alias=True, exclude={"id", "slug"}),
			)
			if movie.id
			else self._client.post(
				"movies",
				data=movie.model_dump_json(by_alias=True, exclude={"id"}),
			)
		) as r:
			if r.status == 409 and movie.id is None:
				# the movie already exists (same external ids or same slug & year), update it
				existing = ((await r.json()).get("details") or {}).get("id")
				if existing:
					movie.id = existing
					return await self.upsert_movie(movie)
			await self.raise_for_status(r)
			return Resource.model_validate(await r.json())

	async def upsert_serie(self, serie: Serie) -> Resource:
		# the slug isn't sent on updates to keep the existing one
		async with (
			self._client.put(
				f"series/{serie.id}",
				data=serie.model_dump_json(by_alias=True, exclude={"id", "slug"}),
			)
			if serie.id
			else self._client.post(
				"series",
				data=serie.model_dump_json(by_alias=True, exclude={"id"}),
			)
		) as r:
			if r.status == 409 and serie.id is None:
				# the serie already exists (same external ids or same slug & year), update it
				existing = ((await r.json()).get("details") or {}).get("id")
				if existing:
					serie.id = existing
					return await self.upsert_serie(serie)
			await self.raise_for_status(r)
			return Resource.model_validate(await r.json())

	async def upsert_collection(self, collection: Collection) -> Resource:
		async with self._client.put(
			f"collections/{collection.id}",
			data=collection.model_dump_json(by_alias=True, exclude={"slug"}),
		) as r:
			await self.raise_for_status(r)
			return Resource.model_validate(await r.json())

	async def get_collection_shows(self, id: str) -> list[Show]:
		async with self._client.get(
			f"collections/{id}/shows", params={"limit": 250}
		) as r:
			await self.raise_for_status(r)
			return Page[Show].model_validate(await r.json()).items

	async def get_webhook(self) -> WebhookAsymmetric:
		if self._webhook is not None:
			return self._webhook
		async with self._client.get("webhooks/public-key") as r:
			await self.raise_for_status(r)
			self._webhook = WebhookAsymmetric(
				os.environ.get("WEBHOOK_NAME", "scanner"),
				[WebhookKey.model_validate(await r.json()).public_key],
			)
			return self._webhook

	async def get_shows_to_refresh(self, next: str | None) -> Page[Show]:
		now = datetime.now(timezone.utc).date()
		async with self._client.get(
			next or f"shows?sort=nextRefresh&filter=nextRefresh le {now}"
		) as r:
			await self.raise_for_status(r)
			return Page[Show].model_validate(await r.json())

	async def get_movie(self, slug: str) -> Show:
		async with self._client.get(f"movies/{slug}") as r:
			await self.raise_for_status(r)
			return Show.model_validate(await r.json())

	async def get_serie(self, slug: str) -> Show:
		async with self._client.get(f"series/{slug}") as r:
			await self.raise_for_status(r)
			return Show.model_validate(await r.json())

	async def get_collection(self, slug: str) -> Show:
		async with self._client.get(f"collections/{slug}") as r:
			await self.raise_for_status(r)
			return Show.model_validate(await r.json())

	async def link_videos(
		self,
		kind: Literal["movie", "serie"],
		show: str,
		videos: list[Request.Video],
	):
		def map_request(request: Request.Video):
			if kind == "movie":
				return VideoLink(id=request.id, for_=[For.Movie(movie=show)])
			return VideoLink(
				id=request.id,
				for_=[
					For.Special(serie=show, special=ep.episode)
					if ep.season is None or ep.season == 0
					else For.Episode(serie=show, season=ep.season, episode=ep.episode)
					for ep in request.episodes
				],
			)

		async with self._client.post(
			"videos/link",
			data=TypeAdapter(list[VideoLink]).dump_json(
				[map_request(x) for x in videos],
				by_alias=True,
			),
		) as r:
			await self.raise_for_status(r)
