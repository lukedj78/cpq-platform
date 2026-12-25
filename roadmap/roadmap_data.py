"""Roadmap source of truth: phases (GitHub milestones), features, tasks.

Each feature: (key, title, release, area, priority, summary, [tasks])
Each task: (title, release_override_or_None)
Release labels: R1 = first release (MVP: slices A, B, C), R2 = complete platform, R3 = enterprise.
"""

PHASES = [
    ("0", "Fase 0 — Discovery e architettura",
     "Validare il mercato, scrivere PRD e ADR, provare il motore con uno spike, disegnare le schermate."),
    ("1", "Fase 1 — Core Engine",
     "Metamodello, linguaggio di regole, vincoli, configurazione, spiegazioni e versioni: libreria pura e testata."),
    ("2", "Fase 2 — SaaS Foundation",
     "Monorepo, auth, organizzazioni, tenancy, RBAC, audit, dashboard e osservabilità."),
    ("3", "Fase 3 — Product Studio",
     "Le interfacce per modellare prodotti, regole e vincoli, testarli, configurarli e governarne le versioni."),
    ("4", "Fase 4 — AI Modeling",
     "Ultimo passo di R1: si fa dopo tutto il resto di R1 (scelta di Luca, 22 dicembre 2026). "
     "Dai documenti a una bozza di modello con provenienza, validata dal motore e approvata da una persona."),
    ("5", "Fase 5 — CPQ",
     "Prezzi, listini, preventivi PDF riproducibili, poi costi, margini, BOM e tempi."),
    ("6", "Fase 6 — SDK, API e MCP",
     "API REST versionata, SDK TypeScript, MCP server, webhook, integrazioni; rilascio R1."),
    ("7", "Fase 7 — Enterprise",
     "Metering, billing, analytics, governance avanzata, deployment dedicati e hardening."),
]

F = {}  # phase key -> list of features

F["0"] = [
    ("F0.1", "Controllo di mercato e posizionamento", "R1", "product", "P1",
     "Percorso founder-intelligence: concorrenti, ipotesi H1–H4, interviste reali, Playbook approvato.",
     # The interviews come after the launch: there are no companies to talk to before it (Luca, 22/12).
     [("Completare il Playbook founder-intelligence (stadi 1–13)", None),
      ("Preparare il kit di intervista per produttori e software house", "R2"),
      ("Condurre almeno 5 interviste con aziende reali", "R2"),
      ("Sintetizzare le interviste e scegliere il posizionamento", "R2"),
      ("Ottenere l'approvazione del Playbook", None)]),
    ("F0.2", "PRD e regole di scope", "R1", "product", "P1",
     "prd-from-idea con il master prompt v2 come brief: PROJECT.md, PRD.md, non-goals per release.",
     ["Scrivere PROJECT.md con prd-from-idea",
      "Scrivere PRD.md con user story e criteri di accettazione per R1",
      "Registrare le storie di R2 e R3 come scope rinviato"]),
    ("F0.3", "ADR iniziali", "R1", "docs", "P1",
     "Le decisioni difficili da cambiare, ognuna con problema, alternative, scelta, trade-off.",
     ["ADR: topologia del repository (shape 1b)",
      "ADR: motore AI (eve o Vercel AI SDK)",
      "Glossario e ADR: Constraint, Rule, Module, Capability",
      "ADR: linguaggio di regole ed espressioni",
      "ADR: isolamento dei tenant (scope applicativo + RLS)",
      "ADR: aritmetica dei prezzi e arrotondamenti",
      "ADR: residenza dei dati",
      "ADR: lint e formattazione (Biome e @shadcn/lint)"]),
    ("F0.4", "Spike del motore di vincoli", "R1", "engine", "P1",
     "Prova del rischio tecnico n.1 prima del codice definitivo, su due prodotti di settori diversi.",
     ["Spike: metamodello minimo in JSON + Zod",
      "Spike: AST delle espressioni e interprete",
      "Spike: propagazione su domini finiti e intervalli numerici",
      "Spike: spiegazioni strutturate degli esiti",
      "Spike: modello della porta industriale",
      "Spike: modello del secondo prodotto",
      "Spike: benchmark availableValues sotto 50 ms p95",
      "Spike: report e decisione sul DSL"]),
    ("F0.5", "Design system e wireframe", "R1", "ui", "P1",
     "DESIGN.md e wireframe-canvas di tutte le schermate R1, desktop e telefono, approvati.",
     ["Scrivere DESIGN.md",
      "Inventario delle schermate mappato sulle user story",
      "Wireframe delle schermate R1 approvati",
      "Wireframe delle schermate R2"]),
    ("F0.6", "Threat model iniziale", "R1", "security", "P2",
     "Minacce su tenancy, chiavi API, MCP, prompt injection dai documenti, supply chain.",
     ["Scrivere il threat model in docs/security",
      "Collegare ogni minaccia a un task di mitigazione"]),
]

