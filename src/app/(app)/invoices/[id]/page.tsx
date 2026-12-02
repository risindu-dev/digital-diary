import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceEditor } from "@/components/invoices/invoice-editor";
import { getInvoice, getSettings } from "@/lib/data";
import { formatMonthLabel } from "@/lib/dates";
import { mailMode, serverEnv } from "@/lib/env";
import { draftOf } from "@/lib/invoice/view";

async function load(params: PageProps<"/invoices/[id]">["params"]) {
  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isInteger(invoiceId) || invoiceId <= 0) notFound();
  const invoice = await getInvoice(invoiceId);
  if (!invoice) notFound();
  return invoice;
}

export async function generateMetadata({ params }: PageProps<"/invoices/[id]">): Promise<Metadata> {
  const invoice = await load(params);
  return { title: invoice.number };
}

export default async function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  const [invoice, settings] = await Promise.all([load(params), getSettings()]);
  const sentAt = invoice.sentAt
    ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: settings.timeZone }).format(
        invoice.sentAt,
      )
    : null;

  return (
    <div>
      <Link
        href="/invoices"
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <ChevronLeft className="size-4" aria-hidden />
        All invoices
      </Link>
      <h1 className="mb-6 font-display text-[2rem] sm:text-[2.5rem] leading-[1.05] font-bold">
        {invoice.number}
        <span className="block text-lg font-semibold text-ink-soft sm:inline sm:ml-3">
          {formatMonthLabel(invoice.periodMonth)}
        </span>
      </h1>
      <InvoiceEditor
        key={invoice.id}
        id={invoice.id}
        initial={draftOf(invoice)}
        status={invoice.status}
        mailMode={mailMode()}
        fromAddress={serverEnv().GMAIL_USER ?? ""}
        sentAt={sentAt}
        sentTo={invoice.sentTo}
        lastSendError={invoice.lastSendError}
      />
    </div>
  );
}
