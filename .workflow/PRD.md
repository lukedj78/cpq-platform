# CPQ Platform — PRD

Fonti: `PROJECT.md`, Playbook approvato v1 (`founder/founder-playbook.md`), brief (`_source/brief.md`, master prompt v2), roadmap (`../roadmap/roadmap.md`). L'MVP di questo PRD è la release **R1** della roadmap, approvata per intero dal founder il 19 dicembre 2026 (Playbook §20).

## Problem

Un'azienda di serramenti riceve una richiesta: una finestra a due ante 1400×1600 in PVC, colore noce, con zanzariera. Il commerciale deve sapere quali profili reggono quelle misure, quali colori esistono per quel profilo, se la zanzariera è compatibile con l'apertura, e quanto costa tutto con le maggiorazioni dimensionali. Queste regole stanno nella testa del tecnico e in listini PDF ed Excel. Il preventivo richiede tempo, gli errori si scoprono in produzione, e il cliente finale non può configurare nulla dal sito dell'azienda (Playbook §3, ipotesi H2, H3).

## Solution overview

Il tecnico racconta il prodotto a **eve**, l'assistente AI, o le carica listini e schede tecniche. Eve costruisce una **bozza** del modello: Module, attributi, Rule, Constraint, formule e prezzi, ognuno con la sua fonte, e chiede quando un'informazione manca invece di inventarla. Il **motore deterministico** valida la bozza; una persona la rivede e la approva; la pubblicazione crea una versione immutabile.

Da lì il modello si modifica in due modi equivalenti: chiedendo a eve, o dall'**editor visuale low-code** (React Flow), dove Module, attributi, Rule e Constraint sono nodi. Entrambi passano dagli stessi comandi, dalla stessa bozza e dalla stessa approvazione.

Il commerciale configura il prodotto: il motore mostra a ogni passo solo i valori ammessi e spiega perché gli altri sono esclusi, calcola il prezzo riga per riga e genera un preventivo PDF ricostruibile. Il cliente finale configura dal **widget** incorporato nel sito dell'azienda e invia una richiesta di preventivo. Lo stesso motore è disponibile ad altre applicazioni tramite **API REST, SDK TypeScript e MCP**.

La piattaforma è **multi-tenant**: ogni organizzazione ha dati isolati, ruoli, e le sue **Capability** attive (AI, CPQ, API, SDK, MCP). Chi gestisce la piattaforma crea i tenant, ne regola Capability e limiti e accede per supporto solo a tempo e con un motivo visibile al cliente.

**Core agnostico, pacchetti di settore.** Il motore e il metamodello non conoscono nessun settore: finestre, tende, pergole o armadi sono solo modelli. Ciò che è tipico di un settore merceologico (Module ricorrenti, template di prodotto, tabelle dati, regole tipiche) vive in un **pacchetto di settore** installabile su un tenant, senza codice dedicato nel motore. Serramenti e Tende e pergole sono i primi due pacchetti. Sono generiche anche quattro funzioni di R1: preventivo a posizioni con voci extra, disegno tecnico 2D generato da uno schema dichiarativo, tabelle dati importabili da Excel, codice di configurazione dal widget.

**Il motore decide, eve propone.** Valori ammessi, validità, prezzi, distinta e disegno li calcola solo il motore deterministico: stessa configurazione e stessa versione danno sempre lo stesso risultato. eve legge, chiede e propone; una proposta entra nel modello solo quando una persona la accetta nella bozza e il motore la valida.

**Conoscenza.** In R1 ogni elemento proposto da eve punta alla sua fonte (documento, pagina, passaggio). In R2 eve mantiene una **wiki per tenant**, scritta da interviste e documenti e corretta dal tecnico; un **grafo della conoscenza** collega fonte → pagina della wiki → Module, Rule e Constraint e si naviga in stile Obsidian con il componente Knowledge Graph di ui-agent (pagine collegate da `[[wikilink]]`, grafo a forze, grafo locale di ogni pagina); la ricerca è **ibrida** (vettori più collegamenti del grafo), tutta in Postgres. La conoscenza alimenta eve, non decide mai (ADR 0015).

