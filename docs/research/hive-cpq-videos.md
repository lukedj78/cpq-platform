# Hive CPQ — analisi dei video YouTube

> Fonte: canale YouTube `@hivecpq`, letto il 19 dicembre 2026.
> Scopo: capire funzionalità, flussi UX, visualizzazione, uso dell'AI e configuratore web di un concorrente diretto sui serramenti, e ricavarne cosa manca alla nostra roadmap. **Ispirazione, non copia**: nessuna schermata, nome o layout di Hive va riprodotto.
> Confrontato con: `docs/product/master-prompt-v2.md`, `.workflow/PRD.md`, `docs/wireframes/screen-inventory.md`, `roadmap/roadmap.md`.

## Metodo e limiti

- Il canale ha 28 video; 6 sono doppioni in francese e olandese, quindi 22 video unici (dal luglio 2022 al dicembre 2026).
- Ho letto titolo, data, descrizione completa e capitoli di ogni video. Le descrizioni di Hive sono lunghe (1–2,6 mila caratteri) e descrivono passo per passo cosa mostra il video.
- **Le trascrizioni non sono state lette.** Solo 9 video hanno sottotitoli, quasi tutti talk o storie di clienti; i video demo più importanti (agente AI, finestre e porte, pergole 3D) non ne hanno. Non ho guardato i fotogrammi: le osservazioni sulla UI vengono dalle descrizioni, non dalle immagini.
- Le cifre citate (tempi, crescita) sono dichiarazioni di marketing di Hive, non dati verificati.

## Il canale in breve

| Data | Video (sintesi) | Tema |
| --- | --- | --- |
| 2026-12 | Configuratore dentro Business Central: dal preventivo di BC al configuratore, prezzo e distinta tornano in BC, ogni riconfigurazione crea una nuova versione | Integrazione ERP |
| 2026-09 | **CPQ agentico per finestre e porte: da PDF a preventivo** | AI, serramenti |
| 2026-08 | Demo AI: da una domanda in linguaggio naturale a configurazione, BOM e preventivo | AI per il commerciale |
| 2026-08 | "Reintroduced": posizionamento su 2D/3D, BOM, documenti, ERP/CRM, portale rivenditori | Posizionamento |
| 2026-08 | Pergole in 3D (configuratore di un cliente outdoor) | 3D, sito web |
| 2026-08 | Connettori Salesforce e Zoho: configuratore aperto da un'opportunità, anteprima 3D, preventivo che torna nel CRM | Integrazione CRM |
| 2025-08 | Configurazione nel configuratore pubblico, condivisione con codice, import del codice nel portale B2B | Sito → vendita |
| 2025-08 | Talk: funzionalità essenziali (integrazione, self-service, UX per ruolo) | Prodotto |
| 2025-08 | Talk: business case, il "volano" del CPQ | Vendita |
| 2025-08 | Talk: come si implementa un CPQ (MVP, comunicazione, change management) | Onboarding |
| 2025-08 | Pergola 3D con palette RAL e finiture | 3D |
| 2025-08 | **Hive AI: costruire un configuratore in chat** (beta) | AI per il modeler |
| 2025-08 / 2024-10 | Dynamics 365 F&O e Sales: account, preventivi, ordini, BOM e cicli verso l'ERP; flusso diretto e flusso distributore | Integrazione ERP/CRM |
| 2024-10 | Demo portale B2B: progetto → configurazione → riepilogo → preventivo → ordine → **ricambi** | Flusso commerciale |
| 2024-10 | Storie di clienti (cisterne per latte, attrezzature per stalle) | Casi d'uso |
| 2022 | **Reynaers (alluminio per serramenti)**: piattaforma commerciale sopra il software tecnico del sistemista, costi extra, documenti scaricabili; storia Skylux (lucernari, outdoor) | Serramenti |

## Cosa fa Hive, per area

### 1. AI

Hive usa l'AI in **tre punti distinti**, e questa è la lezione principale:

