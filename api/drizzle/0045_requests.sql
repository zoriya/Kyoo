CREATE TYPE "kyoo"."request_status" AS ENUM('pending', 'approved', 'denied', 'failed', 'available');--> statement-breakpoint
CREATE TABLE "kyoo"."request_profiles" (
	"request_pk" integer NOT NULL,
	"profile_pk" integer NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "request_profiles_request_pk_profile_pk_pk" PRIMARY KEY("request_pk","profile_pk")
);
--> statement-breakpoint
CREATE TABLE "kyoo"."requests" (
	"pk" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "kyoo"."requests_pk_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"show_pk" integer NOT NULL,
	"season_number" integer,
	"status" "kyoo"."request_status" DEFAULT 'pending' NOT NULL,
	"reason" text,
	"decided_by" integer,
	"decided_at" timestamp (3) with time zone,
	"external_id" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "requests_id_unique" UNIQUE("id"),
	CONSTRAINT "request_unique" UNIQUE NULLS NOT DISTINCT("show_pk","season_number")
);
--> statement-breakpoint
ALTER TABLE "kyoo"."request_profiles" ADD CONSTRAINT "request_profiles_request_pk_requests_pk_fk" FOREIGN KEY ("request_pk") REFERENCES "kyoo"."requests"("pk") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kyoo"."request_profiles" ADD CONSTRAINT "request_profiles_profile_pk_profiles_pk_fk" FOREIGN KEY ("profile_pk") REFERENCES "kyoo"."profiles"("pk") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kyoo"."requests" ADD CONSTRAINT "requests_show_pk_shows_pk_fk" FOREIGN KEY ("show_pk") REFERENCES "kyoo"."shows"("pk") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kyoo"."requests" ADD CONSTRAINT "requests_decided_by_profiles_pk_fk" FOREIGN KEY ("decided_by") REFERENCES "kyoo"."profiles"("pk") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "request_profiles_profile" ON "kyoo"."request_profiles" USING btree ("profile_pk");--> statement-breakpoint
CREATE INDEX "request_status" ON "kyoo"."requests" USING btree ("status");