## Glossario

| Termine | Definizione |
| --- | --- |
| Constraint | Condizione che deve valere sempre; hard (blocca) o soft (avviso) |
| Rule | Se X allora Y: richiede, esclude, imposta default, nasconde; con priorità |
| Module | Blocco di prodotto attivabile o rimovibile con i suoi attributi, Constraint, Rule e prezzi |
| Capability | Funzione della piattaforma attivabile per singola organizzazione, legata a piano e permessi |
| Pacchetto di settore (Industry Pack) | Insieme versionato di Module, template di prodotto, tabelle dati e regole tipiche di un settore merceologico, installabile su un tenant; nessun codice nel motore |
| Configuratore | Linea di prodotti di un'organizzazione (per esempio Serramenti, poi Mobili), nata da un pacchetto di settore; contiene più prodotti (porte, finestre, zanzariere), ciascuno con le sue versioni. Il venditore e il widget aprono un configuratore con tutti i suoi prodotti. Un'organizzazione ne ha uno o più (Luca, 20 dic 2026) |
| Tabella dati | Dati di riferimento (colori, profili, materiali, zone) richiamabili da Rule, Constraint, formule e prezzi; importabile da Excel e versionata con il modello |
| Wiki di eve | Pagine per tenant scritte e aggiornate da eve a partire da interviste e documenti, corrette dal tecnico; ogni frase ha la sua fonte. Alimenta le proposte, non decide (R2) |
| Grafo della conoscenza | Collegamenti fonte → pagina della wiki → Module, Rule, Constraint, salvati in Postgres e mostrati in stile Obsidian con il Knowledge Graph di ui-agent (R2) |
| Posizione | Riga di un preventivo: una configurazione con quantità e riferimento; un preventivo ha più posizioni e voci extra |

## User stories (MVP = R1)

R1 è più ampio delle 3–5 storie consigliate da dev-flow: il founder ha scelto lo sviluppo completo di R1 (Playbook §20). Le storie sono ordinate come le tre fette del brief.

- **US-1. Organizzazione e accessi.** Come titolare, voglio creare la mia organizzazione, invitare tecnico e commerciali con un ruolo, e attivare le Capability che uso, così che ognuno veda solo i dati della mia azienda e faccia solo ciò che gli spetta. Si entra senza password, con passkey o codice via email.
  - Acceptance: registrazione e login; inviti con ruolo owner, modeler o sales; Capability attivabili per organizzazione e verificate lato server su UI, API e MCP; nessun dato di un'organizzazione è leggibile da un'altra (test cross-tenant); audit delle azioni critiche.
- **US-2. Modellare un prodotto a mano.** Come tecnico, voglio definire Module, attributi, opzioni, Rule, Constraint, formule e listino dall'editor visuale, così che il prodotto sia descritto senza scrivere codice.
  - Acceptance: editor React Flow con nodi per Module, attributi, Rule, Constraint, formule; ogni modifica passa dai comandi della bozza con annulla e ripeti; il motore mostra subito errori, cicli, regole irraggiungibili e contraddizioni sui nodi; la finestra e la tenda da sole di test sono modellabili senza modifiche al codice.
- **US-3. Testare e pubblicare.** Come tecnico, voglio scrivere casi di test, vedere la differenza con la versione precedente e pubblicare dopo approvazione, così che i commerciali usino solo modelli verificati.
  - Acceptance: casi di test eseguibili e report; stati Draft, Validation, Review, Approval, Published, Deprecated; diff tra versioni; la versione pubblicata è immutabile e identificata da un hash; nessuna pubblicazione senza approvazione umana.