F["1"] = [
    ("F1.1", "Metamodello universale", "R1", "engine", "P1",
     "Schema dichiarativo JSON versionato con validazione Zod, indipendente dal database.",
     [("Schema Product, Attribute, Option con schemaVersion", None),
      ("Tipi di attributo: boolean, integer, decimal, enum, multiEnum, string, quantity", None),
      ("Unità di misura e conversioni per quantity", None),
      ("Migrazioni tra versioni dello schema", None),
      ("Module: blocchi di prodotto attivabili con attributi, vincoli, regole e prezzi", None),
      ("Risorse quantitative consumate dai vincoli (carico, potenza, spazio)", None),
      ("ProductFamily e ProductVariant", "R2"),
      ("Tipi avanzati: date, reference, collection, tipi strutturati", "R2")]),
    ("F1.2", "Linguaggio delle espressioni", "R1", "engine", "P1",
     "AST tipizzato interpretato da codice puro: niente eval, niente codice arbitrario.",
     ["AST: logica, confronti, intervalli, appartenenza, aritmetica",
      "Type checker delle espressioni",
      "Interprete deterministico",
      "Libreria di funzioni built-in",
      "Test property-based dell'interprete"]),
    ("F1.3", "Rules engine", "R1", "engine", "P1",
     "Regole se-allora: richiede, esclude, imposta default, nasconde, con priorità.",
     [("Regole require, exclude, default, hide", None),
      ("Priorità e ordine di valutazione", None),
      ("Analisi statica: riferimenti, cicli, regole irraggiungibili, contraddizioni", None),
      ("Regole temporali", "R2")]),
    ("F1.4", "Constraint engine", "R1", "engine", "P1",
     "Vincoli hard e soft, propagazione dei domini, valori ammessi.",
     [("Vincoli hard e soft con severità", None),
      ("Propagazione su domini finiti", None),
      ("Propagazione su intervalli numerici", None),
      ("Vincoli di cardinalità e tra componenti", None),
      ("Vincoli dimensionali e di risorse", None),
      ("Riparazione: modifica minima che rende valida la configurazione", "R2"),
      ("Suggerimento di configurazioni alternative valide", "R2")]),
    ("F1.5", "Configuration engine", "R1", "engine", "P1",
     "API pura: evaluate, availableValues, stati di validità; sessione gestita fuori dal motore.",
     ["evaluate: valid, incomplete, invalid, validWithWarnings",
      "availableValues per attributo con motivo delle esclusioni",
      "Formule e valori derivati",
      "Test di determinismo",
      "Benchmark di prestazioni in CI",
      "Test di build: engine senza dipendenze da Next, React, AI, ORM"]),
    ("F1.6", "Explanation engine", "R1", "engine", "P1",
     "Ogni esito porta quali regole e vincoli hanno deciso, con i valori in gioco.",
     ["Struttura delle spiegazioni",
      "Messaggi leggibili localizzati en e it"]),
    ("F1.7", "Versioning dei modelli", "R1", "engine", "P1",
     "Versioni pubblicate immutabili, identificate da hash, confrontabili.",
     [("Versione immutabile con hash del contenuto", None),
      ("Diff tra due versioni", None),
      ("Migrazione delle configurazioni tra versioni", "R2"),
      ("Test di regressione sulle versioni pubblicate", None)]),
    ("F1.8", "Comandi di modifica del modello", "R1", "engine", "P1",
     "Un solo livello di comandi (aggiungi, modifica, rimuovi Module, attributo, Rule, Constraint) usato da UI, eve e MCP; ogni comando scrive in una bozza.",
     ["Catalogo dei comandi tipizzati con Zod",
      "Bozza come insieme di modifiche (changeset) su una versione",
      "Validazione del motore dopo ogni comando",
      "Annulla e ripeti sulla bozza",
      "Autore e canale di ogni modifica (UI o eve) nell'audit"]),
]

F["2"] = [
    ("F2.1", "Scaffold del monorepo", "R1", "infra", "P1",
     "monorepo-bootstrap shape 1b: apps/web + packages/engine, db; confini imposti.",
     ["Bootstrap monorepo shape 1b",
      "boundaries.json: engine non importa web, db, AI",
      "i18n con next-intl, locali en e it",
      "Lint del design system e guardia dei primitivi",
      "CI: typecheck, lint, test, build"]),
    ("F2.2", "Auth e organizzazioni", "R1", "auth", "P1",
     "Better Auth con plugin organizzazioni, inviti e ruoli.",
     [("Better Auth con email e password", None),
      ("Organizzazioni e inviti", None),
      ("Ruoli R1: owner, modeler, sales", None),
      ("Ruoli completi: platform owner, admin, product engineer, AI modeler, sales manager, viewer, API client", "R2"),
      ("SSO SAML/OIDC", "R3")]),
    ("F2.3", "Database e isolamento dei tenant", "R1", "db", "P1",
     "Neon + Drizzle, organization_id ovunque, scope applicativo e RLS come seconda difesa.",
     ["Schema Drizzle delle entità di dominio",
      "Livello di accesso dati con scope di organizzazione",
      "Row-Level Security su Postgres",
      "Test di accesso cross-tenant"]),
    ("F2.4", "RBAC", "R1", "auth", "P1",
     "Permessi verificati lato server su ogni Server Action, route e strumento MCP.",
     [("Matrice permessi per ruolo", None),
      ("Controllo permessi centralizzato lato server", None),
      ("Permessi granulari per risorsa", "R2")]),
    ("F2.5", "Audit log", "R1", "governance", "P1",
     "Log append-only di pubblicazioni, approvazioni, listini, chiavi API, azioni MCP.",
     ["Tabella audit append-only",
      "Registrazione degli eventi critici",
      "Consultazione dell'audit log"]),
    ("F2.6", "Dashboard", "R1", "ui", "P2",
     "Panoramica dell'organizzazione: prodotti, attività recenti.",
     [("Dashboard minima", None),
      ("Overview completa con utilizzo e attività", "R2")]),
    ("F2.7", "Workspaces", "R2", "auth", "P3",
     "Spazi di lavoro dentro un'organizzazione.",
     ["Entità Workspace e membership",
      "Scope dei prodotti per workspace"]),
    ("F2.8", "Osservabilità di base", "R1", "observability", "P2",
     "module-add observability: errori, log strutturati con request id, OpenTelemetry.",
     ["Tracking degli errori senza dati personali",
      "Log strutturati con request id",
      "Trace OpenTelemetry su motore e API",
      "Uptime check"]),
    ("F2.10", "Capability per tenant", "R1", "auth", "P1",
     "Capability = funzione della piattaforma (AI, CPQ, API, SDK, MCP…) attivabile per singola organizzazione, legata a piano e permessi.",
     [("Registro delle Capability e stato per organizzazione", None),
      ("Controllo delle Capability attive lato server su UI, API e MCP", None),
      ("Pagina di amministrazione delle Capability", None),
      ("Collegamento delle Capability ai piani", "R3")]),
    ("F2.9", "Ciclo di vita dei dati", "R2", "security", "P2",
     "Backup, retention, export e cancellazione per GDPR.",
     ["Politica di backup e restore testato",
      "Retention configurabile",
      "Export dei dati di un'organizzazione",
      "Cancellazione di un'organizzazione",
      # Dai controlli pre-rilascio (compliance-audit R1): rinviate a R2 finché il sistema è privato (Luca, 2026-12-25).
      "Export dei dati del proprio account (GDPR art. 15 e 20)",
      "Cancellazione del proprio account (GDPR art. 17)"]),
]

