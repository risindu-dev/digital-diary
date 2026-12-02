"use client";

import { CircleAlert, Download, Lock, LockOpen, Plus, RefreshCw, Save, Send, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  approveInvoice,
  deleteInvoice,
  regenerateItems,
  reopenInvoice,
  saveInvoice,
  sendInvoice,
} from "@/app/actions/invoices";
import type { ActionResult } from "@/lib/action-result";
import type { InvoiceStatus } from "@/lib/db/schema";
import type { MailMode } from "@/lib/env";
import { itemAmountCents } from "@/lib/invoice/calc";
import { TEMPLATE_VARIABLES, renderTemplate } from "@/lib/invoice/template";
import { pdfFileName, templateValuesOf, totalsOf, type InvoiceDraft } from "@/lib/invoice/view";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { formatHoursDecimal, parseDuration } from "@/lib/time";
import { FormStatus } from "../form-status";
import { InlineConfirm } from "../inline-confirm";
import { Button, buttonClass, cx, describedBy, Field, Panel } from "../ui";
import { EmailPreview, InvoicePreview } from "./invoice-preview";
import { StatusBadge } from "./status-badge";

const MONTH_MINUTES = 744 * 60;

/** Text input that keeps what you type and commits only parseable values. */
function ParsedInput({
  id,
  value,
  format,
  parse,
  onCommit,
  className,
  label,
  disabled,
}: {
  id: string;
  value: number;
  format: (v: number) => string;
  parse: (s: string) => number | null;
  onCommit: (v: number) => void;
  className?: string;
  label: string;
  disabled?: boolean;
}) {
  // While editing, show exactly what was typed; otherwise show the stored value.
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? format(value);
  const invalid = shown.trim() !== "" && parse(shown) === null;

  return (
    <input
      id={id}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={shown}
      disabled={disabled}
      inputMode="decimal"
      onFocus={() => setText(format(value))}
      onBlur={() => setText(null)}
      onChange={(e) => {
        setText(e.target.value);
        const parsed = e.target.value.trim() === "" ? 0 : parse(e.target.value);
        if (parsed !== null) onCommit(parsed);
      }}
      className={cx("field-input num", className)}
    />
  );
}

const parseHours = (s: string) => (s.trim() === "0" ? 0 : parseDuration(s, MONTH_MINUTES));
const parseAmount = (s: string) => {
  const v = parseMoney(s);
  return v !== null && v >= 0 ? v : null;
};

function newId(prefix: string) {
  return `${prefix}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Date.now()}`;
}

function Section({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel className="p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-ink-soft">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </Panel>
  );
}

