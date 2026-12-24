import { Column, Row, Section } from "@react-email/components";

/** The boards' box of facts (M3–M9): a name on the left, its value on the right, a hairline under each. */
export function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <Section className="mt-4 rounded-lg border border-solid border-border px-4 py-1">
      {rows.map(([term, value]) => (
        <Row key={term} className="border-0 border-b border-solid border-border-subtle">
          <Column className="py-fact text-mail-fact text-muted">{term}</Column>
          <Column
            className="py-fact pl-3 text-right font-mono text-mail-fact text-ink-soft"
            style={{ wordBreak: "break-word" }}
          >
            {value}
          </Column>
        </Row>
      ))}
    </Section>
  );
}