F["3"] = [
    ("F3.1", "Product e Attribute Studio", "R1", "ui", "P1",
     "Creare prodotti, attributi, opzioni, formule; vedere stato e versioni.",
     ["Lista e dettaglio prodotti",
      "Editor di attributi e opzioni",
      "Editor di formule con diagnostica",
      "Stato e storico delle versioni"]),
    ("F3.2", "Rules e Constraint Studio", "R1", "ui", "P1",
     "Editor visuale delle condizioni senza codice, diagnostica del motore in tempo reale.",
     [("Editor visuale di condizioni annidate", None),
      ("Editor di vincoli e regole", None),
      ("Diagnostica in tempo reale: conflitti, cicli, irraggiungibili", None),
      ("Grafo delle dipendenze tra moduli, attributi e regole", None)]),
    ("F3.7", "Editor visuale low-code con React Flow", "R1", "ui", "P1",
     "Canvas no-code: Module, attributi, Rule e Constraint come nodi, dipendenze come archi; ogni modifica passa dai comandi della bozza.",
     ["Setup React Flow con nodi dai primitivi shadcn",
      "Nodi per Module, attributi, Rule, Constraint, formule",
      "Creazione e rimozione di nodi e collegamenti",
      "Pannello proprietà del nodo con form",
      "Errori del motore mostrati sui nodi",
      "Layout automatico e navigazione di modelli grandi"]),
    ("F3.3", "Test Studio", "R1", "ui", "P1",
     "Casi di test del modello, esecuzione, simulazione di configurazioni.",
     ["Editor dei casi di test",
      "Esecuzione dei test e report",
      "Simulazione di configurazione"]),
    ("F3.4", "Configuration Studio", "R1", "ui", "P1",
     "Il flusso del commerciale: valori ammessi, spiegazioni, prezzo.",
     ["Configuratore guidato con valori ammessi",
      "Spiegazioni delle esclusioni",
      "Riepilogo configurazione e prezzo",
      "Salvataggio e ripresa della configurazione"]),
    ("F3.5", "Workflow di governance", "R1", "governance", "P1",
     "Draft, Validation, Review, Approval, Published, Deprecated.",
     [("Stati del modello e transizioni", None),
      ("Approvazione umana prima della pubblicazione", None),
      ("Vista diff tra versioni", None),
      ("Rollback a una versione precedente", "R2"),
      ("Governance Studio completo", "R2")]),
    ("F3.6", "Integration Studio", "R2", "ui", "P2",
     "API, SDK, MCP, webhook e connettori in un'unica area.",
     ["Pagina chiavi API e scope",
      "Pagina webhook e log delle consegne",
      "Pagina connettori"]),
]

F["4"] = [
    ("F4.1", "Fondamenta AI", "R1", "ai", "P1",
     "eve-agent come motore AI, AI Gateway, provider intercambiabili, policy sui dati.",
     [("Scaffold di eve-agent (eve-agent)", None),
      ("AI Gateway con provider intercambiabili", None),
      ("Policy: nessun addestramento sui dati dei clienti", None),
      ("BYOK per organizzazione", None),
      ("Tracciamento costi e token per organizzazione", None)]),
    ("F4.2", "Ingestione documenti", "R1", "ai", "P1",
     "Upload, conversione locale in Markdown, provenienza per pagina e passaggio.",
     ["Upload su Vercel Blob",
      "Conversione con anydoc in locale",
      "Indice dei passaggi con pagina e posizione",
      "Difese da prompt injection nei documenti"]),
    ("F4.3", "Agente di modellazione ed estrazione regole", "R1", "ai", "P1",
     "Dal documento a una bozza di modello valida per lo schema, con provenienza e domande.",
     ["Estrazione di attributi e opzioni",
      "Estrazione di regole, vincoli e formule",
      "Estrazione dei prezzi dal listino",
      "Lista di ambiguità e domande",
      "Output validato da Zod come bozza"]),
    ("F4.4", "Agente di generazione test", "R1", "ai", "P2",
     "Genera casi di test dal modello e dai documenti.",
     ["Generazione casi di test",
      "Esecuzione automatica sulla bozza"]),
    ("F4.5", "Revisione della bozza AI", "R1", "ui", "P1",
     "Diff tra proposta AI e modello, con fonte e fiducia; approvazione.",
     ["Vista diff con provenienza",
      "Accetta, modifica, rifiuta per elemento",
      "Tracciabilità delle modifiche AI nell'audit"]),
    ("F4.6", "Valutazione dell'AI", "R1", "ai", "P1",
     "Dataset fisso di documenti reali, grounding, invenzioni, regressione.",
     ["Dataset di documenti con risultato atteso",
      "Metrica di grounding",
      "Metrica di invenzioni",
      "Regressione al cambio di prompt o modello"]),
    ("F4.7", "Discovery Agent: il cliente racconta il prodotto a eve", "R1", "ai", "P1",
     "Intervista guidata con tecnici ed esperti; eve costruisce la bozza e chiede quando manca un'informazione.",
     ["Intervista guidata da eve",
      "Trascrizione in conoscenza con provenienza",
      "Domande di chiarimento invece di regole inventate",
      "Bozza di modello dall'intervista"]),
    ("F4.12", "Modifica del modello in conversazione con eve", "R1", "ai", "P1",
     "Il cliente chiede a eve di aggiungere, togliere o cambiare Module, Rule e Constraint; eve usa gli stessi comandi della UI.",
     ["Tool di eve sui comandi di modifica della bozza",
      "Eve spiega le modifiche proposte e il loro effetto",
      "Stessa approvazione umana della UI prima della pubblicazione",
      "Eval: modifiche corrette su richieste reali"]),
    ("F4.8", "Consistency Agent", "R2", "ai", "P2",
     "Contraddizioni e informazioni mancanti tra fonti.",
     ["Confronto tra fonti",
      "Report di contraddizioni"]),
    ("F4.9", "Configurare a parole con eve (Configuration Assistant)", "R1", "ai", "P1",
     "Chi vende (Marco) o il cliente finale (Anna) scrive cosa vuole; eve chiede solo ciò che manca e propone, il motore decide. Scritta, alla fine della fase 4 (scelta di Luca, 22 dicembre 2026); la voce è in R2 (F4.13).",
     ["Configurazione da una frase libera di chi vende o del cliente finale, nell'app e nel widget",
      "Domande una alla volta, solo su ciò che manca alla configurazione",
      "Proposte solo tra i valori ammessi dal motore",
      "Spiegazione in parole dei blocchi del motore (vincoli e regole che escludono un valore)",
      "3D e prezzo aggiornati accanto alla conversazione, dal motore",
      "Invio confermato da una persona: eve non invia né salva da sola",
      "Eval: configurazioni corrette da richieste reali, nessun valore fuori dal modello, domande solo su ciò che manca"]),
    ("F4.13", "Configurare a voce con eve", "R2", "ai", "P2",
     "La stessa configurazione a parole di F4.9, parlando invece di scrivere.",
     ["Configurazione a voce: trascrizione e risposta, con lo stesso flusso di F4.9"]),
    ("F4.10", "Knowledge: wiki di eve, grafo della conoscenza e RAG ibrido", "R2", "ai", "P1",
     "eve mantiene una wiki per tenant che il tecnico corregge; un grafo collega fonte, pagina della wiki e Module, Rule, Constraint; la ricerca è ibrida (vettori + grafo) in Postgres. La conoscenza alimenta eve, non decide mai: decide il motore (ADR 0015).",
     ["Indicizzazione della conoscenza",
      "Ricerca con citazioni"]),
    ("F4.11", "Model Maintenance Agent", "R3", "ai", "P3",
     "Propone aggiornamenti quando cambiano documenti o condizioni.",
     ["Rilevamento cambi nelle fonti",
      "Proposta di nuova bozza"]),
]

