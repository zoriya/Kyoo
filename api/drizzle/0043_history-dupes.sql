-- concurrent progress updates used to insert one row each for the same watch session.
-- rows of the same video less than a day apart are the same session, keep the newest one.
delete from kyoo.history h
where h.video_pk is not null and exists (
	select 1 from kyoo.history o
	where o.profile_pk = h.profile_pk
		and o.video_pk = h.video_pk
		and (o.played_date, o.pk) > (h.played_date, h.pk)
		and o.played_date - h.played_date <= interval '1 day'
);
