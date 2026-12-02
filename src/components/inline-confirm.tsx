"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button, cx } from "./ui";

/**
 * An in-page "Are you sure?" strip. Used instead of window.confirm(), which
 * browsers can silently suppress (the "don't allow more dialogs" checkbox),
 * turning a delete button into one that does nothing.
 * Focus moves to the confirm button; Escape cancels.
 */
export function InlineConfirm({
  message,
  confirmLabel,
  cancelLabel = "Keep it",
  onConfirm,
  onCancel,
  pending,
  className,
}: {
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  pending?: boolean;
  className?: string;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => confirmRef.current?.focus(), []);

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className={cx(
        "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-3",
        className,
      )}
    >
      <p className="mr-auto text-sm text-ink">{message}</p>
      <div className="flex gap-2">
        <Button ref={confirmRef} variant="danger" size="sm" onClick={onConfirm} disabled={pending}>
          {pending ? "Working…" : confirmLabel}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  );
}
