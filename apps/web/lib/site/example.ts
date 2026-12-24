/**
 * The pergola the public pages show: the awning pack's PB-300 with its sample prices, exactly as the engine works it
 * out (`test/site-example.test.ts` runs the engine and fails when a number here is no longer true). Amounts in cents.
 */
export const awningExample = {
  selections: { larghezza: 4000, profondita: 3500 },
  lines: [
    { key: "base", amount: 618000 },
    { key: "post", amount: 42000 },
    { key: "slats", amount: 126000 },
    { key: "colour", amount: 55200 },
  ],
  net: 841200,
  /** The widest recessed pergola: «a incasso» goes no further than this. */
  recessMax: 3000,
  request: `POST /api/v1/configurations/validate
{ "product": "pb_300",
  "selections": { "larghezza": 4000 } }

{ "status": "valid",
  "price": { "net": "841200" } }`,
} as const;

/** The window of the windows pack, the same way: two PVC sashes, its default size. */
export const windowExample = {
  selections: { larghezza: 1200, altezza: 1400 },
  lines: [
    { key: "windowBase", amount: 14000 },
    { key: "windowPvc", amount: 35280 },
  ],
  net: 49280,
  /** The widest two-sash window: past this the engine says no (the live widget's page asks to try). */
  twoSashesMax: 2000,
} as const;
