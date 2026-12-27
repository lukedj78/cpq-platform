# Roadmap completa — piattaforma di configurazione AI-native

Generata da `roadmap_data.py`. Su GitHub: una milestone per fase, una issue per feature (`tipo: feature`) e una per task (`tipo: task`, `tipo: spike`, `tipo: adr`), con le label `release:`, `area:` e `priority:`.

Release: **R1** = primo rilascio (MVP: fette A, B, C) · **R2** = piattaforma completa · **R3** = enterprise.

## Totali

| Release | Feature | Task |
| --- | --- | --- |
| R1 | 53 | 303 |
| R2 | 17 | 85 |
| R3 | 7 | 23 |
| Totale | 77 | 411 |

## Fase 0 — Discovery e architettura

Validare il mercato, scrivere PRD e ADR, provare il motore con uno spike, disegnare le schermate.

### F0.1 Controllo di mercato e posizionamento — R1 · P1 · area: product

Percorso founder-intelligence: concorrenti, ipotesi H1–H4, interviste reali, Playbook approvato.

- [x] Completare il Playbook founder-intelligence (stadi 1–13)
- [ ] Preparare il kit di intervista per produttori e software house *(R2)*
- [ ] Condurre almeno 5 interviste con aziende reali *(R2)*
- [ ] Sintetizzare le interviste e scegliere il posizionamento *(R2)*
- [x] Ottenere l'approvazione del Playbook

### F0.2 PRD e regole di scope — R1 · P1 · area: product

prd-from-idea con il master prompt v2 come brief: PROJECT.md, PRD.md, non-goals per release.

- [x] Scrivere PROJECT.md con prd-from-idea
- [x] Scrivere PRD.md con user story e criteri di accettazione per R1
- [x] Registrare le storie di R2 e R3 come scope rinviato #696

### F0.3 ADR iniziali — R1 · P1 · area: docs

Le decisioni difficili da cambiare, ognuna con problema, alternative, scelta, trade-off.

- [x] ADR: topologia del repository (shape 1b)
- [x] ADR: motore AI (eve o Vercel AI SDK)
- [x] Glossario e ADR: Constraint, Rule, Module, Capability
- [x] ADR: linguaggio di regole ed espressioni
- [x] ADR: isolamento dei tenant (scope applicativo + RLS)
- [x] ADR: aritmetica dei prezzi e arrotondamenti
- [x] ADR: residenza dei dati
- [x] ADR: lint e formattazione (Biome e @shadcn/lint)
- [x] ADR: core agnostico e pacchetti di settore
- [x] ADR: il motore decide, eve propone (determinismo)
- [x] ADR: accesso senza password
- [x] ADR: email con Resend e React Email
- [x] ADR: conoscenza — wiki di eve, grafo e RAG ibrido in Postgres

### F0.4 Spike del motore di vincoli — R1 · P1 · area: engine

Prova del rischio tecnico n.1 prima del codice definitivo, su due prodotti di settori diversi.

- [x] Spike: metamodello minimo in JSON + Zod #314
- [x] Spike: AST delle espressioni e interprete #314
- [x] Spike: propagazione su domini finiti e intervalli numerici #314
- [x] Spike: spiegazioni strutturate degli esiti #314
- [x] Spike: modello della porta industriale #314
- [x] Spike: modello del secondo prodotto #314
- [x] Spike: benchmark availableValues sotto 50 ms p95 #314
- [x] Spike: report e decisione sul DSL #314

### F0.5 Design system e wireframe — R1 · P1 · area: ui

DESIGN.md e wireframe-canvas di tutte le schermate R1, desktop e telefono, approvati.

- [x] Scrivere DESIGN.md
- [x] Inventario delle schermate mappato sulle user story
- [x] Wireframe delle schermate R1 approvati
- [x] Wireframe delle schermate R2
- [x] Decidere le due modalità del configuratore: guidata e compatta
- [x] Design system ui-agent e confronto pagina = tavola in CI #400 #402
- [x] Schermate R1 allineate alle tavole: accesso, catalogo, configuratore, configurazioni, preventivi, membri, email #399 #404 #405 #406 #407 #408 #409 #410 #411 #412 #413 #414
- [x] Tavole della console della piattaforma e del marchio white label #415 #416 #420
- [x] Tavole riallineate alle scelte approvate («In arrivo» spento, contatori, C29) e catture con orologio fisso su database nuovo #516
- [x] Tabelle e badge con cifre proporzionali come le tavole (D1 e Z13 di nuovo sotto il 2%) #525
- [x] La CI rifà il confronto pagina = tavola su tutte le schermate costruite #526

### F0.6 Threat model iniziale — R1 · P2 · area: security

Minacce su tenancy, chiavi API, MCP, prompt injection dai documenti, supply chain.

- [x] Scrivere il threat model in docs/security #688
- [x] Collegare ogni minaccia a un task di mitigazione #688

## Fase 1 — Core Engine

Metamodello, linguaggio di regole, vincoli, configurazione, spiegazioni e versioni: libreria pura e testata.

### F1.1 Metamodello universale — R1 · P1 · area: engine

Schema dichiarativo JSON versionato con validazione Zod, indipendente dal database.

