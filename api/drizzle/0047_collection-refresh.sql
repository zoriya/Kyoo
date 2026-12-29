-- refresh every collection to fetch their metadata & seed their missing movies/series.
update kyoo.shows set next_refresh = current_date where kind = 'collection';