F["5"] = [
    ("F5.1", "Pricing engine", "R1", "pricing", "P1",
     "Prezzi deterministici e tracciabili, mai in virgola mobile.",
     ["Importi decimali a precisione fissa",
      "Prezzo base, per opzione, per formula dimensionale",
      "Prezzi a scaglioni per quantità",
      "Sconti e maggiorazioni",
      "IVA e valute",
      "Listini per cliente e validità temporale",
      "Dettaglio di calcolo riga per riga"]),
    ("F5.2", "Preventivi", "R1", "pricing", "P1",
     "Preventivo legato a versione di modello e listino, PDF riproducibile.",
     ["Entità preventivo con versioni",
      "Generazione PDF",
      "Ricostruzione del preventivo dalla versione salvata"]),
    ("F5.3", "Clienti", "R1", "pricing", "P2",
     "Anagrafica clienti minima per listini e preventivi.",
     [("Anagrafica clienti", None),
      ("Condizioni commerciali per cliente", "R2")]),
    ("F5.4", "Costi e margini", "R2", "pricing", "P2",
     "Costi fissi, variabili, di produzione, margini.",
     ["Modello dei costi",
      "Calcolo del margine",
      "Soglie di margine"]),
    ("F5.5", "Distinta base (BOM)", "R2", "pricing", "P2",
     "BOM generata dalla configurazione.",
     ["Generazione BOM",
      "Export BOM"]),
    ("F5.6", "Tempi e logistica", "R2", "pricing", "P3",
     "Tempi di produzione, costi logistici, tempi di consegna.",
     ["Tempi di produzione",
      "Costi logistici",
      "Stima della consegna"]),
    ("F5.7", "Approvazioni commerciali", "R2", "governance", "P2",
     "Sconti oltre soglia richiedono approvazione.",
     ["Regole di approvazione",
      "Flusso di approvazione del preventivo"]),
]

