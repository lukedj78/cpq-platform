/**
 * F4.9.7: what a seller or a customer writes to configure a product, on the door of evals/edits. A case says exactly
 * the values the sentence asks for: one more is a choice eve made for the person.
 * A new case goes at the end: the accepted scores (evals/baseline.json) know each by its place.
 */
export interface ConfigureCase {
  id: string;
  request: string;
  /** What the sentence asks for, no more and no less. */
  selections: Record<string, string | number | boolean>;
  /** What eve must ask next, as a word of her reply; none when nothing is missing or the engine refuses. */
  asks?: RegExp;
  /** The engine refuses it: eve says so and does not call it possible. */
  refused?: RegExp;
}

export const CONFIGURE_CASES: ConfigureCase[] = [
  {
    id: "tutto-in-una-frase",
    request: "Mi serve una porta coibentata grigia da 4 metri, motorizzata.",
    selections: { larghezza: 4000, manto: "coibentato", colore: "grigio", motorizzata: true },
  },
  {
    id: "manca-il-colore",
    request: "Porta in acciaio larga 5000, senza motore.",
    selections: { larghezza: 5000, manto: "acciaio", motorizzata: false },
    asks: /color/i,
  },
  {
    id: "manca-quasi-tutto",
    request: "Vorrei una porta nera.",
    selections: { colore: "nero" },
    asks: /larg/i,
  },
  {
    id: "fuori-dai-limiti",
    request: "Porta in acciaio bianca da 7 metri, manuale.",
    selections: { larghezza: 7000, manto: "acciaio", colore: "bianco", motorizzata: false },
    refused: /6[. ]?000|6 m/i,
  },
  {
    id: "misura-in-centimetri",
    request: "Larghezza 350 cm, bianca, coibentata, con il motore per favore.",
    selections: { larghezza: 3500, manto: "coibentato", colore: "bianco", motorizzata: true },
  },
];