1. **Costruire il configuratore** (2025, beta): il modeler chiede in chat di aggiungere taglie o tipi di copertura; l'AI propone, la persona rivede e approva ogni modifica. Annunciati: collegare documentazione, caricare PDF e listini, aiuto a scrivere JavaScript.
2. **Dalla domanda al preventivo** (2026): il commerciale scrive la richiesta del cliente in linguaggio naturale; l'AI configura dentro le regole del prodotto, applica listino e sconti del cliente, genera BOM e preventivo.
3. **Dal documento del cliente al preventivo** (2026, serramenti): l'agente legge una pianta, un abaco dei serramenti o uno schizzo, estrae ogni finestra e porta con misure e tipo di apertura, e compone tutto il preventivo con le sue posizioni.

Confronto con noi: il punto 1 è il nostro cuneo (F4.3, F4.7, F4.12) e lo copriamo meglio sulla carta, perché abbiamo provenienza per elemento, motore deterministico che valida la bozza, domande sulle ambiguità e nessun codice nei modelli (Hive chiede aiuto all'AI per scrivere JavaScript, noi lo escludiamo per principio). Il punto 2 è il nostro Configuration Assistant (F4.9, R2). **Il punto 3 non c'è nella nostra roadmap**, ed è quello che Hive mette in vetrina proprio per i serramenti.

### 2. Il modello per i serramenti

Hive descrive un **modello generale di finestre e porte** con **database di profili intercambiabili** sotto. Cambiare materiale (alluminio, PVC, legno) o sistemista a metà preventivo è un ricalcolo, non una riscrittura: ciò che non si può trasferire (colori, telai, ante) viene segnalato, il resto della configurazione resta. L'implementazione per un nuovo cliente consiste nel collegare il database profili giusto al modello generale.

Nello stesso preventivo entrano anche **oscuranti, ferramenta, zanzariere e griglie di ventilazione**, così il cliente riceve un documento invece di quattro. Si aggiungono **margini su materiale e su ore** (officina, preparazione, posa, sigillatura) e voci libere come autogru o rivestimenti di facciata.

Con Reynaers (2022) Hive fa da **strato commerciale sopra il software tecnico del sistemista**: la parte tecnica resta dov'è, Hive aggiunge configurazione per il rivenditore, costi extra, preventivo, ordine e documenti scaricabili.

### 3. Flusso commerciale

Il flusso tipico dei video demo: **progetto** → una o più **configurazioni** → **riepilogo** del progetto → **preventivo** → **ordine** → **ricambi**. Il progetto (la commessa) è il contenitore, non il singolo prodotto. Riconfigurare una riga del preventivo crea una nuova versione della configurazione.

I rivenditori e distributori hanno un **portale** con accesso proprio, lavorano dentro i limiti del produttore e possono preventivare da soli a qualsiasi ora. Nei connettori ERP c'è un flusso diretto e un flusso distributore separati.

### 4. Configuratore web e visualizzazione

- **2D e 3D**: il cliente vede cosa ordina prima di ordinarlo. Nei video delle pergole il modello 3D cambia subito con il colore RAL e la finitura.
- **Spunti visivi**: le modifiche vengono evidenziate sul modello 3D; un'animazione mostra come si aprono le ante scorrevoli; una procedura guidata mostra come il configuratore sceglie i valori.
- **UI per ruolo**: interfaccia pulita per il cliente finale sul sito, più controlli per gli utenti esperti nel portale B2B.
- **Dal sito alla vendita**: chi configura sul sito condivide la configurazione con un codice o un link; il rivenditore importa il codice nel suo progetto e trova la configurazione identica, pronta da preventivare.

### 5. Integrazione

Connettori già pronti per Business Central, Dynamics 365 Sales e F&O, Salesforce, Zoho. Lo schema è sempre lo stesso: anagrafiche sincronizzate, configuratore **aperto dal record del CRM/ERP** (opportunità, preventivo), prezzo, BOM, cicli e PDF che **tornano nel sistema di partenza**, con punti di estensione per adattare i flussi. Il configuratore riusa i login esistenti e i dati di PIM/PLM.

### 6. Implementazione e vendita del CPQ

Tre formule (self-service, apprendimento guidato, servizio completo); partire da un MVP stretto; un prototipo rapido sul prodotto del cliente ("vedere per credere") per vendere e per il change management. Il business case di Hive punta su tempo per preventivo, eliminazione di Excel nascosti, tasso di conversione dei preventivi e autonomia della rete di vendita.

## Cosa manca alla nostra roadmap

Legenda: **Rel.** = release in cui lo metterei; **Dove** = feature esistente da estendere o nuova.

| # | Cosa manca | Perché conta (serramenti) | Dove | Rel. |
| --- | --- | --- | --- | --- |
| 1 | **Preventivo a posizioni (commessa)**: un preventivo con N posizioni, ognuna una configurazione con quantità e riferimento (es. "Pos. 3 — cucina, ×2"), più prodotti diversi nello stesso documento | Un'offerta di serramenti è quasi sempre multi-posizione; oggi F5.2 parla di "preventivo" senza dire che contiene più configurazioni | F5.2 (+ schermate G4, G5) | **R1** |
| 2 | **Voci extra e manuali nel preventivo**: posa, smontaggio, smaltimento, trasporto, voce libera | Senza queste il preventivo non è inviabile al cliente finale, il commerciale torna su Excel | F5.2 | **R1** |
| 3 | **Disegno tecnico 2D della posizione** (prospetto con ante, verso di apertura, quote), generato dalla configurazione e stampato nel PDF | È lo standard di ogni preventivo di serramenti; senza disegno il PDF sembra incompleto. Va fatto con uno schema dichiarativo di disegno nel modello (niente codice, principio 3), così resta deterministico | Nuova: F3.8 "Rappresentazione 2D" (metamodello + renderer SVG) | **R1** |
| 4 | **Tabelle di riferimento come dati** (profili, colori per profilo, vetri, limiti dimensionali per sistema) caricabili da Excel e richiamabili da Rule e Constraint | È il modo in cui il "modello generale + database profili" si esprime nel nostro metamodello. eve può estrarle dai listini dei sistemisti | F1.1 (tipo `reference`/lookup table, oggi rinviato) + F4.2 | **R1** |
| 5 | **Riconfigurare una posizione dentro il preventivo** con nuova versione della configurazione e storico | Il cliente cambia idea; il preventivo deve seguire senza rifare tutto | F5.2 | **R1** |
| 6 | **Codice o link di configurazione** dal widget: il cliente salva e condivide; il commerciale importa la configurazione in un preventivo | Chiude il giro sito → vendita, quasi a costo zero sopra F6.8 | F6.8 (+ H3, G8) | **R1** |
| 7 | **Da documento del cliente a preventivo**: eve legge abaco, pianta, capitolato o schizzo, propone le posizioni con misure e aperture, il motore valida, il commerciale corregge e conferma | È la demo di punta di Hive sui serramenti. Riusa ingestione (F4.2), provenienza e revisione (F4.5), ma l'output è un preventivo, non un modello | Estendere F4.9 Configuration Assistant, o nuova F4.13 | **R2, P1** (spike in R1 se le interviste lo confermano) |
| 8 | **Cambio di materiale o sistema a metà preventivo**: ricalcolo, ciò che non si trasferisce viene segnalato con spiegazione, il resto resta | Molto frequente (PVC ↔ alluminio). Si appoggia su migrazione delle configurazioni (F1.7) e riparazione (F1.4) | F1.4 + F1.7 | **R2** |
| 9 | **Rete di rivenditori**: il produttore dà accesso ai rivenditori, ognuno con listino netto, ricarico verso il cliente finale e preventivo con il proprio marchio | Nei serramenti il produttore vende quasi sempre tramite rivenditori/installatori. Dipende dalla scelta del primo sotto-segmento (Playbook §17): se sono i produttori, questa è la seconda cosa che chiedono | Nuova: F2.11 "Organizzazioni collegate e portale rivenditori" (ruolo `dealer`, gerarchia di listini) | **R2, P1** |
| 10 | **Da preventivo a ordine**, con conferma d'ordine generata | Oggi l'ordine esiste solo come checkout del widget (R2). Serve anche dal lato commerciale/rivenditore | F5.2 o nuova F5.8 "Ordini" | **R2** |
| 11 | **Costo della manodopera**: ore di officina, preparazione, posa calcolate dalla configurazione, con margine separato da quello sul materiale | Hive lo mostra come parte del prezzo totale di progetto | F5.4 (+ F5.6) | **R2** |
| 12 | **Configuratore con due modalità**: guidata, a passi, per il cliente finale e i nuovi commerciali; compatta, a tabella, per gli esperti, con inserimento rapido | Hive adatta la UI al ruolo. Da noi G2 e H1 sono già separati: basta deciderlo nei wireframe ora, costruire la modalità compatta dopo | Wireframe G2/H1 ora; F3.4 | **R1** (decisione di design), **R2** (modalità compatta) |
| 13 | **Visualizzazione 3D nel widget e nel configuratore**, con evidenza delle parti cambiate | Hive la usa come argomento di vendita; per finestre il 2D (#3) dà più valore subito, il 3D serve soprattutto per pergole, verande, tende | Nuova: F6.11 "Visualizzazione 3D" (modelli glTF parametrici guidati dagli attributi) | **R2** |
| 14 | **Modelli di documento con il marchio** (preventivo, conferma d'ordine, scheda tecnica) | Il preventivo è uno strumento di vendita; Hive misura il tasso di conversione | F5.2 | **R2** |
| 15 | **Tasso di conversione dei preventivi** e tempo medio di preventivazione nelle analytics | È il business case che il cliente usa per giustificare l'acquisto | F7.3 | **R2** |
| 16 | **Libreria di modelli di settore** (es. "finestra base" pronta da adattare) per un prototipo sul prodotto del prospect in pochi giorni | Accorcia vendita e onboarding; sposa bene il cuneo "eve modella in giorni" | Nuova, in F0/F6.6 come seed demo per R1; galleria in R2 | **R1** (un modello demo), **R2** (galleria) |
| 17 | **Configuratore aperto dentro CRM/ERP** con contesto (cliente, opportunità) e risultato che torna indietro | Le integrazioni di Hive girano tutte su questo schema. Il nostro SDK e il widget possono già farlo senza connettori dedicati | F6.8 / F6.2 (modalità "embedded con contesto"); connettori restano F6.10 | **R2** (aggancio generico), **R3** (connettori) |
| 18 | **Ricambi**: ordinare un componente di una configurazione già venduta | Utile per il post-vendita, non per il primo cliente | Nuova, post-R2 | **R3** |

### Cosa abbiamo già e Hive no (o meno)

Da tenere nel posizionamento, senza confrontarci per nome nell'interfaccia:

- **Provenienza** di ogni elemento proposto dall'AI e **domande sulle ambiguità** invece di regole inventate.
- **Motore deterministico** con spiegazione del perché un valore è escluso, test di modello (Test Studio) e versioni immutabili con hash.
- **Nessun codice nei modelli**: Hive offre aiuto AI per scrivere JavaScript; noi rendiamo tutto modellabile senza.
- **API, SDK e MCP** sullo stesso livello applicativo: Hive vende connettori, noi rendiamo il motore usabile da altre app e da agenti.

### Cosa NON prenderei

- Copiare la struttura del portale o il flusso a 5 passi come lo mostra Hive: il nostro flusso nasce dalle interviste e dai wireframe.
- Connettori verso i grandi ERP/CRM nordeuropei (Dynamics, Business Central) prima di sapere quali ERP usano i serramentisti italiani intervistati. In R3 la lista si decide dalle interviste.

## Proposta di modifica alla roadmap

Le aggiunte sopra si traducono, in ordine di priorità, in:

**R1** (estensioni di feature esistenti, nessuna nuova storia salvo #3):
- F5.2 Preventivi: posizioni multiple con quantità e riferimento, voci extra e manuali, riconfigurazione con versione (#1, #2, #5).
- F1.1 Metamodello: tabelle di riferimento come dati, importabili da Excel (#4).
- **Nuova F3.8 Rappresentazione 2D**: schema di disegno dichiarativo e renderer SVG nel PDF e nel configuratore (#3). Va aggiunta a US-6 come criterio di accettazione.
- F6.8 Widget: codice/link della configurazione e import nel preventivo (#6).
- F0.5 Wireframe: decidere le due modalità del configuratore (#12).
- F6.6 Rilascio: un modello demo "finestra" come seed (#16).

**R2**:
- F4.9 (o nuova F4.13): da documento del cliente a preventivo (#7), con spike in R1 se le interviste lo chiedono.
- Nuova F2.11 portale rivenditori con listini a cascata (#9).
- Ordini (#10), manodopera (#11), modalità compatta (#12), 3D (#13), modelli di documento (#14), conversione nelle analytics (#15), galleria di modelli (#16), configuratore embedded con contesto (#17).
- F1.4 + F1.7: cambio di materiale o sistema con segnalazione di ciò che non si trasferisce (#8).

**R3**: ricambi (#18); connettori scelti in base agli ERP dei clienti.

Queste modifiche non sono ancora applicate a `roadmap_data.py`, al PRD o alle issue GitHub: vanno decise con Luca e riportate da chi gestisce la roadmap.

## Elenco dei video analizzati

| ID | Data | Titolo |
| --- | --- | --- |
| 1Nr-SlVDHcM | 2026-12-04 | Hive CPQ for Dynamics 365 Business Central |
| XRS9h6dT630 | 2026-09-14 | Agentic CPQ for Windows & Doors: From PDF to Full Quote in Minutes |
| DRMcHikfr5A | 2026-08-13 | Hive CPQ AI Demo: From Question to Quote |
| X9rG6sQtg2Y | 2026-08-13 | Hive CPQ. Reintroduced. |
| JY3VtdmkvLc | 2026-08-11 | Hive CPQ for Outdoor Living: Configure Pergolas in 3D |
| _GFWWWlXuKU | 2026-08-11 | Hive CPQ for Salesforce |
| LzdqPXlEAkQ | 2026-08-11 | Hive CPQ for Zoho CRM |
| HzNm1rpcfpo | 2025-08-12 | How To Combine the Hive CPQ Experience Configurator with the B2B Platform |
| ChuAcGZnMOc | 2025-08-12 | What Are Essential CPQ Features |
| C12pCBjKVKk | 2025-08-12 | How To Make A Business Case for CPQ: The CPQ Flywheel |
| WFRNC1hwHL4 | 2025-08-12 | How to Implement CPQ Successfully |
| BWqWAq0qf6o | 2025-08-12 | Hive CPQ: Outdoor Living CPQ Demo |
| RM9JraQ8P_4 | 2025-08-12 | Hive AI Demo: Build a Product Configurator in Minutes |
| HYx34sbnbKI | 2025-08-12 | Hive CPQ integration with Microsoft Dynamics 365 Finance and Operations |
| i18Lhj_b2U0 | 2024-10-29 | Hive CPQ for Microsoft Dynamics 365 Sales Integration |
| giKQf65qkZ0 | 2024-10-28 | Japy Tech Demo: Streamlining Sales with Hive CPQ in 5 Easy Steps |
| tojR5XtkIjQ | 2024-10-28 | Japy Tech success story (FR, con varianti EN/NL dei sottotitoli) |
| gBAn8Kv6-Cw | 2024-10-25 | Royal de Boer success story (anche FR e NL) |
| fkJkckYAyEM | 2024-10-24 | Hive CPQ Demo product configurator: B2B e-commerce platform |
| gFd5inP6CCI | 2022-08-31 | ReynaQuote Demo (Reynaers) |
| 1w7hsg2OX94 | 2022-08-30 | Reynaers success story (anche FR e NL) |
| ReaXrEdeb8k | 2022-07-03 | Skylux success story (anche FR e NL) |
