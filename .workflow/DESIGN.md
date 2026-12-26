---
version: alpha
name: CPQ Platform — Precision Ledger
description: Light-first technical ledger. One indigo action colour on cool-white surfaces, depth by tint instead of shadow, Geist for text and Geist Mono for every measured value. Inspired by Refero's "Stripe — indigo-ink ledger" with Vercel's mono labelling (founder choice, 2026-12-19).
colors:
  primary: "#533AFD"
  primary-hover: "#4330E0"
  primary-foreground: "#FFFFFF"
  primary-subtle: "#E8E9FF"
  primary-border: "#B9B9F9"
  primary-wash: "#F3F5FF"
  ink: "#0B1D33"
  ink-soft: "#253B53"
  ink-quiet: "#4A5A6E"
  muted: "#5B6B7F"
  subtle: "#8A97A8"
  border: "#E3E8EF"
  border-strong: "#C9D2DE"
  canvas: "#F8FAFD"
  surface: "#FFFFFF"
  surface-sunken: "#EEF2F7"
  valid: "#1A7F4B"
  valid-subtle: "#E3F5EB"
  warning: "#A15C00"
  warning-subtle: "#FFF3DC"
  invalid: "#C8253A"
  invalid-subtle: "#FDE8EA"
  incomplete: "#5B6B7F"
  incomplete-subtle: "#EEF2F7"
  ai: "#7F71E6"
  ai-subtle: "#F1EFFE"
  ai-border: "#D9D3FB"
  ai-ink: "#4B3FB0"
  dark-canvas: "#0A1220"
  dark-surface: "#111B2B"
  dark-surface-raised: "#18243A"
  dark-border: "#26344A"
  dark-ink: "#EDF2F8"
  dark-ink-quiet: "#B4C0CE"
  dark-muted: "#9AA8BA"
  dark-primary: "#7389FF"
typography:
  display:
    fontFamily: Geist
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.035em
  headline-lg:
    fontFamily: Geist
    fontSize: 32px
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -0.025em
  claim:
    fontFamily: Geist
    fontSize: 30px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: -0.025em
  crumb:
    fontFamily: Geist
    fontSize: 17px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: -0.01em
  lead:
    fontFamily: Geist
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  headline-auth:
    fontFamily: Geist
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: -0.025em
  headline-system:
    fontFamily: Geist
    fontSize: 52px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.035em
  headline-system-sm:
    fontFamily: Geist
    fontSize: 32px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.03em
  lead-system:
    fontFamily: Geist
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.5
  figure-system:
    fontFamily: Geist Mono
    fontSize: 40px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: -0.03em
  headline-site:
    fontFamily: Geist
    fontSize: 60px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.03em
  headline-site-sm:
    fontFamily: Geist
    fontSize: 34px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.03em
  section-site:
    fontFamily: Geist
    fontSize: 38px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.02em
  section-site-sm:
    fontFamily: Geist
    fontSize: 26px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.02em
  cta-site:
    fontFamily: Geist
    fontSize: 32px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: -0.02em
  lead-site:
    fontFamily: Geist
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
  headline-md:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: -0.02em
  step-title:
    fontFamily: Geist
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.5
  title:
    fontFamily: Geist
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-strong:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: Geist
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
  caption:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
  mono-value:
    fontFamily: Geist Mono
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: '"tnum" 1, "zero" 1'
  mono-label:
    fontFamily: Geist Mono
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.04em
  figure:
    fontFamily: Geist Mono
    fontSize: 22px
    fontWeight: 500
    lineHeight: 1.5
  figure-lg:
    fontFamily: Geist Mono
    fontSize: 26px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: -0.02em
  mono-price:
    fontFamily: Geist Mono
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.2
    fontFeature: '"tnum" 1'
rounded:
  none: 0px
  sm: 4px
  md: 6px
  lg: 8px
  card: 10px
  xl: 12px
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
  section: 64px
  sidebar: 248px
  content-max: 1280px
