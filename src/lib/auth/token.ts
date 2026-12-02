/**
 * Session token signing. Edge-safe (no Node APIs) so the proxy can verify it.
 */
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "diary_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

function key(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function signSession(secret: string): Promise<string> {
  return new SignJWT({ sub: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key(secret));
}

export async function verifySession(token: string | undefined, secret: string | undefined): Promise<boolean> {
  if (!token || !secret) return false;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    return payload.sub === "owner";
  } catch {
    return false;
  }
}
