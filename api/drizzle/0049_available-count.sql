-- POST upserts used to reset `available_count` to 0 & refreshes never recompute it for movies.
-- `::text`: on fresh databases 'collection' was added to the enum in this same transaction (unsafe use of new value).
update kyoo.shows s set available_count = c.available
from (
	select
		s.pk,
		count(e.pk) filter (where exists (select 1 from kyoo.entry_video_join j where j.entry_pk = e.pk)) as available
	from kyoo.shows s
	left join kyoo.entries e on e.show_pk = s.pk and e.kind <> 'extra'
	where s.kind::text <> 'collection'
	group by s.pk
) c
where c.pk = s.pk and s.available_count <> c.available;
--> statement-breakpoint
-- collections count their available items, computed once their items are fixed.
update kyoo.shows c set
	available_count = (
		select count(*) from kyoo.shows i
		where i.collection_pk = c.pk and i.available_count > 0
	)
where c.kind::text = 'collection';
