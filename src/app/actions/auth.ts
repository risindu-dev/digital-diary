"use server";

import { redirect } from "next/navigation";
import { fail, type ActionResult } from "@/lib/action-result";
import { endSession, passwordMatches, startSession } from "@/lib/auth/session";

/** Only allow redirects back into this app ("/diary", not "//evil.com"). */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const password = String(formData.get("password") ?? "");
  if (!password) return fail("Enter your password.");

  if (!passwordMatches(password)) {
    // Slow down guessing a little; this is a single-user app with no lockout table.
    await new Promise((r) => setTimeout(r, 800));
    return fail("That password doesn't match. Try again.");
  }

  await startSession();
  redirect(safeNext(formData.get("next")));
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
