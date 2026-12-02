"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { ActionResult } from "@/lib/action-result";
import { cx } from "./ui";

/**
 * Inline result line for a form. Success messages fade after a few seconds;
 * errors stay until the next submit. Announced to screen readers.
 */
export function FormStatus({ result, className }: { result: ActionResult | null; className?: string }) {
  const [visibleAt, setVisibleAt] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!result?.ok) return;
    const timer = setTimeout(() => setVisibleAt(result.at), 4000);
    return () => clearTimeout(timer);
  }, [result]);

  const hidden = !result || (result.ok && (!result.message || visibleAt === result.at));

  return (
    <p role="status" aria-live="polite" className={cx("min-h-5 text-sm", className)}>
      {hidden ? null : result.ok ? (
        <span className="inline-flex items-center gap-1.5 text-teal">
          <CircleCheck className="size-4" aria-hidden />
          {result.message}
        </span>
      ) : (
        <span className="inline-flex items-start gap-1.5 text-danger">
          <CircleAlert className="size-4 mt-0.5 shrink-0" aria-hidden />
          {result.error}
        </span>
      )}
    </p>
  );
}
