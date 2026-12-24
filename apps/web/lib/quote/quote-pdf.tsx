import { Document, G, Image, Line, Page, Path, renderToBuffer, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { QuoteData } from "./quote-data";
import type { QuoteDrawing, QuotePlan } from "./quote-drawing";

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
  /** The heading over the positions, when there are several (ADR 0021). */
  positions: string;
  /** The heading over the extra items, when there are any. */
  extras: string;
  /** The heading over the positions' plans (F3.8.3), and how its measures read: «Larghezza {width}». */
  drawings: string;
  drawingMeasures: (d: { width: string; depth: string; height: string }) => string;
  price: string;
  /** For a position bought more than once (`pieces`): the price of one, how many, the quantity discount. */
  unitPrice: string;
  quantity: string;
  tierDiscount: string;
  /** The addressee's heading, and the offer's validity: «Valido fino al {date}», or the days from sending. */
  customer: string;
  /** Before the issuer's VAT number («P. IVA»). */
  vatNumber: string;
  validUntil: (date: string) => string;
  validDays: string;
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
  bold: { fontFamily: "Helvetica-Bold" },
  addressee: { marginBottom: 16, gap: 2 },
  meta: { flexDirection: "row", flexWrap: "wrap", columnGap: 24, rowGap: 4, marginBottom: 24 },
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
  logo: { height: 28, maxWidth: 160, objectFit: "contain" },
  drawing: { marginBottom: 12 },
  picture: { width: 240, height: 180, objectFit: "contain", alignSelf: "center", marginBottom: 6 },
  caption: { fontSize: 8, color: "#6b7280", marginTop: 4 },
});

/** The plan's box on the page, in points: the page's width inside its margins, and a third of its height at most. */
const BOX = { w: 499, h: 180 };

/**
 * A position's plan, as the configurator draws it (SectionPlan) but in the PDF's ink: what the cut meets outlined,
 * the glass one line, the wall light, each leaf's sweep dashed. In scale, centred in its box.
 */
export function PlanDrawing({ d }: { d: QuotePlan }) {
  const xs = [d.bounds.min[0], d.bounds.max[0], ...d.swings.flatMap((s) => [s.open[0], s.pivot[0]])];
  const ys = [d.bounds.min[1], d.bounds.max[1], ...d.swings.flatMap((s) => [s.open[1], s.pivot[1]])];
  for (const s of d.swings) ys.push(s.pivot[1] - Math.hypot(s.closed[0] - s.pivot[0], s.closed[1] - s.pivot[1]));
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const z0 = Math.min(...ys);
  const z1 = Math.max(...ys);
  const pad = 12;
  const scale = Math.min((BOX.w - 2 * pad) / Math.max(x1 - x0, 1), (BOX.h - 2 * pad) / Math.max(z1 - z0, 1));
  const ox = (BOX.w - (x1 - x0) * scale) / 2;
  const oy = (BOX.h - (z1 - z0) * scale) / 2;
  const px = (x: number) => Number((ox + (x - x0) * scale).toFixed(1));
  const py = (z: number) => Number((oy + (z1 - z) * scale).toFixed(1));
  const path = (points: [number, number][]) =>
    `${points.map(([x, z], i) => `${i ? "L" : "M"}${px(x)} ${py(z)}`).join(" ")} Z`;
  return (
    <Svg width={BOX.w} height={BOX.h} viewBox={`0 0 ${BOX.w} ${BOX.h}`}>
      <G>
        {d.shapes
          .filter((s) => s.scenery)
          .map((s) => (
            <Path key={path(s.points)} d={path(s.points)} fill="#f1f3f6" stroke="#d6dbe3" strokeWidth={0.75} />
          ))}
        {d.shapes
          .filter((s) => !s.scenery && !s.seeThrough)
          .map((s) => (
            <Path key={path(s.points)} d={path(s.points)} fill="#ffffff" stroke="#0a0a0a" strokeWidth={0.75} />
          ))}
        {d.shapes
          .filter((s) => !s.scenery && s.seeThrough)
          .map((s) => (
            <Path key={path(s.points)} d={path(s.points)} fill="none" stroke="#6b7280" strokeWidth={1} />
          ))}
        {d.swings.map((s) => {
          const r = Number((Math.hypot(s.closed[0] - s.pivot[0], s.closed[1] - s.pivot[1]) * scale).toFixed(1));
          return (
            <G key={`${s.pivot[0]}-${s.pivot[1]}-${s.open[0]}`}>
              <Line
                x1={px(s.pivot[0])}
                y1={py(s.pivot[1])}
                x2={px(s.open[0])}
                y2={py(s.open[1])}
                stroke="#6b7280"
                strokeWidth={0.75}
                strokeDasharray="3 2"
              />
              <Path
                d={`M${px(s.closed[0])} ${py(s.closed[1])} A${r} ${r} 0 0 ${s.sweep} ${px(s.open[0])} ${py(s.open[1])}`}
                fill="none"
                stroke="#6b7280"
                strokeWidth={0.75}
                strokeDasharray="3 2"
              />
            </G>
          );
        })}
        {d.slides.map((s) => (
          <Line
            key={`${s.from[0]}-${s.from[1]}-${s.to[0]}`}
            x1={px(s.from[0])}
            y1={py(s.from[1])}
            x2={px(s.to[0])}
            y2={py(s.to[1])}
            stroke="#6b7280"
            strokeWidth={1}
          />
        ))}
      </G>
    </Svg>
  );
}

/** The platform's name in the file's metadata, unless the issuer's brand hides it (C38). */
const PLATFORM = "CPQ Platform";

