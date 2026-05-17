import { headers } from "next/headers";
import { auth } from "@keel/auth";

/**
 * Returns the active session, or null if unauthenticated.
 * Use in Server Components and API route handlers that require a user.
 */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireUserId(): Promise<string> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session.user.id;
}
