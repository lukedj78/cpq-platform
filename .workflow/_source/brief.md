# Master prompt v2 — AI-native configuration platform (CPQ)

> Revised version of the original master prompt, after an adversarial review.
> Input for the dev-flow pipeline: `dev-flow` → inventory → `prd-from-idea` (this file is the brief) → `prd-to-tasks` → … 
> Language of this brief: Italian for the product, English for everything that becomes code.
> Version: 2.1 — 2026-12-19 (roadmap completa)

---

## 0. Come usare questo prompt

Questo non è un ordine di costruire tutto. È il brief da cui `prd-from-idea` ricava `PROJECT.md` e `PRD.md`.

- Il lavoro segue **dev-flow** in ogni fase: stato in `.workflow/meta.json`, nessuna fase saltata, nessun gate aggirato.
- Ogni skill dev-flow resta proprietaria dei suoi file. Questo prompt non sostituisce le skill: dice **cosa** costruire e **in che ordine**, le skill dicono **come**.
- Dove questo prompt e una skill dev-flow sono in conflitto, vince la skill, e il conflitto si registra come ADR.
- Le sezioni marcate **[DECISIONE APERTA]** non vanno derivate: si chiedono all'utente al momento indicato.
- Le sezioni marcate **[DA INTERVISTA]** sono le domande 1–5 di `prd-from-idea`: questo brief descrive la soluzione, non il problema, quindi vanno chieste comunque.

---

## 1. Missione, in una frase

Una piattaforma che trasforma la conoscenza tecnica e commerciale di un'azienda in un **modello di prodotto eseguibile e versionato**, e lo rende utilizzabile da persone (web), software (API e SDK) e agenti (MCP), con un **motore deterministico** al centro e l'AI come assistente alla modellazione, mai come decisore.

Non è un configuratore web per un settore. La visione completa è pianificata tutta (§4); il primo rilascio è il motore solido più le tre fette che dimostrano il valore.

---

## 2. Principi non negoziabili

Restano tutti quelli dell'originale, riordinati. Sono criteri di review: `spec-review` li verifica su ogni diff.

1. **Motore indipendente**: il pacchetto `engine` non importa Next.js, React, librerie AI, ORM o driver di database. Un test di build lo verifica.
2. **Determinismo**: stessi input + stessa versione del modello = stesso output, bit per bit. Nessun `Date.now()`, `Math.random()` o ordinamento instabile nel motore. Test di determinismo obbligatori.
3. **Nessun codice arbitrario nei modelli**: niente `eval`, `new Function`, template eseguibili. Le espressioni sono un AST tipizzato interpretato.
4. **AI assistiva**: l'AI propone bozze; la pubblicazione richiede validazione deterministica e approvazione umana. L'AI non inventa regole mancanti: chiede.
5. **Provenienza**: ogni attributo, regola o prezzo proposto dall'AI porta la sua fonte (documento + pagina + passaggio, o intervista + turno).
6. **Versioni immutabili**: un modello pubblicato non cambia mai. Configurazioni e preventivi puntano alla versione esatta di modello e listino.
7. **Multi-tenancy reale**: isolamento verificato lato server e coperto da test cross-tenant. Mai affidato al frontend.
8. **API, SDK e MCP passano dallo stesso livello applicativo**: nessun canale bypassa permessi, governance o audit.
9. **TypeScript strict, niente `any`**.
10. **Nessuna complessità prematura**: un pacchetto, un'app, un agente o un ruolo esiste solo quando una storia del PRD lo richiede.
11. **Niente simulazioni**: una funzionalità è fatta quando è verificata sul prodotto reale (`app-verification`), non quando esiste la schermata.

Più le **golden rules di dev-flow**, che l'originale non citava:

12. Codice in inglese (identificatori, colonne, campi API, commenti).
13. i18n dal primo giorno con next-intl, locali minimi `en` + `it`, nessuna stringa hardcoded.
14. UI composta solo dai primitivi della libreria scelta (shadcn su Base UI), modificati solo tramite token di DESIGN.md e varianti `cva`.

---

## 3. Problema, utenti, successo — [DA INTERVISTA]

L'originale non risponde a queste domande. `prd-from-idea` le pone una alla volta, prima di qualunque domanda tecnica:

