import "server-only";
import { z } from "zod";

/**
 * Server environment, validated on first use (not at import time) so that
 * `next build` works without secrets and a misconfiguration produces one
 * clear error naming the missing variable.
 */
const schema = z
  .object({
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    APP_PASSWORD: z.string().min(8, "APP_PASSWORD must be at least 8 characters"),
    AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
    GMAIL_USER: z.string().email().optional().or(z.literal("")),
    GMAIL_APP_PASSWORD: z.string().optional(),
    GMAIL_OAUTH_CLIENT_ID: z.string().optional(),
    GMAIL_OAUTH_CLIENT_SECRET: z.string().optional(),
    GMAIL_OAUTH_REFRESH_TOKEN: z.string().optional(),
    // "true" → emails are rendered and logged but not sent (local testing).
    MAIL_DRY_RUN: z
      .enum(["true", "false", ""])
      .optional()
      .transform((v) => v === "true"),
  })
  .transform((env) => ({
    ...env,
    GMAIL_APP_PASSWORD: env.GMAIL_APP_PASSWORD?.replace(/\s+/g, ""), // Google shows it in groups of 4
  }));

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}\nSee .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

export type MailMode = "app-password" | "oauth2" | "dry-run" | "none";

export function mailMode(env: ServerEnv = serverEnv()): MailMode {
  if (env.MAIL_DRY_RUN) return "dry-run";
  if (!env.GMAIL_USER) return "none";
  if (env.GMAIL_OAUTH_CLIENT_ID && env.GMAIL_OAUTH_CLIENT_SECRET && env.GMAIL_OAUTH_REFRESH_TOKEN) return "oauth2";
  if (env.GMAIL_APP_PASSWORD) return "app-password";
  return "none";
}