- [x] Schema Product, Attribute, Option con schemaVersion #386
- [x] Tipi di attributo: boolean, integer, decimal, enum, multiEnum, string, quantity #386
- [x] Unità di misura e conversioni per quantity #386 #481
- [x] Migrazioni tra versioni dello schema #651
- [x] Module: blocchi di prodotto attivabili con attributi, vincoli, regole e prezzi #386
- [x] Risorse quantitative consumate dai vincoli (carico, potenza, spazio) #457
- [ ] ProductFamily e ProductVariant *(R2)*
- [ ] Tipi avanzati: date, reference, collection, tipi strutturati *(R2)*
- [x] Tabelle dati di riferimento richiamabili da Rule, Constraint e formule #448
- [x] Import di tabelle dati da Excel con mappatura delle colonne #455 #629
- [x] Import ed export del modello in JSON (D33) #683

### F1.2 Linguaggio delle espressioni — R1 · P1 · area: engine

AST tipizzato interpretato da codice puro: niente eval, niente codice arbitrario.

- [x] AST: logica, confronti, intervalli, appartenenza, aritmetica #386
- [x] Type checker delle espressioni #386 #475
- [x] Interprete deterministico #386
- [x] Libreria di funzioni built-in #386 #483
- [x] Test property-based dell'interprete #386

### F1.3 Rules engine — R1 · P1 · area: engine

Regole se-allora: richiede, esclude, imposta default, nasconde, con priorità.

- [x] Regole require, exclude, default, hide #386
- [x] Priorità e ordine di valutazione #386 #483
- [x] Analisi statica: riferimenti, cicli, regole irraggiungibili, contraddizioni #386 #475
- [ ] Regole temporali *(R2)*

### F1.4 Constraint engine — R1 · P1 · area: engine

Vincoli hard e soft, propagazione dei domini, valori ammessi.

- [x] Vincoli hard e soft con severità #386
- [x] Propagazione su domini finiti #386
- [x] Propagazione su intervalli numerici #386
- [x] Vincoli di cardinalità e tra componenti #386 #457
- [x] Vincoli dimensionali e di risorse #386 #457 #485
- [ ] Riparazione: modifica minima che rende valida la configurazione *(R2)*
- [ ] Suggerimento di configurazioni alternative valide *(R2)*
- [ ] Cambio di materiale o sistema a metà preventivo *(R2)*

### F1.5 Configuration engine — R1 · P1 · area: engine

API pura: evaluate, availableValues, stati di validità; sessione gestita fuori dal motore.

- [x] evaluate: valid, incomplete, invalid, validWithWarnings #386
- [x] availableValues per attributo con motivo delle esclusioni #386
- [x] Formule e valori derivati #386
- [x] Test di determinismo #386
- [x] Benchmark di prestazioni in CI #386 #481
- [x] Test di build: engine senza dipendenze da Next, React, AI, ORM #385 #386

### F1.6 Explanation engine — R1 · P1 · area: engine

Ogni esito porta quali regole e vincoli hanno deciso, con i valori in gioco.

- [x] Struttura delle spiegazioni #386
- [x] Messaggi leggibili localizzati en e it #393 #467

### F1.7 Versioning dei modelli — R1 · P1 · area: engine

Versioni pubblicate immutabili, identificate da hash, confrontabili.

- [x] Versione immutabile con hash del contenuto #387
- [x] Diff tra due versioni #387 #479
- [ ] Migrazione delle configurazioni tra versioni *(R2)*
- [x] Test di regressione sulle versioni pubblicate #453 #454

### F1.8 Comandi di modifica del modello — R1 · P1 · area: engine

Un solo livello di comandi (aggiungi, modifica, rimuovi Module, attributo, Rule, Constraint) usato da UI, eve e MCP; ogni comando scrive in una bozza.

- [x] Catalogo dei comandi tipizzati con Zod #387
- [x] Bozza come insieme di modifiche (changeset) su una versione #387 #554
- [x] Validazione del motore dopo ogni comando #387
- [x] Annulla e ripeti sulla bozza #387 #472
- [x] Autore e canale di ogni modifica (UI o eve) nell'audit #387 #463

### F1.9 Pacchetti di settore (Industry Pack) — R1 · P1 · area: engine

Module, template, tabelle dati e regole tipiche di un settore, installabili su un tenant senza codice di settore nel motore.

- [x] Formato del pacchetto versionato (Module, template, tabelle, regole) #397 #421
- [x] Installazione e aggiornamento di un pacchetto su un tenant #422 #478
- [x] Nuovo prodotto da template del pacchetto #397
- [x] Pacchetto Tende e pergole (primo cliente demo) #397
- [x] Pacchetto Serramenti #397
- [ ] Galleria dei pacchetti e pacchetti di terze parti *(R2)*
- [x] Caricamento di un pacchetto dalla console: zip o cartella di JSON, controlli al caricamento #424
- [x] Report di validazione del pacchetto: formato, coerenza dei dati, motore, applicazione #421 #425
- [x] Pubblicazione di una versione immutabile del pacchetto, con conferma degli avvisi #427
- [x] Ritiro di una versione e assegnazione dei pacchetti ai tenant #422 #430 #466
- [x] Scheda del pacchetto nella console: contenuto, versioni, tenant, download #429
- [x] Aggiornare un prodotto alla nuova versione del pacchetto: confronto a tre, conflitti, nuova bozza (D45, D46) #439 #441 #443 #451 #461
- [x] Pacchetti di settore nelle impostazioni: installati, disponibili e dettaglio (C20, C30) #675

## Fase 2 — SaaS Foundation

Monorepo, auth, organizzazioni, tenancy, RBAC, audit, dashboard e osservabilità.

