"use client";

import { CircleAlert, CircleCheck, Send } from "lucide-react";
import { useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { saveSettings, sendTestEmail } from "@/app/actions/settings";
import type { ActionResult } from "@/lib/action-result";
import type { Settings } from "@/lib/db/schema";
import type { MailMode } from "@/lib/env";
import { TEMPLATE_VARIABLES } from "@/lib/invoice/template";
import { CURRENCIES } from "@/lib/money";
import { formatDuration } from "@/lib/time";
import { FormStatus } from "../form-status";
import { useFormAction } from "../use-form-action";
import { Button, describedBy, Field, Panel } from "../ui";

// Time-zone suggestions come from the browser only: Node's list differs,
// which would make the server HTML disagree with the first client render.
let zoneCache: string[] | undefined;
const NO_ZONES: string[] = [];
function browserZones(): string[] {
  if (!zoneCache) {
    try {
      zoneCache = Intl.supportedValuesOf("timeZone");
    } catch {
      zoneCache = NO_ZONES;
    }
  }
  return zoneCache;
}
const noSubscribe = () => () => {};

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-6 py-8 first:pt-0 lg:grid-cols-[260px_1fr]">
      <div>
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{description}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function VariableHint() {
  return (
    <span>
      You can use{" "}
      {TEMPLATE_VARIABLES.map((v, i) => (
        <span key={v.key}>
          <code className="rounded bg-paper-deep px-1 py-px text-[0.75rem]" title={v.label}>{`{{${v.key}}}`}</code>
          {i < TEMPLATE_VARIABLES.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

export function SettingsForm({
  settings,
  mailMode,
  gmailUser,
}: {
  settings: Settings;
  mailMode: MailMode;
  gmailUser: string;
}) {
  const [result, onSubmit, pending] = useFormAction(saveSettings);
  const [testResult, setTestResult] = useState<ActionResult | null>(null);
  const [testing, startTest] = useTransition();
  const [timeZone, setTimeZone] = useState(settings.timeZone);
  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const zones = useSyncExternalStore(noSubscribe, browserZones, () => NO_ZONES);

  const text = (
    id: string,
    label: string,
    value: string,
    opts: { hint?: ReactNode; type?: string; wide?: boolean; placeholder?: string; required?: boolean } = {},
  ) => (
    <Field
      label={label}
      htmlFor={id}
      error={errors[id]}
      hint={opts.hint}
      className={opts.wide ? "sm:col-span-2" : undefined}
    >
      <input
        {...describedBy(id, errors[id], Boolean(opts.hint))}
        type={opts.type ?? "text"}
        defaultValue={value}
        placeholder={opts.placeholder}
        required={opts.required}
        className="field-input"
      />
    </Field>
  );

  const area = (id: string, label: string, value: string, rows = 4, hint?: ReactNode) => (
    <Field label={label} htmlFor={id} error={errors[id]} hint={hint} className="sm:col-span-2">
      <textarea
        {...describedBy(id, errors[id], Boolean(hint))}
        defaultValue={value}
        rows={rows}
        className="field-input"
      />
    </Field>
  );

  return (
    <div className="flex flex-col gap-8">
      <Panel className="p-5 sm:p-6" aria-labelledby="gmail-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="gmail-heading" className="text-lg font-bold">
              Gmail
            </h2>
            {mailMode === "none" ? (
              <p className="mt-1 flex items-start gap-1.5 text-sm text-danger">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                Not set up. Invoices can be approved and downloaded, but not emailed until the Gmail variables are added
                (see docs/DEPLOYMENT.md).
              </p>
            ) : mailMode === "dry-run" ? (
              <p className="mt-1 text-sm text-ink-soft">
                Dry-run mode: emails are rendered and logged, never delivered. Turn off MAIL_DRY_RUN to send for real.
              </p>
            ) : (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-teal">
                <CircleCheck className="size-4" aria-hidden />
                Invoices are sent from <span className="font-semibold">{gmailUser}</span> using{" "}
                {mailMode === "oauth2" ? "OAuth" : "an App Password"}.
              </p>
            )}
          </div>
          <Button
            variant="quiet"
            size="sm"
            disabled={testing || mailMode === "none"}
            onClick={() => startTest(async () => setTestResult(await sendTestEmail()))}
          >
            <Send className="size-4" aria-hidden />
            {testing ? "Sending…" : "Send a test email to myself"}
          </Button>
        </div>
        <FormStatus result={testResult} className="mt-2" />
      </Panel>

      <form onSubmit={onSubmit} className="divide-y divide-rule">
        <Section id="sec-business" title="You" description="Printed at the top of every invoice.">
          {text("businessName", "Business or trading name", settings.business.name)}
          {text("ownerName", "Your name", settings.business.ownerName, { hint: "Used to sign the email." })}
          {text("businessEmail", "Contact email", settings.business.email, {
            type: "email",
            hint: "Clients' replies go here.",
          })}
          {text("phone", "Phone", settings.business.phone)}
          {area("address", "Address", settings.business.address, 3)}
          {text("taxId", "Tax or registration number", settings.business.taxId, {
            hint: "Leave blank if you don't have one.",
          })}
        </Section>

        <Section
          id="sec-client"
          title="Client"
          description="Who new invoices are addressed and emailed to. You can change these per invoice."
        >
          {text("billToName", "Company name", settings.billTo.name)}
          {text("billToContact", "Contact person", settings.billTo.contact, { hint: "Greeted by name in the email." })}
          {area("billToAddress", "Billing address", settings.billTo.address, 3)}
          {text("recipientEmail", "Send invoices to", settings.recipientEmail, {
            type: "email",
            placeholder: "accounts@client.com",
          })}
          {text("ccEmail", "CC", settings.ccEmail, { hint: "Optional. Separate several with commas." })}
        </Section>

        <Section
          id="sec-money"
          title="Money and time"
          description="How hours become amounts, and when your day starts."
        >
          <Field label="Currency" htmlFor="currency" error={errors.currency}>
            <input
              {...describedBy("currency", errors.currency)}
              list="currency-list"
              defaultValue={settings.currency}
              maxLength={3}
              className="field-input uppercase"
              required
            />
            <datalist id="currency-list">
              {CURRENCIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field
            label="Time zone"
            htmlFor="timeZone"
            error={errors.timeZone}
            hint={
              <button
                type="button"
                className="font-semibold underline underline-offset-4"
                onClick={() => setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)}
              >
                Use this device&apos;s time zone
              </button>
            }
          >
            <input
              {...describedBy("timeZone", errors.timeZone, true)}
              list="tz-list"
              value={timeZone}
              onChange={(e) => setTimeZone(e.target.value)}
              className="field-input"
              required
            />
            <datalist id="tz-list">
              {zones.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </Field>
          {text("dailyTarget", "Daily target", formatDuration(settings.dailyTargetMinutes), {
            hint: "Drawn as a line on the day and the chart.",
          })}
          {text("paymentTermsDays", "Payment terms (days)", String(settings.paymentTermsDays), {
            type: "number",
            hint: "Due date = issue date + this many days.",
          })}
          {text("taxRate", "Tax rate (%)", String(settings.taxRateBps / 100), {
            type: "number",
            hint: "0 if you don't charge tax.",
          })}
          {text("taxLabel", "Tax label", settings.taxLabel, { placeholder: "VAT, GST, Tax…" })}
        </Section>

        <Section
          id="sec-invoice"
          title="Invoice template"
          description="Defaults for each new invoice. Every invoice can still be edited before you approve it."
        >
          {text("invoiceTitle", "Title", settings.invoiceTitle, { required: true })}
          <div className="grid grid-cols-2 gap-4">
            {text("invoicePrefix", "Number prefix", settings.invoicePrefix)}
            {text("nextInvoiceSequence", "Next number", String(settings.nextInvoiceSequence), { type: "number" })}
          </div>
          {area(
            "paymentInstructions",
            "Payment details",
            settings.paymentInstructions,
            4,
            "Bank details, PayPal, Wise… printed on the invoice.",
          )}
          {area("notes", "Notes", settings.notes, 2, <VariableHint />)}
          {text("footer", "Footer", settings.footer, { wide: true, hint: "One line at the bottom of each page." })}
        </Section>

        <Section
          id="sec-email"
          title="Email"
          description="The message that carries the PDF. Placeholders are filled in when you send."
        >
          {text("emailSubject", "Subject", settings.emailSubject, { wide: true, required: true })}
          {area("emailBody", "Message", settings.emailBody, 9, <VariableHint />)}
        </Section>

        <div className="sticky bottom-20 lg:bottom-4 z-20 -mx-2 flex flex-wrap items-center gap-4 rounded-[var(--radius-panel)] bg-paper/90 px-2 py-3 backdrop-blur border-t-0">
          <Button type="submit" variant="ink" size="lg" disabled={pending}>
            {pending ? "Saving…" : "Save settings"}
          </Button>
          <FormStatus result={result} />
        </div>
      </form>
    </div>
  );
}
