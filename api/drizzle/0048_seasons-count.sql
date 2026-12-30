ALTER TABLE "kyoo"."shows" ADD COLUMN "seasons_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint

update kyoo.shows s set
	seasons_count = (
		select count(*) from kyoo.seasons se
		where se.show_pk = s.pk and se.season_number != 0
	)
where s.kind = 'serie';