1. Chi è il primo cliente, in concreto (settore, dimensione, chi usa lo strumento ogni giorno)?
2. Che problema ha oggi, con le sue parole?
3. Come lo risolve oggi (Excel, configuratore fatto in casa, CPQ commerciale come Tacton, Configit, Salesforce Revenue Cloud, Epicor CPQ)?
4. Qual è il cuneo, in una frase: cosa facciamo meglio dello status quo? (Ipotesi da verificare: "da documenti e interviste a un modello di configurazione validato in giorni invece che mesi".)
5. Come si misura il successo a 6 mesi?

**Deciso:** porta d'ingresso `founder-intelligence`. Il primo controllo di mercato è fatto; i concorrenti diretti (Mercura, Hive CPQ, Sailsrep, Elfsquad) offrono già bozze AI con approvazione, quindi il posizionamento va scelto con le interviste.

---

## 4. Ambito: roadmap completa in tre release

Il prodotto è tutto quello descritto nell'originale: nessuna funzionalità viene cancellata. La roadmap copre **tutte le 8 fasi** (0–7) e ogni feature porta una release:

- **R1 — primo rilascio**: la parte che rende il prodotto usabile e vendibile dall'inizio alla fine. Corrisponde alle tre fette verticali qui sotto e copre i 15 passi del caso d'uso originale.
- **R2 — piattaforma completa**: gli agenti rimanenti, BOM, costi e tempi, tutti i ruoli e gli studi, runtime npm, configuratore embeddable, eventi e plugin.
- **R3 — enterprise**: metering, billing, connettori ERP/CRM/PIM, governance avanzata, SSO, deployment dedicati e self-hosted, hardening.

La roadmap dettagliata, con 66 feature e 246 task, sta in `roadmap/roadmap.md` (generata da `roadmap/roadmap_data.py`) e viene caricata su GitHub (vedi §9). Le fasi non sono sequenziali in senso stretto: dentro R1 si lavora per fette, che attraversano più fasi.

### Fetta A — Modella, configura, quota (senza AI) — R1

1. Un owner crea un'organizzazione e invita un modeler e un commerciale.
2. Il modeler crea il modello della **porta industriale** (attributi, opzioni, regole, vincoli, formule, listino).
3. Il motore valida il modello: riferimenti, conflitti, cicli, regole irraggiungibili.
4. Il modeler scrive casi di test e li esegue (Test Studio).
5. Il modeler pubblica dopo approvazione: nasce una versione immutabile.
6. Il commerciale configura: il motore mostra a ogni passo i valori ancora ammessi e spiega perché gli altri non lo sono.
7. Il motore valida (non valida / incompleta / valida / valida con avvisi) e calcola il prezzo con il dettaglio di ogni riga.
8. Si genera un preventivo PDF riproducibile dalla versione salvata.

Lo stesso motore deve funzionare su un **secondo prodotto di un settore diverso** **[DECISIONE APERTA: quale]**, senza modifiche al codice.

### Fetta B — Il cliente racconta, eve modella — R1

