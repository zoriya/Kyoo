-- `::text`: on fresh databases 'collection' was added to the enum in this same transaction (unsafe use of new value).
update kyoo.shows c set
	available_count = (
		select count(*) from kyoo.shows i
		where i.collection_pk = c.pk and i.available_count > 0
	)
where c.kind::text = 'collection';
