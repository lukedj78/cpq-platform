import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { RequestChoice } from "@/lib/widget/request-files";

/** The words of the request's PDF, in the sellers' language. */
export interface RequestPdfLabels {
  title: string;
  received: string;
  configuration: string;
  version: string;
  customer: string;
  name: string;
  email: string;
  phone: string;
  postcode: string;
  message: string;
  choices: string;
  estimate: string;
  footer: string;
}

export interface RequestPdfData {
  organization: string;
  code: string;
  /** Already formatted in the sellers' language. */
  receivedAt: string;
  productLine: string;
  version: string;
  contact: { name: string; email: string; phone: string | null; postcode: string | null; message: string | null };
  choices: RequestChoice[];
  estimate?: string | undefined;
  /** When it came in: the document's own dates, so the same request gives the same bytes. */
  createdAt: Date;
}

const s = StyleSheet.create({
  page: { padding: 48, fontSize: 10, fontFamily: "Helvetica", color: "#0a0a0a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  issuer: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  code: { fontFamily: "Courier", fontSize: 11 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  muted: { color: "#6b7280" },
  section: { marginBottom: 20 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e5e7eb",
  },
  value: { textAlign: "right", maxWidth: "65%" },
  total: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8, fontFamily: "Helvetica-Bold" },
  amount: { fontFamily: "Courier" },
  footer: { position: "absolute", bottom: 32, left: 48, right: 48, fontSize: 8, color: "#6b7280" },
});

function Line({ term, value }: { term: string; value: string }) {
  return (
    <View style={s.row} wrap={false}>
      <Text style={s.muted}>{term}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}

/** F6.8.13: the request from the website as a page to file or print, attached to the sellers' email (board M4). */
export function RequestPdf({ data, labels }: { data: RequestPdfData; labels: RequestPdfLabels }) {
  const c = data.contact;
  return (
    <Document
      title={`${labels.title} ${data.code}`}
      author={data.organization}
      creator="CPQ Platform"
      producer="CPQ Platform"
      creationDate={data.createdAt}
      modificationDate={data.createdAt}
    >
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Text style={s.issuer}>{data.organization}</Text>
          <Text style={s.code}>{data.code}</Text>
        </View>
        <Text style={s.title}>{labels.title}</Text>
        <Text style={[s.muted, { marginBottom: 24 }]}>
          {labels.received} {data.receivedAt} · {data.productLine}
        </Text>
        <View style={s.section}>
          <Text style={s.h2}>{labels.customer}</Text>
          <Line term={labels.name} value={c.name} />
          <Line term={labels.email} value={c.email} />
          {c.phone ? <Line term={labels.phone} value={c.phone} /> : null}
          {c.postcode ? <Line term={labels.postcode} value={c.postcode} /> : null}
          {c.message ? <Line term={labels.message} value={c.message} /> : null}
        </View>
        <View style={s.section}>
          <Text style={s.h2}>{labels.choices}</Text>
          {data.choices.map((ch) => (
            <Line key={ch.id} term={ch.label} value={ch.text} />
          ))}
          {data.estimate ? (
            <View style={s.total}>
              <Text>{labels.estimate}</Text>
              <Text style={s.amount}>{data.estimate}</Text>
            </View>
          ) : null}
        </View>
        <Text style={s.footer} fixed>
          {labels.configuration} {data.code} · {labels.version} {data.version} · {labels.footer}
        </Text>
      </Page>
    </Document>
  );
}

export function renderRequestPdf(data: RequestPdfData, labels: RequestPdfLabels): Promise<Buffer> {
  return renderToBuffer(<RequestPdf data={data} labels={labels} />);
}
