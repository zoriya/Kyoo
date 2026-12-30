from __future__ import annotations

from typing import Literal

from pydantic import Field

from ..utils import Language, Model
from .genre import Genre
from .metadataid import MetadataId


class Collection(Model):
	# set to update an existing collection
	id: str | None = Field(default=None, exclude=True)
	slug: str
	original_language: Language | None
	genres: list[Genre]
	rating: dict[str, int]
	backdrop: str | None = None
	external_id: dict[str, list[MetadataId]]

	translations: dict[Language, CollectionTranslation] = {}
	# only filled when fetching the collection itself (not as part of a movie/serie)
	items: list[CollectionItem] = Field(default=[], exclude=True)


class CollectionTranslation(Model):
	name: str
	latin_name: str | None
	description: str | None
	tagline: str | None
	aliases: list[str]
	tags: list[str]

	poster: str | None
	thumbnail: str | None
	banner: str | None
	logo: str | None


class CollectionItem(Model):
	kind: Literal["movie", "serie"]
	title: str
	year: int | None
	external_id: dict[str, str]