function ConfirmSend({
  open,
  onClose,
  onConfirm,
  draft,
  pending,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  draft: InvoiceDraft;
  pending: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const subject = renderTemplate(draft.emailSubject, templateValuesOf(draft));
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="send-title"
      className="m-auto w-[min(92vw,30rem)] rounded-[var(--radius-panel)] bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/50"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="send-title" className="font-display text-xl font-bold">
            Send this invoice?
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-ink-soft hover:text-ink">
            <X className="size-5" />
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-[5rem_1fr] gap-y-2 text-sm">
          <dt className="text-ink-soft">To</dt>
          <dd className="font-semibold break-all">{draft.recipientEmail}</dd>
          {draft.ccEmail ? (
            <>
              <dt className="text-ink-soft">CC</dt>
              <dd className="break-all">{draft.ccEmail}</dd>
            </>
          ) : null}
          <dt className="text-ink-soft">Subject</dt>
          <dd>{subject}</dd>
          <dt className="text-ink-soft">Attached</dt>
          <dd>{pdfFileName(draft)}</dd>
          <dt className="text-ink-soft">Total</dt>
          <dd className="num font-semibold">{formatMoney(totalsOf(draft).totalCents, draft.currency)}</dd>
        </dl>
        <p className="mt-4 text-sm text-ink-soft">
          It goes out from your Gmail account straight away and appears in your Sent folder.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={pending} autoFocus>
            <Send className="size-4" aria-hidden />
            {pending ? "Sending…" : "Send invoice"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

export function InvoiceEditor({
  id,
  initial,
  status,
  mailMode,
  fromAddress,
  sentAt,
  sentTo,
  lastSendError,
}: {
  id: number;
  initial: InvoiceDraft;
  status: InvoiceStatus;
  mailMode: MailMode;
  fromAddress: string;
  sentAt: string | null; // already formatted in the user's time zone
  sentTo: string | null;
  lastSendError: string | null;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<"invoice" | "email">("invoice");
  const [confirming, setConfirming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const locked = status !== "draft";
  const dirty = !locked && JSON.stringify(draft) !== saved;
  const totals = totalsOf(draft);
  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof InvoiceDraft>(key: K, value: InvoiceDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const run = (fn: () => Promise<ActionResult>, after?: (r: ActionResult) => void) =>
    startTransition(async () => {
      const r = await fn();
      setResult(r);
      after?.(r);
    });

  const save = () =>
    run(
      () => saveInvoice(id, draft),
      (r) => r.ok && setSaved(JSON.stringify(draft)),
    );
  const money = (cents: number) => formatMoney(cents, draft.currency);

  const text = (
    key: "number" | "title" | "recipientEmail" | "ccEmail" | "emailSubject" | "taxLabel",
    label: string,
    opts: { hint?: string; type?: string; className?: string } = {},
  ) => (
    <Field label={label} htmlFor={`inv-${key}`} error={errors[key]} hint={opts.hint} className={opts.className}>
      <input
        {...describedBy(`inv-${key}`, errors[key], Boolean(opts.hint))}
        type={opts.type ?? "text"}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        className="field-input"
      />
    </Field>
  );

  const area = (key: "notes" | "paymentInstructions" | "emailBody", label: string, rows: number, hint?: string) => (
    <Field label={label} htmlFor={`inv-${key}`} error={errors[key]} hint={hint}>
      <textarea
        {...describedBy(`inv-${key}`, errors[key], Boolean(hint))}
        rows={rows}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        className="field-input"
      />
    </Field>
  );

  return (
    <div>
      {/* Action bar */}
      <div className="sticky top-0 z-20 -mx-5 mb-8 border-b border-rule bg-paper/92 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <p className="num font-display text-xl font-bold">{money(totals.totalCents)}</p>
          <p className="text-sm text-ink-soft" aria-live="polite">
            {locked ? "Locked. Reopen to edit." : dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <a
              href={`/api/invoices/${id}/pdf?download=1`}
              className={buttonClass("ghost", "sm")}
              title={dirty ? "Save first to include your latest edits" : undefined}
            >
              <Download className="size-4" aria-hidden />
              PDF
            </a>
            {status === "draft" ? (
              <>
                <Button size="sm" variant="quiet" onClick={save} disabled={pending || !dirty}>
                  <Save className="size-4" aria-hidden />
                  Save draft
                </Button>
                <Button
                  size="sm"
                  variant="ink"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => approveInvoice(id, draft),
                      (r) => r.ok && setSaved(JSON.stringify(draft)),
                    )
                  }
                >
                  <Lock className="size-4" aria-hidden />
                  Approve
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reopenInvoice(id))}>
                  <LockOpen className="size-4" aria-hidden />
                  Reopen
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={pending || mailMode === "none"}
                  onClick={() => setConfirming(true)}
                >
                  <Send className="size-4" aria-hidden />
                  {status === "sent" ? "Send again" : "Send"}
                </Button>
              </>
            )}
          </div>
        </div>
        <FormStatus result={result} className="mt-1" />
      </div>

      {status === "sent" && sentAt ? (
        <p className="mb-6 rounded-[var(--radius-control)] bg-teal-soft px-4 py-3 text-sm text-teal">
          Sent to <span className="font-semibold">{sentTo}</span> on {sentAt}.
        </p>
      ) : null}
      {status === "approved" && mailMode === "none" ? (
        <p className="mb-6 flex items-start gap-2 rounded-[var(--radius-control)] bg-danger-soft px-4 py-3 text-sm text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Gmail isn&apos;t set up, so this invoice can&apos;t be emailed yet. You can still download the PDF.
        </p>
      ) : null}
      {lastSendError && status !== "sent" ? (
        <p className="mb-6 flex items-start gap-2 rounded-[var(--radius-control)] bg-danger-soft px-4 py-3 text-sm text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Last send failed: {lastSendError}
        </p>
      ) : null}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,480px)] items-start">
        <fieldset disabled={locked || pending} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">Invoice details</legend>

          <Section title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              {text("number", "Invoice number")}
              {text("title", "Title")}
              <Field label="Issue date" htmlFor="inv-issueDate" error={errors.issueDate}>
                <input
                  {...describedBy("inv-issueDate", errors.issueDate)}
                  type="date"
                  value={draft.issueDate}
                  onChange={(e) => set("issueDate", e.target.value)}
                  className="field-input"
                />
              </Field>
              <Field label="Due date" htmlFor="inv-dueDate" error={errors.dueDate}>
                <input
                  {...describedBy("inv-dueDate", errors.dueDate)}
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => set("dueDate", e.target.value)}
                  className="field-input"
                />
              </Field>
            </div>
          </Section>

          <Section title="Bill to">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company" htmlFor="inv-billto-name">
                <input
                  id="inv-billto-name"
                  value={draft.billTo.name}
                  onChange={(e) => set("billTo", { ...draft.billTo, name: e.target.value })}
                  className="field-input"
                />
              </Field>
              <Field label="Contact person" htmlFor="inv-billto-contact">
                <input
                  id="inv-billto-contact"
                  value={draft.billTo.contact}
                  onChange={(e) => set("billTo", { ...draft.billTo, contact: e.target.value })}
                  className="field-input"
                />
              </Field>
              <Field label="Address" htmlFor="inv-billto-address" className="sm:col-span-2">
                <textarea
                  id="inv-billto-address"
                  rows={3}
                  value={draft.billTo.address}
                  onChange={(e) => set("billTo", { ...draft.billTo, address: e.target.value })}
                  className="field-input"
                />
              </Field>
            </div>
          </Section>

          <Section
            title="Work"
            description="One line per category, from your diary. Hours and rates can be adjusted."
            actions={
              <Button
                size="sm"
                variant="quiet"
                onClick={() =>
                  run(
                    () => regenerateItems(id),
                    (r) => {
                      const items = (r as { items?: InvoiceDraft["items"] }).items;
                      if (r.ok && items) set("items", items);
                    },
                  )
                }
              >
                <RefreshCw className="size-4" aria-hidden />
                Refresh from diary
              </Button>
            }
          >
            <div className="flex flex-col gap-4">
              {draft.items.length === 0 ? (
                <p className="text-sm text-ink-soft">No work lines. Refresh from the diary or add one by hand.</p>
              ) : null}
              {draft.items.map((item, index) => {
                const update = (patch: Partial<typeof item>) =>
                  set(
                    "items",
                    draft.items.map((it) => (it.id === item.id ? { ...it, ...patch } : it)),
                  );
                return (
                  <div key={item.id} className="rounded-[var(--radius-control)] border border-rule p-4">
                    <div className="grid gap-3 sm:grid-cols-[1fr_96px_120px_auto] sm:items-end">
                      <Field label="Line" htmlFor={`item-${item.id}-name`} error={errors[`items.${index}.name`]}>
                        <input
                          id={`item-${item.id}-name`}
                          value={item.name}
                          onChange={(e) => update({ name: e.target.value })}
                          className="field-input font-semibold"
                        />
                      </Field>
                      <Field label="Hours" htmlFor={`item-${item.id}-hours`}>
                        <ParsedInput
                          id={`item-${item.id}-hours`}
                          label="Hours"
                          value={item.minutes}
                          format={formatHoursDecimal}
                          parse={parseHours}
                          onCommit={(minutes) => update({ minutes })}
                          className="text-right"
                        />
                      </Field>
                      <Field label={`Rate (${draft.currency})`} htmlFor={`item-${item.id}-rate`}>
                        <ParsedInput
                          id={`item-${item.id}-rate`}
                          label="Hourly rate"
                          value={item.rateCents}
                          format={centsToInput}
                          parse={parseAmount}
                          onCommit={(rateCents) => update({ rateCents })}
                          className="text-right"
                        />
                      </Field>
                      <Button
                        variant="ghost"
                        aria-label={`Remove ${item.name || "line"}`}
                        onClick={() =>
                          set(
                            "items",
                            draft.items.filter((it) => it.id !== item.id),
                          )
                        }
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                      <Field label="Description" htmlFor={`item-${item.id}-desc`}>
                        <textarea
                          id={`item-${item.id}-desc`}
                          rows={2}
                          value={item.description}
                          onChange={(e) => update({ description: e.target.value })}
                          className="field-input text-sm"
                        />
                      </Field>
                      <p className="pb-2 text-right num font-semibold min-w-28">{money(itemAmountCents(item))}</p>
                    </div>
                  </div>
                );
              })}
              <Button
                variant="quiet"
                size="sm"
                className="self-start"
                onClick={() =>
                  set("items", [
                    ...draft.items,
                    {
                      id: newId("line"),
                      categoryId: null,
                      name: "",
                      description: "",
                      minutes: 60,
                      rateCents: draft.items[0]?.rateCents ?? 0,
                    },
                  ])
                }
              >
                <Plus className="size-4" aria-hidden />
                Add a line
              </Button>
            </div>
          </Section>

          <Section
            title="Additional costs"
            description="Software, hosting, travel, anything you're passing on to the client."
          >
            <div className="flex flex-col gap-3">
              {draft.extras.map((extra, index) => {
                const update = (patch: Partial<typeof extra>) =>
                  set(
                    "extras",
                    draft.extras.map((x) => (x.id === extra.id ? { ...x, ...patch } : x)),
                  );
                return (
                  <div key={extra.id} className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
                    <Field
                      label="What for"
                      htmlFor={`extra-${extra.id}-desc`}
                      error={errors[`extras.${index}.description`]}
                    >
                      <input
                        id={`extra-${extra.id}-desc`}
                        value={extra.description}
                        onChange={(e) => update({ description: e.target.value })}
                        placeholder="e.g. Figma seat, November"
                        className="field-input"
                      />
                    </Field>
                    <Field label={`Amount (${draft.currency})`} htmlFor={`extra-${extra.id}-amount`}>
                      <ParsedInput
                        id={`extra-${extra.id}-amount`}
                        label="Amount"
                        value={extra.amountCents}
                        format={centsToInput}
                        parse={parseAmount}
                        onCommit={(amountCents) => update({ amountCents })}
                        className="text-right"
                      />
                    </Field>
                    <Button
                      variant="ghost"
                      aria-label={`Remove ${extra.description || "cost"}`}
                      onClick={() =>
                        set(
                          "extras",
                          draft.extras.filter((x) => x.id !== extra.id),
                        )
                      }
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                );
              })}
              <Button
                variant="quiet"
                size="sm"
                className="self-start"
                onClick={() =>
                  set("extras", [...draft.extras, { id: newId("extra"), description: "", amountCents: 0 }])
                }
              >
                <Plus className="size-4" aria-hidden />
                Add a cost
              </Button>
            </div>
          </Section>

          <Section title="Discount and tax">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={`Discount (${draft.currency})`} htmlFor="inv-discount">
                <ParsedInput
                  id="inv-discount"
                  label="Discount"
                  value={draft.discountCents}
                  format={centsToInput}
                  parse={parseAmount}
                  onCommit={(v) => set("discountCents", v)}
                />
              </Field>
              <Field label="Tax rate (%)" htmlFor="inv-tax">
                <ParsedInput
                  id="inv-tax"
                  label="Tax rate percent"
                  value={draft.taxRateBps}
                  format={(v) => String(v / 100)}
                  parse={(s) => {
                    const n = Number(s);
                    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) : null;
                  }}
                  onCommit={(v) => set("taxRateBps", v)}
                />
              </Field>
              {text("taxLabel", "Tax label")}
            </div>
          </Section>

          <Section title="Notes and payment" description={`Placeholders like {{period}} are filled in on the invoice.`}>
            <div className="grid gap-4">
              {area("paymentInstructions", "Payment details", 4)}
              {area("notes", "Notes", 3)}
              <Field label="Footer" htmlFor="inv-footer">
                <input
                  id="inv-footer"
                  value={draft.footer}
                  onChange={(e) => set("footer", e.target.value)}
                  className="field-input"
                />
              </Field>
            </div>
          </Section>

          <Section title="Email" description="Sent from your Gmail with the PDF attached.">
            <div className="grid gap-4 sm:grid-cols-2">
              {text("recipientEmail", "Send to", { type: "email" })}
              {text("ccEmail", "CC", { hint: "Optional. Separate several with commas." })}
              {text("emailSubject", "Subject", { className: "sm:col-span-2" })}
              <div className="sm:col-span-2">
                {area(
                  "emailBody",
                  "Message",
                  8,
                  `Placeholders: ${TEMPLATE_VARIABLES.map((v) => `{{${v.key}}}`).join(" ")}`,
                )}
              </div>
            </div>
          </Section>

          {status !== "sent" ? (
            confirmingDelete ? (
              <InlineConfirm
                message={
                  <>
                    Delete <span className="font-semibold">{draft.number}</span>? This can&apos;t be undone.
                  </>
                }
                confirmLabel="Delete invoice"
                pending={pending}
                onCancel={() => setConfirmingDelete(false)}
                onConfirm={() => run(() => deleteInvoice(id))}
              />
            ) : (
              <div>
                <Button variant="danger" size="sm" disabled={pending} onClick={() => setConfirmingDelete(true)}>
                  <Trash2 className="size-4" aria-hidden />
                  Delete invoice
                </Button>
              </div>
            )
          ) : null}
        </fieldset>

        {/* Live preview */}
        <aside aria-label="Preview" className="xl:sticky xl:top-24">
          <div
            role="tablist"
            aria-label="Preview"
            className="mb-3 inline-flex rounded-full bg-paper-deep p-1 text-sm font-semibold"
          >
            {(["invoice", "email"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cx(
                  "rounded-full px-4 py-1.5",
                  tab === t ? "bg-surface shadow-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {t === "invoice" ? "Invoice" : "Email"}
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {tab === "invoice" ? (
              <InvoicePreview draft={draft} />
            ) : (
              <EmailPreview draft={draft} fromAddress={fromAddress} />
            )}
          </div>
        </aside>
      </div>

      <ConfirmSend
        open={confirming}
        draft={draft}
        pending={pending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          run(
            () => sendInvoice(id),
            () => setConfirming(false),
          )
        }
      />
    </div>
  );
}
