<!-- BEGIN:design-system-lint -->
# Design-system lint

After making changes, run the lint and fix what it reports. `@shadcn/lint` names the token or
variant to use instead — a raw colour points at a declared theme colour, `rounded-full` on a
`<Button>` points at its variants. Follow the message rather than silencing it. A class that keeps
needing an exception is a token or a variant DESIGN.md is missing: raise it instead.

No cap. `npm run lint` fails on any error in the tree and on any warning in a file this branch changes (`scripts/lint-changed.mjs`): a file you touch, you leave clean. `npm run lint:debt` counts the warnings left elsewhere; the number only goes down, and a pull request says where it stands.

Do not edit the vendored primitives to silence a finding there.
<!-- END:design-system-lint -->

<!-- BEGIN:primitives-first -->
# UI: only the primitives (golden rule 3, «the primitive renders the design»)

Every piece of UI is a primitive from `components/ui/`: list that directory and read
design-md-to-app's `references/primitives-first.md` (pattern → primitive) before writing any component. No
hand-written `<button>`, `<label>`, `<input>`, `<a>`, `<hr>`, `<img>`, `<details>`, no hand-written ARIA role
(tab, radio, menu…), and no `div`/`span` whose classes redraw a Card, Badge, Alert or Separator. When a board
(or a screen already approved) looks different from the primitive, **tune the primitive** — its `cva`
variants and the DESIGN.md tokens it reads, a new variant in DESIGN.md first — until it matches pixel by pixel
(converting an existing screen: screenshot before and after, pixel diff at zero). Never accept the drift,
never rebuild the look with classes at the call site; the board changes only when the user changes the
design. **When no primitive can render it without a fork, stop and ask the user**; never write the element
by hand, never `eslint-disable`. Allowed raw: an element passed as a primitive's `render` (or
under `asChild`), an `<a>` styled by `buttonVariants` (download, `tel:`, `mailto:`), a hidden or file input,
an sr-only table, an exception recorded in the preset's `designExceptions` with its reason.

A write-time guard enforces it (`.claude/settings.json` → `scripts/guard/primitives-guard.mjs`): a Write or
Edit that adds hand-made UI is refused with the primitive to use, and an agent cannot finish with hand-made UI
added through the shell. That guard is a Claude Code hook: on another runtime (Codex, Cursor, Gemini) nothing
runs it, and the rule is followed by hand. The lint rule `design/no-handmade-ui` checks the whole tree. A green lint or a
screenshot that matches the board is not proof of conformity: a hand-made button identical to the board
passes both.
<!-- END:primitives-first -->

<!-- BEGIN:registry-intake -->
## Third-party registries

Items from a shadcn-format registry other than shadcn's own (`@ns/item`, a registry URL) are not
installed with `shadcn add` directly — a hook refuses it. (That hook is a Claude Code hook: on another
runtime nothing runs it, and these steps are followed by hand; `registry_intake.py check` and the
`set-phase` gate still catch what lands.) They go through registry intake:

1. `registry_intake.py review . @ns/item` — read-only report of files, npm deps, env vars and findings
2. **Stop and ask the user**, always, even for a clean review or when in a hurry: a new registry needs
   their yes before `registry_intake.py allow . @ns <url> --reason "..." --by <them>`, and the item needs
   their yes before `registry_intake.py approve . @ns/item --by <them>`. `--by` is the person who said
   yes, never the agent or the OS login. The hook asks them to confirm both commands.
3. `registry_intake.py install . @ns/item` — installs the snapshot, never the live URL

Blocking findings are fixed, ported by hand, or accepted one by one with a written reason. Imported
code has to pass the capped design lint; raising `--max-warnings` fails `registry_intake.py check`.

## Third-party agent skills

A skill is instructions this agent obeys, so the same hook refuses `npx skills add`, `skills update`
and `gh skill install`: read one with `registry_intake.py skill-review . <name|url>`, show the
report, and let the **user** run the install. `registry_intake.py skill-approve . <name> --by <them>`
then records who reviewed it and the sha256 of the text that landed, and `check` reports it if that
text later changes.
<!-- END:registry-intake -->

# Roadmap: aggiornata in una PR unica

Le PR di funzionalità non toccano `roadmap/`. La roadmap si aggiorna in una PR unica che raccoglie i lavori appena
uniti, dopo ogni gruppo di merge e almeno una volta al giorno: segna i task in `roadmap/status.py` (e
`roadmap_data.py` se il lavoro non ha ancora un task), rigenera `roadmap.md` e `roadmap.html` e ripubblica
l'artefatto **Roadmap CPQ**. I passi e lo slug sono in `roadmap/README.md`. Gli altri lavori passano le righe da
segnare a chi tiene la roadmap. Richiesta di Luca, 2026-12-20; PR unica, 2026-12-22 (più lavori in parallelo si
scontravano sui file della roadmap).

Lo stesso vale per il **Flusso dell'applicazione CPQ** (`roadmap/flow.html`): prende lo stato dagli stessi task,
si rigenera con `render_html.py` e si ripubblica insieme alla roadmap, nella stessa PR unica. Un ingresso, un'uscita
o un passo nuovo va in `roadmap/flow_data.py`. Richiesta di Luca, 2026-12-20.
