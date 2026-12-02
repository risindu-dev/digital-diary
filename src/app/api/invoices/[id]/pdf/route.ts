import { isSignedIn } from "@/lib/auth/session";
import { getInvoice } from "@/lib/data";
import { renderInvoicePdf } from "@/lib/invoice/pdf";
import { draftOf, pdfFileName } from "@/lib/invoice/view";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: RouteContext<"/api/invoices/[id]/pdf">) {
  if (!(await isSignedIn())) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const { id } = await ctx.params;
  const invoiceId = Number(id);
  if (!Number.isInteger(invoiceId) || invoiceId <= 0) return Response.json({ error: "Not found" }, { status: 404 });

  const invoice = await getInvoice(invoiceId);
  if (!invoice) return Response.json({ error: "Not found" }, { status: 404 });

  const draft = draftOf(invoice);
  const pdf = await renderInvoicePdf(draft);
  const inline = new URL(request.url).searchParams.get("download") !== "1";

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${pdfFileName(draft)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