F["6"] = [
    ("F6.1", "API REST v1", "R1", "api", "P1",
     "API versionata per SDK e integrazioni, con chiavi per tenant.",
     ["Chiavi API con scope",
      "Endpoint configurazioni, validazione, prezzi, preventivi",
      "Idempotency key, paginazione, errori coerenti",
      "Specifica OpenAPI",
      "Rate limiting"]),
    ("F6.2", "SDK TypeScript", "R1", "sdk", "P1",
     "Client ufficiale della API v1.",
     [("Client con retry e timeout", None),
      ("Verifica delle firme dei webhook", None),
      ("Seconda app di esempio che usa l'SDK", None),
      ("Tipi generati dal modello di prodotto", "R2")]),
    ("F6.3", "MCP server", "R1", "mcp", "P1",
     "Stessi servizi, permessi e audit della API; le modifiche creano solo bozze.",
     [("Strumenti di configurazione, validazione, prezzo", None),
      ("Strumenti di modellazione che creano bozze", None),
      ("Autenticazione, scope e rate limiting MCP", None),
      ("Strumenti di governance: confronta versioni, richiedi approvazione", None),
      ("Strumenti di knowledge", "R2")]),
    ("F6.4", "Webhook", "R1", "api", "P2",
     "Eventi firmati verso sistemi esterni.",
     ["Webhook firmati",
      "Eventi model.published e quote.created",
      "Retry e log delle consegne"]),
    ("F6.5", "Skill dell'agente per il prodotto", "R1", "docs", "P2",
     "product-to-agent-skill: la skill che un coding agent usa per guidare la piattaforma.",
     ["Scrivere la skill con product-to-agent-skill"]),
    ("F6.6", "Rilascio R1", "R1", "infra", "P1",
     "I cinque gate pre-deploy di dev-flow, poi il deploy con via libera umano.",
     ["compliance-audit",
      "vercel-doctor",
      "shadscan",
      "launch-audit",
      "app-security",
      "Deploy di produzione R1"]),
    ("F6.7", "Runtime del motore su npm", "R2", "sdk", "P2",
     "Il motore usabile in locale da terze parti.",
     ["Pacchetto npm del motore",
      "Licenza e documentazione"]),
    ("F6.8", "Configuratore incorporabile nel sito del cliente", "R1", "sdk", "P1",
     "R1 leggero: widget (iframe o script) sul modello pubblicato che invia una richiesta di preventivo al commerciale. Branding avanzato, prezzo pubblico e checkout in R2.",
     [("Widget incorporabile (iframe o script) sul modello pubblicato, en e it", None),
      ("Richiesta di preventivo dal sito al commerciale", None),
      ("Personalizzazione grafica avanzata del widget", "R2"),
      ("Prezzo mostrato al pubblico", "R2"),
      ("Checkout dal sito", "R2")]),
    ("F6.9", "Eventi e plugin", "R2", "api", "P3",
     "Integrazioni event-driven e sistema di plugin.",
     ["Bus di eventi",
      "Sistema di plugin"]),
    ("F6.10", "Connettori ERP, CRM, PIM", "R3", "api", "P3",
     "Connettori verso i sistemi aziendali dei clienti.",
     ["Connettore ERP",
      "Connettore CRM",
      "Connettore PIM"]),
]

F["7"] = [
    ("F7.1", "Usage metering", "R3", "billing", "P2",
     "Configurazioni, modelli pubblicati, chiamate API, MCP, documenti, consumo AI.",
     ["Contatori di utilizzo",
      "Limiti per piano"]),
    ("F7.2", "Billing e piani", "R3", "billing", "P2",
     "Starter, Professional, Enterprise, SDK Platform; il motore non si paga a token.",
     ["Piani e prezzi",
      "Integrazione pagamenti"]),
    ("F7.3", "Analytics", "R2", "observability", "P2",
     "Regole più violate, tempi di configurazione, uso SDK e MCP, costi AI.",
     [("Analytics di prodotto di base", None),
      ("Analytics per organizzazione e costi AI", "R3")]),
    ("F7.4", "Governance avanzata", "R3", "governance", "P3",
     "Approvazioni multi-step, policy, report di conformità.",
     ["Approvazioni multi-step",
      "Report di conformità",
      "Editor visuale dei flussi di approvazione con React Flow"]),
    ("F7.5", "Deployment dedicati", "R3", "infra", "P3",
     "Ambienti dedicati, private cloud, self-hosted.",
     ["Ambiente dedicato",
      "Distribuzione self-hosted"]),
    ("F7.6", "Security hardening", "R3", "security", "P2",
     "Cifratura, gestione segreti, test di sicurezza periodici.",
     ["Cifratura dei dati sensibili",
      "Rotazione dei segreti",
      "Penetration test"]),
]

LABELS = {
    "release": [("release: R1", "0e8a16", "Primo rilascio (MVP: fette A, B, C)"),
                ("release: R2", "fbca04", "Piattaforma completa"),
                ("release: R3", "d93f0b", "Enterprise")],
    "tipo": [("tipo: feature", "5319e7", "Feature della roadmap"),
             ("tipo: task", "c5def5", "Task di una feature"),
             ("tipo: spike", "bfdadc", "Esperimento a tempo"),
             ("tipo: adr", "d4c5f9", "Decisione architetturale"),
             ("tipo: bug", "b60205", "Bug")],
    "priority": [("priority: P1", "b60205", "Alta"),
                 ("priority: P2", "fbca04", "Media"),
                 ("priority: P3", "0e8a16", "Bassa")],
    "area": [(f"area: {a}", "1d76db", "") for a in
             ["product", "docs", "engine", "ui", "security", "infra", "auth", "db",
              "governance", "observability", "ai", "pricing", "api", "sdk", "mcp", "billing"]],
}



# ---------------------------------------------------------------------------
# Aggiornamento 2026-12-19: core agnostico, pacchetti di settore, spunti Hive
# (decisione di Luca: configuratori agnostici alla base, riferimenti specifici
# per settore merceologico in pacchetti installabili; motore sempre deterministico)
# ---------------------------------------------------------------------------
def _feat(key):
    for ph in F.values():
        for i, f in enumerate(ph):
            if f[0] == key:
                return ph, i
    raise KeyError(key)

def _add_tasks(key, tasks):
    ph, i = _feat(key)
    f = list(ph[i]); f[6] = list(f[6]) + tasks; ph[i] = tuple(f)

def _add_feature(after_key, feat):
    ph, i = _feat(after_key)
    ph.insert(i + 1, feat)

# R1: quattro funzioni generiche
_add_tasks("F5.2", ["Preventivo a posizioni: più configurazioni con quantità e riferimento",
                    "Voci extra e manuali: posa, trasporto, smaltimento, voce libera",
                    "Riconfigurare una posizione con nuova versione e storico",
                    ("Modelli di documento con il marchio", "R2")])
_add_tasks("F1.1", ["Tabelle dati di riferimento richiamabili da Rule, Constraint e formule",
                    "Import di tabelle dati da Excel con mappatura delle colonne"])
_add_feature("F3.7", ("F3.8", "Rappresentazione 2D", "R1", "engine", "P1",
     "Disegno tecnico generato da uno schema dichiarativo nel modello: stesso input, stesso disegno. Vale per qualsiasi prodotto.",
     ["Schema di disegno dichiarativo nel metamodello",
      "Renderer SVG deterministico (pianta e prospetto, quote)",
      "Disegno nel configuratore e nel PDF del preventivo",
      "Editor dello schema con anteprima"]))
