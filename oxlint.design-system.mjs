// Written by design-md-to-app/scripts/setup_design_lint.py — the design rules (R90, R38) as an Oxlint JS
// plugin, loaded by .oxlintrc.json ("jsPlugins"). Severities and overrides live there. Re-run the script to
// fingerprint: 70541c1abe8c2663
// update. See design-md-to-app/references/design-system-lint.md §Oxlint.

// BEGIN:design-rules — written by setup_design_lint.py (R38, R90)
// R38 «No card inside a card»: a box — a Card, or an element whose static className draws a full border or a
// shadow with a rounded corner — never sits inside another box written in the same component. Inside a card,
// groups are rows with dividers, titled sections, or a soft background with neither border nor shadow.
// Choice tiles (a <label>, role radio/checkbox, a RadioGroupItem/Checkbox inside, or a checked-state class)
// are controls and allowed. Only unprefixed classes count: `md:border` is the page's frame at a breakpoint.
const BOX_COMPONENTS = new Set([
  "Card",
  "Alert",
  "Frame",
  "PopoverContent",
  "DialogContent",
  "SheetContent",
  "DrawerContent",
  "AlertDialogContent",
  "PopoverPopup",
  "DialogPopup",
  "SheetPopup",
  "AlertDialogPopup",
  "ResponsiveDialog",
]);
const OVERLAYS = new Set([
  "PopoverContent",
  "DialogContent",
  "SheetContent",
  "DrawerContent",
  "AlertDialogContent",
  "PopoverPopup",
  "DialogPopup",
  "SheetPopup",
  "AlertDialogPopup",
  "ResponsiveDialog",
]);
const CHOICE_COMPONENTS = new Set(["RadioGroupItem", "Radio", "Checkbox", "Switch", "Toggle", "ToggleGroupItem"]);
function staticClass(node) {
  const attr = node.openingElement.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === "className");
  if (!attr?.value) return "";
  const parts = [];
  const visit = (n) => {
    if (!n) return;
    if (n.type === "Literal" && typeof n.value === "string") parts.push(n.value);
    else if (n.type === "TemplateLiteral") n.quasis.forEach((q) => parts.push(q.value.cooked ?? ""));
    else if (n.type === "JSXExpressionContainer") visit(n.expression);
    else if (n.type === "CallExpression") n.arguments.forEach(visit);
    else if (n.type === "ConditionalExpression") {
      visit(n.consequent);
      visit(n.alternate);
    } else if (n.type === "LogicalExpression") visit(n.right);
  };
  visit(attr.value);
  return parts.join(" ");
}
const nameOf = (node) =>
  node.openingElement.name.type === "JSXIdentifier"
    ? node.openingElement.name.name
    : node.openingElement.name.type === "JSXMemberExpression"
      ? node.openingElement.name.property.name
      : "";
const attrOf = (node, name) =>
  node.openingElement.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === name);
const literalAttr = (node, name) => {
  const v = attrOf(node, name)?.value;
  return v?.type === "Literal"
    ? v.value
    : v?.type === "JSXExpressionContainer" && v.expression.type === "Literal"
      ? v.expression.value
      : undefined;
};
function isChoice(node) {
  const name = nameOf(node);
  if (name === "label" || CHOICE_COMPONENTS.has(name)) return true;
  const role = literalAttr(node, "role");
  if (["radio", "checkbox", "option", "switch", "tab"].includes(role)) return true;
  return /has-\[[^\]]*:checked\]|has-data-checked|has-aria-checked|aria-pressed:|data-checked:|aria-checked:/.test(
    staticClass(node),
  );
}
function isBox(node) {
  const name = nameOf(node);
  // a project Alert that drops its border inside a card (an `inset` variant)
  if (name === "Alert" && attrOf(node, "inset")) return false;
  if (BOX_COMPONENTS.has(name)) return true;
  if (!/^[a-z]/.test(name) && name !== "Link") return false;
  const tokens = staticClass(node).split(/\s+/);
  const rounded = tokens.some((c) => /^rounded(-(md|lg|xl|2xl|3xl|4xl))?$/.test(c));
  const border =
    tokens.some((c) => /^border(-[0-9])?$/.test(c)) &&
    !tokens.includes("border-dashed") &&
    !tokens.includes("border-transparent");
  const shadow = tokens.some((c) => /^shadow(-(xs|sm|md|lg|xl|2xl|card|float))?$/.test(c));
  return rounded && (border || shadow);
}
const cardInCard = {
  meta: {
    type: "suggestion",
    messages: {
      nested:
        "R38 «No card inside a card»: this {{child}} sits inside the {{parent}} box above it. Inside a card, use rows with dividers, a titled section, or a soft background (bg-muted, no border or shadow). Choice tiles are allowed.",
    },
  },
  create(context) {
    return {
      JSXElement(node) {
        // an overlay (dialog, sheet, popover) renders in a portal: not inside the card it is written in
        if (!isBox(node) || isChoice(node) || OVERLAYS.has(nameOf(node))) return;
        for (let p = node.parent; p; p = p.parent) {
          if (p.type === "JSXAttribute") return; // a render prop or slot: another tree
          if (p.type !== "JSXElement") continue;
          if (isChoice(p)) return;
          if (isBox(p)) {
            context.report({
              node: node.openingElement,
              messageId: "nested",
              data: { child: nameOf(node), parent: nameOf(p) },
            });
            return;
          }
        }
      },
    };
  },
};