components:
  button-primary:
    background: "{colors.primary}"
    foreground: "{colors.primary-foreground}"
    hover: "{colors.primary-hover}"
    radius: "{rounded.sm}"
    typography: "{typography.label}"
    height: 32px
  button-secondary:
    background: "{colors.surface}"
    foreground: "{colors.ink}"
    border: "{colors.border-strong}"
    radius: "{rounded.sm}"
    height: 32px
  button-ghost:
    foreground: "{colors.ink-soft}"
    hover: "{colors.surface-sunken}"
    radius: "{rounded.sm}"
  button-launcher:
    background: "{colors.surface}"
    foreground: "{colors.ink}"
    border: "{colors.border-strong}"
    hover: "{colors.surface-sunken}"
    radius: "{rounded.sm}"
    height: 32px
  input:
    background: "{colors.surface}"
    border: "{colors.border-strong}"
    focus-ring: "{colors.primary}"
    radius: "{rounded.sm}"
    height: 32px
    typography: "{typography.body}"
  input-measure:
    typography: "{typography.mono-value}"
    unit-foreground: "{colors.subtle}"
  card:
    background: "{colors.surface}"
    border: "{colors.border}"
    radius: "{rounded.lg}"
    padding: "{spacing.lg}"
  card-title-lead:
    typography: "{typography.lead}"
  stat-card:
    padding: "16px 18px"
    label: "{typography.label}"
    value: "{typography.figure-lg}"
    description: "{typography.caption}"
  avatar-person:
    background: "#DDE3EB"
    foreground: "{colors.ink}"
    size: 30px
  toggle-filter:
    background: "{colors.surface-sunken}"
    foreground: "{colors.muted}"
    on-background: "{colors.primary-subtle}"
    on-foreground: "{colors.primary-hover}"
    height: 30px
    radius: "{rounded.full}"
    typography: "{typography.label}"
  select-block:
    width: 100%
  alert-dialog-form:
    width: 570px
    padding: "{spacing.xl}"
    gap: 14px
    phone-gap: "{spacing.md}"
    border: "{colors.border}"
    title: "{typography.subheading}"
    title-line-height: 1.5
    title-tracking: 0
    phone-margin: 20px
    phone-padding: 20px
    phone-answer-height: 46px
    field-padding: 10px
    field-border: "#C9D2DE"
  dialog-form:
    width: 560px
    padding: "{spacing.xl}"
    gap: "{spacing.lg}"
    title: "{typography.subheading}"
    title-line-height: 1.5
    media-size: 40px
    media-background: "{colors.surface-sunken}"
    phone-padding: "{spacing.lg}"
  field-pair:
    label-column: 170px
    phone-label-column: 110px
    label: "{typography.body}"
    label-color: "{colors.muted-foreground}"
  dialog-form-narrow:
    width: 520px
    field-padding: 10px
  dialog-form-pair:
    width: 640px
    field-padding: 10px
  banner-impersonation:
    background: "#0B1D33"
    foreground: "#FFFFFF"
    action-border: "#4A5A6E"
    height: 40px
    typography: "{typography.body}"
    phone-typography: "{typography.caption}"
  badge-status:
    radius: "{rounded.full}"
    typography: "{typography.mono-label}"
  sidebar:
    background: "{colors.canvas}"
    border: "{colors.border}"
    width: "{spacing.sidebar}"
  sidebar-console:
    background: "{colors.dark-canvas}"
    item-active: "#18243A"
    item-foreground: "#9AA8BA"
    item-active-foreground: "#FFFFFF"
    mark: "#7389FF"
    note-background: "#111B2B"
    width: "{spacing.sidebar}"
  flow-node:
    background: "{colors.surface}"
    border: "{colors.border-strong}"
    selected-border: "{colors.primary}"
    error-border: "{colors.invalid}"
    radius: "{rounded.md}"
    typography: "{typography.label}"
  flow-edge:
    stroke: "{colors.border-strong}"
    active-stroke: "{colors.primary}"
  price-line:
    label: "{typography.body}"
    value: "{typography.mono-value}"
    total: "{typography.mono-price}"
  ai-proposal:
    background: "{colors.ai-subtle}"
    border: "{colors.ai}"
    radius: "{rounded.md}"
---

# CPQ Platform — Precision Ledger

## Overview

A light-first technical ledger for people who sell made-to-measure products. The product must feel **modern, precise and reliable** (founder brief, 2026-12-19): an instrument that is never wrong about a dimension or a price. The base is Refero's "Stripe — indigo-ink ledger on frosted glass": cool-white canvas, deep ink headings, one indigo action colour, depth by tint shifts instead of shadows. From Refero's "Vercel — typeset terminal on white paper" it takes the monospace voice: every measured value (millimetres, codes, quantities, prices, version hashes) is set in Geist Mono with tabular figures, so numbers line up and read as data.

Audience: Italian window and door companies (owners, technicians, salespeople) who are not developers, plus developers who integrate the API and SDK. Density is compact but never cramped: the configurator and the rule editor show a lot at once, and every element earns its place. The same tokens drive the embeddable website widget, which must sit quietly inside a customer's site.