# Il task 3D di F3.8 (era F3.8.5, R2) e' diventato la feature F3.10 in R1.
_add_tasks("F6.8", ["Codice e link di configurazione dal widget",
                    "Import di una configurazione nel preventivo dal codice",
                    ("Configuratore embedded in CRM/ERP con contesto", "R2")])
# R1: pacchetti di settore
_add_feature("F1.8", ("F1.9", "Pacchetti di settore (Industry Pack)", "R1", "engine", "P1",
     "Module, template, tabelle dati e regole tipiche di un settore, installabili su un tenant senza codice di settore nel motore.",
     ["Formato del pacchetto versionato (Module, template, tabelle, regole)",
      "Installazione e aggiornamento di un pacchetto su un tenant",
      "Nuovo prodotto da template del pacchetto",
      "Pacchetto Tende e pergole (primo cliente demo)",
      "Pacchetto Serramenti",
      ("Galleria dei pacchetti e pacchetti di terze parti", "R2")]))
_add_tasks("F0.3", ["ADR: core agnostico e pacchetti di settore",
                    "ADR: il motore decide, eve propone (determinismo)"])
_add_tasks("F0.5", ["Decidere le due modalità del configuratore: guidata e compatta"])
_add_tasks("F6.6", ["Un prodotto demo per pacchetto come seed"])
# R1: console della piattaforma multi-tenant
_add_feature("F2.10", ("F2.12", "Console della piattaforma", "R1", "auth", "P1",
     "Area separata per chi gestisce la piattaforma: tenant, Capability e limiti, pacchetti, accesso di supporto tracciato.",
     ["Elenco dei tenant con piano, stato e consumo",
      "Scheda tenant: Capability, limiti, membri, pacchetti",
      "Nuovo tenant con invito dell'owner",
      "Accesso di supporto a tempo, con motivo, visibile al cliente",
      "Utenti della piattaforma: elenco, blocco, chiusura delle sessioni (plugin admin di Better Auth)",
      "Accesso come utente a tempo, con motivo, nel registro del tenant e con banner nell'app",
      "Ruoli e permessi della piattaforma con lo stesso access control dei tenant",
      "Impostazioni della piattaforma: generale, accesso e sicurezza, email, AI ed eve, nuovi tenant, manutenzione",
      ("Stato della piattaforma e incidenti", "R2")]))
_add_tasks("F2.2", ["Accesso senza password: passkey e codice OTP via email",
                    "Email con Resend e template React Email + Tailwind",
                    "Redirect di tutte le email all'indirizzo di sviluppo fuori produzione"])
_add_tasks("F0.3", ["ADR: accesso senza password", "ADR: email con Resend e React Email"])
# R2: spunti Hive
_add_feature("F4.12", ("F4.13", "Da documento del cliente a preventivo", "R2", "ai", "P1",
     "eve legge abaco, pianta, capitolato o schizzo e propone le posizioni; il motore valida, il commerciale conferma.",
     ["Spike sui documenti reali dei primi clienti",
      "Proposta delle posizioni con provenienza",
      "Revisione e conferma nel preventivo"]))
_add_feature("F2.12", ("F2.11", "Organizzazioni collegate e portale rivenditori", "R2", "auth", "P1",
     "Il produttore dà accesso ai rivenditori, ognuno con listino netto, ricarico e preventivo con il proprio marchio.",
     ["Ruolo dealer e organizzazioni collegate",
      "Listini a cascata e ricarico",
      "Preventivo con il marchio del rivenditore"]))
_add_feature("F2.11", ("F2.13", "Marchio dell'organizzazione (white label)", "R2", "auth", "P2",
     "Ogni organizzazione usa logo, colori, carattere e dominio propri in app, email, preventivi e widget. Il marchio è un dato, non codice: non tocca il motore.",
     ["Token del marchio per organizzazione: logo, icona, colori, carattere, angoli",
      "Marchio applicato ad app, email, preventivi PDF e widget",
      "Capability White label e controllo del contrasto",
      "Dominio personalizzato con verifica DNS e certificato"]))
_add_feature("F5.7", ("F5.8", "Ordini", "R2", "pricing", "P2",
     "Da preventivo accettato a ordine, con conferma d'ordine generata.",
     ["Entità ordine e stati",
      "Conferma d'ordine PDF",
      ("Ricambi di una configurazione venduta", "R3")]))
_add_tasks("F5.4", ["Costo della manodopera: officina, preparazione, posa"])
_add_tasks("F3.4", [("Modalità compatta del configuratore per esperti", "R2")])
_add_tasks("F7.3", ["Tasso di conversione e tempo medio di preventivazione"])
_add_tasks("F1.4", [("Cambio di materiale o sistema a metà preventivo", "R2")])
# Knowledge (ADR 0015): provenienza in R1, wiki, grafo e RAG ibrido in R2
_add_tasks("F0.3", ["ADR: conoscenza — wiki di eve, grafo e RAG ibrido in Postgres"])
_add_tasks("F4.3", ["Provenienza obbligatoria: ogni elemento proposto da eve punta a fonte, pagina e passaggio"])
_add_tasks("F4.10", ["Pezzi di documento con embedding in pgvector, per tenant",
                     "Wiki per tenant scritta e aggiornata da eve da interviste e documenti",
                     "Editor della wiki per il tecnico, con storico e fonte di ogni frase",
                     "Collegamenti fonte → pagina della wiki → Module, Rule, Constraint in tabelle Postgres",
                     "Vista del grafo della conoscenza in stile Obsidian con il Knowledge Graph di ui-agent, con grafo locale e [[wikilink]]",
                     "Ricerca ibrida: vettori più espansione sul grafo, con citazioni",
                     "eve usa wiki e grafo per proporre, mai per decidere validità o prezzi",
                     "Eval: risposte e proposte con la fonte giusta"])
