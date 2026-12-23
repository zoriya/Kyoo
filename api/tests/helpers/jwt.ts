import { SignJWT } from "jose";

export async function getJwtHeaders({
	sub = "39158be0-3f59-4c45-b00d-d25b3bc2b884",
	username = "test-username",
	permissions = [
		"core.read",
		"core.write",
		"users.read",
		"requests.read",
		"requests.create",
		"requests.write",
		"requests.impersonate",
	],
}: {
	sub?: string;
	username?: string;
	permissions?: string[];
} = {}) {
	const jwt = await new SignJWT({
		sub,
		sid: "04ac7ecc-255b-481d-b0c8-537c1578e3d5",
		username,
		permissions,
	})
		.setProtectedHeader({ alg: "HS256" })
		.setIssuedAt()
		.setIssuer(process.env.JWT_ISSUER!)
		.setExpirationTime("2h")
		.sign(new TextEncoder().encode(process.env.JWT_SECRET));

	return { Authorization: `Bearer ${jwt}` };
}
