/**
 * The draft's commands as eve reads them when a product has nothing to imitate yet (F4.3): one example each, and the
 * expressions they are made of. test/eve-documents.test.ts holds every example against the engine's own schema.
 */
export const commandExamples = [
  { type: "module.add", module: { id: "struttura", label: "Struttura" } },
  {
    type: "attribute.add",
    attribute: {
      id: "larghezza",
      label: "Larghezza",
      module: "struttura",
      type: "quantity",
      unit: "mm",
      min: 1000,
      max: 6000,
    },
  },
  {
    type: "attribute.add",
    attribute: {
      id: "colore",
      label: "Colore",
      type: "enum",
      options: [
        { id: "ral_9010", label: "Bianco RAL 9010" },
        { id: "ral_7016", label: "Grigio RAL 7016" },
      ],
    },
  },
  { type: "attribute.add", attribute: { id: "montante", label: "Montante centrale", type: "boolean" } },
  {
    type: "rule.add",
    rule: {
      id: "r_montante",
      label: "Montante oltre 4,5 m",
      when: { k: "cmp", op: ">", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 4500 } },
      actions: [{ do: "require", attr: "montante", values: [true] }],
      message: "Oltre 4,5 m serve il montante centrale",
    },
  },
  {
    type: "constraint.add",
    constraint: {
      id: "c_bianco",
      severity: "hard",
      expr: {
        k: "implies",
        a: { k: "cmp", op: "==", a: { k: "ref", id: "colore" }, b: { k: "lit", v: "ral_9010" } },
        b: { k: "cmp", op: "<=", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 5000 } },
      },
      message: "Il bianco arriva a 5 m",
    },
  },
  {
    type: "table.add",
    table: {
      id: "prezzi_base",
      keys: [{ id: "larghezza", match: "upTo" }],
      columns: [{ id: "prezzo", unit: "cent" }],
      rows: [
        { keys: [3000], values: [120000] },
        { keys: [6000], values: [190000] },
      ],
    },
  },
  {
    type: "formula.add",
    formula: {
      id: "prezzo_base",
      label: "Prezzo base",
      expr: { k: "lookup", table: "prezzi_base", column: "prezzo", keys: [{ k: "ref", id: "larghezza" }] },
    },
  },
  {
    type: "priceList.add",
    priceList: {
      schemaVersion: 1,
      id: "listino_2027",
      version: 1,
      productId: "pergola",
      currency: "EUR",
      rounding: "halfUp",
      vatBasisPoints: 2200,
      rules: [],
    },
  },
  {
    type: "priceRule.add",
    priceList: "listino_2027",
    rule: {
      type: "perUnit",
      id: "base",
      label: "Prezzo base",
      quantity: { k: "ref", id: "prezzo_base" },
      divisor: 1,
      amount: 1,
    },
  },
  {
    type: "priceRule.add",
    priceList: "listino_2027",
    rule: {
      type: "fixed",
      id: "montante",
      label: "Montante centrale",
      when: { k: "cmp", op: "==", a: { k: "ref", id: "montante" }, b: { k: "lit", v: true } },
      amount: 18000,
    },
  },
] as const;

export const commandGuide = `Ids are snake_case (a-z, 0-9, _), start with a letter, and attributes and formulas never share one. Attribute types: boolean, integer (min, max), decimal (min, max), quantity (unit, min, max), enum (options), multiEnum (options), string. Expressions: {k:"lit",v}, {k:"ref",id} for an attribute or a formula, {k:"not",a}, {k:"and"|"or",xs}, {k:"implies",a,b}, {k:"cmp",op:"=="|"!="|"<"|"<="|">"|">=",a,b}, {k:"in",a,vs}, {k:"has",a,v} for a multiEnum, {k:"arith",op:"+"|"-"|"*"|"/",a,b}, {k:"fn",f:"min"|"max"|"ceil"|"floor"|"abs"|"round"|"ceilTo"|"floorTo"|"clamp",xs}, {k:"if",c,t,e}, {k:"lookup",table,column,keys}. Rule actions: require, exclude (attr, values), setDefault (attr, value), hide (attr). Money is in whole minor units (120000 is 1.200,00 euro) and percentages in basis points (2200 is 22%); a price list's productId is the model's own id, from read_draft. Examples: ${commandExamples.map((c) => JSON.stringify(c)).join(" ")}`;