// R90 «The primitive renders the design» (golden rule 3, dev-flow contracts.md): every piece of UI is a
// primitive from components/ui. A raw element, a hand-written ARIA role, or a <div>/<span> whose classes redraw a
// primitive (a card, a badge, an alert, a separator) is reported with the primitive to use. When a board
// differs from the primitive, the primitive is tuned (its cva variants and the DESIGN.md tokens) until it
// renders the board pixel by pixel — the board is never corrected, the look is never rebuilt with classes at
// the call site. A missing variant is added, DESIGN.md first; it never licenses an element by hand.
// Allowed: an element passed as a primitive's `render` (or the child of an `asChild`), an <a> styled by
// buttonVariants (downloads, tel:, mailto:), a hidden or file input, an sr-only data table, a plain <table>
// inside a prose block (the library's Typeset/Prose, or a `prose`/`typeset` class: it styles the plain HTML a
// Markdown text or an agent's answer brings), a file that renders no DOM (next/og, react-email, react-pdf),
// and an exception recorded below with its reason.
// A tinted box counts as an alert only with padding or role status/alert: a size-16 icon medallion on
// bg-success-soft, or a swipe action's uncovered strip, is not one.
const RAW = {
  button:
    "Button (variant link for a link in a sentence), Toggle/ToggleGroup for a chip, Item render={<…/>} for a clickable row or tile",
  label:
    'Label, or FieldLabel inside a Field (a choice tile is FieldLabel around Field orientation="horizontal" with RadioGroupItem/Checkbox)',
  input: "Input, InputGroup, Checkbox, Switch, RadioGroup or InputOTP",
  select: "Select or NativeSelect",
  textarea: "Textarea",
  hr: "Separator",
  details: "Collapsible or Accordion",
  summary: "CollapsibleTrigger or AccordionTrigger",
  dialog: "Dialog, Sheet, Drawer or AlertDialog",
  progress: "Progress",
  meter: "Progress",
  table: "Table",
  img: "next/image (Image), or Avatar for a person or an organisation",
  a: "next/link (Link) or Button render={<…/>} (internal), Button variant link with render={<…/>} (a link in a sentence), buttonVariants on the <a> (a download, tel:, mailto:)",
};
const ROLE_PRIMITIVE = {
  radio: "RadioGroup or ToggleGroup",
  radiogroup: "RadioGroup or ToggleGroup",
  checkbox: "Checkbox or Toggle",
  switch: "Switch",
  dialog: "Dialog",
  tooltip: "Tooltip",
  progressbar: "Progress",
  separator: "Separator",
  menu: "DropdownMenu",
  menuitem: "DropdownMenu",
  tab: "Tabs",
  tablist: "Tabs",
  tabpanel: "Tabs",
  listbox: "Select or Combobox",
  option: "Select or Combobox",
  meter: "Progress",
};
const NON_DOM =
  /^(next\/og|@vercel\/og|satori|@react-email\/|react-email|@react-pdf\/|@formepdf\/|react-native|@react-three\/fiber)/;
/** Passed as a primitive's `render` (or any other prop), or the child an `asChild` primitive renders as. */
function isComposed(node) {
  const parent = node.parent;
  if (parent?.type === "JSXElement" && /^[A-Z]/.test(nameOf(parent)) && attrOf(parent, "asChild")) return true;
  for (let p = parent; p; p = p.parent) {
    if (p.type === "JSXAttribute") return true;
    if (p.type === "JSXElement" || p.type === "JSXFragment") return false;
  }
  return false;
}
/** Inside a prose block: the library's Typeset/Prose, or an element with a `prose` or `typeset` class. */
function inProse(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type !== "JSXElement") continue;
    if (/^(Typeset|Prose)$/.test(nameOf(p))) return true;
    if (
      /^[a-z]/.test(nameOf(p)) &&
      staticClass(p)
        .split(/\s+/)
        .some((c) => /^(prose|typeset)$/.test(c))
    )
      return true;
  }
  return false;
}
function callsVariants(node) {
  const v = attrOf(node, "className")?.value;
  let found = false;
  const visit = (n) => {
    if (!n || found) return;
    if (n.type === "CallExpression") {
      if (n.callee.type === "Identifier" && /Variants$/.test(n.callee.name)) found = true;
      else n.arguments.forEach(visit);
    } else if (n.type === "JSXExpressionContainer") visit(n.expression);
    else if (n.type === "ConditionalExpression") {
      visit(n.consequent);
      visit(n.alternate);
    } else if (n.type === "LogicalExpression") {
      visit(n.left);
      visit(n.right);
    }
  };
  visit(v);
  return found;
}
/** The classes without breakpoint/state prefixes: `md:rounded-xl md:border` still draws a card. */
const bareTokens = (node) =>
  staticClass(node)
    .split(/\s+/)
    .filter(Boolean)
    .map((c) => c.split(":").pop());
