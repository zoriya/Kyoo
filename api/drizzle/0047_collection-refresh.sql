-- `::text`: on fresh databases 'collection' was added to the enum in this same transaction (unsafe use of new value).
-- we only use themoviedb's collections, refresh movies of tvdb ones to link them to their tmdb collection.
update kyoo.shows set next_refresh = current_date where kind = 'movie' and collection_pk in (select pk from kyoo.shows where kind::text = 'collection' and not external_id ? 'themoviedatabase');--> statement-breakpoint
delete from kyoo.shows where kind::text = 'collection' and not external_id ? 'themoviedatabase';--> statement-breakpoint
-- refresh every collection to fetch their metadata & seed their missing movies/series.
update kyoo.shows set next_refresh = current_date where kind::text = 'collection';
