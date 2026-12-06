import { cookies } from "next/headers";
import { assertRole, authSecret, createSession, getSessionUser, publicViewer, SESSION_SECONDS } from "./auth";
import { requireDependency } from "./http";
import { repositories, type AccountRecord } from "./repository";
import type { AccountRole } from "./contracts";

const sessionCookie = "nhungoc_session";
export const cookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/",
};

export async function getCurrentAccount() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  return getSessionUser(token, requireDependency(repositories.auth), authSecret());
}

export async function getViewer() {
  const user = await getCurrentAccount();
  return user ? publicViewer(user) : null;
}

export async function requireRole(...roles: AccountRole[]) {
  return assertRole(await getViewer(), roles);
}

export function requireAccount() {
  return requireRole("Member", "Staff", "Admin");
}

export async function writeSession(user: AccountRecord) {
  const token = await createSession(user, authSecret());
  (await cookies()).set(sessionCookie, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
}

export async function endSession() {
  const user = await getCurrentAccount();
  if (user) await requireDependency(repositories.auth).revokeSessions(user.id, user.authVersion);
  (await cookies()).set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
}
