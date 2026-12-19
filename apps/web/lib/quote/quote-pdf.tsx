import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { QuoteData } from "./quote-data";

/**
 * The quote PDF (Fetta A step 8). Rendered from QuoteData only, with the document dates set to
 * the issue time, so the same quote always gives the same bytes.
 */
export interface QuotePdfLabels {
  quote: string;
  issuedBy: string;
  configuration: string;
  product: string;
  version: string;
  priceDate: string;
  choices: string;
  price: string;
  net: string;
  vat: string;
  gross: string;
  footer: string;
}

const s = StyleSheet.create({
  page: { padding: 48, fontSize: 10, fontFamily: "Helvetica", color: "#0a0a0a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  issuer: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  code: { fontFamily: "Courier", fontSize: 11 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  muted: { color: "#6b7280" },
  meta: { flexDirection: "row", gap: 24, marginBottom: 24 },
  section: { marginBottom: 20 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e5e7eb",
  },
  amount: { fontFamily: "Courier" },
  total: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8, fontFamily: "Helvetica-Bold" },
  footer: { position: "absolute", bottom: 32, left: 48, right: 48, fontSize: 8, color: "#6b7280" },
});

export function QuotePdf({ data, labels, locale }: { data: QuoteData; labels: QuotePdfLabels; locale: string }) {
  return (
    <Document
      title={`${labels.quote} ${data.code}`}
      author={data.issuer}
      creator="CPQ Platform"
      producer="CPQ Platform"
      language={locale}
      creationDate={data.issuedAt}
      modificationDate={data.issuedAt}
    >
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Text style={s.issuer}>{data.issuer}</Text>
          <Text style={s.code}>
            {labels.quote} {data.code}
          </Text>
        </View>
        <Text style={s.title}>{data.title}</Text>
        <View style={s.meta}>
          <Text style={s.muted}>
            {labels.product}: {data.product} · {labels.version} {data.version}
          </Text>
          <Text style={s.muted}>
            {labels.configuration}: {data.configurationCode}
          </Text>
          <Text style={s.muted}>
            {labels.priceDate}: {data.priceDate}
          </Text>
        </View>
        <View style={s.section}>
          <Text style={s.h2}>{labels.choices}</Text>
          {data.values.map((v) => (
            <View key={v.label} style={s.row}>
              <Text>{v.label}</Text>
              <Text>{v.value}</Text>
            </View>
          ))}
        </View>
        <View style={s.section}>
          <Text style={s.h2}>{labels.price}</Text>
          {data.lines.map((l, i) => (
            // Labels can repeat across lines; the position is the identity here.
            // biome-ignore lint/suspicious/noArrayIndexKey: static document, never re-rendered
            <View key={i} style={s.row}>
              <Text>{l.label}</Text>
              <Text style={s.amount}>{l.amount}</Text>
            </View>
          ))}
          <View style={s.row}>
            <Text>{labels.net}</Text>
            <Text style={s.amount}>{data.net}</Text>
          </View>
          <View style={s.row}>
            <Text style={s.muted}>{labels.vat}</Text>
            <Text style={[s.amount, s.muted]}>{data.vat}</Text>
          </View>
          <View style={s.total}>
            <Text>{labels.gross}</Text>
            <Text style={s.amount}>{data.gross}</Text>
          </View>
        </View>
        <Text style={s.footer} fixed>
          {labels.footer}
        </Text>
      </Page>
    </Document>
  );
}

export function renderQuotePdf(data: QuoteData, labels: QuotePdfLabels, locale: string): Promise<Buffer> {
  return renderToBuffer(<QuotePdf data={data} labels={labels} locale={locale} />);
}
