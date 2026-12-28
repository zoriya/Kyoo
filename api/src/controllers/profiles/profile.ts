import { eq, sql } from "drizzle-orm";
import { db } from "~/db";
import { profiles } from "~/db/schema";
import { coalesce } from "~/db/utils";

export async function getOrCreateProfile(userId: string, username?: string) {
	// id of the guest user
	if (userId === "00000000-0000-0000-0000-000000000000") return null;

	let [profile] = await db
		.select({ pk: profiles.pk, username: profiles.username })
		.from(profiles)
		.where(eq(profiles.id, userId))
		.limit(1);
	if (profile && (!username || profile.username === username))
		return profile.pk;

	[profile] = await db
		.insert(profiles)
		.values({ id: userId, username })
		.onConflictDoUpdate({
			// we can't do `onConflictDoNothing` because on race conditions
			// we still want the profile to be returned.
			target: [profiles.id],
			// keep the username sync with keibi
			set: { username: coalesce(sql`excluded.username`, profiles.username) },
		})
		.returning({ pk: profiles.pk, username: profiles.username });
	return profile.pk;
}