### F2.1 Scaffold del monorepo — R1 · P1 · area: infra

monorepo-bootstrap shape 1b: apps/web + packages/engine, db; confini imposti.

- [x] Bootstrap monorepo shape 1b #385
- [x] boundaries.json: engine non importa web, db, AI #385
- [x] i18n con next-intl, locali en e it #385
- [x] Lint del design system e guardia dei primitivi #400 #402
- [x] CI: typecheck, lint, test, build #385 #398
- [x] Pagina 404 dell'app allineata alla tavola Z1, in ogni lingua #524
- [x] Pagine di errore, offline e troppe richieste (Z2, Z6, Z8) #678 #682

### F2.2 Auth e organizzazioni — R1 · P1 · area: auth

Better Auth con plugin organizzazioni, inviti e ruoli.

- [x] Better Auth con email e password #385
- [x] Organizzazioni e inviti #388
- [x] Ruoli R1: owner, modeler, sales #388
- [ ] Ruoli completi: platform owner, admin, product engineer, AI modeler, sales manager, viewer, API client *(R2)*
- [ ] SSO SAML/OIDC *(R3)*
- [x] Accesso senza password: passkey e codice OTP via email #385 #431
- [x] Email con Resend e template React Email + Tailwind #385 #403
- [x] Redirect di tutte le email all'indirizzo di sviluppo fuori produzione #385
- [x] Tentativi di accesso contati in un solo posto per tutte le istanze del server #704
- [x] Impostazioni dell'organizzazione (C9) #675
- [x] Profilo e lingua (C10) #678
- [x] Recupero dell'accesso e invito alla passkey (B8, B9) #678
- [x] Link scaduto e sessione scaduta (Z7, Z9) #678 #682
- [x] Email di nuovo accesso da un dispositivo (M16) #683

### F2.3 Database e isolamento dei tenant — R1 · P1 · area: db

Neon + Drizzle, organization_id ovunque, scope applicativo e RLS come seconda difesa.

- [x] Schema Drizzle delle entità di dominio #385
- [x] Livello di accesso dati con scope di organizzazione #385
- [x] Row-Level Security su Postgres #385
- [x] Test di accesso cross-tenant #385 #485

### F2.4 RBAC — R1 · P1 · area: auth

Permessi verificati lato server su ogni Server Action, route e strumento MCP.

- [x] Matrice permessi per ruolo #388 #417
- [x] Controllo permessi centralizzato lato server #388 #417
- [ ] Permessi granulari per risorsa *(R2)*
- [x] Scheda del membro (C25) #678
- [x] Trasferimento della proprietà (C27) #682
- [x] Operatori della piattaforma (P10) #683

### F2.5 Audit log — R1 · P1 · area: governance

Log append-only di pubblicazioni, approvazioni, listini, chiavi API, azioni MCP.

- [x] Tabella audit append-only #426 #463
- [x] Registrazione degli eventi critici #426 #463 #465 #650
- [x] Consultazione dell'audit log #464

### F2.6 Dashboard — R1 · P2 · area: ui

Panoramica dell'organizzazione: prodotti, attività recenti.

- [x] Dashboard minima #401 #574
- [ ] Overview completa con utilizzo e attività *(R2)*
- [x] Home dell'app allineata alla tavola C1 (oggi pagina provvisoria con deroga nel board-check) #574 #577 #583
- [x] Notifiche e preferenze (C21, C22) #682
- [x] Ricerca, comandi e scorciatoie (C23, C24, C31) #682
- [x] Primi passi (B13) #682

### F2.7 Workspaces — R2 · P3 · area: auth

Spazi di lavoro dentro un'organizzazione.

- [ ] Entità Workspace e membership
- [ ] Scope dei prodotti per workspace

### F2.8 Osservabilità di base — R1 · P2 · area: observability

module-add observability: errori, log strutturati con request id, OpenTelemetry.

- [x] Tracking degli errori senza dati personali #623 #635 #653
- [x] Log strutturati con request id #623
- [x] Trace OpenTelemetry su motore e API #635
- [x] Uptime check #635 #643

### F2.10 Capability per tenant — R1 · P1 · area: auth

Capability = funzione della piattaforma (AI, CPQ, API, SDK, MCP…) attivabile per singola organizzazione, legata a piano e permessi.

- [x] Registro delle Capability e stato per organizzazione #619
- [x] Controllo delle Capability attive lato server su UI, API e MCP #619
- [x] Pagina di amministrazione delle Capability #619
- [ ] Collegamento delle Capability ai piani *(R3)*
- [x] Pagina senza permesso o Capability non attiva (Z3) #682

### F2.12 Console della piattaforma — R1 · P1 · area: auth

Area separata per chi gestisce la piattaforma: tenant, Capability e limiti, pacchetti, accesso di supporto tracciato.

- [x] Elenco dei tenant con piano, stato e consumo #619
- [x] Scheda tenant: Capability, limiti, membri, pacchetti #619
- [x] Nuovo tenant con invito dell'owner #619
- [x] Accesso di supporto a tempo, con motivo, visibile al cliente #619
- [x] Utenti della piattaforma: elenco, blocco, chiusura delle sessioni (plugin admin di Better Auth) #419 #423
- [x] Accesso come utente a tempo, con motivo, nel registro del tenant e con banner nell'app #426
- [x] Ruoli e permessi della piattaforma con lo stesso access control dei tenant #417 #449 #542
- [x] Impostazioni della piattaforma: generale, accesso e sicurezza, email, AI ed eve, nuovi tenant, manutenzione #458 #470 #523 #537 #654 #714
- [ ] Stato della piattaforma e incidenti *(R2)*
- [ ] Ruoli della piattaforma modificabili dalla pagina, con nuovi ruoli (oggi fissati nel codice, P20 in sola lettura) *(R2)*
- [x] Registro della piattaforma ed email inviate (P8, P12) #683
- [x] Email di benvenuto al tenant e di accesso di supporto (M10, M15) #683

