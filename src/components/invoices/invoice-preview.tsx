import type { InvoiceDraft } from "@/lib/invoice/view";
import { invoiceView, pdfFileName, templateValuesOf } from "@/lib/invoice/view";
import { renderTemplate } from "@/lib/invoice/template";

function Lines({ text, className }: { text: string; className?: string }) {
  if (!text.trim()) return null;
  return <p className={`whitespace-pre-line ${className ?? ""}`}>{text.trim()}</p>;
}

/** HTML twin of the PDF layout (src/lib/invoice/pdf.tsx), for live editing. */
export function InvoicePreview({ draft }: { draft: InvoiceDraft }) {
  const v = invoiceView(draft);
  return (
    <article
      aria-label="Invoice preview"
      className="relative overflow-hidden rounded-[6px] bg-white text-[11px] leading-[1.45] text-ink shadow-[0_1px_2px_rgb(24_36_58/0.08),0_12px_32px_-16px_rgb(24_36_58/0.35)]"
    >
      <div className="h-1.5 bg-highlight" />
      <div className="px-7 pt-6 pb-8">
        <header className="flex justify-between gap-6">
          <div>
            <p className="font-display text-[26px] font-extrabold leading-none tracking-tight">{v.title}</p>
            <p className="mt-1 text-ink-soft">{v.number}</p>
          </div>
          <div className="text-right max-w-[48%]">
            {v.business.name ? <p className="font-bold">{v.business.name}</p> : null}
            {v.business.ownerName && v.business.ownerName !== v.business.name ? <p>{v.business.ownerName}</p> : null}
            <Lines text={v.business.address} />
            {v.business.email ? <p className="text-ink-soft">{v.business.email}</p> : null}
            {v.business.phone ? <p className="text-ink-soft">{v.business.phone}</p> : null}
            {v.business.taxId ? <p className="text-ink-soft">Tax ID {v.business.taxId}</p> : null}
          </div>
        </header>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded bg-[#f4f6f9] p-3">
          <div>
            <p className="text-[9px] text-ink-soft">Bill to</p>
            {v.billTo.name ? (
              <p className="font-bold">{v.billTo.name}</p>
            ) : (
              <p className="text-ink-faint">Client name</p>
            )}
            {v.billTo.contact ? <p>{v.billTo.contact}</p> : null}
            <Lines text={v.billTo.address} />
          </div>
          <div>
            <p className="text-[9px] text-ink-soft">Period</p>
            <p>{v.periodLabel}</p>
            <p className="mt-1.5 text-[9px] text-ink-soft">Hours</p>
            <p className="num">{v.totalHours}</p>
          </div>
          <div>
            <p className="text-[9px] text-ink-soft">Issued</p>
            <p>{v.issueDate}</p>
            <p className="mt-1.5 text-[9px] text-ink-soft">Due</p>
            <p className="font-bold">{v.dueDate}</p>
          </div>
        </div>

        <table className="mt-5 w-full">
          <thead>
            <tr className="border-b border-ink text-left">
              <th className="pb-1 font-bold">Work</th>
              <th className="pb-1 font-bold text-right w-12">Hours</th>
              <th className="pb-1 font-bold text-right w-20">Rate / h</th>
              <th className="pb-1 font-bold text-right w-20">Amount</th>
            </tr>
          </thead>
          <tbody>
            {v.lines.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-3 text-ink-faint">
                  No work lines yet
                </td>
              </tr>
            ) : (
              v.lines.map((l) => (
                <tr key={l.key} className="border-b border-rule align-top">
                  <td className="py-1.5 pr-3">
                    <p className="font-bold">{l.name}</p>
                    {l.description ? <p className="text-ink-soft">{l.description}</p> : null}
                  </td>
                  <td className="py-1.5 text-right num">{l.hours}</td>
                  <td className="py-1.5 text-right num">{l.rate}</td>
                  <td className="py-1.5 text-right num">{l.amount}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {v.extras.length > 0 ? (
          <>
            <p className="mt-3 font-bold">Additional costs</p>
            <table className="w-full">
              <tbody>
                {v.extras.map((e) => (
                  <tr key={e.key} className="border-b border-rule">
                    <td className="py-1.5 pr-3">{e.description}</td>
                    <td className="py-1.5 text-right num w-20">{e.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}

        <div className="ml-auto mt-3 w-[55%]">
          {v.totals.map((t) =>
            t.emphasis ? (
              <div
                key={t.label}
                className="mt-1 flex justify-between rounded-[3px] bg-highlight px-2.5 py-1.5 text-[13px] font-bold"
              >
                <span>{t.label}</span>
                <span className="num">{t.value}</span>
              </div>
            ) : (
              <div key={t.label} className="flex justify-between py-0.5">
                <span className="text-ink-soft">{t.label}</span>
                <span className="num">{t.value}</span>
              </div>
            ),
          )}
        </div>

        {v.paymentInstructions.trim() || v.notes.trim() ? (
          <div className="mt-6 grid grid-cols-2 gap-5">
            {v.paymentInstructions.trim() ? (
              <div>
                <p className="text-[9px] text-ink-soft">Payment details</p>
                <Lines text={v.paymentInstructions} />
              </div>
            ) : null}
            {v.notes.trim() ? (
              <div>
                <p className="text-[9px] text-ink-soft">Notes</p>
                <Lines text={v.notes} />
              </div>
            ) : null}
          </div>
        ) : null}

        {v.footer.trim() ? <p className="mt-8 text-center text-[9px] text-ink-soft">{v.footer}</p> : null}
      </div>
    </article>
  );
}

export function EmailPreview({ draft, fromAddress }: { draft: InvoiceDraft; fromAddress: string }) {
  const values = templateValuesOf(draft);
  const subject = renderTemplate(draft.emailSubject, values);
  const body = renderTemplate(draft.emailBody, values);
  const sender = draft.business.name || draft.business.ownerName;
  const row = (label: string, value: string) => (
    <div className="flex gap-3 border-b border-rule py-2">
      <span className="w-14 shrink-0 text-ink-soft">{label}</span>
      <span className="min-w-0 break-words">{value}</span>
    </div>
  );
  return (
    <article
      aria-label="Email preview"
      className="rounded-[6px] bg-white p-5 text-sm shadow-[0_1px_2px_rgb(24_36_58/0.08),0_12px_32px_-16px_rgb(24_36_58/0.35)]"
    >
      {row("From", `${sender ? `${sender} ` : ""}<${fromAddress || "your Gmail address"}>`)}
      {row("To", draft.recipientEmail || "Add a recipient")}
      {draft.ccEmail ? row("CC", draft.ccEmail) : null}
      {row("Subject", subject)}
      <div className="whitespace-pre-line py-4 leading-relaxed">{body}</div>
      <div className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-rule px-3 py-2 text-xs">
        <span className="rounded bg-danger px-1 py-px text-[10px] font-bold text-white">PDF</span>
        {pdfFileName(draft)}
      </div>
    </article>
  );
}
