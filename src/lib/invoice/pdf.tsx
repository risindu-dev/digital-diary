import "server-only";
import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { invoiceView, type InvoiceDraft } from "./view";

const INK = "#18243A";
const MUTED = "#5B6778";
const RULE = "#D5DBE3";
const HIGHLIGHT = "#F5D547";
const PAPER = "#F4F6F9";

const s = StyleSheet.create({
  page: { paddingTop: 0, paddingBottom: 56, paddingHorizontal: 0, fontFamily: "Helvetica", fontSize: 9.5, color: INK },
  band: { height: 8, backgroundColor: HIGHLIGHT },
  body: { paddingHorizontal: 48, paddingTop: 36 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 26, letterSpacing: -0.5 },
  number: { fontSize: 10, color: MUTED, marginTop: 4 },
  fromBlock: { alignItems: "flex-end", maxWidth: 220 },
  strong: { fontFamily: "Helvetica-Bold" },
  muted: { color: MUTED },
  meta: { flexDirection: "row", backgroundColor: PAPER, borderRadius: 4, padding: 14, marginBottom: 24 },
  metaCol: { flex: 1, paddingRight: 12 },
  label: { fontSize: 8, color: MUTED, marginBottom: 3 },
  tableHead: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: INK, paddingBottom: 6, marginBottom: 2 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: RULE, paddingVertical: 8 },
  cDesc: { flex: 1, paddingRight: 12 },
  cHours: { width: 52, textAlign: "right" },
  cRate: { width: 78, textAlign: "right" },
  cAmount: { width: 88, textAlign: "right" },
  sectionLabel: { fontFamily: "Helvetica-Bold", fontSize: 9, marginTop: 16, marginBottom: 2 },
  totals: { marginTop: 16, marginLeft: "auto", width: 240 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  grand: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: HIGHLIGHT,
    borderRadius: 3,
  },
  grandText: { fontFamily: "Helvetica-Bold", fontSize: 12 },
  notes: { flexDirection: "row", marginTop: 32, gap: 24 },
  notesCol: { flex: 1 },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, fontSize: 8, color: MUTED, textAlign: "center" },
});

function Lines({ text }: { text: string }) {
  return (
    <>
      {text
        .split("\n")
        .filter((l, i, all) => l.trim() || (i > 0 && i < all.length - 1))
        .map((line, i) => (
          <Text key={i}>{line || " "}</Text>
        ))}
    </>
  );
}

export function InvoicePdf({ draft }: { draft: InvoiceDraft }) {
  const v = invoiceView(draft, "code");
  return (
    <Document title={`${v.title} ${v.number}`} author={v.business.name || v.business.ownerName} creator="Digital Diary">
      <Page size="A4" style={s.page}>
        <View style={s.band} fixed />
        <View style={s.body}>
          <View style={s.header}>
            <View>
              <Text style={s.title}>{v.title}</Text>
              <Text style={s.number}>{v.number}</Text>
            </View>
            <View style={s.fromBlock}>
              {v.business.name ? <Text style={s.strong}>{v.business.name}</Text> : null}
              {v.business.ownerName && v.business.ownerName !== v.business.name ? (
                <Text>{v.business.ownerName}</Text>
              ) : null}
              <View style={{ alignItems: "flex-end" }}>
                <Lines text={v.business.address} />
              </View>
              {v.business.email ? <Text style={s.muted}>{v.business.email}</Text> : null}
              {v.business.phone ? <Text style={s.muted}>{v.business.phone}</Text> : null}
              {v.business.taxId ? <Text style={s.muted}>Tax ID {v.business.taxId}</Text> : null}
            </View>
          </View>

          <View style={s.meta}>
            <View style={s.metaCol}>
              <Text style={s.label}>Bill to</Text>
              {v.billTo.name ? <Text style={s.strong}>{v.billTo.name}</Text> : null}
              {v.billTo.contact ? <Text>{v.billTo.contact}</Text> : null}
              <Lines text={v.billTo.address} />
            </View>
            <View style={s.metaCol}>
              <Text style={s.label}>Period</Text>
              <Text>{v.periodLabel}</Text>
              <Text style={[s.label, { marginTop: 8 }]}>Hours</Text>
              <Text>{v.totalHours}</Text>
            </View>
            <View style={s.metaCol}>
              <Text style={s.label}>Issued</Text>
              <Text>{v.issueDate}</Text>
              <Text style={[s.label, { marginTop: 8 }]}>Due</Text>
              <Text style={s.strong}>{v.dueDate}</Text>
            </View>
          </View>

          <View style={s.tableHead}>
            <Text style={[s.cDesc, s.strong]}>Work</Text>
            <Text style={[s.cHours, s.strong]}>Hours</Text>
            <Text style={[s.cRate, s.strong]}>Rate / h</Text>
            <Text style={[s.cAmount, s.strong]}>Amount</Text>
          </View>
          {v.lines.map((line) => (
            <View key={line.key} style={s.row} wrap={false}>
              <View style={s.cDesc}>
                <Text style={s.strong}>{line.name}</Text>
                {line.description ? <Text style={[s.muted, { marginTop: 2 }]}>{line.description}</Text> : null}
              </View>
              <Text style={s.cHours}>{line.hours}</Text>
              <Text style={s.cRate}>{line.rate}</Text>
              <Text style={s.cAmount}>{line.amount}</Text>
            </View>
          ))}

          {v.extras.length > 0 ? (
            <>
              <Text style={s.sectionLabel}>Additional costs</Text>
              {v.extras.map((extra) => (
                <View key={extra.key} style={s.row} wrap={false}>
                  <Text style={s.cDesc}>{extra.description}</Text>
                  <Text style={s.cAmount}>{extra.amount}</Text>
                </View>
              ))}
            </>
          ) : null}

          <View style={s.totals} wrap={false}>
            {v.totals.map((t) =>
              t.emphasis ? (
                <View key={t.label} style={s.grand}>
                  <Text style={s.grandText}>{t.label}</Text>
                  <Text style={s.grandText}>{t.value}</Text>
                </View>
              ) : (
                <View key={t.label} style={s.totalRow}>
                  <Text style={s.muted}>{t.label}</Text>
                  <Text>{t.value}</Text>
                </View>
              ),
            )}
          </View>

          {v.notes.trim() || v.paymentInstructions.trim() ? (
            <View style={s.notes} wrap={false}>
              {v.paymentInstructions.trim() ? (
                <View style={s.notesCol}>
                  <Text style={s.label}>Payment details</Text>
                  <Lines text={v.paymentInstructions} />
                </View>
              ) : null}
              {v.notes.trim() ? (
                <View style={s.notesCol}>
                  <Text style={s.label}>Notes</Text>
                  <Lines text={v.notes} />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <Text
          style={s.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            [v.footer.trim(), totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : ""].filter(Boolean).join("   ")
          }
        />
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(draft: InvoiceDraft): Promise<Buffer> {
  return renderToBuffer(<InvoicePdf draft={draft} />);
}