### F2.11 Organizzazioni collegate e portale rivenditori — R2 · P1 · area: auth

Il produttore dà accesso ai rivenditori, ognuno con listino netto, ricarico e preventivo con il proprio marchio.

- [ ] Ruolo dealer e organizzazioni collegate
- [ ] Listini a cascata e ricarico
- [ ] Preventivo con il marchio del rivenditore

### F2.13 Marchio dell'organizzazione (white label) — R2 · P2 · area: auth

Ogni organizzazione usa logo, colori, carattere e dominio propri in app, email, preventivi e widget. Il marchio è un dato, non codice: non tocca il motore.

- [ ] Token del marchio per organizzazione: logo, icona, colori, carattere, angoli — *in corso* #543 #547 #550
- [ ] Marchio applicato ad app, email, preventivi PDF e widget — *in corso* #556 #558
- [ ] Capability White label e controllo del contrasto
- [ ] Dominio personalizzato con verifica DNS e certificato

### F2.9 Ciclo di vita dei dati — R2 · P2 · area: security

Backup, retention, export e cancellazione per GDPR.

- [ ] Politica di backup e restore testato
- [ ] Retention configurabile
- [ ] Export dei dati di un'organizzazione
- [ ] Cancellazione di un'organizzazione
- [ ] Export dei dati del proprio account (GDPR art. 15 e 20)
- [ ] Cancellazione del proprio account (GDPR art. 17)

## Fase 3 — Product Studio

Le interfacce per modellare prodotti, regole e vincoli, testarli, configurarli e governarne le versioni.

### F3.1 Product e Attribute Studio — R1 · P1 · area: ui

Creare prodotti, attributi, opzioni, formule; vedere stato e versioni.

- [x] Lista e dettaglio prodotti #389 #406 #407
- [x] Editor di attributi e opzioni #389
- [x] Editor di formule con diagnostica #389 #616
- [x] Stato e storico delle versioni #387 #389 #539

### F3.2 Rules e Constraint Studio — R1 · P1 · area: ui

Editor visuale delle condizioni senza codice, diagnostica del motore in tempo reale.

- [x] Editor visuale di condizioni annidate #390
- [x] Editor di vincoli e regole #390
- [x] Diagnostica in tempo reale: conflitti, cicli, irraggiungibili #390 #621
- [x] Grafo delle dipendenze tra moduli, attributi e regole #569

### F3.7 Editor visuale low-code con React Flow — R1 · P1 · area: ui

Canvas no-code: Module, attributi, Rule e Constraint come nodi, dipendenze come archi; ogni modifica passa dai comandi della bozza.

- [x] Setup React Flow con nodi dai primitivi shadcn #562 #571 #573 #575 #579 #587 #589 #591 #594 #595 #596 #601 #604
- [x] Nodi per Module, attributi, Rule, Constraint, formule #562
- [x] Creazione e rimozione di nodi e collegamenti #562 #621 #622
- [x] Pannello proprietà del nodo con form #562
- [x] Errori del motore mostrati sui nodi #562
- [x] Layout automatico e navigazione di modelli grandi #562
- [x] Costruttore visuale di una Rule: condizioni AND/OR come nodi #582
- [x] Grafo delle dipendenze e dei conflitti con cicli ed errori del motore #569
- [x] Vista Module e Capability: chi fornisce e chi richiede #575
- [x] Diff visuale tra versioni sul grafo #562
- [x] Proposte di eve sul grafo, da accettare o rifiutare #697
- [x] Simulazione di una configurazione sul grafo, con il motivo di ogni esclusione #562

### F3.8 Rappresentazione 2D — R1 · P1 · area: engine

Disegno tecnico generato da uno schema dichiarativo nel modello: stesso input, stesso disegno. Vale per qualsiasi prodotto.

- [x] Schema di disegno dichiarativo nel metamodello #314 #628
- [x] Renderer SVG deterministico (pianta e prospetto, quote) #572 #581 #585 #628
- [x] Disegno nel configuratore e nel PDF del preventivo #585 #623 #633
- [x] Editor dello schema con anteprima #630

### F3.9 Configuratori per linea di prodotto — R1 · P1 · area: ui

Un configuratore per ogni linea di prodotto, creato da un pacchetto di settore; le linee raccolgono i prodotti nel catalogo e nella scelta del prodotto.

- [x] Configuratori: uno per linea di prodotto, ognuno dal suo pacchetto (D43) #416 #418 #583
- [x] Nuovo configuratore: nome e pacchetto di settore (D44) #418
- [x] Linee di prodotto che contengono i prodotti, nel catalogo e nella scelta (D1, G18) #418
- [x] Archiviare, eliminare se vuoto e ripristinare un configuratore, con cosa contiene e l'avviso del widget (D47, D43) #584
- [x] Impostazioni del prodotto con «Archivia il prodotto» (D22) #597

### F3.10 Vista 3D con Babylon.js — R1 · P1 · area: ui

