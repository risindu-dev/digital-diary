import { CircleCheck, FilePen, Lock } from "lucide-react";
import type { InvoiceStatus } from "@/lib/db/schema";
import { cx } from "../ui";

const STYLES: Record<InvoiceStatus, { label: string; className: string; Icon: typeof CircleCheck }> = {
  draft: { label: "Draft", className: "bg-paper-deep text-ink", Icon: FilePen },
  approved: { label: "Approved", className: "bg-highlight-soft text-ink border border-[#e9cf5a]", Icon: Lock },
  sent: { label: "Sent", className: "bg-teal-soft text-teal", Icon: CircleCheck },
};

export function StatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  const { label, className: tone, Icon } = STYLES[status];
  return (
    <span
      className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tone, className)}
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}
