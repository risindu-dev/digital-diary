import { FilePlus2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { createInvoice } from "@/app/actions/invoices";
import { StatusBadge } from "@/components/invoices/status-badge";
import { Button, EmptyState, PageHeader, Panel } from "@/components/ui";
import { getSettings, listInvoices, monthSummary } from "@/lib/data";
import { formatDateShort, formatMonthLabel, monthOf, shiftMonth, todayInZone } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatDuration } from "@/lib/time";

export const metadata: Metadata = { title: "Invoices" };

export default async function InvoicesPage() {
  const settings = await getSettings();
  const today = todayInZone(settings.timeZone);
  const thisMonth = monthOf(today);
  const lastMonth = shiftMonth(thisMonth, -1);
  // Late in the month you are usually invoicing the current one; early on, the one that just ended.
  const suggested = Number(today.slice(8)) >= 25 ? thisMonth : lastMonth;

  const [invoices, suggestedSummary] = await Promise.all([listInvoices(), monthSummary(suggested)]);
  const suggestedHasInvoice = invoices.some((i) => i.periodMonth === suggested);

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="One invoice per month, built from your diary. Edit it, approve it, then send it from your Gmail."
      />

      <Panel className="mb-10 p-5 sm:p-6" aria-labelledby="new-invoice">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h2 id="new-invoice" className="text-lg font-bold">
              {suggestedHasInvoice ? "Create an invoice" : `Ready to bill ${formatMonthLabel(suggested)}?`}
            </h2>
            <p className="mt-1 text-ink-soft max-w-[62ch]">
              {suggestedHasInvoice ? (
                "Pick the month to bill. Its billable hours are grouped by category into a draft you can edit."
              ) : suggestedSummary.billableMinutes > 0 ? (
                <>
                  You logged{" "}
                  <span className="num font-semibold text-ink">{formatDuration(suggestedSummary.billableMinutes)}</span>{" "}
                  of billable work, worth{" "}
                  <span className="num font-semibold text-ink">
                    {formatMoney(suggestedSummary.amountCents, settings.currency)}
                  </span>
                  . Create the draft, check it, and send it.
                </>
              ) : (
                "Nothing billable is logged for that month yet. You can still create an invoice and add lines by hand."
              )}
            </p>
          </div>
          <form action={createInvoice} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="month" className="text-sm font-semibold">
                Month
              </label>
              <input
                id="month"
                name="month"
                type="month"
                defaultValue={suggested}
                required
                className="field-input w-44"
              />
            </div>
            <Button type="submit" variant="primary">
              <FilePlus2 className="size-4" aria-hidden />
              Create draft
            </Button>
          </form>
        </div>
      </Panel>

      {invoices.length === 0 ? (
        <EmptyState title="No invoices yet">Drafts you create appear here, newest month first.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-ink/30 text-sm text-ink-soft">
                <th className="py-2 pr-4 font-semibold">Number</th>
                <th className="py-2 pr-4 font-semibold">Period</th>
                <th className="py-2 pr-4 font-semibold">Client</th>
                <th className="py-2 pr-4 font-semibold">Status</th>
                <th className="py-2 pr-4 font-semibold text-right">Total</th>
                <th className="py-2 font-semibold text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {invoices.map((inv) => (
                <tr key={inv.id} className="group hover:bg-surface">
                  <td className="py-3.5 pr-4">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="font-semibold underline decoration-rule underline-offset-4 group-hover:decoration-ink"
                    >
                      {inv.number}
                    </Link>
                  </td>
                  <td className="py-3.5 pr-4">{formatMonthLabel(inv.periodMonth)}</td>
                  <td className="py-3.5 pr-4 text-ink-soft">{inv.billToName || "No client set"}</td>
                  <td className="py-3.5 pr-4">
                    <StatusBadge status={inv.status} />
                    {inv.status === "sent" && inv.sentAt ? (
                      <span className="ml-2 text-xs text-ink-soft">
                        {formatDateShort(todayInZone(settings.timeZone, inv.sentAt))}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3.5 pr-4 text-right num font-semibold">
                    {formatMoney(inv.totalCents, inv.currency)}
                  </td>
                  <td className="py-3.5 text-right num text-ink-soft">{formatDateShort(inv.dueDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
