import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { serverEnv } from "../env";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;

// Reuse one pool across hot reloads in dev and across invocations of a warm
// serverless function in production.
const globalForDb = globalThis as unknown as { __diaryDb?: DB };

export function getDb(): DB {
  if (!globalForDb.__diaryDb) {
    const client = postgres(serverEnv().DATABASE_URL, {
      max: 5,
      idle_timeout: 20,
      // Neon's / PgBouncer's transaction pooler does not support prepared statements.
      prepare: false,
    });
    globalForDb.__diaryDb = drizzle(client, { schema });
  }
  return globalForDb.__diaryDb;
}

export { schema };