Scena 3D generata dalla descrizione visiva deterministica del motore: il motore decide, Babylon.js mostra. Si parte dal viewer-3d di ui-agent (Babylon.js, WebGPU/WebGL, snapshot) e dai blocchi del configuratore 3D; le parti (glTF o generatori parametrici) arrivano dai pacchetti di settore, mai dal motore.

- [x] ADR: Babylon.js (viewer-3d di ui-agent) come renderer della VisualDescription #499
- [x] Tavole della vista 3D nel configuratore e nel widget, dai blocchi 3D di ui-agent #501
- [x] Spike: pergola in 3D da describeVisual nel viewer-3d #500
- [x] Libreria delle parti nel pacchetto di settore (glTF e generatori parametrici) #513
- [x] Vista 3D nel configuratore con le parti cambiate evidenziate #512 #529 #572 #576 #581
- [x] Vista 3D nel widget del sito #614
- [x] Immagine della scena 3D nel PDF del preventivo (snapshot del viewer) #614 #623
- [x] Nuova disposizione del configuratore: passi in alto, 3D a sinistra, scelte a destra, preventivo nella barra in basso (G27) #541 #544
- [x] Errore sulla misura con il limite e il pulsante per usarlo; differenze di prezzo con il segno #546
- [x] Avviso prima di cambiare altre scelte: cosa cambia e il nuovo prezzo, calcolati dal motore #548 #568
- [x] Cursore sotto ogni misura, sullo stesso intervallo del campo #555
- [x] Colori con campione e codice RAL nel configuratore e nel widget, dai pacchetti di settore; lo stesso colore nel 3D (G27) #553
- [x] Scelte condizionali: si vede solo ciò che le scelte precedenti lasciano aperto, e una domanda con una sola risposta non si fa #560
- [x] Passi: fatto o cosa manca, valori proposti compresi; «Avanti» chiuso finché mancano scelte obbligatorie; le scelte facoltative si tolgono #568 #578 #590

### F3.3 Test Studio — R1 · P1 · area: ui

Casi di test del modello, esecuzione, simulazione di configurazioni.

- [x] Editor dei casi di test #392
- [x] Esecuzione dei test e report #392
- [x] Simulazione di configurazione #392 #566
- [x] Storico delle esecuzioni dei test (E6) #683

### F3.4 Configuration Studio — R1 · P1 · area: ui

Il flusso del commerciale: valori ammessi, spiegazioni, prezzo.

- [x] Configuratore guidato con valori ammessi #393 #411 #412
- [x] Spiegazioni delle esclusioni #393
- [x] Riepilogo configurazione e prezzo #393 #412
- [x] Salvataggio e ripresa della configurazione #394 #408
- [ ] Modalità compatta del configuratore per esperti *(R2)*

### F3.5 Workflow di governance — R1 · P1 · area: governance

Draft, Validation, Review, Approval, Published, Deprecated.

- [x] Stati del modello e transizioni #387 #389 #545
- [x] Approvazione umana prima della pubblicazione #389 #565
- [x] Vista diff tra versioni #387 #498
- [ ] Rollback a una versione precedente *(R2)*
- [ ] Governance Studio completo *(R2)*
- [x] Pagina Revisioni: le bozze in attesa di approvazione (K5) #670
- [x] Email di revisione da approvare e versione pubblicata (M5, M6) #682

### F3.6 Integration Studio — R2 · P2 · area: ui

API, SDK, MCP, webhook e connettori in un'unica area.

- [ ] Pagina chiavi API e scope
- [ ] Pagina webhook e log delle consegne
- [ ] Pagina connettori

## Fase 4 — AI Modeling

Ultimo passo di R1: si fa dopo tutto il resto di R1 (scelta di Luca, 22 dicembre 2026). Dai documenti a una bozza di modello con provenienza, validata dal motore e approvata da una persona.

### F4.1 Fondamenta AI — R1 · P1 · area: ai

eve-agent come motore AI, AI Gateway, provider intercambiabili, policy sui dati.

- [x] Scaffold di eve-agent (eve-agent) #656 #657
- [ ] AI Gateway con provider intercambiabili — *in corso* #662
- [x] Policy: nessun addestramento sui dati dei clienti #694
- [x] BYOK per organizzazione #665 #666
- [x] Tracciamento costi e token per organizzazione #673 #679 #714
- [x] Attività di eve (F9) #673 #677

### F4.2 Ingestione documenti — R1 · P1 · area: ai

Upload, conversione locale in Markdown, provenienza per pagina e passaggio.

- [x] Upload su Vercel Blob #706
- [x] Conversione con anydoc in locale #708
- [x] Indice dei passaggi con pagina e posizione #709
- [x] Difese da prompt injection nei documenti #710

### F4.3 Agente di modellazione ed estrazione regole — R1 · P1 · area: ai

Dal documento a una bozza di modello valida per lo schema, con provenienza e domande.

- [ ] Estrazione di attributi e opzioni — *in corso* #718
- [ ] Estrazione di regole, vincoli e formule — *in corso* #718
- [ ] Estrazione dei prezzi dal listino — *in corso* #718
- [x] Lista di ambiguità e domande #718
- [x] Output validato da Zod come bozza #718
- [x] Provenienza obbligatoria: ogni elemento proposto da eve punta a fonte, pagina e passaggio #718

### F4.4 Agente di generazione test — R1 · P2 · area: ai

