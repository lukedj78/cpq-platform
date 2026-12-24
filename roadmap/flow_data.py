"""Flusso dell'applicazione: i passi, chi agisce, cosa entra e cosa esce.

È la fonte della pagina «Flusso dell'applicazione» (render_flow.py → flow.html). Lo stato di ogni
ingresso e uscita NON si scrive qui: si calcola dai task della roadmap che lo realizzano (status.py).
Tutti i task fatti = Fatto; almeno uno fatto o in corso = In corso; nessuno = Previsto.

Quando un lavoro aggiunge un ingresso, un'uscita o un passo nuovo, aggiornalo qui con i suoi task.

Ogni passo:
  id, n, title, lane ("piattaforma", "organizzazione", "vendita"), actors, summary,
  screens (id delle tavole in docs/wireframes/screen-inventory.md),
  ins / outs: lista di item(etichetta, [task], da=passo, a=passo, nota)
  decide: chi propone e chi decide nel passo (testo breve), facoltativo
"""


def item(label, tasks, da=None, a=None, nota=""):
    return {"label": label, "tasks": tasks, "from": da, "to": a, "note": nota}


STEPS = [
    {
        "id": "accesso", "n": 1, "lane": "organizzazione",
        "title": "Accesso",
        "actors": ["Visitatore", "Membro invitato"],
        "summary": "Si entra senza password: passkey sul dispositivo o codice monouso via email. "
                   "Chi è invitato accetta l'invito e arriva già nella sua organizzazione.",
        "screens": ["B1", "B3", "B4", "B8", "B9", "B10", "B6"],
        "ins": [
            item("Email della persona", ["F2.2.1"]),
            item("Passkey o codice monouso via email", ["F2.2.6"]),
            item("Invito di un owner", ["F2.2.2"], da="organizzazione"),
            item("SSO aziendale (SAML, OIDC)", ["F2.2.5"]),
            item("Richiesta di demo o contatto dal sito pubblico (/demo, /contact)", ["F6.11.3", "F6.11.4"]),
        ],
        "outs": [
            item("Sessione dell'utente", ["F2.2.1", "F2.2.6"], a="organizzazione"),
            item("Email del codice, inviata con Resend", ["F2.2.7", "F2.2.8"]),
            item("Passkey creata al primo accesso", ["F2.2.6"]),
            item("Richiesta dal sito via email all'assistenza della piattaforma", ["F6.11.3", "F6.11.4"]),
        ],
    },
    {
        "id": "organizzazione", "n": 2, "lane": "organizzazione",
        "title": "Organizzazione",
        "actors": ["Owner"],
        "summary": "Al primo accesso l'owner crea l'organizzazione, il tenant isolato in cui vivono "
                   "prodotti, configurazioni e preventivi. Poi invita i membri con un ruolo.",
        "screens": ["B5", "B11", "C1", "C2", "C3", "C4", "C7", "C20"],
        "ins": [
            item("Nome dell'organizzazione", ["F2.2.2"], da="accesso"),
            item("Email e ruolo dei membri da invitare", ["F2.2.2", "F2.2.3"]),
            item("Nuovo tenant creato dalla console", ["F2.12.3"], da="console"),
            item("Pacchetto di settore scelto all'avvio", ["F1.9.2"], da="pacchetti-pubblicazione"),
        ],
        "outs": [
            item("Tenant isolato: scope applicativo e RLS", ["F2.3.1", "F2.3.2", "F2.3.3", "F2.3.4"]),
            item("Membri con ruolo owner, modeler, sales", ["F2.2.3", "F2.4.1", "F2.4.2"], a="configuratori"),
            item("Inviti via email", ["F2.2.2", "F2.2.7"], a="accesso"),
            item("Capability attive per l'organizzazione", ["F2.10.1", "F2.10.2", "F2.10.3"]),
            item("Registro delle azioni (audit)", ["F2.5.1", "F2.5.2", "F2.5.3"]),
        ],
    },
    {
        "id": "configuratori", "n": 3, "lane": "organizzazione",
        "title": "Configuratori dai pacchetti",
        "actors": ["Modeler"],
        "summary": "Un configuratore per ogni linea di prodotto, creato da un pacchetto di settore. "
                   "Il pacchetto porta Module, template e tabelle: nel motore non c'è codice di settore.",
        "screens": ["D43", "D44", "D21", "C30"],
        "ins": [
            item("Nome della linea di prodotto", ["F3.9.2"]),
            item("Versione pubblicata di un pacchetto di settore", ["F1.9.1", "F1.9.9"],
                 da="pacchetti-pubblicazione"),
        ],
        "outs": [
            item("Configuratore della linea, con i prodotti", ["F3.9.1", "F3.9.3"]),
            item("Copia nel tenant di Module, template e tabelle", ["F1.9.2"], a="prodotti"),
            item("Nuovo prodotto da un template del pacchetto", ["F1.9.3"], a="prodotti"),
        ],
    },
    {
        "id": "prodotti", "n": 4, "lane": "organizzazione",
        "title": "Prodotti: regole, vincoli, listini",
        "actors": ["Modeler", "eve (propone)", "Motore (decide)"],
        "summary": "Il modeler descrive il prodotto: attributi e opzioni, Rule e Constraint, formule, "
                   "tabelle dati e prezzi. Ogni modifica, che venga dalla UI o da eve, è un comando "
                   "tipizzato che scrive in una bozza; il motore la valida subito.",
        "decide": True,
        "screens": ["D1", "D2", "D3", "D5", "D6", "D7", "D8", "D9", "D18", "D19", "D37", "D38", "D39", "E1", "E3",
                    "F1", "F2", "F3", "F5"],
        "ins": [
            item("Template e Module del pacchetto", ["F1.9.3"], da="configuratori"),
            item("Attributi e opzioni", ["F1.1.1", "F1.1.2", "F3.1.2"]),
            item("Rule e Constraint", ["F1.3.1", "F1.4.1", "F3.2.1", "F3.2.2"]),
            item("Formule e valori derivati", ["F1.5.3", "F3.1.3"]),
            item("Tabelle dati, anche da Excel", ["F1.1.9", "F1.1.10"]),
            item("Prezzi: base, opzioni, formule, scaglioni, sconti", ["F5.1.2", "F5.1.3", "F5.1.4"]),
            item("Listini per cliente e validità", ["F5.1.6"]),
            item("Documenti e intervista per eve", ["F4.2.1", "F4.2.2", "F4.7.1"]),
            item("Proposte di eve sulla bozza", ["F4.12.1", "F4.3.1", "F4.3.2"]),
            item("Bozza dall'aggiornamento del pacchetto", ["F1.9.12"], da="pacchetti-aggiornamento"),
        ],
        "outs": [
            item("Bozza (changeset) validata dopo ogni comando", ["F1.8.1", "F1.8.2", "F1.8.3"],
                 a="pubblicazione"),
            item("Diagnostica: conflitti, cicli, regole irraggiungibili", ["F1.3.3", "F3.2.3"]),
            item("Casi di test e report", ["F3.3.1", "F3.3.2"], a="pubblicazione"),
            item("Annulla e ripeti, autore di ogni modifica", ["F1.8.4", "F1.8.5"]),
            item("Revisione delle proposte di eve con la fonte", ["F4.5.1", "F4.5.2", "F4.3.6"]),
            item("Editor visuale e grafo delle dipendenze", ["F3.7.1", "F3.7.8"]),
            item("Attività di eve e suoi costi, con ciò che aspetta una decisione", ["F4.1.6", "F4.1.5"]),
        ],
    },
    {
        "id": "pubblicazione", "n": 5, "lane": "organizzazione",
        "title": "Pubblicazione delle versioni",
        "actors": ["Modeler (invia)", "Owner (approva)"],
        "summary": "La bozza passa in revisione: diff con la versione precedente, test rieseguiti "
                   "(se falliscono la pubblicazione si ferma), approvazione di una persona. Ne esce "
                   "una versione immutabile, identificata da un hash.",
        "screens": ["D9", "D10", "D11", "D26", "D27", "D28", "K5"],
        "ins": [
            item("Bozza valida", ["F1.8.2"], da="prodotti"),
            item("Test rieseguiti alla pubblicazione", ["F1.7.4"], da="prodotti"),
            item("Diff con la versione precedente", ["F1.7.2", "F3.5.3"]),
            item("Approvazione umana", ["F3.5.2"]),
        ],
        "outs": [
            item("Versione immutabile con hash", ["F1.7.1"], a="configurazione"),
            item("Stato del modello: Published, Deprecated", ["F3.5.1"]),
            item("Versione pubblicata usata dal widget", ["F6.8.1"], a="widget"),
            item("Evento model.published ai webhook", ["F6.4.2"]),
            item("Rollback a una versione precedente", ["F3.5.4"]),
        ],
    },
    {
        "id": "configurazione", "n": 6, "lane": "vendita",
        "title": "Configurazione del venditore",
        "actors": ["Sales", "Motore (decide)"],
        "summary": "Il venditore sceglie il prodotto e risponde alle domande. A ogni scelta il motore "
                   "ricalcola valori ammessi, validità e prezzo, e spiega perché un valore non è "
                   "disponibile.",
        "screens": ["G18", "G27", "G3", "G1", "G14"],
        "ins": [
            item("Versione pubblicata del prodotto", ["F1.7.1"], da="pubblicazione"),
            item("Scelte del venditore", ["F3.4.1"]),
            item("Configurazione arrivata dal sito", ["F6.8.7", "F6.8.9"], da="richieste"),
        ],
        "outs": [
            item("Valori ammessi e motivo delle esclusioni", ["F1.5.2", "F3.4.2", "F1.6.1"]),
            item("Stato: valida, incompleta, invalida, con avvisi", ["F1.5.1"]),
            item("Prezzo con dettaglio riga per riga", ["F3.4.3", "F5.1.7"]),
            item("Configurazione salvata, legata alla versione", ["F3.4.4"], a="preventivo"),
        ],
    },
    {
        "id": "widget", "n": 7, "lane": "vendita",
        "title": "Widget sul sito",
        "actors": ["Cliente finale", "Agente del cliente (MCP, bridge)", "Owner (imposta il widget)", "Motore (decide)"],
        "summary": "Il configuratore, incorporato nel sito del produttore, mostra al cliente finale "
                   "il prodotto pubblicato con il prezzo indicativo in tempo reale. Il prezzo è "
                   "sempre ricalcolato dal motore sul server, mai preso dal browser.",
        "screens": ["C8", "H1", "H2", "H3", "H6", "H7", "H8", "H9", "V1", "V2"],
        "ins": [
            item("Versione pubblicata e visibile nel widget", ["F6.8.1"], da="pubblicazione"),
            item("Impostazioni e codice di incorporamento", ["F6.8.9"]),
            item("Scelte del cliente finale", ["F6.8.1"]),
            item("Agente via MCP o bridge ui-sdk (sceglie, il motore decide)", ["F6.3.1", "F6.8.12"]),
        ],
        "outs": [
            item("Prezzo indicativo in tempo reale", ["F6.8.10"]),
            item("Richiesta di preventivo con contatto", ["F6.8.2"], a="richieste"),
            item("Codice e link della configurazione", ["F6.8.6"]),
            item("Sito vetrina di prova (Valbrina)", ["F6.8.11"]),
            item("Prezzo pubblico e checkout", ["F6.8.4", "F6.8.5"]),
        ],
    },
    {
        "id": "richieste", "n": 8, "lane": "vendita",
        "title": "Richieste dal sito",
        "actors": ["Sales"],
        "summary": "Le richieste arrivate dal widget entrano nell'app: il venditore le vede in un "
                   "elenco, apre la configurazione del cliente e ne fa un preventivo.",
        "screens": ["G8", "G14"],
        "ins": [
            item("Richiesta con contatto e configurazione", ["F6.8.2"], da="widget"),
            item("Prezzo ricalcolato dal motore sul server", ["F6.8.2"]),
        ],
        "outs": [
            item("Elenco delle richieste nell'app", ["F6.8.9"]),
            item("Configurazione aperta dal codice", ["F6.8.7"], a="configurazione"),
            item("Evento request.created ai webhook, verso il gestionale", ["F6.4.4", "F6.4.6"]),
        ],
    },
    {
        "id": "preventivo", "n": 9, "lane": "vendita",
        "title": "Preventivo",
        "actors": ["Sales"],
        "summary": "Il preventivo raccoglie le configurazioni e resta legato alla versione del "
                   "modello e al listino: il PDF si ricostruisce identico anche mesi dopo.",
        "screens": ["G4", "G5", "G13", "G15", "G16", "G6"],
        "ins": [
            item("Configurazione salvata", ["F3.4.4"], da="configurazione"),
            item("Più posizioni con quantità e riferimento", ["F5.2.4"]),
            item("Voci extra: posa, trasporto, voce libera", ["F5.2.5"]),
            item("Cliente e sue condizioni", ["F5.3.1"]),
        ],
        "outs": [
            item("Preventivo con versioni", ["F5.2.1"]),
            item("PDF riproducibile", ["F5.2.2", "F5.2.3"]),
            item("Disegno 2D nel PDF", ["F3.8.3"]),
            item("Evento quote.created ai webhook", ["F6.4.2"]),
            item("Stato del preventivo: inviato, accettato, rifiutato", ["F5.2.8"]),
            item("Evento quote.accepted ai webhook, verso il gestionale", ["F6.4.5", "F6.4.6"]),
            item("Ordine dal preventivo accettato", ["F5.8.1"]),
        ],
    },
    {
        "id": "console", "n": 10, "lane": "piattaforma",
        "title": "Console della piattaforma",
        "actors": ["Platform owner", "Operatori"],
        "summary": "L'area separata di chi gestisce la piattaforma: utenti, tenant, ruoli, "
                   "accesso di supporto tracciato e pacchetti di settore.",
        "screens": ["P16", "P17", "P18", "P19", "P20", "Z13", "P1", "P2", "P3", "P4", "P21"],
        "ins": [
            item("Utenti di tutti i tenant", ["F2.12.5"]),
            item("Motivo e durata dell'accesso come utente", ["F2.12.6"]),
            item("Dati del nuovo tenant e del suo owner", ["F2.12.3"]),
        ],
        "outs": [
            item("Utenti bloccati e sessioni chiuse", ["F2.12.5"]),
            item("Accesso come utente con banner e registro", ["F2.12.6"]),
            item("Ruoli e permessi della piattaforma", ["F2.12.7"]),
            item("Tenant con Capability e limiti", ["F2.12.1", "F2.12.2"]),
            item("Nuovo tenant con invito dell'owner", ["F2.12.3"], a="organizzazione"),
            item("Impostazioni della piattaforma", ["F2.12.8"]),
        ],
    },
    {
        "id": "pacchetti-validazione", "n": 11, "lane": "piattaforma",
        "title": "Pacchetti: carica e valida",
        "actors": ["Platform owner"],
        "summary": "Un pacchetto di settore è un dato, non codice: si carica come zip o cartella di "
                   "JSON e la console lo controlla su quattro livelli prima di pubblicarlo.",
        "screens": ["P6", "P27", "P28"],
        "ins": [
            item("Zip o cartella di JSON: Module, template, tabelle, regole", ["F1.9.1", "F1.9.7"]),
        ],
        "outs": [
            item("Versione candidata del pacchetto", ["F1.9.7"], a="pacchetti-pubblicazione"),
            item("Report: formato, dati, motore, applicazione", ["F1.9.8"], a="pacchetti-pubblicazione"),
        ],
    },
    {
        "id": "pacchetti-pubblicazione", "n": 12, "lane": "piattaforma",
        "title": "Pacchetti: pubblicazione",
        "actors": ["Platform owner"],
        "summary": "La versione validata diventa immutabile, dopo la conferma degli avvisi. Si "
                   "assegna ai tenant; ritirarla non tocca le copie già nei tenant.",
        "screens": ["P29", "P30", "P9", "P31"],
        "ins": [
            item("Versione con report verde", ["F1.9.8"], da="pacchetti-validazione"),
            item("Conferma degli avvisi", ["F1.9.9"]),
        ],
        "outs": [
            item("Versione immutabile del pacchetto", ["F1.9.9"], a="configuratori"),
            item("Scheda del pacchetto e download", ["F1.9.11"]),
            item("Assegnazione ai tenant e ritiro", ["F1.9.10"], a="organizzazione"),
            item("Nuova versione per i prodotti esistenti", ["F1.9.9"], a="pacchetti-aggiornamento"),
            item("Galleria e pacchetti di terze parti", ["F1.9.6"]),
        ],
    },
    {
        "id": "pacchetti-aggiornamento", "n": 13, "lane": "organizzazione",
        "title": "Aggiornamento dal pacchetto",
        "actors": ["Modeler", "Motore (decide)"],
        "summary": "Quando esce una nuova versione del pacchetto, il prodotto del tenant si "
                   "aggiorna con un confronto a tre: pacchetto vecchio, pacchetto nuovo e modifiche "
                   "del tenant. I conflitti si risolvono a mano e il risultato è una nuova bozza.",
        "screens": ["D2", "D9"],
        "ins": [
            item("Nuova versione del pacchetto", ["F1.9.9"], da="pacchetti-pubblicazione"),
            item("Prodotto del tenant con le sue modifiche", ["F1.9.12"]),
        ],
        "outs": [
            item("Confronto a tre e conflitti", ["F1.9.12"]),
            item("Nuova bozza da pubblicare", ["F1.9.12"], a="prodotti"),
        ],
    },
]

