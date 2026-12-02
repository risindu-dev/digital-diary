"use client";

import { useActionState, useTransition, type FormEvent } from "react";
import type { ActionResult } from "@/lib/action-result";

/**
 * Like useActionState, but submits through onSubmit so React does not reset
 * the form afterwards: a validation error keeps everything the user typed.
 */
export function useFormAction(fn: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>) {
  const [result, dispatch, pending] = useActionState(fn, null);
  const [, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  };

  return [result, onSubmit, pending] as const;
}