Genera casi di test dal modello e dai documenti.

- [ ] Generazione casi di test — *in corso* #719
- [x] Esecuzione automatica sulla bozza #719

### F4.5 Revisione della bozza AI — R1 · P1 · area: ui

Diff tra proposta AI e modello, con fonte e fiducia; approvazione.

- [x] Vista diff con provenienza #718
- [x] Accetta, modifica, rifiuta per elemento #718
- [x] Tracciabilità delle modifiche AI nell'audit #718

### F4.6 Valutazione dell'AI — R1 · P1 · area: ai

Dataset fisso di documenti reali, grounding, invenzioni, regressione.

- [ ] Dataset di documenti con risultato atteso — *in corso* #719
- [x] Metrica di grounding #719
- [x] Metrica di invenzioni #719
- [ ] Regressione al cambio di prompt o modello — *in corso* #719
- [x] Valutazioni con testi ostili nei dati (nomi, note, documenti) su MCP ed eve #672

### F4.7 Discovery Agent: il cliente racconta il prodotto a eve — R1 · P1 · area: ai

Intervista guidata con tecnici ed esperti; eve costruisce la bozza e chiede quando manca un'informazione.

- [x] Intervista guidata da eve #719
- [x] Trascrizione in conoscenza con provenienza #719
- [x] Domande di chiarimento invece di regole inventate #719
- [ ] Bozza di modello dall'intervista — *in corso* #719

### F4.12 Modifica del modello in conversazione con eve — R1 · P1 · area: ai

Il cliente chiede a eve di aggiungere, togliere o cambiare Module, Rule e Constraint; eve usa gli stessi comandi della UI.

- [x] Tool di eve sui comandi di modifica della bozza #657 #659 #660
- [x] Eve spiega le modifiche proposte e il loro effetto #660 #681
- [x] Stessa approvazione umana della UI prima della pubblicazione #659 #660 #681
- [ ] Eval: modifiche corrette su richieste reali — *in corso* #685

### F4.13 Da documento del cliente a preventivo — R2 · P1 · area: ai

eve legge abaco, pianta, capitolato o schizzo e propone le posizioni; il motore valida, il commerciale conferma.

- [ ] Spike sui documenti reali dei primi clienti
- [ ] Proposta delle posizioni con provenienza
- [ ] Revisione e conferma nel preventivo

### F4.8 Consistency Agent — R2 · P2 · area: ai

Contraddizioni e informazioni mancanti tra fonti.

- [ ] Confronto tra fonti
- [ ] Report di contraddizioni

### F4.9 Configurare a parole con eve (Configuration Assistant) — R1 · P1 · area: ai

Chi vende (Marco) o il cliente finale (Anna) scrive cosa vuole; eve chiede solo ciò che manca e propone, il motore decide. Scritta, alla fine della fase 4 (scelta di Luca, 22 dicembre 2026); la voce è in R2 (F4.13).

- [ ] Configurazione da una frase libera di chi vende o del cliente finale, nell'app e nel widget — *in corso* #690 #691
- [x] Domande una alla volta, solo su ciò che manca alla configurazione #690 #699
- [x] Proposte solo tra i valori ammessi dal motore #690 #691
- [ ] Spiegazione in parole dei blocchi del motore (vincoli e regole che escludono un valore) — *in corso* #690
- [x] 3D e prezzo aggiornati accanto alla conversazione, dal motore #691
- [x] Invio confermato da una persona: eve non invia né salva da sola #691
- [ ] Eval: configurazioni corrette da richieste reali, nessun valore fuori dal modello, domande solo su ciò che manca — *in corso* #719

### F4.13 Configurare a voce con eve — R2 · P2 · area: ai

La stessa configurazione a parole di F4.9, parlando invece di scrivere.

- [ ] Configurazione a voce: trascrizione e risposta, con lo stesso flusso di F4.9

### F4.10 Knowledge: wiki di eve, grafo della conoscenza e RAG ibrido — R2 · P1 · area: ai

eve mantiene una wiki per tenant che il tecnico corregge; un grafo collega fonte, pagina della wiki e Module, Rule, Constraint; la ricerca è ibrida (vettori + grafo) in Postgres. La conoscenza alimenta eve, non decide mai: decide il motore (ADR 0015).

- [ ] Indicizzazione della conoscenza
- [ ] Ricerca con citazioni
- [ ] Pezzi di documento con embedding in pgvector, per tenant
- [ ] Wiki per tenant scritta e aggiornata da eve da interviste e documenti
- [ ] Editor della wiki per il tecnico, con storico e fonte di ogni frase
- [ ] Collegamenti fonte → pagina della wiki → Module, Rule, Constraint in tabelle Postgres
- [ ] Vista del grafo della conoscenza in stile Obsidian con il Knowledge Graph di ui-agent, con grafo locale e [[wikilink]]
- [ ] Ricerca ibrida: vettori più espansione sul grafo, con citazioni
- [ ] eve usa wiki e grafo per proporre, mai per decidere validità o prezzi
- [ ] Eval: risposte e proposte con la fonte giusta

### F4.11 Model Maintenance Agent — R3 · P3 · area: ai

Propone aggiornamenti quando cambiano documenti o condizioni.

- [ ] Rilevamento cambi nelle fonti
- [ ] Proposta di nuova bozza

## Fase 5 — CPQ

Prezzi, listini, preventivi PDF riproducibili, poi costi, margini, BOM e tempi.

