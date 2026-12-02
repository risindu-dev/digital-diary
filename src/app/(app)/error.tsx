"use client";

import { Button } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const config = error.message.includes("Invalid environment configuration");
  return (
    <div className="max-w-xl">
      <h1 className="font-display text-3xl font-bold">This page couldn&apos;t load</h1>
      <p className="mt-3 text-ink-soft">
        {config
          ? "The app is missing configuration. Check the environment variables listed in .env.example."
          : "Something went wrong on the server, often because the database couldn't be reached. Try again in a moment."}
      </p>
      {error.digest ? <p className="mt-2 text-sm text-ink-faint">Reference: {error.digest}</p> : null}
      <Button variant="ink" className="mt-6" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
