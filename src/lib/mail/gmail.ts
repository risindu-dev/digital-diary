import "server-only";
import nodemailer from "nodemailer";
import { mailMode, serverEnv } from "../env";

export type OutgoingMail = {
  fromName: string;
  to: string;
  cc?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
};

export class MailNotConfiguredError extends Error {
  constructor() {
    super(
      "Gmail isn't set up yet. Add GMAIL_USER and either GMAIL_APP_PASSWORD or the GMAIL_OAUTH_* variables, then redeploy.",
    );
  }
}

function transport() {
  const env = serverEnv();
  switch (mailMode(env)) {
    case "dry-run":
      return nodemailer.createTransport({ jsonTransport: true });
    case "app-password":
      return nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: env.GMAIL_USER!, pass: env.GMAIL_APP_PASSWORD! },
      });
    case "oauth2":
      return nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          type: "OAuth2",
          user: env.GMAIL_USER!,
          clientId: env.GMAIL_OAUTH_CLIENT_ID!,
          clientSecret: env.GMAIL_OAUTH_CLIENT_SECRET!,
          refreshToken: env.GMAIL_OAUTH_REFRESH_TOKEN!,
        },
      });
    default:
      throw new MailNotConfiguredError();
  }
}

/** Send through the configured Gmail account. Returns the SMTP message id. */
export async function sendMail(mail: OutgoingMail): Promise<string> {
  const env = serverEnv();
  const fromAddress = env.GMAIL_USER || "dry-run@localhost";
  const info = await transport().sendMail({
    from: { name: mail.fromName || fromAddress, address: fromAddress },
    to: mail.to,
    cc: mail.cc || undefined,
    replyTo: mail.replyTo || undefined,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    attachments: mail.attachments,
  });
  if (mailMode(env) === "dry-run") {
    console.info(`[mail:dry-run] to=${mail.to} cc=${mail.cc ?? ""} subject=${JSON.stringify(mail.subject)}`);
  }
  return String(info.messageId ?? "");
}

/** Human-readable explanation for common Gmail SMTP failures. */
export function describeMailError(error: unknown): string {
  if (error instanceof MailNotConfiguredError) return error.message;
  const message = error instanceof Error ? error.message : String(error);
  if (/535|Username and Password not accepted|BadCredentials/i.test(message)) {
    return "Gmail rejected the login. Check GMAIL_USER and the App Password (it must be an App Password, not your normal Google password).";
  }
  if (/invalid_grant/i.test(message)) {
    return "Gmail rejected the OAuth refresh token. It may have expired or been revoked; create a new one (see docs/DEPLOYMENT.md).";
  }
  if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND/i.test(message)) {
    return "Couldn't reach Gmail's mail server. Check the network and try again.";
  }
  return `Gmail couldn't send the email: ${message}`;
}
