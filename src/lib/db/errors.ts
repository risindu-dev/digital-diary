/**
 * True when `error` (or anything in its `cause` chain — Drizzle wraps the
 * driver's error) is a Postgres unique violation on the given constraint.
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as { code?: string; constraint_name?: string; constraint?: string; cause?: unknown };
    if (e.code === "23505" && (e.constraint_name === constraint || e.constraint === constraint)) return true;
    current = e.cause;
  }
  return false;
}
