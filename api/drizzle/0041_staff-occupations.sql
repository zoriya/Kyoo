alter type "kyoo"."role_kind" rename to "occupation"; --> statement-breakpoint

alter table "kyoo"."staff"
	add column "occupations" "kyoo"."occupation"[] default '{}' not null; --> statement-breakpoint

update
	"kyoo"."staff" as "s"
set
	"occupations" = array(
		select distinct
			"r"."kind"
		from
			"kyoo"."roles" as "r"
		where
			"r"."staff_pk" = "s"."pk"
		order by
			"r"."kind"
	);

