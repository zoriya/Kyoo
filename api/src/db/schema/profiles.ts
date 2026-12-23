import { integer, uuid, varchar } from "drizzle-orm/pg-core";
import { schema } from "./utils";

// user info is stored in keibi (the auth service).
// this table is only there for relations.
export const profiles = schema.table("profiles", {
	pk: integer().primaryKey().generatedAlwaysAsIdentity(),
	id: uuid().notNull().unique(),
	// copy of keibi's username (from the jwt), updated each time the user does something.
	// null if the user never used the api.
	username: varchar({ length: 256 }),
});