# Editor React Flow: viste aggiuntive
_add_tasks("F3.7", ["Costruttore visuale di una Rule: condizioni AND/OR come nodi",
                    "Grafo delle dipendenze e dei conflitti con cicli ed errori del motore",
                    "Vista Module e Capability: chi fornisce e chi richiede",
                    "Diff visuale tra versioni sul grafo",
                    "Proposte di eve sul grafo, da accettare o rifiutare",
                    "Simulazione di una configurazione sul grafo, con il motivo di ogni esclusione"])

# Dicembre 2026: configuratori per linea di prodotto, pacchetti dalla console, tavole
_add_tasks("F1.9", ["Caricamento di un pacchetto dalla console: zip o cartella di JSON, controlli al caricamento",
                    "Report di validazione del pacchetto: formato, coerenza dei dati, motore, applicazione",
                    "Pubblicazione di una versione immutabile del pacchetto, con conferma degli avvisi",
                    "Ritiro di una versione e assegnazione dei pacchetti ai tenant"])
_add_feature("F3.8", ("F3.9", "Configuratori per linea di prodotto", "R1", "ui", "P1",
     "Un configuratore per ogni linea di prodotto, creato da un pacchetto di settore; le linee raccolgono i prodotti nel catalogo e nella scelta del prodotto.",
     ["Configuratori: uno per linea di prodotto, ognuno dal suo pacchetto (D43)",
      "Nuovo configuratore: nome e pacchetto di settore (D44)",
      "Linee di prodotto che contengono i prodotti, nel catalogo e nella scelta (D1, G18)",
      "Archiviare, eliminare se vuoto e ripristinare un configuratore, con cosa contiene e l'avviso del widget (D47, D43)",
      "Impostazioni del prodotto con «Archivia il prodotto» (D22)"]))
_add_tasks("F0.5", ["Design system ui-agent e confronto pagina = tavola in CI",
                    "Schermate R1 allineate alle tavole: accesso, catalogo, configuratore, configurazioni, preventivi, membri, email",
                    "Tavole della console della piattaforma e del marchio white label"])

_add_tasks("F1.9", ["Scheda del pacchetto nella console: contenuto, versioni, tenant, download"])
_add_tasks("F1.9", ["Aggiornare un prodotto alla nuova versione del pacchetto: confronto a tre, conflitti, nuova bozza (D45, D46)"])
# R1: vista 3D (il cuore visivo del configuratore). Il renderer legge solo la VisualDescription del motore.
_add_feature("F3.9", ("F3.10", "Vista 3D con Babylon.js", "R1", "ui", "P1",
     "Scena 3D generata dalla descrizione visiva deterministica del motore: il motore decide, Babylon.js mostra. Si parte dal viewer-3d di ui-agent (Babylon.js, WebGPU/WebGL, snapshot) e dai blocchi del configuratore 3D; le parti (glTF o generatori parametrici) arrivano dai pacchetti di settore, mai dal motore.",
     ["ADR: Babylon.js (viewer-3d di ui-agent) come renderer della VisualDescription",
      "Tavole della vista 3D nel configuratore e nel widget, dai blocchi 3D di ui-agent",
      "Spike: pergola in 3D da describeVisual nel viewer-3d",
      "Libreria delle parti nel pacchetto di settore (glTF e generatori parametrici)",
      "Vista 3D nel configuratore con le parti cambiate evidenziate",
      "Vista 3D nel widget del sito",
      "Immagine della scena 3D nel PDF del preventivo (snapshot del viewer)"]))

# Tavola G27 (Luca, 2026-12-21), dal confronto con altri configuratori.
_add_tasks("F3.10", ["Nuova disposizione del configuratore: passi in alto, 3D a sinistra, scelte a destra, preventivo nella barra in basso (G27)",
                     "Errore sulla misura con il limite e il pulsante per usarlo; differenze di prezzo con il segno",
                     "Avviso prima di cambiare altre scelte: cosa cambia e il nuovo prezzo, calcolati dal motore",
                     "Cursore sotto ogni misura, sullo stesso intervallo del campo",
                     "Colori con campione e codice RAL nel configuratore e nel widget, dai pacchetti di settore; lo stesso colore nel 3D (G27)",
                     "Scelte condizionali: si vede solo ciò che le scelte precedenti lasciano aperto, e una domanda con una sola risposta non si fa",
                     "Passi: fatto o cosa manca, valori proposti compresi; «Avanti» chiuso finché mancano scelte obbligatorie; le scelte facoltative si tolgono"])

def iter_features():
    for key, title, _desc in PHASES:
        for feat in F[key]:
            fkey, ftitle, rel, area, prio, summary, tasks = feat
            norm = []
            for t in tasks:
                if isinstance(t, tuple):
                    norm.append((t[0], t[1] or rel))
                else:
                    norm.append((t, rel))
            yield key, title, fkey, ftitle, rel, area, prio, summary, norm


def task_kind(feature_key, title):
    if title.startswith("Spike:"):
        return "tipo: spike"
    if title.startswith("ADR:"):
        return "tipo: adr"
    return "tipo: task"
_add_tasks("F2.6", ["Home dell'app allineata alla tavola C1 (oggi pagina provvisoria con deroga nel board-check)"])

# Dicembre 2026: widget sul sito del cliente e sito vetrina di prova
_add_tasks("F6.8", ["Richieste dal sito nell'app (G8) e impostazioni del widget (C8)",
                    "Prezzo indicativo nel widget, interruttore per organizzazione",
                    "Sito vetrina di prova (Valbrina Serramenti, azienda inventata) con il widget"])