### F5.1 Pricing engine — R1 · P1 · area: pricing

Prezzi deterministici e tracciabili, mai in virgola mobile.

- [x] Importi decimali a precisione fissa #386
- [x] Prezzo base, per opzione, per formula dimensionale #391
- [x] Prezzi a scaglioni per quantità #391
- [x] Sconti e maggiorazioni #391
- [x] IVA e valute #611
- [x] Listini per cliente e validità temporale #611
- [x] Dettaglio di calcolo riga per riga #393 #605 #608

### F5.2 Preventivi — R1 · P1 · area: pricing

Preventivo legato a versione di modello e listino, PDF riproducibile.

- [x] Entità preventivo con versioni #395 #409
- [x] Generazione PDF #395
- [x] Ricostruzione del preventivo dalla versione salvata #395 #410
- [x] Preventivo a posizioni: più configurazioni con quantità e riferimento #612
- [x] Voci extra e manuali: posa, trasporto, smaltimento, voce libera #612 #629
- [x] Riconfigurare una posizione con nuova versione e storico #613
- [ ] Modelli di documento con il marchio *(R2)*
- [x] Stato del preventivo: inviato, accettato, rifiutato, con data e autore #441 #580 #603 #607

### F5.3 Clienti — R1 · P2 · area: pricing

Anagrafica clienti minima per listini e preventivi.

- [x] Anagrafica clienti #610
- [ ] Condizioni commerciali per cliente *(R2)*

### F5.4 Costi e margini — R2 · P2 · area: pricing

Costi fissi, variabili, di produzione, margini.

- [ ] Modello dei costi
- [ ] Calcolo del margine
- [ ] Soglie di margine
- [ ] Costo della manodopera: officina, preparazione, posa

### F5.5 Distinta base (BOM) — R2 · P2 · area: pricing

BOM generata dalla configurazione.

- [ ] Generazione BOM
- [ ] Export BOM

### F5.6 Tempi e logistica — R2 · P3 · area: pricing

Tempi di produzione, costi logistici, tempi di consegna.

- [ ] Tempi di produzione
- [ ] Costi logistici
- [ ] Stima della consegna

### F5.7 Approvazioni commerciali — R2 · P2 · area: governance

Sconti oltre soglia richiedono approvazione.

- [ ] Regole di approvazione
- [ ] Flusso di approvazione del preventivo

### F5.8 Ordini — R2 · P2 · area: pricing

Da preventivo accettato a ordine, con conferma d'ordine generata.

- [ ] Entità ordine e stati
- [ ] Conferma d'ordine PDF
- [ ] Ricambi di una configurazione venduta *(R3)*

## Fase 6 — SDK, API e MCP

API REST versionata, SDK TypeScript, MCP server, webhook, integrazioni; rilascio R1.

### F6.1 API REST v1 — R1 · P1 · area: api

API versionata per SDK e integrazioni, con chiavi per tenant.

- [x] Chiavi API con scope #520 #637
- [x] Endpoint configurazioni, validazione, prezzi, preventivi #615
- [x] Idempotency key, paginazione, errori coerenti #615 #618
- [x] Specifica OpenAPI #615
- [x] Rate limiting #615 #618
- [x] Riferimento esterno su preventivi e richieste: il gestionale li segna come importati #615 #618

### F6.2 SDK TypeScript — R1 · P1 · area: sdk

Client ufficiale della API v1.

- [x] Client con retry e timeout #615 #618
- [x] Verifica delle firme dei webhook #615
- [x] Seconda app di esempio che usa l'SDK #615 #618
- [ ] Tipi generati dal modello di prodotto *(R2)*

### F6.3 MCP server — R1 · P1 · area: mcp

Stessi servizi, permessi e audit della API; le modifiche creano solo bozze.

- [x] Strumenti di configurazione, validazione, prezzo #514 #615 #618
- [x] Strumenti di modellazione che creano bozze #615 #618
- [x] Autenticazione, scope e rate limiting MCP #615 #618 #640
- [x] Strumenti di governance: confronta versioni, richiedi approvazione #615 #618
- [ ] Strumenti di knowledge *(R2)*
- [x] Pagina degli agenti autorizzati, con revoca dell'accesso #695 #712

### F6.4 Webhook — R1 · P2 · area: api

Eventi firmati verso sistemi esterni.

- [x] Webhook firmati #515
- [x] Eventi model.published e quote.created #515 #606
- [x] Retry e log delle consegne #515 #528
- [x] Evento request.created per le richieste arrivate dal widget #515
- [x] Evento quote.accepted per il preventivo accettato #515
- [x] Payload con l'istantanea calcolata dal motore: righe, prezzi, versione del modello e del listino #515
- [x] Catalogo degli eventi e guida per chi integra un gestionale #615 #618
- [ ] Evento order.created per l'ordine dal preventivo accettato *(R2)*
- [x] Guida a Zapier e Make sui webhook, per chi non ha sviluppatori #615 #618
- [x] Dettaglio della consegna ed email per webhook che non risponde (C28, M7) #682

### F6.5 Skill dell'agente per il prodotto — R1 · P2 · area: docs

product-to-agent-skill: la skill che un coding agent usa per guidare la piattaforma.

- [x] Scrivere la skill con product-to-agent-skill #615 #618
- [ ] Guida per chi modella: cosa riceve il browser di chi configura *(R2)*

### F6.6 Rilascio R1 — R1 · P1 · area: infra

I cinque gate pre-deploy di dev-flow, poi il deploy con via libera umano.