1. Il cliente racconta il prodotto a **eve** in un'intervista guidata (Discovery Agent), oppure carica schede tecniche e listini (PDF, Excel), o entrambe le cose.
2. L'agente di modellazione estrae attributi, opzioni, regole e prezzi con provenienza, e una lista di domande sulle ambiguità.
3. Il risultato è una **bozza**, mai una versione pubblicata.
4. Il motore la valida in modo deterministico; l'agente di test genera casi di test.
5. Il modeler rivede la diff (cosa propone l'AI, da dove, con quale fiducia), corregge, approva, pubblica.
6. Da quel momento il modello si modifica **in due modi equivalenti**: chiedendo a eve ("aggiungi il modulo motorizzazione", "togli questa regola") oppure dall'editor visuale low-code. Entrambi usano gli stessi comandi, scrivono nella stessa bozza e passano dalla stessa approvazione.

### Configurabilità massima — principio trasversale

Tutto ciò che definisce un prodotto si aggiunge, modifica e toglie **senza scrivere codice e senza rilasci della piattaforma**: Module, attributi, opzioni, Rule, Constraint, formule, listini, e per ogni organizzazione le Capability attive. Un unico livello di **comandi di modifica** tipizzati (F1.8) è l'unica porta d'ingresso per la UI, per eve e per gli strumenti MCP: nessun canale modifica il modello per un'altra strada. L'editor visuale usa **React Flow** (default di dev-flow per i grafi su cui si agisce): moduli, attributi, regole e vincoli come nodi, dipendenze come archi, errori del motore sui nodi.

### Glossario (deciso con l'utente il 19 dicembre 2026)

| Termine | Definizione | Esempio |
| --- | --- | --- |
| **Constraint** (vincolo) | Condizione che deve valere sempre su una configurazione. Hard (blocca) o soft (avviso). Non fa nulla: dice se la configurazione è ammessa | larghezza ≤ 8000 mm; acciaio inox incompatibile con finitura X |
| **Rule** (regola) | "Se X allora Y": quando la condizione è vera, cambia la configurazione (richiede, esclude, imposta un default, nasconde). Ha una priorità | se larghezza > 5000 allora richiedi motore industriale |
| **Module** | Blocco di prodotto attivabile o rimovibile, che porta con sé i suoi attributi, Constraint, Rule e prezzi | motorizzazione, isolamento, kit di sicurezza |
| **Capability** | Funzione della piattaforma attivabile per singola organizzazione, legata a piano e permessi. Non riguarda il prodotto ma il tenant | AI modeling, CPQ, API, SDK, MCP |

Conseguenze: Constraint e Rule vivono nel motore e nel modello versionato; Module è un'entità del metamodello (F1.1) e un nodo dell'editor visuale; Capability vive nel livello SaaS (F2.10) e viene controllata lato server su UI, API e MCP, mai nel motore. "Capacità" nel senso di risorse quantitative (carico, potenza) si modella come attributi consumati da Constraint, non come Capability.

### Fetta C — Lo stesso motore da fuori — R1

1. API REST versionata (`/v1`), chiavi API per tenant con scope.
2. SDK TypeScript che una seconda applicazione usa per configurare e quotare.
3. MCP server con gli strumenti di configurazione, validazione, prezzo e governance; gli strumenti di modifica creano solo bozze e chiedono approvazione.
4. Webhook firmati per `model.published`, `quote.created`.
5. **Configuratore nel sito del cliente**, versione leggera: un widget (iframe o script) usa il modello pubblicato e invia una richiesta di preventivo al commerciale. Branding avanzato, prezzo pubblico e checkout in R2.

### Cosa arriva in R2 e R3

| Area | R2 | R3 |
| --- | --- | --- |
| Metamodello | Family, Variant, tipi avanzati | — |
| Motore | regole temporali, riparazione, alternative valide, migrazione configurazioni | — |
| Agenti AI | Consistency, Configuration Assistant, knowledge base, BYOK | Model Maintenance |
| CPQ | costi e margini, BOM, tempi e logistica, approvazioni commerciali, condizioni per cliente | — |
| Piattaforma | tutti i 9 ruoli, permessi granulari, workspace, backup/retention/export/cancellazione, dashboard completa | SSO, security hardening |
| Studi | Governance Studio completo con rollback, Integration Studio | — |
| Integrazione | runtime npm, widget con branding avanzato, prezzo pubblico e checkout, eventi e plugin, tipi generati nell'SDK, strumenti MCP di knowledge | connettori ERP, CRM, PIM |
| Business | analytics di prodotto | metering, billing e piani, analytics per organizzazione, governance avanzata, deployment dedicati e self-hosted |

Prima di ogni release successiva, lo scope check di dev-flow conferma o riordina le feature in base a ciò che i clienti chiedono davvero.

---

## 5. Il motore — il rischio tecnico n.1

Il valore e il rischio del prodotto stanno qui. Va provato prima di tutto il resto, con uno **spike** durante PRD e wireframe (vedi §9), in una cartella separata, registrato come decisione.

### 5.1 Metamodello (minimo, poi generalizzato su due prodotti)

Schema dichiarativo JSON con `schemaVersion`, validato da Zod, serializzabile, indipendente dal database.

Entità dell'MVP: `Product`, `Module`, `Attribute`, `Option` (valori enumerati di un attributo), `Constraint`, `Rule`, `Formula`, `PriceList`, `PriceRule`, `ProductModelVersion`, `Configuration`, `ConfigurationSnapshot`.

Tipi di attributo dell'MVP: `boolean`, `integer`, `decimal`, `enum`, `multiEnum`, `string`, `quantity` (numero + unità). Gli altri (date, reference, collection, tipi strutturati) entrano quando un prodotto reale li richiede.

In R1 anche `Module` (vedi glossario §4). Rinviati a R2: `ProductFamily`, `Variant`, BOM.

### 5.2 Linguaggio di regole e vincoli

- Un unico AST di espressioni tipizzate (logica, confronti, intervalli, appartenenza, aritmetica), interpretato da codice puro.
- Tre costrutti sopra l'AST: **vincolo** (deve valere sempre: hard/soft, con severità), **regola** (se → allora: richiede, esclude, imposta default, nasconde), **formula** (valore derivato).
- Analisi statica alla pubblicazione: tipi, riferimenti, cicli tra formule, regole irraggiungibili, contraddizioni rilevabili.
- Ogni esito porta una **spiegazione** strutturata: quali vincoli e regole hanno deciso, con i valori in gioco. È la base della UI, dell'API e dell'MCP.

### 5.3 Risoluzione

Domande a cui il motore deve rispondere, in ordine di difficoltà:

1. Questa configurazione è valida? Quali vincoli viola? (valutazione)
2. Dato lo stato parziale, quali valori restano ammessi per ogni attributo? (propagazione)
3. Quale modifica minima rende valida la configurazione? (riparazione)

Approccio: propagazione di vincoli su domini finiti più intervalli per i numeri. **Niente solver generico** finché lo spike non dimostra che serve. La riparazione (3) entra nell'MVP solo se lo spike la rende affidabile; altrimenti è un non-goal esplicito.

Budget di prestazioni da verificare nello spike: risposta di `getAvailableOptions` sotto 50 ms al p95 su un modello con 50 attributi e 200 regole, in Node, senza I/O.

### 5.4 Prezzi

- Importi come interi in unità minime o decimali a precisione fissa: **mai** `number` in virgola mobile.
- Arrotondamento, valuta e IVA dichiarati nel listino versionato.
- MVP: prezzo base, per opzione, per dimensione (formula), a scaglioni per quantità, maggiorazioni e sconti, listino per cliente, validità temporale.
- Ogni preventivo salva la versione di modello e di listino e il dettaglio di calcolo; ricalcolarlo dà lo stesso totale.

### 5.5 Contratto del motore

```ts
// Concettuale: il contratto reale nasce dallo spike.
validateModel(model): ModelDiagnostics
evaluate(model, selections): Evaluation           // valid | incomplete | invalid | validWithWarnings + violazioni + spiegazioni
availableValues(model, selections): DomainMap     // per attributo: ammessi, esclusi + motivo
price(model, priceList, selections, context): PriceBreakdown
```

Funzioni pure. Lo stato della sessione di configurazione vive fuori dal motore, nel livello applicativo.

---

## 6. Architettura

### 6.1 Stack (coincide con il bundle "SaaS B2B" di dev-flow)

Next.js 16, React, TypeScript strict, pnpm, Neon PostgreSQL + Drizzle, Better Auth (con plugin organizzazioni), shadcn/ui su Base UI, Tailwind, Zod, next-intl, Biome **[VERIFY con `design-md-to-app`: il lint del design system di dev-flow è `@shadcn/lint` su ESLint; decidere se Biome affianca o sostituisce, con ADR]**, Vitest, Playwright, OpenTelemetry tramite `module-add observability`, deploy su Vercel.

Esclusi come nell'originale: Supabase, Prisma, Auth.js, `any`, AI nel motore.

Ogni versione e API si verifica sulla documentazione ufficiale al momento dell'uso, come da regola zero di dev-flow.

### 6.2 Topologia — [DECISIONE APERTA, si chiede a `prd_drafted`]

Proposta: **shape 1b di dev-flow**, un'app web dentro un monorepo, con confini tra pacchetti imposti da `boundaries.json`.

```
apps/
  web/                 # Next.js: UI, Server Actions per le scritture, API REST /v1, MCP endpoint
packages/
  engine/              # puro TS: metamodello, espressioni, vincoli, regole, formule, prezzi, spiegazioni
  db/                  # schema Drizzle, migrazioni, accesso dati con scope di tenant
  sdk/                 # (fetta C) client TypeScript della API /v1
```

Motivo: il requisito "motore usabile senza Next" è un confine reale, quindi serve il pacchetto; un secondo deploy (`apps/api`, `apps/worker`, `apps/studio`) no, finché nessuna storia lo chiede. Nuovi pacchetti si estraggono con `monorepo-add-shared-package` quando un confine si dimostra necessario.

### 6.3 Motore AI — deciso: eve

`eve-agent` (motore agentico di dev-flow, `stack.agent = "eve"`, modelli via AI Gateway). Eve conduce le interviste, estrae dai documenti e modifica il modello in conversazione, sempre attraverso i comandi di modifica (F1.8). Regole:

- Provider intercambiabili tramite AI Gateway, BYOK predisposto.
- L'AI produce oggetti che passano dalla validazione Zod del metamodello: nessun output libero entra nel modello.
- I documenti dei clienti non vengono usati per addestramento; la scelta del provider dipende dalla residenza dei dati (§7).

### 6.4 Letture, scritture, API

- Letture: Server Components (skill `data-fetching`). Scritture dalla UI: Server Actions con controllo permessi.
- API pubblica: route handler REST versionate (`/v1`), con chiavi per tenant, idempotency key, paginazione, errori coerenti. È l'unico punto in cui le route HTTP sono la soluzione giusta.
- MCP: stessi servizi applicativi della API, stessi permessi, stesso audit.

---

## 7. Multi-tenancy, sicurezza, dati

- Entità MVP: `Organization`, `Member`, `Role`, `Capability`, `ApiKey`, `AuditEvent` (in più a quelle di dominio).
- Ruoli MVP: `owner`, `modeler`, `sales`. Le chiavi API hanno scope, non ruoli.
- **[DECISIONE APERTA — ADR]** Isolamento: `organization_id` su ogni tabella con scope applicato in un unico livello di accesso dati, più Row-Level Security di Postgres come seconda difesa. Test cross-tenant obbligatori su ogni endpoint.
- Audit log append-only per pubblicazioni, approvazioni, modifiche di listino, uso delle chiavi API, azioni MCP.
- Prompt injection: il contenuto dei documenti è dato, mai istruzione; gli strumenti MCP di scrittura creano solo bozze.
- **[DECISIONE APERTA — a `prd_drafted`]** Residenza dei dati: le quattro domande di `dev-flow/references/eu-data-sovereignty.md`. Proposta: `eu` (clienti industriali italiani), con regione EU per Neon, Vercel e provider AI.
- Gate prima del deploy: `compliance-audit` (GDPR, AI Act), `app-security`, più gli altri tre gate web.

---

## 8. UI — tutti gli studi, per release

Ispirazione: dashboard per sviluppatori moderne, senza copiarle. Il disegno nasce da DESIGN.md e da `wireframe-canvas`, approvato prima dello scaffold. Dark e light mode, accessibilità verificata da `shadscan`.

| Studio | R1 | R2 |
| --- | --- | --- |
| Dashboard | minima | overview completa |
| Product e Attribute Studio | completo | — |
| Editor visuale low-code (React Flow) | moduli, attributi, regole, vincoli come nodi; grafo delle dipendenze | layout avanzati |
| Rules e Constraint Studio | editor delle condizioni, diagnostica | — |
| Test Studio | completo | — |
| Configuration Studio | completo | — |
| CPQ Studio (preventivi, listini) | listini, preventivi | costi, margini, approvazioni |
| AI Modeling Studio | intervista con eve, upload, modifica in conversazione, revisione della bozza | Consistency e Configuration Assistant |
| Governance | stati, approvazione, diff | Governance Studio completo, rollback |
| Integration Studio | chiavi API | webhook, connettori, MCP |
| Analytics | — | di base |

---

## 9. Sequenza dev-flow e organizzazione su GitHub

### 9.1 Tracker: GitHub

Il tracker è **GitHub Issues** sul repository del progetto (`meta.json#tracker.provider = "github"`, skill `scrum`).

- **Milestone = fase della roadmap** (`Fase 0 — Discovery e architettura` … `Fase 7 — Enterprise`), nominate per obiettivo. Gli sprint di due settimane si pianificano dentro R1 con `scrum` quando sono note capacità e stime. *Deviazione dalla regola di `scrum` (milestone = sprint): scelta dell'utente, da registrare in un ADR.*
- **Issue di feature** (`tipo: feature`, titolo `[F1.4] Constraint engine`), con le task collegate come sub-issue e come checklist.
- **Issue di task** (`tipo: task`, `tipo: spike`, `tipo: adr`, titolo `[F1.4.2] …`).
- **Label**: `release: R1|R2|R3`, `area: …`, `priority: P1|P2|P3`, poi `estimate: N` e `status: …` aggiunte da `scrum`.
- I corpi delle task nascono provvisori; dopo `prd-to-tasks`, `scrum` (modalità Adopt) li collega a `tasks.md` per titolo e li riscrive con lo standard delle issue.

### 9.2 Passi

| Passo | Skill dev-flow | Esito verificabile | Fase dev-flow |
| --- | --- | --- | --- |
| 1 | `dev-flow` (init), `founder-intelligence` | Playbook approvato, verdetto di inventory | `empty` → `idea_captured` |
| 2 | `prd-from-idea` con questo brief | PROJECT.md e PRD.md approvati; ADR in `docs/adr/` | `prd_drafted` |
| 3 | `prd-to-tasks`, `scrum` (Adopt sulle issue della roadmap) | tasks.md allineato alle issue; sprint di R1 pianificati | `tasks_split` |
| 4 | DESIGN.md, `wireframe-canvas` | schermate R1, desktop + telefono, approvate | `design_extracted` |
| 4b | **Spike del motore** (F0.4), in parallelo a 3–4 | §5.3 domande 1–2 risolte su porta + secondo prodotto; budget rispettato; determinismo verde | (registrato in history) |
| 5 | `monorepo-bootstrap` (shape 1b), `module-add` auth, db, i18n | app vuota con login e organizzazioni; guardia dei primitivi attiva | `scaffolded` |
| 6 | Fetta A: `engine`, studi, `forms`, `write-tests`, `spec-review` su ogni diff | flusso A verificato con `app-verification` | `page_generated` → `module_added` |
| 7 | Fetta B: `eve-agent`, editor visuale e comandi di modifica | flusso B verificato, con eval su documenti reali | `module_added` |
| 8 | Fetta C: API, SDK, MCP, webhook, `product-to-agent-skill` | una seconda app e un agente esterno configurano lo stesso prodotto | `feature_complete` |
| 9 | Cinque gate pre-deploy, poi `vercel-deploy` con via libera umano | gate verdi o eccezioni registrate | `deployed` |
| 10+ | R2 e R3: per ogni release, scope check, `prd-from-idea` (revise), `prd-to-tasks`, stessi gate | release verificata | ciclo di manutenzione |

Alla fine di ogni passo: typecheck, lint, test, build, e nel report cosa è verificato, cosa no, e il debito aperto. Non si dichiara completato ciò che non è stato verificato.

---

## 10. Strategia di test

- **Engine**: unit, property-based (fast-check: determinismo, monotonia della propagazione, nessun valore ammesso che porti a configurazione invalida), casi limite, regressione su modelli salvati, benchmark del budget §5.3.
- **Prezzi**: test di riproducibilità del preventivo dalla versione salvata.
- **Tenancy**: test cross-tenant su ogni endpoint, Server Action e strumento MCP.
- **AI**: set fisso di documenti reali con risultato atteso; misura di grounding (ogni elemento ha una fonte che lo contiene), tasso di invenzioni, regressione quando cambiano prompt o modello.
- **E2E (Playwright)**: un test per fetta, sul flusso intero.

---

## 11. Decisioni aperte — riepilogo

| Decisione | Quando | Proposta |
| --- | --- | --- |
| Porta d'ingresso | decisa | `founder-intelligence` (controllo di mercato) |
| Domande 1–5 su problema e utenti | intervista PRD | — |
| Secondo prodotto di test | intervista PRD | un prodotto di un altro settore che conosci |
| Topologia | `prd_drafted` | shape 1b (o shape 2 se eve avrà canali propri oltre la web app) |
| Motore AI | deciso | eve |
| Residenza dati | `prd_drafted` | `eu` |
| Isolamento tenant | ADR prima dello scaffold | scope applicativo + RLS |
| Biome accanto al lint di dev-flow | ADR allo scaffold | verificare con `design-md-to-app` |
| Tracker | deciso | GitHub Issues: milestone per fase, label per release, area, priorità |
| Riparazione automatica nell'MVP | dopo lo spike | solo se lo spike la rende affidabile |

---

## 12. Cosa è cambiato rispetto all'originale

- **Nessuna funzionalità tolta**: tutte le 8 fasi sono nella roadmap, con 66 feature e 246 task assegnate a R1, R2 o R3.
- Il caso d'uso da 15 passi resta il traguardo di R1, diviso in tre fette verificabili in sequenza.
- La Fase 0 da 15 documenti diventa Playbook di mercato, PRD, ADR e wireframe, prodotti dalle skill dev-flow.
- Il motore di vincoli è trattato come rischio n.1 e provato con uno spike prima del codice definitivo.
- L'architettura parte da un'app e 2–3 pacchetti con confini imposti e cresce quando una feature lo richiede, come chiedeva l'originale ("non creare pacchetti prematuramente").
- Aggiunti: controllo di mercato, aritmetica dei prezzi senza virgola mobile, budget di prestazioni, golden rules di dev-flow, residenza dei dati, gate pre-deploy, tracker GitHub con milestone e label.
- Restano intatti: motore deterministico e indipendente, AI non autoritativa con provenienza, versioni immutabili, multi-tenancy reale, MCP come interfaccia e non come logica.
