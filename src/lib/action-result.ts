/** Shape every Server Action returns to the form that called it. */
export type ActionResult =
  | { ok: true; message?: string; at?: number }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; at?: number };

export const idle: ActionResult | null = null;

export function fail(error: string, fieldErrors?: Record<string, string>): ActionResult {
  return { ok: false, error, fieldErrors, at: Date.now() };
}

export function done(message?: string): ActionResult {
  return { ok: true, message, at: Date.now() };
}

/** Flatten zod issues into { field: firstMessage }. */
export function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
