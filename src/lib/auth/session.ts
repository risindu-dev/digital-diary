import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "../env";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./token";

/** Constant-time comparison of the typed password with APP_PASSWORD. */
export function passwordMatches(candidate: string): boolean {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(candidate), digest(serverEnv().APP_PASSWORD));
}

export async function startSession(): Promise<void> {
  const token = await signSession(serverEnv().AUTH_SECRET);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function isSignedIn(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySession(token, serverEnv().AUTH_SECRET);
}

/**
 * Data-access guard. The proxy already redirects signed-out visitors, but
 * every Server Action and Route Handler calls this too, because actions can
 * be invoked directly by POST and must not rely on the proxy alone.
 */
export async function requireSession(): Promise<void> {
  if (!(await isSignedIn())) redirect("/login");
}