Dark mode is required (dev-flow) and derived from the same roles (`dark-*` tokens): navy-black surfaces, a lighter indigo for actions.

Icons: **Hugeicons** (founder decision), stroke style, 16px in dense UI and 20px in navigation, colour inherited from text.

## Colors

- **Indigo Ink (`primary`, #533AFD):** the only action colour — primary buttons, links, selected nodes, focus rings, the active step of the configurator. Never decorative.
- **Deep Ink (`ink`, #0B1D33):** headings and primary text; a navy-black that reads softer than pure black.
- **Slate (`muted`, `subtle`):** secondary text, captions, units next to measured values.
- **Cool canvas (`canvas` #F8FAFD → `surface` #FFFFFF → `surface-sunken` #EEF2F7):** depth comes from these steps, not from shadows.
- **Hairlines (`border`, `border-strong`):** 1px edges define every container.
- **Configuration states:** the engine's four outcomes each have a colour and a subtle wash — `valid` (green), `warning` (amber, valid with warnings), `invalid` (red), `incomplete` (slate). They are used only for these states, always paired with a label and an icon, never colour alone.
- **AI proposal (`ai`, #7F71E6):** a softer violet that marks what eve proposed and is not yet approved. Approved content loses it.

## Typography

**Geist** for all interface text, weights 400 and 500 only (bold is never needed; hierarchy comes from size and tracking). Display and headlines tighten tracking as they grow. **Geist Mono** with tabular figures for: dimensions and units, product and rule codes, quantities, prices and totals, version hashes, API keys, IDs. Labels in `mono-label` (11px, slightly tracked, uppercase allowed) for metadata such as `V3 · PUBLISHED`. Both families are open-source (SIL OFL) and load via `next/font`.

## Layout

4px base grid. App shell: fixed left sidebar (248px) on `canvas`, content on `surface` up to 1280px. Forms use a two-column layout on desktop. The configurator (board G27) puts its steps in a row across the top, the product drawn large on the left and the step's choices on the right (6 to 4), and the price in a bar at the bottom, its lines a click away in a drawer that comes up from the bottom; on a phone the drawing, then the choices, over the same bar. The React Flow editor takes the full content area with a properties panel on the right (360px) that becomes a bottom sheet on phone. Section gaps 48–64px on marketing pages, 24–32px inside the app.

## Elevation & Depth

No decorative shadows. Layers are separated by surface tint and 1px borders. The only shadows: popovers and dialogs (a single soft shadow, ink at 8% opacity, 0 8px 24px) and the dragged node in the flow editor. Focus is a 2px `primary` ring with 2px offset.

## Shapes

Small radii for an engineered feel: 4px for buttons and inputs, 6px for flow nodes and menus, 8px for cards, 12px for dialogs and sheets. Badges and status pills are fully rounded. Edges in the flow editor are smooth-step lines, 1.5px.

## Components

All components are shadcn/ui primitives on Base UI, tuned only through these tokens and `cva` variants (dev-flow golden rule 3).

- **Buttons:** primary (indigo fill), secondary (white with strong hairline), ghost, launcher (a search or ⌘K drawn as a field, and the top bar's icon buttons such as notifications: the input's hairline, sunken fill on hover, never the ink), destructive (red text, red fill only inside confirmation dialogs). Height 34px in the app and on the public pages (as the A boards draw them), 40px in the website widget.
- **Not built yet:** a control or section that isn't there yet stays in its place but reads as off: faded like a disabled control, no hover fill, and «In arrivo» on hover (its title, or the rail's tooltip).
- **Inputs:** 32px, hairline border, indigo focus ring. Measured inputs show the unit as a muted suffix and the allowed range as helper text in mono (`600–2400 mm`).
- **Steps of a guided flow (`Stepper variant="rail"`):** one row per step down the side, or, with `orientation="horizontal"` (board G27), equal steps across the top, 4px apart: the circle, the name and under it the choice, cut at the end of its line. A step to put right has a red circle with a mark, on a phone a red bar. A step gone past is checked, its proposed values counting as the choice; one that misses something required keeps its number, circle and words in the warning's colour (`incomplete`, «manca Profilo»). Until the step's required choices are made the way on and the steps after it are closed, and the words beside the button say what is missing; the way back is always open.
- **Priced options (`RadioGroup variant="option-rows"`, board G27):** the cards one under the other, 10px apart, the price difference at the row's end. An option that makes other choices give way says which in the warning colour, 12px, with its mark.
- **A measure (`Input` with `Slider`, board G27):** the field for the exact number, under it the slider over the range the other choices leave (28px tall, 4px track, 18px thumb), then the range in words, 6px apart. Both hold the same value; past its limit the thumb stays at the end. A count (how many pieces) has the field alone. The range stops where going on would leave another choice empty, a proposed one included (780 mm on a two-sash window); past it the field keeps the number, says the limit and why, and the way on is closed.
- **What a choice would change (`DescriptionList variant="changes"`, board G27):** a bordered card, one row per value over a hairline, 12px by 14px: the name in ink at the label's weight, then the value before in the quiet colour, a 14px chevron and the value after, 13px.
- **Colour choices (`RadioGroup variant="swatches"` with `Swatch`, board G27):** when a model's options carry a sample, cards two across, 10px apart: a 36px square of the colour on the strong hairline, then the RAL code, its name and the price difference. Plain colours and wood finishes under their own small heading; wood keeps its name, without a code. A colour still to say has a dashed square. Under them, one line says the screen is indicative.
- **Option choice:** radio cards and selects. An option an earlier choice rules out is not shown, and a question left with one answer is not asked (its value stays in the step's summary). What only a measure or a later choice rules out stays, with what it would change; with no way to it, disabled with a "why" from the engine's explanation.
- **Status badge:** pill with icon and label for valid, valid with warnings, invalid, incomplete; mono-label text.
- **Price summary:** list of lines (label in body, value in mono right-aligned), subtotal rules as hairlines, total in `mono-price`.
- **Flow node (React Flow):** white card with strong hairline; a type chip (Module, Attribute, Rule, Constraint, Formula) with its Hugeicon; selected = indigo border; engine error = red border plus count badge.
- **Two versions on the map (`FlowNode change`, `FlowNodeRow change`, `FlowLegend` items with `change`, board D40):** an added element has a green edge, a modified one amber, a removed one red, dashed and struck out, each on a light wash (45% of the state's soft colour) and always with the word in a Badge; a changed row says `before → after`. Lines only one version has are green, or red and dashed.
- **A configuration on the map (`FlowNode state`, `FlowLegend` items with `tone`, board D42):** a Rule that fired has a green edge and indigo lines, a Constraint that holds is green, one that takes values away is amber, a broken one red; the word is always in a Badge. What did not fire fades: its content at 45%, the card stays opaque so that no line shows through. What fired or holds leads to the result node.
- **The panel beside the map (`FlowPanel`):** 360px, foldable (Luca, 2026-12-22). Choosing a node opens it on that node; clearing the choice closes it if the choice had opened it. Folded, only its button stays, over the map's top right corner, and the map takes the room; when it opens, what is chosen slides into sight. It starts open in every view.
- **A large model on the map (`FlowEdgeItem route`, `lanes.ts`):** past 24 links the columns change: modules and formulas in the middle, Rules on the left, Constraints on the right. Every link stays drawn (Luca, 2026-12-22) and runs level out of its row, along a lane in the gutter and level into the other end; it never passes behind a node, and all the links of an attribute share one lane, 10px from the next. What a Rule changes runs dashed in a lane of its own, 7px under what it reads. Pointing at a node or a row, or reaching it with the keyboard, draws its links in ink, each with its word, while the others step back; choosing it turns them indigo, words too. The word stands beside the Rule or the Constraint: what it reads over the line, what it does under it. Without pointing at anything, a short word (`FlowEdgeItem cue`) is always beside the card, once per side and not once per line (Luca's Mac, 2026-12-22): «se» over and «allora» under the line on a Rule's right, «limita» on a Constraint's left, and in Structure «contiene», «fornisce» and «richiede» on the right of the product and of the modules. 12px, muted ink, no pill, 8px from the card, in the 48px (Structure: 64px) the lanes leave free; it gives way to the full word when that shows, and goes with the lines that step back. In the simulation the result stands on its own, without lines.
- **The frame of the model's views (`ModelFrame`, Luca, 2026-12-22; boards D3, D37–D42):** every view shares one frame, whatever each board draws. The bar is 56px: first the four stages of the work, always in that order and at the same point: Build, Try (the simulation), Check (the dependencies, which open on the problems when there are some), Publish (the comparison with the published version, with the draft's way to publication). In Build a second switch beside it holds the ways to build: Graph, List, Rules, Structure. Then the draft's badge; at the right end what changes how the view shows things (Graph / List in the comparison, Graph / Step by step in the simulation, All / Problems only, the versions compared), a hairline, and what the view does, the main action last. In the editor that is undo, redo and discard (icons alone), then what the draft waits for: send for review, approve or send back, publish. The model has no other home: the product's page has no Editor tab (Luca, 2026-12-22). On a phone the three icons stand beside the badges. Under it a 260px column on the left where a view has one, the map or the lists, the 360px foldable panel on the right; at the foot a 34px line in mono with how things stand. The page's name is in the trail only. On a phone the bar keeps the stages alone (`SegmentedControl size="snug"`: 26px, 3px beside each name, the bar's own margin 8px), the ways to build in a line under it, over the view's list.
- **Ways back (Luca, 2026-12-22):** in the app bar's trail every step but the last is a link to its page (`FramePage crumb` with `href`; under the pointer it takes the link colour). The Graph and List of Build change the view in the same page (`?view=list`), and the simulation goes from step by step to the graph and back with the same choices. The open tab of a product is in the address, so the browser's Back finds it.
- **What depends on what (`FlowEdgeItem label`, board D38):** each attribute is a node of its own, 188px wide; Rules and Constraints 236px. What is read stands on the left, what only follows from a Rule on the right. Rules in conflict have an amber edge and amber lines to the attribute they disagree on, a cycle red ones, a Rule that nothing has fired fades. A chosen element's lines carry their word, up to eight at a time.
- **One question for Rules and Constraints (Luca, 2026-12-22):** «Cosa vuoi fare?» opens with four option cards (`Label variant="option"`), two across, one under the other on a phone, each with the icon of what it makes: propose a value or hide a question make a Rule, oblige or forbid make a Constraint. The fields under them follow the answer. What is forbidden is saved as what must hold. A Rule is offered to propose or hide only; one that already requires or excludes keeps those too.
- **A draft is born with its first change (Luca's Mac, 2026-12-22):** after a publication the bar says what is published («v5 pubblicata», success Badge, «nessuna modifica»), and no page names a draft: not the editor's views, the product's overview, its versions or the versions to compare. The first change puts the draft's amber Badge there; taking every change back takes it away.
- **A pack's update in words (board D46):** a change names the field and its values as the editor does (`fieldWords`): «Larghezza · massimo», «Importo 55,00 → 60,00», for a choice the options that come, go or change name. Never a field's name in the code, nor JSON. Once the open draft is that update, the page and the product's notice say so and lead to its review.
- **Names, not codes (Luca, 2026-12-22):** a Rule, a Constraint or a formula is called by its name; one without a name by its code in words (`r_alluminio_colori` is «Alluminio colori»). The line over a Rule's or a Constraint's title holds its name, since the title is its sentence; for the others only the kind, since the title is the name. The code stays in the details: a row of the panel, the second line of the list. A refusal says what to do, in the page's language.
- **What ties the modules (`FlowPill`, board D39):** the product, its modules (220px cards with how many attributes and whether optional) down the middle, on the right what they pass to one another as pills, 200 by 36px, round ends, success colour on its soft wash. Capability keeps the glossary's meaning (a platform function of a tenant), so a pill is an attribute: its module provides it (solid line), a module whose Rules or Constraints read it requires it (dashed). One that something reads and no module has is red, with its module and lines. On a phone modules and shared attributes are lists of cards.
- **A formula as text (`Textarea variant="ink"`, boards D7 and D34):** the expression is written on the page's ink, mono caption on lines of 1.6, four rows, no edge until it is wrong (then the destructive one); on a phone the text is the body's, so the browser does not zoom in. Under it, one line: what is wrong and what could stand there instead (outline buttons that put it in), or the calculation read out in the model's names. «Inserisci» opens a Popover with a Command: attributes, formulas, data tables, functions (D34's list, searched). Then the unit, the engine's verdict (soft Alert), the values to try it with and the result.
- **A Rule as a map (`FlowJoint`, `flowDrag`, board D37):** what a condition reads on the left (190px, with its test value), a row for each condition (210px, true / false / waiting as a Badge, green edge when true), then the joints AND, OR, NOT (`FlowJoint`: 56 by 30px pill, mono small capitals; ink, green when what comes out of it is true, red when a part of it is wrong), and on the right what the Rule does, with a faded «Otherwise: no effect» under it. Indigo lines carry a true answer. It opens with values the engine found to set the Rule off; «Test values» changes them. A Constraint is built the same way (`/constraints/…`): its effect node (amber lock) says what it blocks or warns of and whether it holds, and a joint «SE» takes two words on its lines, «quando» and «deve valere»; it opens with values that bring its case about. A condition the fields can't show is edited as text and joins the map with «Applica». The left column has the list of the kind that is open (Rules or Constraints), then the pieces, then the other list: dragged onto a node (`flowDrag` on the Button, `onDropItem` on the map) or clicked, they join what is chosen; a group is always made round something, so none is ever empty. The panel has the chosen part's fields, the Rule written out and the engine's verdict. Nothing is in the draft until «Save to draft»; what is not saved yet stays while the person looks at other views. On a phone the same tree is indented cards, each opening its fields in a drawer.
- **The technical drawing (`DrawingSheet`, F3.8, boards D20 and G2):** the shapes the engine works out from the product's own drawing schema, in millimetres and in scale, filling the room there is. An outline in the ink 1.5px, `solid` filled with the ink, `muted` 1px in the subtle ink, `dashed` the same 4-3, `accent` filled with indigo. The quotes are outside, in indigo between two ticks, the short ones nearest the drawing; a label sits in its shape when it fits, over it when it does not. The shape chosen in the schema goes to 3px indigo. Caption and note in the 10px mono under it.
- **Lines drawn by hand (`Flow onLink`, F3.7.3, board D3):** where the draft can be changed, a 12px indigo dot shows at the right end of a card or of an attribute's row under the pointer; a line drawn from it can be let go anywhere on another card or row, which takes the indigo ring meanwhile. A form then asks only what the line does not say: the condition (to a Rule or a Constraint, whose two sides are chosen above it), the action (from a Rule to an attribute), or a new Rule or Constraint with both ends filled in (between two attributes); a yes/no drawn to a module turns it on at once. Two elements that cannot be joined say so over the map. The same link is made without drawing with «Collega» in the panel.
- **The engine's verdict in every view (`EngineVerdict`, F3.2.3, board D25):** first in the line at the bottom of the editor, the Rules and the structure (under the ways to build on a phone), the same words everywhere: «● Nessun problema» green, or the count of errors (red) and warnings (amber) as a link that opens the list; a finding opens its element. In the builder it counts what is written, saved or not. A form for an attribute, a Rule or a Constraint says over its button what the engine would find were it saved as it stands (`Consequences`), and nothing when there is nothing new.
- **The model's map (`Flow`, `FlowNode`, `FlowNodeRow`, `FlowLegend`, board D3):** nodes 252px wide in columns, modules first, then formulas, rules and constraints; a row per attribute, and lines leave from the row they concern. A solid line is what an element reads, a dashed one what a rule changes. Every line has an arrow, unless it steps back, and a word in a small mono pill, drawn over all the lines, the same on every map: «se» into a Rule, «allora» with what it does out of it, «limita» between a Constraint and its attribute (the arrow at the attribute), «calcola» into a formula, «attiva» to a module (Luca, 2026-12-22). Over each column stands its name (`Flow titles`): mono small capitals, 40px over the first node. A part of the model («Solo collegati», only the changes of a comparison) reads from left to right (`acrossGraph`): what is read, the Rule or the Constraint in the middle, what it changes or limits; an attribute that is both stands on both sides. The kind's colour is on its icon and small capitals only: module ink, rule indigo, constraint amber, formula green. Choosing an element turns its lines indigo and steps the rest back to 45%; an error's lines are red, a warning's node has an amber border. A map that stays readable (70% or more) opens whole, a larger one opens at 80% on its top left corner. A map with names over its columns opens with all of them in sight, down to 50%; when all of it is in sight, choosing something from a list does not move it. Zoom bottom left, the whole map small (React Flow's own 200×150) bottom right, put away and brought back by the last button of the zoom, legend top left. The chosen element is indigo on the small map too. On a phone the elements are a list of `Item variant="card" size="entry"`, one kind per tab: id in mono, title, one detail line, the engine's verdict as a Badge.
- **Knowledge graph (ui-agent Knowledge Graph, Obsidian style):** force-directed graph on a dotted canvas, search on top, legend bottom left, zoom buttons bottom right. Wiki page = graphite dot sized by links; source = blue square; tag = violet diamond; model element (Module, Rule, Constraint) = graphite ring; page not written yet = dashed circle. Choosing a node turns it and its links indigo and fades the rest; search lights matches the same way. Changed source = amber ring, element without a source = red ring. Labels in 12px body with a white halo. Each wiki page shows its local graph (one link away) beside the text, and `[[wikilinks]]` in the text are underlined, dashed when the page does not exist yet. Use it to explore knowledge; use React Flow nodes only where people edit structure.
- **AI proposal:** violet wash and border around anything eve proposed, with the source chip (document + page, or interview turn) and accept, edit, reject actions.
- **Version chip:** mono label `v12 · a3f9c1`, coloured by lifecycle state (draft, in review, published, deprecated).
- **Tables:** dense rows (36px), hairline separators, mono for numeric columns, sticky header. A row whose first cell links to a page is `TableRow linked`: the whole row opens it, and the row's own actions stay theirs.
- **Overlays on phone (below 768px):** a `Dialog` becomes a `Drawer` that slides up from the bottom (handle on top, actions full width at the bottom, safe-area padding). An `AlertDialog` (confirm, destructive or irreversible: delete, publish, discard, suspend) stays a centered dialog on every size. A `Sheet` or side panel (eve, properties, explanation) becomes a full-height drawer. One responsive wrapper picks the primitive; screens never choose by hand.
- **The phone's bottom bar (`Button size="bar"`):** 46px buttons sharing its width; an icon beside them is a 46px square (`size="icon-bar"`). A sent quote (board G4 Sp) puts there its answer, Rifiutato and Accettato, with the PDF as that icon (Luca, 2026-12-22).
- **Price panel (`DrawerContent padding="panel"`, board G27):** a short panel of figures and its actions, up from the bottom. On a computer a 560px column: a 17px medium title centred, parts 16px apart, 46px actions stacked. On a phone flush, 16px at the sides: the title at the start with a cross to close at the end, the actions under a rule. Each line of the price says how it was worked out ("Lamelle orientabili · 18 pz").
- **Record sheet (`SheetContent layout="record"`, board C29):** one record opened beside its list: a 460px panel with square edges, a 71px header bar ruled underneath with the close button in it, a body padded 20px above and 24px elsewhere, its facts 16px apart; no edge of its own over the dimmed page. On a phone it rises from the bottom with the same bar under the grip, its parts 14px apart, nearly the full height (51px of the page left above).
- **A register entry on a phone (`Item variant="card" size="entry"`, board C7):** a card per entry, 12px above and below and 14px at the sides, its title over a 12px detail line, the origin badge at the end.
- **A change in a register (`CodeBlock variant="muted" tone="text"`, board C29):** the change written out on the page's surface, an added line's text in the success colour and a removed one's in the destructive, no fill; the sign (`+`, `−`, `~`) is part of the line. A card's corner (10px) and lines 20px apart.
- **A select of codes (`NativeSelect mono`, board D26):** the choices in the monospace face when they are codes or hashes (`v3 · 77c1e0a`).
- **A diff between two versions (`CodeBlock tone="text"`, lines `heading`, `added`, `removed`, `changed`, board D26):** the elements grouped under a muted heading line (Module, Regole, Listino), each change indented under it with its sign: added in the success colour, removed in the destructive, changed in the warning colour.
- **A code under a row (`ItemDescription size="code"`, board D11 phone):** a version's hash and date under its badge, caption size in the monospace face.
- **A document picked for upload (`Item size="file"`, `ItemTitle size="code"`, board F2):** a row 16px above and below with a hairline under it, the icon on the name's line 10px before it, the name in the monospace face at the label's size over its type, pages and size in caption, the state at the end.

- **Clickable rows between hairlines (`Item` sizes `line`, `link`, `issue`, `version`, `task`):** the hairline is drawn, not a border. A row that is a link or a button takes 12px back at each side, so the pointer's fill has room round its icon and words, which stay in line with the card's title; the hairline stays as long as the words' column, and the list hides the hairlines the fill touches. A size with no side padding goes in `RULE` (checked by `packages/ui/test/item-rows.test.ts`).
- **Archive or delete a configurator (board D47):** the card's ⋯ (`ghost` `icon`, `icon-sm` on a phone) opens an `AlertDialog size="form"`: the archive box as its media (brand tint), or the bin in the destructive tint for an empty line, which is deleted for good; «Cosa contiene» as `Item size="line"` rows with their detail in caption at the end (computer only); the widget's warning as `Alert variant="warning" appearance="soft-tone" inset`; the destructive filled action. «Archiviati» (D43 Ar) lists the archived lines as D43's card header with «Ripristina».
- **Home (board C1):** the greeting as the page title with the organization in its description and «Nuovo preventivo»; four figure cards (`Stat size="card"`); under them two `Card size="board"` side by side, as tall as each other, 9 to 13: «Da fare» as `Item size="task"` rows (icon, title, caption detail, chevron; 26px above, 12px the first, 13px below; 12px at the sides out of the card's padding, so the pointer's fill has room and the text stays under the title; a hairline only between two rows) and «Ultimi preventivi», the four newest in a table with «Tutti» as the card's action. On a phone: two figures (quotes, requests) and the to-do titles alone.
- **System page (board Z1, then Z2, Z5–Z8):** brand bar on top, footer below; on the left an eyebrow with the code, the title in `headline-system` (`headline-system-sm` on a phone), the words in `lead-system`, the app's main pages as `Item size="link"` rows (hairlines above each and under the last) and the actions; on the right a `Stage` (canvas under a 16px dot grid, hairline edge, 16px corners) holding a raised card with the icon and the code in `figure-system`. On a phone: brand, words centred, one full-width button at the foot.

- **Public page (boards A1–A3, A6–A10, `SiteSection`, `SiteHeading`, `SiteLead`):** a 68px bar (60px on a phone, its pages in a full-screen `Sheet` of `section-row` links), then sections in white and `canvas` in turn, 80px above and below and 64px at the sides (40px and 20px on a phone), content up to 1312px, parts 28px apart; the footer on `canvas` over a hairline. Page title in `headline-site`, a section's in `section-site` with an optional indigo mono eyebrow, words in `lead-site` (16px on a phone).
- **What a public page shows (`Card` sizes `feature` and `sample`, variant `ink`):** a feature is an icon, a 16px title and 14px words, 22px round them, 10px apart. A sample of the product is a card lifted 12px off the page (`shadow-lift`), 16px round it, built from the same primitives as the product, inert and hidden from screen readers, with the prices the engine gives and the words «prezzi di esempio». The closing call is the ink card, 48px round it (28px by 20px on a phone). A form (`form`) has 28px round it (20px on a phone); the cookie notice (`notice`) floats 24px from the corner on `shadow-notice`, and on a phone lies across the foot of the screen.
- **Steps in a row (`NumberedSteps variant="ruled"`):** a 2px indigo rule over each step, 14px under it the number in mono, then the title and its line, 8px apart.

- **A passage eve read (`Card variant="passage"`, board F3):** beside her proposals, the words of the document one comes from: on the page's surface, no edge, 14px round it, caption type 1.7 apart in the quiet ink; what eve quoted is a `mark` on `ai-border`, in the ink.
- **An organization's brand (board C38):** `BrandScope` sets the kit's own tokens again (primary, brand, ring, chart-1, font, radius) for what it holds, so the primitives inside wear the organization's colour, typeface and corners with nothing of their own; the brand is a look, never data the engine reads. `ColorInput` is a colour as `#RRGGBB`: the swatch (it opens the system's picker), the code in mono, the chevron. `BrandPreviewApp` and `BrandPreviewMail` draw the app and an email small, lines as bars. A logo (`Logo`, the picture whole, never cropped; `size="wordmark"` 16px tall in a line) sits in `ItemMedia variant="logo"` (96×48, canvas fill, hairline) or `"logo-inverted"` (the ink fill), or in `"tile"` (72px square on the muted fill, the organization's settings, board C9), and what a card is about in `"icon-lg"` (44px, the selection's fill, board C20) with the card's `state="chosen"` when it is the one in use, the square mark in `"mark"` (32px, the brand's fill), centred on their row. A fact to know that is not a state is `Alert variant="neutral"` (the soft ink on the sunken fill); one about eve is `variant="ai"` (`ai-ink` on `ai-subtle`, board P24). A card of switches is `Field variant="switch"`: name over note, the switch at the end, no rule between rows. The app frame wears the brand everywhere (its icon in the organization's mark) except on the brand's own editor, which keeps the platform's look so a brand never hides the controls that change it; the brand's typefaces are self-hosted (`lib/brand-fonts`) and load only when worn.

## Do's and Don'ts

- **Do** set every number a user compares or copies in Geist Mono with tabular figures.
- **Do** keep indigo for actions and selection only; one primary button per view.
- **Do** pair every state colour with an icon and a word.
- **Do** show why an option is unavailable instead of hiding it.
- **Do** open dialogs as bottom drawers on phone; keep alert dialogs centered.
- **Don't** add shadows, gradients or decorative colour to app surfaces.
- **Don't** use weights above 500.
- **Don't** introduce a second accent colour; the violet `ai` token is reserved for unapproved AI proposals.
- **Don't** hand-roll a component that shadcn/ui ships; add a variant instead.
