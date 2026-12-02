"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { FormStatus } from "@/components/form-status";
import { Button, describedBy, Field } from "@/components/ui";

export function LoginForm({ next }: { next: string }) {
  const [result, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="mt-8 flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Password" htmlFor="password">
        <input
          {...describedBy("password")}
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          className="field-input"
        />
      </Field>
      <Button type="submit" variant="ink" size="lg" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <FormStatus result={result} />
    </form>
  );
}