# Mappa: posizione di ogni passo nel diagramma d'insieme (colonna, riga).
# Righe: 0 piattaforma, 1 e 2 organizzazione, 3 vendita e sito.
LAYOUT = {
    "console": (0, 0), "pacchetti-validazione": (1, 0), "pacchetti-pubblicazione": (2, 0),
    "pacchetti-aggiornamento": (3, 1),
    "accesso": (0, 2), "organizzazione": (1, 2), "configuratori": (2, 2), "prodotti": (3, 2),
    "pubblicazione": (4, 2),
    "widget": (2, 3), "richieste": (3, 3), "configurazione": (4, 3), "preventivo": (5, 3),
}

# Frecce del diagramma d'insieme: (da, a, etichetta, task che le fanno funzionare).
EDGES = [
    ("console", "pacchetti-validazione", "carica", ["F1.9.7"]),
    ("pacchetti-validazione", "pacchetti-pubblicazione", "report", ["F1.9.8"]),
    ("pacchetti-pubblicazione", "configuratori", "pacchetto", ["F1.9.9", "F3.9.2"]),
    ("pacchetti-pubblicazione", "pacchetti-aggiornamento", "nuova versione", ["F1.9.12"]),
    ("pacchetti-aggiornamento", "prodotti", "nuova bozza", ["F1.9.12"]),
    ("console", "organizzazione", "nuovo tenant", ["F2.12.3"]),
    ("accesso", "organizzazione", "sessione", ["F2.2.1"]),
    ("organizzazione", "configuratori", "membri", ["F2.2.3"]),
    ("configuratori", "prodotti", "template", ["F1.9.3"]),
    ("prodotti", "pubblicazione", "bozza", ["F1.8.2"]),
    ("pubblicazione", "configurazione", "versione", ["F1.7.1"]),
    ("pubblicazione", "widget", "versione", ["F6.8.1"]),
    ("widget", "richieste", "richiesta", ["F6.8.2"]),
    ("richieste", "configurazione", "codice", ["F6.8.7"]),
    ("configurazione", "preventivo", "salvata", ["F3.4.4"]),
]

LANES = [
    ("piattaforma", "Piattaforma", [0]),
    ("organizzazione", "Organizzazione", [1, 2]),
    ("vendita", "Vendita e sito", [3]),
]