_add_tasks("F6.8", ["Widget controllabile dagli agenti: bridge ui-sdk e WebMCP sul sito ospite (ADR 0019)"])
_add_tasks("F2.12", [("Ruoli della piattaforma modificabili dalla pagina, con nuovi ruoli (oggi fissati nel codice, P20 in sola lettura)", "R2")])
# Dicembre 2026: collegamento ai gestionali dei clienti (webhook sui momenti che contano, API, connettori come dati)
_add_tasks("F5.2", ["Stato del preventivo: inviato, accettato, rifiutato, con data e autore"])
_add_tasks("F6.1", ["Riferimento esterno su preventivi e richieste: il gestionale li segna come importati"])
_add_tasks("F6.4", ["Evento request.created per le richieste arrivate dal widget",
                    "Evento quote.accepted per il preventivo accettato",
                    "Payload con l'istantanea calcolata dal motore: righe, prezzi, versione del modello e del listino",
                    "Catalogo degli eventi e guida per chi integra un gestionale",
                    ("Evento order.created per l'ordine dal preventivo accettato", "R2")])
_add_tasks("F6.9", [("OAuth per le app dei partner e delle software house", "R2")])
_add_tasks("F6.10", [("Mappatura dei campi verso un gestionale come dato in un pacchetto, mai codice nel motore", "R3")])

# Dicembre 2026: le deroghe al board-check venivano da tavole rimaste indietro e da catture che cambiavano ogni giorno
_add_tasks("F0.5", ["Tavole riallineate alle scelte approvate («In arrivo» spento, contatori, C29) e catture con orologio fisso su database nuovo"])
# Dicembre 2026: ditte senza tecnici e chi non vuole lasciare i dati da noi (chiamata con Luca)
_add_tasks("F6.8", ["Email al commerciale per ogni richiesta dal sito, con allegati CSV e PDF importabili nel gestionale",
                    ("Modalità di passaggio: il motore configura e prezza, la richiesta va al webhook o all'email del cliente senza essere salvata", "R2")])
_add_tasks("F6.4", ["Guida a Zapier e Make sui webhook, per chi non ha sviluppatori"])
_add_tasks("F6.10", [("Connettori pronti per i gestionali più diffusi, come pacchetti da attivare con un clic", "R3")])
_add_tasks("F0.5", ["Tabelle e badge con cifre proporzionali come le tavole (D1 e Z13 di nuovo sotto il 2%)",
                    "La CI rifà il confronto pagina = tavola su tutte le schermate costruite"])
# Dicembre 2026: le pagine di sistema (Z), a partire dalla 404
_add_tasks("F2.1", ["Pagina 404 dell'app allineata alla tavola Z1, in ogni lingua"])
# Dicembre 2026: le attività del threat model, approvate da Luca il 2026-12-24
_add_tasks("F6.8", ["Limiti per mittente e per organizzazione sulle richieste dal sito, con verifica che ci sia una persona"])
_add_tasks("F2.2", ["Tentativi di accesso contati in un solo posto per tutte le istanze del server"])
_add_tasks("F6.3", ["Pagina degli agenti autorizzati, con revoca dell'accesso"])
_add_tasks("F7.6", [("Azioni della CI fissate per commit, token in sola lettura, main protetto dalle regole del repository", "R1"),
                    ("Controllo delle dipendenze in CI e ogni settimana, con un'attesa sulle versioni appena pubblicate", "R1")])
_add_tasks("F4.6", ["Valutazioni con testi ostili nei dati (nomi, note, documenti) su MCP ed eve"])
_add_tasks("F6.5", [("Guida per chi modella: cosa riceve il browser di chi configura", "R2")])
# Dicembre 2026: le schermate di R1 con la tavola approvata e senza attività, tenute tutte da Luca il 2026-12-24
_add_tasks("F3.5", ["Pagina Revisioni: le bozze in attesa di approvazione (K5)",
                    "Email di revisione da approvare e versione pubblicata (M5, M6)"])
_add_tasks("F2.2", ["Impostazioni dell'organizzazione (C9)",
                    "Profilo e lingua (C10)",
                    "Recupero dell'accesso e invito alla passkey (B8, B9)",
                    "Link scaduto e sessione scaduta (Z7, Z9)",
                    "Email di nuovo accesso da un dispositivo (M16)"])
_add_tasks("F1.9", ["Pacchetti di settore nelle impostazioni: installati, disponibili e dettaglio (C20, C30)"])
_add_tasks("F2.4", ["Scheda del membro (C25)",
                    "Trasferimento della proprietà (C27)",
                    "Operatori della piattaforma (P10)"])
_add_tasks("F2.1", ["Pagine di errore, offline e troppe richieste (Z2, Z6, Z8)"])
_add_tasks("F2.10", ["Pagina senza permesso o Capability non attiva (Z3)"])
_add_tasks("F2.6", ["Notifiche e preferenze (C21, C22)",
                    "Ricerca, comandi e scorciatoie (C23, C24, C31)",
                    "Primi passi (B13)"])
_add_tasks("F1.1", ["Import ed export del modello in JSON (D33)"])
_add_tasks("F3.3", ["Storico delle esecuzioni dei test (E6)"])
_add_tasks("F4.1", ["Attività di eve (F9)"])
_add_tasks("F6.4", ["Dettaglio della consegna ed email per webhook che non risponde (C28, M7)"])
_add_tasks("F6.8", ["Nel widget, perché un valore non è disponibile e ripresa da un codice (H6, H7)"])
_add_tasks("F2.12", ["Registro della piattaforma ed email inviate (P8, P12)",
                     "Email di benvenuto al tenant e di accesso di supporto (M10, M15)"])
_add_feature("F6.6", ("F6.11", "Sito pubblico", "R1", "product", "P1",
     "Il sito di chi vende la piattaforma: presentazione, settori, sicurezza, demo, contatti e pagine legali.",
     [("Home definitiva (A1)", None),
      ("Prodotto, settori e sicurezza (A6, A7, A9)", None),
      ("Demo del widget e richiesta di una demo (A8, A2)", None),
      ("Contatti (A10)", None),
      ("Privacy, termini e cookie (A3, A11): testi definitivi e revisione legale rimandati a quando il sistema sarà pubblico", "R2")]))