- **US-4. Raccontare il prodotto a eve.** Come tecnico, voglio descrivere il prodotto a eve in conversazione o caricarle listini e schede tecniche, così che la bozza del modello si costruisca da sola e io debba solo correggerla.
  - Acceptance: intervista guidata; upload di PDF ed Excel convertiti in locale; ogni elemento proposto ha la sua fonte (documento e pagina, o turno dell'intervista); eve fa domande sulle ambiguità e non inventa regole; il risultato è sempre una bozza validata dal motore; revisione con accetta, modifica, rifiuta per elemento; eval su documenti reali con metriche di grounding e invenzioni.
- **US-5. Modificare il modello parlando con eve.** Come tecnico, voglio chiedere a eve di aggiungere, togliere o cambiare Module, Rule e Constraint, così che le modifiche siano veloci quanto dall'editor.
  - Acceptance: eve usa gli stessi comandi della UI; spiega la modifica e il suo effetto prima di applicarla alla bozza; stessa approvazione prima della pubblicazione; l'audit registra canale e autore.
- **US-6. Configurare e preventivare.** Come commerciale, voglio configurare un prodotto vedendo solo le scelte possibili e ottenere un preventivo PDF a più posizioni, con voci extra (posa, trasporto) e il disegno tecnico 2D di ogni posizione, così che non sbagli e risponda al cliente in pochi minuti.
  - Acceptance: a ogni passo il motore restituisce i valori ammessi e il motivo delle esclusioni; stati non valida, incompleta, valida, valida con avvisi; prezzo con dettaglio riga per riga (base, opzioni, formule dimensionali, scaglioni, sconti, maggiorazioni, IVA); listini per cliente con validità; importi mai in virgola mobile; il PDF si ricostruisce identico dalla versione salvata di modello e listino.
- **US-7. Configuratore nel sito.** Come cliente finale, voglio configurare un prodotto dal sito dell'azienda, salvare la configurazione con un codice e inviare una richiesta di preventivo, così che non debba telefonare o andare in showroom.
  - Acceptance: widget incorporabile con iframe o script; usa solo la versione pubblicata; en e it; la richiesta arriva al commerciale con la configurazione allegata; nessun prezzo mostrato al pubblico in R1.
- **US-9. Gestire i tenant.** Come gestore della piattaforma, voglio creare un tenant per un cliente, scegliere piano, Capability e pacchetto di settore, e accedere per supporto solo a tempo e con un motivo, così che possa far entrare i primi clienti senza toccare il database.

- **US-8. Usare il motore da un'altra applicazione o da un agente.** Come sviluppatore di una software house, voglio configurare e quotare tramite API, SDK o MCP, così che possa integrare il motore nel mio prodotto.
  - Acceptance: API REST `/v1` con chiavi per organizzazione e scope, idempotency key, paginazione, errori coerenti, OpenAPI, rate limiting; SDK TypeScript con retry e timeout usato da una seconda app di esempio; MCP server con gli stessi permessi e audit della API, in cui gli strumenti di modifica creano solo bozze; webhook firmati `model.published` e `quote.created`.

## Scope rinviato (R2 e R3)

Storie scritte ora e rinviate: non entrano in R1 se non con le regole di scope qui sotto. Il dettaglio dei task è in
`roadmap/roadmap.md` (feature tra parentesi) e nelle issue con label `release: R2` e `release: R3`.

**R2**
- **US-10. Rivenditori.** Come produttore, voglio dare ai miei rivenditori accesso ai miei configuratori, ognuno con il suo listino netto e il suo ricarico, così che facciano i preventivi da soli (F2.11).
- **US-11. Il mio marchio.** Come titolare, voglio logo, colori, carattere e dominio miei in app, email, preventivi e widget (F2.13).
- **US-12. Spazi di lavoro e dati.** Come titolare, voglio spazi di lavoro dentro l'organizzazione, e backup, conservazione, export e cancellazione dei dati per il GDPR (F2.7, F2.9).
- **US-13. Integrazioni in un posto solo.** Come sviluppatore, voglio API, SDK, MCP, webhook e connettori in un'unica area, eventi e plugin, e il motore installabile da npm (F3.6, F6.7, F6.9).
- **US-14. eve che sa di più.** Come tecnico, voglio che eve tenga una wiki del mio prodotto che correggo io, collegata alle fonti, e che segnali contraddizioni e informazioni mancanti tra le fonti (F4.10, F4.8).
- **US-15. Dal documento del cliente al preventivo, e a voce.** Come commerciale, voglio dare a eve l'abaco, la pianta o il capitolato del cliente e ricevere le posizioni proposte, e poter configurare parlando invece di scrivere (F4.13).
- **US-16. Costi, distinta, tempi, ordini.** Come titolare, voglio costi e margini, distinta base, tempi e logistica, approvazione degli sconti oltre soglia e il passaggio da preventivo accettato a ordine (F5.4–F5.8).
- **US-17. Numeri d'uso.** Come titolare, voglio vedere le regole più violate, i tempi di configurazione, l'uso di SDK e MCP e i costi AI (F7.3).

**R3**
- **US-18. Modelli che si aggiornano.** Come tecnico, voglio che eve proponga gli aggiornamenti del modello quando cambiano i documenti o le condizioni (F4.11).
- **US-19. Sistemi aziendali.** Come cliente, voglio collegare ERP, CRM e PIM (F6.10).
- **US-20. Piani, consumi e fatture.** Come gestore della piattaforma, voglio misurare l'uso e fatturare per piano, senza far pagare il motore a token (F7.1, F7.2).
- **US-21. Grandi clienti.** Come cliente enterprise, voglio approvazioni a più passi, policy e report di conformità, ambienti dedicati o self-hosted, e il rafforzamento della sicurezza (F7.4, F7.5, F7.6).

## Non-goals

In R1 non ci sono: agenti Consistency e Model Maintenance; la configurazione a voce con eve (la configurazione scritta con eve, F4.9, è in R1, alla fine della fase 4); BOM, costi, margini, tempi e logistica; ruoli oltre owner, modeler, sales; rollback; Governance Studio completo; BYOK; prezzo pubblico, branding avanzato e checkout nel widget; runtime npm pubblico del motore; eventi, plugin e connettori ERP/CRM/PIM; billing e metering; SSO; deployment dedicati; metriche d'uso nel prodotto.

## Scope rules

- **A new feature enters the MVP when**: una storia di questo PRD non si completa senza, oppure almeno 3 delle aziende intervistate (Playbook §16) la chiedono senza essere imbeccate.
- **Not before launch, whatever the evidence**: billing e metering, connettori ERP/CRM/PIM, deployment dedicati e self-hosted.
- **Who decides**: Luca.

## Technical constraints

- Motore deterministico in un pacchetto TypeScript puro, senza dipendenze da Next, React, AI o ORM; nessun eval o codice arbitrario nei modelli.
- Stack: Next.js 16 App Router, ui-agent (registry ui-sdk, scelto da Luca il 2026-12-19), Better Auth, Neon + Drizzle, Vercel; eve via AI Gateway; React Flow per gli editor low-code, Knowledge Graph di ui-agent per il grafo della conoscenza; next-intl con en e it; codice in inglese.
- Dati in UE (database, hosting, provider AI); nessun addestramento sui documenti dei clienti; GDPR e trasparenza AI Act.
- Accesso senza password: passkey e codice OTP via email (Better Auth, plugin passkey ed email OTP), ADR 0013.
- Email con Resend e template React Email + Tailwind; negli ambienti di sviluppo e test ogni email va all'indirizzo di sviluppo indicato in una variabile d'ambiente, mai nel codice (ADR 0014).
- Nessun codice di settore nel motore: ciò che è specifico di un settore sta nei pacchetti (ADR 0011). Il motore decide, eve propone (ADR 0012).
- Conoscenza in Postgres: pgvector per i pezzi di documento e tabelle di collegamento per il grafo, nessun database a grafo (ADR 0015).
- Un solo sviluppatore part-time con fondi propri (Playbook §2).

## Open questions

- Decisa: topologia monorepo con un'app web ed eve dentro (shape 1b, `web-agent-inapp`), ADR 0001.
- Primo sotto-segmento: produttori o rivenditori/installatori (Playbook §17).
- Prezzo dell'abbonamento (H5).
- Assumed: libreria dei form TanStack Form — default di dev-flow, non chiesto.
- Assumed: route group `(marketing)`, `(auth)`, `(app)` — SaaS con landing, login e area applicativa.
- Ipotesi di mercato aperte H1–H5 (Playbook §16), da verificare con interviste durante lo sviluppo.