/**
 * The issuer's logo as PNG bytes, fetched once by the caller: a logo that can't be read leaves the issuer's name in
 * its place, never a broken document.
 */
export type QuoteLogo = Buffer | null;

export function QuotePdf({
  data,
  labels,
  locale,
  logo = null,
  drawings = [],
}: {
  data: QuoteData;
  labels: QuotePdfLabels;
  locale: string;
  logo?: QuoteLogo;
  drawings?: QuoteDrawing[];
}) {
  const mm = (v: number) => `${new Intl.NumberFormat(locale).format(Math.round(v))} mm`;
  // The brand's colour on the title and the total, the way the app wears it on its actions.
  const accent = data.brand?.primary ? { color: data.brand.primary } : {};
  const maker = data.brand?.hidePlatformName ? data.issuer : PLATFORM;
  return (
    <Document
      title={`${labels.quote} ${data.code}`}
      author={data.issuer}
      creator={maker}
      producer={maker}
      language={locale}
      creationDate={data.issuedAt}
      modificationDate={data.issuedAt}
    >
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View>
            {logo ? (
              <Image src={{ data: logo, format: "png" }} style={s.logo} />
            ) : (
              <Text style={[s.issuer, accent]}>{data.issuer}</Text>
            )}
            {data.issuerVat ? (
              <Text style={s.muted}>
                {labels.vatNumber} {data.issuerVat}
              </Text>
            ) : null}
          </View>
          <Text style={s.code}>
            {labels.quote} {data.code}
          </Text>
        </View>
        <Text style={[s.title, accent]}>{data.title}</Text>
        {data.customer.length ? (
          <View style={s.addressee}>
            <Text style={s.muted}>{labels.customer}</Text>
            {data.customer.map((line, i) => (
              <Text key={line} style={i === 0 ? s.bold : undefined}>
                {line}
              </Text>
            ))}
          </View>
        ) : null}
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
          <Text style={s.muted}>{data.validUntil ? labels.validUntil(data.validUntil) : labels.validDays}</Text>
        </View>
        {data.positions.length ? (
          <View style={s.section}>
            <Text style={s.h2}>{labels.positions}</Text>
            {data.positions.map((p) => (
              <View key={p.number} style={s.row}>
                <Text>
                  {p.number}. {p.product} · {p.summary}
                </Text>
                <Text style={s.amount}>
                  {p.quantity} × · {p.amount}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {data.extras.length ? (
          <View style={s.section}>
            <Text style={s.h2}>{labels.extras}</Text>
            {data.extras.map((e) => (
              <View key={e.label} style={s.row}>
                <Text>{e.label}</Text>
                <Text style={s.amount}>
                  {e.quantity} × · {e.amount}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {data.positions.length ? null : (
          <View style={s.section}>
            <Text style={s.h2}>{labels.choices}</Text>
            {data.values.map((v) => (
              <View key={v.label} style={s.row}>
                <Text>{v.label}</Text>
                <Text>{v.value}</Text>
              </View>
            ))}
          </View>
        )}
        {drawings.length ? (
          <View style={s.section}>
            <Text style={s.h2}>{labels.drawings}</Text>
            {drawings.map((d) => (
              <View key={d.number} style={s.drawing} wrap={false}>
                {d.picture ? <Image src={{ data: d.picture, format: "png" }} style={s.picture} /> : null}
                {d.plan ? <PlanDrawing d={d.plan} /> : null}
                <Text style={s.caption}>
                  {drawings.length > 1 || data.positions.length ? `${d.number}. ${d.product}` : d.product}
                  {d.plan
                    ? ` · ${labels.drawingMeasures({
                        width: mm(d.plan.bounds.max[0] - d.plan.bounds.min[0]),
                        depth: mm(d.plan.depth[1] - d.plan.depth[0]),
                        height: mm(d.plan.height),
                      })}`
                    : ""}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={s.section}>
          <Text style={s.h2}>{labels.price}</Text>
          {(data.positions.length ? [] : data.lines).map((l, i) => (
            // Labels can repeat across lines; the position is the identity here.
            // biome-ignore lint/suspicious/noArrayIndexKey: static document, never re-rendered
            <View key={i} style={s.row}>
              <Text>{l.label}</Text>
              <Text style={s.amount}>{l.amount}</Text>
            </View>
          ))}
          {data.pieces ? (
            <>
              <View style={s.row}>
                <Text>{labels.unitPrice}</Text>
                <Text style={s.amount}>{data.pieces.unit}</Text>
              </View>
              <View style={s.row}>
                <Text>{labels.quantity}</Text>
                <Text style={s.amount}>× {data.pieces.count}</Text>
              </View>
              {data.pieces.tierDiscount ? (
                <View style={s.row}>
                  <Text>{labels.tierDiscount}</Text>
                  <Text style={s.amount}>{data.pieces.tierDiscount}</Text>
                </View>
              ) : null}
            </>
          ) : null}
          <View style={s.row}>
            <Text>{labels.net}</Text>
            <Text style={s.amount}>{data.net}</Text>
          </View>
          <View style={s.row}>
            <Text style={s.muted}>{data.vatRate ? `${labels.vat} ${data.vatRate}` : labels.vat}</Text>
            <Text style={[s.amount, s.muted]}>{data.vat}</Text>
          </View>
          <View style={[s.total, accent]}>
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

export function renderQuotePdf(
  data: QuoteData,
  labels: QuotePdfLabels,
  locale: string,
  logo: QuoteLogo = null,
  drawings: QuoteDrawing[] = [],
): Promise<Buffer> {
  return renderToBuffer(<QuotePdf data={data} labels={labels} locale={locale} logo={logo} drawings={drawings} />);
}