const handmade = {
  meta: {
    type: "problem",
    messages: {
      raw: "R90 «The primitive renders the design»: a hand-written <{{el}}>. Use {{use}} from components/ui. Looks different from the board: tune its variant (DESIGN.md first), never draw it by hand.",
      role: 'R90 «The primitive renders the design»: role="{{role}}" written by hand. Use {{use}} from components/ui.',
      card: "R90 «The primitive renders the design»: these classes redraw a card. Use Card (CardContent, size sm), Item for a row, or Empty for a dashed placeholder — the primitive's radius and ring or border, not a copy.",
      badge:
        "R90 «The primitive renders the design»: these classes redraw a badge. Use Badge with one of the variants declared in badge.tsx — a missing variant is added (DESIGN.md first), never drawn by hand.",
      alert:
        "R90 «The primitive renders the design»: these classes redraw an alert. Use Alert (its variants), or the field's error part for a field's message.",
      separator:
        "R90 «The primitive renders the design»: these classes redraw a separator. Use Separator (orientation vertical for a column rule).",
    },
  },
  create(context) {
    let nonDom = false;
    return {
      ImportDeclaration(node) {
        if (NON_DOM.test(String(node.source.value))) nonDom = true;
      },
      JSXElement(node) {
        const el = nameOf(node);
        if (nonDom || !/^[a-z]/.test(el) || isComposed(node)) return;
        if (RAW[el]) {
          if (el === "a" && callsVariants(node)) return;
          if (el === "input" && ["file", "hidden"].includes(literalAttr(node, "type"))) return;
          if (el === "table" && (/\bsr-only\b/.test(staticClass(node)) || inProse(node))) return;
          context.report({ node: node.openingElement, messageId: "raw", data: { el, use: RAW[el] } });
          return;
        }
        const role = literalAttr(node, "role");
        if (typeof role === "string" && ROLE_PRIMITIVE[role]) {
          context.report({ node: node.openingElement, messageId: "role", data: { role, use: ROLE_PRIMITIVE[role] } });
          return;
        }
        const t = bareTokens(node);
        const has = (re) => t.some((c) => re.test(c));
        if (has(/^(h-px|w-px)$/) && has(/^bg-/))
          return context.report({ node: node.openingElement, messageId: "separator" });
        if (
          has(/^bg-(destructive|danger|error|warning|success|info)(-(soft|subtle|muted)(\/\d+)?|\/\d+)$/) &&
          (has(/^p[xy]?-/) || role === "status" || role === "alert") &&
          !has(/^rounded-full$/) &&
          el !== "span"
        )
          return context.report({ node: node.openingElement, messageId: "alert" });
        if (el === "span" && has(/^rounded(-(sm|md|full))?$/) && has(/^px-/) && has(/^text-(2xs|xs)$/) && has(/^bg-/))
          return context.report({ node: node.openingElement, messageId: "badge" });
        if (has(/^rounded-(lg|xl|2xl|3xl)$/) && has(/^(border|border-[0-9]|ring-1)$/))
          context.report({ node: node.openingElement, messageId: "card" });
      },
    };
  },
};
export const designPlugin = { rules: { "no-card-in-card": cardInCard, "no-handmade-ui": handmade } };

// Recorded exceptions: a file that legitimately draws outside the primitives (map marks inside MapLibre,
// a canvas), each with its reason. Kept verbatim when the script re-runs. Never for a missing variant.
// BEGIN:recorded-exceptions
export const designExceptions = [
  // { files: ["components/map/map-marks.tsx"], rules: { "design/no-handmade-ui": "off" } }, // reason
];
// END:recorded-exceptions
// END:design-rules

// Oxlint names a JS plugin by its meta.name: the rules are design/no-handmade-ui and design/no-card-in-card.
// designExceptions above is ESLint's shape and is not read by Oxlint: on Oxlint an exception is an override
// in .oxlintrc.json that turns a design rule off for its files, with the reason beside it.
export default { meta: { name: "design" }, ...designPlugin };
