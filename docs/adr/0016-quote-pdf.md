# ADR 0016 — Quote PDF: an immutable snapshot rendered with React PDF

- Status: Accepted (2026-12-19)
- Roadmap: Fetta A step 8 (master prompt v2: "a reproducible PDF quote from the saved version")

## Decision

A quote is a row of `quotes` that the application role can only insert and read. It stores the
selections, the engine's evaluation and price breakdown, the price date, the issuer's name and the
sha256 of the version document it was priced on.

The PDF is rendered on request with **@react-pdf/renderer** from that row alone: no clock (the
document dates are the quote's issue time), no database reads beyond the snapshot, no engine. The
same quote therefore gives the same bytes every time; a test and the e2e check it.

The quote page also runs the engine again on the stored version at the price date and compares
the result with the snapshot. It shows "reproducible" only when the version still hashes to the
recorded sha256 and evaluation and breakdown match.

## Why

- React PDF keeps the document in React and TypeScript, like the rest of the UI, needs no headless
  browser on the server, and produces deterministic output once the dates are fixed.
- Storing the PDF file was not needed: the snapshot is smaller, and rendering it is cheap.

## Consequences

- Money and number formatting go through `Intl`, so the bytes are stable within one runtime; a
  Node/ICU upgrade may change the spacing of a formatted amount. The snapshot, not the file, is the
  record.
- Fonts are the PDF standard fonts (Helvetica, Courier) for now. A tenant font and logo come with
  branding (R2).