- [x] compliance-audit #700
- [x] vercel-doctor
- [x] shadscan #700
- [x] launch-audit #700
- [x] app-security #700
- [ ] Deploy di produzione R1 — *in corso* #396
- [x] Un prodotto demo per pacchetto come seed #397 #715 #723

### F6.11 Sito pubblico — R1 · P1 · area: product

Il sito di chi vende la piattaforma: presentazione, settori, sicurezza, demo, contatti e pagine legali.

- [x] Home definitiva (A1) #674 #676
- [x] Prodotto, settori e sicurezza (A6, A7, A9) #674 #676
- [x] Demo del widget e richiesta di una demo (A8, A2) #674 #676
- [x] Contatti (A10) #674 #676
- [ ] Privacy, termini e cookie (A3, A11): testi definitivi e revisione legale rimandati a quando il sistema sarà pubblico *(R2)* — *in corso* #674 #676

### F6.7 Runtime del motore su npm — R2 · P2 · area: sdk

Il motore usabile in locale da terze parti.

- [ ] Pacchetto npm del motore
- [ ] Licenza e documentazione

### F6.8 Configuratore incorporabile nel sito del cliente — R1 · P1 · area: sdk

R1 leggero: widget (iframe o script) sul modello pubblicato che invia una richiesta di preventivo al commerciale. Branding avanzato, prezzo pubblico e checkout in R2.

- [x] Widget incorporabile (iframe o script) sul modello pubblicato, en e it #456 #462 #468 #474 #477 #639
- [x] Richiesta di preventivo dal sito al commerciale #456 #462 #642
- [ ] Personalizzazione grafica avanzata del widget *(R2)*
- [ ] Prezzo mostrato al pubblico *(R2)*
- [ ] Checkout dal sito *(R2)*
- [x] Codice e link di configurazione dal widget #620
- [x] Import di una configurazione nel preventivo dal codice #627
- [ ] Configuratore embedded in CRM/ERP con contesto *(R2)*
- [x] Richieste dal sito nell'app (G8) e impostazioni del widget (C8) #473 #487
- [x] Prezzo indicativo nel widget, interruttore per organizzazione #462
- [x] Sito vetrina di prova (Valbrina Serramenti, azienda inventata) con il widget #452 #456 #459 #639
- [x] Widget controllabile dagli agenti: bridge ui-sdk e WebMCP sul sito ospite (ADR 0019) #514 #527
- [x] Email al commerciale per ogni richiesta dal sito, con allegati CSV e PDF importabili nel gestionale #620
- [ ] Modalità di passaggio: il motore configura e prezza, la richiesta va al webhook o all'email del cliente senza essere salvata *(R2)*
- [x] Limiti per mittente e per organizzazione sulle richieste dal sito, con verifica che ci sia una persona #713 #717
- [x] Nel widget, perché un valore non è disponibile e ripresa da un codice (H6, H7) #683

### F6.9 Eventi e plugin — R2 · P3 · area: api

Integrazioni event-driven e sistema di plugin.

- [ ] Bus di eventi
- [ ] Sistema di plugin
- [ ] OAuth per le app dei partner e delle software house

### F6.10 Connettori ERP, CRM, PIM — R3 · P3 · area: api

Connettori verso i sistemi aziendali dei clienti.

- [ ] Connettore ERP
- [ ] Connettore CRM
- [ ] Connettore PIM
- [ ] Mappatura dei campi verso un gestionale come dato in un pacchetto, mai codice nel motore
- [ ] Connettori pronti per i gestionali più diffusi, come pacchetti da attivare con un clic

## Fase 7 — Enterprise

Metering, billing, analytics, governance avanzata, deployment dedicati e hardening.

### F7.1 Usage metering — R3 · P2 · area: billing

Configurazioni, modelli pubblicati, chiamate API, MCP, documenti, consumo AI.

- [ ] Contatori di utilizzo
- [ ] Limiti per piano

### F7.2 Billing e piani — R3 · P2 · area: billing

Starter, Professional, Enterprise, SDK Platform; il motore non si paga a token.

- [ ] Piani e prezzi
- [ ] Integrazione pagamenti

### F7.3 Analytics — R2 · P2 · area: observability

Regole più violate, tempi di configurazione, uso SDK e MCP, costi AI.

- [ ] Analytics di prodotto di base
- [ ] Analytics per organizzazione e costi AI *(R3)*
- [ ] Tasso di conversione e tempo medio di preventivazione

### F7.4 Governance avanzata — R3 · P3 · area: governance

Approvazioni multi-step, policy, report di conformità.

- [ ] Approvazioni multi-step
- [ ] Report di conformità
- [ ] Editor visuale dei flussi di approvazione con React Flow

### F7.5 Deployment dedicati — R3 · P3 · area: infra

Ambienti dedicati, private cloud, self-hosted.

- [ ] Ambiente dedicato
- [ ] Distribuzione self-hosted

### F7.6 Security hardening — R3 · P2 · area: security

Cifratura, gestione segreti, test di sicurezza periodici.

- [ ] Cifratura dei dati sensibili
- [ ] Rotazione dei segreti
- [ ] Penetration test
- [x] Azioni della CI fissate per commit, token in sola lettura, main protetto dalle regole del repository *(R1)* #686 #689
- [x] Controllo delle dipendenze in CI e ogni settimana, con un'attesa sulle versioni appena pubblicate *(R1)* #686
