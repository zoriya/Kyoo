from typing import Annotated, Literal

from fastapi import (
	APIRouter,
	BackgroundTasks,
	Depends,
	HTTPException,
	Security,
)
from fastapi import (
	Request as HttpRequest,
)
from pydantic import ValidationError
from standardwebhooks import WebhookVerificationError

from ..client import KyooClient
from ..fsscan import create_scanner
from ..identifiers.identify import identify
from ..jwt import validate_bearer
from ..models.metadataid import MetadataId
from ..models.movie import SearchMovie
from ..models.page import Page
from ..models.request import CreateRequest, Request, RequestRet
from ..models.serie import SearchSerie
from ..models.videos import Video
from ..models.webhook import WebhookEvent
from ..providers.composite import CompositeProvider
from ..requests import RequestCreator
from ..status import StatusService
from ..utils import Language
from .dependencies import (
	get_client,
	get_preferred_languages,
	get_provider,
	get_request_creator,
)

router = APIRouter()


@router.get("/scan")
async def get_scan_status(
	svc: Annotated[StatusService, Depends(StatusService.create)],
	request: HttpRequest,
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.trigger"])],
	status: Literal["pending", "running", "failed"] | None = None,
) -> Page[RequestRet]:
	"""
	Get scan status, know what tasks are running, pending or failed.
	"""

	items = await svc.list_requests(status=status)
	return Page(items=items, this_=str(request.url), next=None)


@router.put(
	"/scan",
	status_code=204,
	response_description="Scan started.",
)
async def trigger_scan(
	tasks: BackgroundTasks,
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.trigger"])],
):
	"""
	Trigger a full scan of the filesystem, trying to find new videos & deleting old ones.
	"""

	async def run():
		async with create_scanner(requests) as scanner:
			await scanner.scan()

	tasks.add_task(run)


@router.get(
	"/guess",
	status_code=200,
	response_description="Identify a path",
)
async def get_guess(
	path: str,
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.guess"])],
) -> Video:
	"""
	Identify a video path and return a serie/movie guess.
	"""

	return await identify(path)


@router.get(
	"/movies",
	status_code=200,
	response_description="Found movies",
)
async def get_movies(
	provider: Annotated[CompositeProvider, Depends(get_provider)],
	language: Annotated[list[Language], Depends(get_preferred_languages)],
	request: HttpRequest,
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.search"])],
	query: str,
	year: int | None = None,
) -> Page[SearchMovie]:
	"""
	Search for a movie
	"""

	items = await provider.search_movies(query, year=year, language=language)
	return Page(items=items, this_=str(request.url), next=None)


@router.get(
	"/series",
	status_code=200,
	response_description="Found series",
)
async def get_series(
	provider: Annotated[CompositeProvider, Depends(get_provider)],
	language: Annotated[list[Language], Depends(get_preferred_languages)],
	request: HttpRequest,
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.search"])],
	query: str,
	year: int | None = None,
) -> Page[SearchSerie]:
	"""
	Search for a serie
	"""

	items = await provider.search_series(query, year=year, language=language)
	return Page(items=items, this_=str(request.url), next=None)


@router.post(
	"/movies",
	status_code=201,
	response_description="Movie metadata request created.",
)
async def create_movie(
	body: CreateRequest,
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.add"])],
) -> RequestRet:
	"""
	Create a movie metadata request.
	"""

	[ret] = await requests.enqueue(
		[
			Request(
				kind="movie",
				title=body.title,
				year=body.year,
				external_id=body.external_id,
				videos=body.videos,
				priority=1,
			)
		]
	)
	return ret


@router.post(
	"/series",
	status_code=201,
	response_description="Series metadata request created.",
)
async def create_serie(
	body: CreateRequest,
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.add"])],
) -> RequestRet:
	"""
	Create a series metadata request.
	"""

	[ret] = await requests.enqueue(
		[
			Request(
				kind="episode",
				title=body.title,
				year=body.year,
				external_id=body.external_id,
				videos=body.videos,
				priority=1,
			)
		]
	)
	return ret


@router.post(
	"/movies/{slug}/refresh",
	status_code=201,
	response_description="Movie refresh request created.",
)
async def refresh_movie_by_slug(
	slug: str,
	client: Annotated[KyooClient, Depends(get_client)],
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.add"])],
) -> RequestRet:
	"""
	Refresh an existing movie
	"""

	show = await client.get_movie(slug)
	[ret] = await requests.enqueue(
		[
			Request(
				kind="movie",
				title=show.name,
				year=show.air_date.year if show.air_date is not None else None,
				external_id=MetadataId.map_dict(show.external_id),
				videos=[],
				show_id=show.id,
				priority=1,
			)
		]
	)
	return ret


@router.post(
	"/series/{slug}/refresh",
	status_code=201,
	response_description="Series refresh request created.",
)
async def refresh_serie_by_slug(
	slug: str,
	client: Annotated[KyooClient, Depends(get_client)],
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.add"])],
) -> RequestRet:
	"""
	Refresh an existing serie
	"""

	show = await client.get_serie(slug)
	[ret] = await requests.enqueue(
		[
			Request(
				kind="episode",
				title=show.name,
				year=show.start_air.year if show.start_air is not None else None,
				external_id=MetadataId.map_dict(show.external_id),
				videos=[],
				show_id=show.id,
				priority=1,
			)
		]
	)
	return ret


@router.post(
	"/collections/{slug}/refresh",
	status_code=201,
	response_description="Collection refresh request created.",
)
async def refresh_collection_by_slug(
	slug: str,
	client: Annotated[KyooClient, Depends(get_client)],
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
	_: Annotated[None, Security(validate_bearer, scopes=["scanner.add"])],
) -> RequestRet:
	"""
	Refresh an existing collection & fetch its missing movies/series
	"""

	show = await client.get_collection(slug)
	[ret] = await requests.enqueue(
		[
			Request(
				kind="collection",
				title=show.name,
				year=show.start_air.year if show.start_air is not None else None,
				external_id=MetadataId.map_dict(show.external_id),
				videos=[],
				show_id=show.id,
				priority=1,
			)
		]
	)
	return ret


@router.post(
	"/webhook",
	status_code=204,
	response_description="Event received.",
)
async def receive_webhook(
	request: HttpRequest,
	client: Annotated[KyooClient, Depends(get_client)],
	requests: Annotated[RequestCreator, Depends(get_request_creator)],
):
	"""
	Receive kyoo's webhooks (register it with `WEBHOOK_SCANNER_URL=http://scanner:4389/webhook`).
	Fetch new collections (& their missing items) right away.
	"""

	wk = await client.get_webhook()
	body = await request.body()
	try:
		_ = wk.verify(body, dict(request.headers), json_parse=False)
	except WebhookVerificationError:
		raise HTTPException(status_code=401, detail="Invalid webhook signature")
	try:
		event = WebhookEvent.model_validate_json(body)
	except ValidationError as e:
		raise HTTPException(status_code=422, detail=e.errors())
	if event.kind != "collection" or event.action != "created" or event.id is None:
		return
	show = await client.get_collection(event.id)
	_ = await requests.enqueue(
		[
			Request(
				kind="collection",
				title=show.name,
				year=show.start_air.year if show.start_air is not None else None,
				external_id=MetadataId.map_dict(show.external_id),
				videos=[],
				show_id=show.id,
			)
		]
	)
