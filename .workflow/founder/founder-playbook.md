# Founder's Playbook — CPQ Platform

- **Versione:** 0 (bozza) — `founder.py approve` imposta la versione approvata
- **Modalità:** new
- **Limiti della ricerca:** ricerca web e lettura delle pagine disponibili (una sessione, 19 dicembre 2026, circa un'ora). Fonti soprattutto in inglese; del mercato italiano sono stati coperti solo la dimensione del settore e un sostituto locale. **Nessuna intervista con clienti**: ogni affermazione sui problemi dei clienti è `[founder]` o `[hypothesis]`.

## 1. Sintesi

Luca vuole costruire una piattaforma di configurazione e preventivazione (CPQ) AI-native: un motore deterministico esegue le regole di prodotto, e un agente AI (eve) costruisce e modifica il modello parlando con il tecnico del cliente, con un editor visuale no-code equivalente `[founder]`. Il primo segmento sono le aziende italiane di serramenti (porte, finestre, zanzariere), che vogliono anche un configuratore nel proprio sito `[founder]`. I ricavi verrebbero da queste aziende con un abbonamento mensile e da software house che incorporano il motore `[founder]`. Obiettivo a 6 mesi: 5 aziende paganti `[founder]`.

Il mercato c'è e cresce (3,6 miliardi di dollari nel 2026, +15,7% l'anno, manifatturiero primo segmento) `[source 1]`, e in Italia operano circa 38.800 imprese di serramenti `[source 12]`. La ragione più forte contro: il cuneo proposto, l'AI che costruisce il modello dai documenti con approvazione umana, lo offrono già concorrenti europei finanziati, e **Hive CPQ si rivolge proprio a porte e finestre** `[source 6]`; Mercura elenca le porte tra i suoi settori `[source 3]`. Il progetto è un side project part-time di una persona `[founder]`.

**Raccomandazione:** approvare come **esperimento**, non come sviluppo completo: costruire il motore e la fetta A di R1 sui due prodotti di test, più il widget leggero per il sito, mentre si fanno almeno 5 conversazioni con aziende italiane di serramenti; decidere il resto di R1 con quei dati. Stato: `NEEDS_VALIDATION` (H1–H5 aperte).

## 2. Idea originale e obiettivi del founder

L'idea come formulata all'inizio è il master prompt originale (`.workflow/_source/brief.md`, rivisto come master prompt v2): una piattaforma universale, AI-native, multi-tenant, con motore deterministico, modellazione AI, web, API, SDK e MCP `[founder]`. Aggiunte durante la sessione: configurabilità massima, con Module, Rule, Constraint e Capability per tenant che si aggiungono o tolgono sia parlando con eve sia da un editor visuale React Flow `[founder]`; roadmap completa su GitHub `[founder]`.

Vincoli: un solo sviluppatore con l'AI, part-time, fondi propri `[founder]`. Nessuna metrica d'uso per ora `[founder]`. Dati in UE `[founder]`.

## 3. Il problema

Ipotesi H2: le aziende italiane di serramenti configurano e preventivano con un misto di Excel, listini PDF, software di settore, configuratori dei fornitori e lavoro manuale, e vogliono modernizzarsi, anche con un configuratore nel proprio sito `[founder]`. Frequenza, costo e gravità del problema sono ignoti: nessuna azienda è stata intervistata `[hypothesis]`.

## 4. Utenti e acquirenti

- **Primo segmento:** aziende italiane di porte, finestre e zanzariere `[founder]`, non ancora distinte tra produttori e rivenditori/installatori. Nel settore operano circa 38.800 imprese `[source 12]`.
- **Utenti:** il commerciale che fa i preventivi, il tecnico che conosce le regole di prodotto, il cliente finale sul sito dell'azienda `[hypothesis]`.
- **Chi compra:** il titolare `[hypothesis]`.
- **Secondo segmento:** software house che incorporano il motore `[founder]` (H1).
- **Prodotto di test fuori dal segmento:** tende da sole e pergole `[founder]`, adiacente al primo segmento.

## 5. Customer discovery

Nessuna intervista finora. Il kit e il piano sono in §16; le note vanno in `.workflow/founder/interviews/`. Niente in questo Playbook viene da clienti.

## 6. Mercato e concorrenza

- **Mercato:** 3,14 miliardi di dollari (2025), 3,63 (2026), stima 7,55 al 2031; cloud 58%; manifatturiero 32%; PMI il segmento che cresce di più, 17,85% l'anno `[source 1]`. Forrester conta 31 fornitori CPQ e scrive che si compete sulla complessità reale e sulla specializzazione di settore `[source 2]`.
- **Settore italiano:** circa 38.800 imprese, circa 8,7 miliardi di euro di giro d'affari (fonte del fatturato non indicata) `[source 12]`. Le ristrutturazioni calano del 6–8% l'anno nel 2025–26 dopo il taglio degli incentivi, con un piccolo rimbalzo atteso nel 2026 `[source 12]`: vento contrario sui budget.

| Livello | Chi | Perché potrebbero vincere |
| --- | --- | --- |
| Diretti, AI-native | Mercura `[source 3–5]`, Hive CPQ `[source 6]`, Sailsrep `[source 7]` | Vendono già la bozza AI del modello con approvazione; Hive è specializzata in porte e finestre; Mercura ha fondi YC e MCP |
| Diretti, affermati | Elfsquad `[source 8]`, Infor CPQ `[source 9]`, Tacton, Epicor | Clienti, integrazioni, partner |
| Motore headless | Viamedici HCE `[source 11]` | Motore headless con SDK TS; il calcolo gira sul loro server |
| Sostituti in Italia | Gestionali di settore come Infissi360 `[source 13]`, configuratori dei fornitori, Excel | Già in uso, italiani, coprono dal CRM alla fattura; nessuna AI citata |
| Non fare nulla | Excel e listini PDF | Gratis e conosciuti |

Nessun prezzo osservato: i concorrenti non li pubblicano.

## 7. Fonti ed evidenze

Tutte le fonti in `.workflow/founder/sources.md` (13 righe). Le decisioni poggiano soprattutto sulle fonti 3, 6 e 12.

## 8. Opportunità e differenziazione

Cuneo candidato `[founder, hypothesis]`: "il sistema che crea il tutto parlando con il loro tecnico e che permette una massima configurabilità". Contro-analisi: Hive AI permette già di "chattare con l'AI per costruire la logica del configuratore" con approvazione `[source 6]`, e Mercura fa bozze dai documenti `[source 3]`. La modellazione conversazionale da sola non differenzia.

Dove una differenza potrebbe reggere, tutto da verificare:
- **Focus italiano** (lingua, software di settore locali, presenza sul territorio): non è emerso un CPQ AI-native italiano, ma la ricerca è stata superficiale `[hypothesis]`.
- **Motore incorporabile per software house** (H1): i concorrenti vendono applicazioni; il motore di Viamedici gira in remoto `[source 11]` `[hypothesis]`.
- **Prezzo e semplicità per micro imprese** (1–50 addetti): i concorrenti puntano a produttori con partner di implementazione `[source 6]` `[hypothesis]`.

Se le evidenze sono deboli: restringere a rivenditori/installatori, passare al modello motore per software house, o fermarsi.

## 9. Posizionamento e proposta di valore

Bozza `[hypothesis]`: "Per le aziende italiane di serramenti che preventivano con Excel e listini, CPQ Platform trasforma quello che sa il tuo tecnico in un configuratore per i tuoi commerciali e per il tuo sito, costruito parlando con un assistente e modificabile senza codice." Da riscrivere dopo le interviste.

## 10. Modello di business e prezzi

- Due fonti di ricavo `[founder]`: abbonamento mensile per le aziende di serramenti; licenza motore/SDK per le software house.
- Prezzo: ignoto. I concorrenti non pubblicano prezzi; Sailsrep dichiara un canone fisso senza licenze per utente `[source 7]`. Ipotesi da testare: 99–299 € al mese per le micro imprese `[hypothesis]`.
- Costi: hosting (Vercel, Neon EU), inferenza AI via AI Gateway, email, PDF. Non ancora stimati.
- Canali: contatto diretto con aziende locali, fornitori di profili e ferramenta, associazioni di settore `[hypothesis]`.

## 11. Scenari economici

Non significativi senza un test di prezzo. Obiettivo del founder: 5 aziende paganti a 6 mesi `[founder]`. A un ipotetico 150 € al mese sono 750 € di ricavo mensile ricorrente `[estimate: 5 × 150 €]`: abbastanza per validare, non per viverci, coerente con un side project.

## 12. Visione di prodotto e confini dell'MVP

Visione completa e roadmap: master prompt v2 e `roadmap/roadmap.md` (R1, R2, R3). R1 comprende: motore deterministico, Module/Rule/Constraint, editor React Flow, eve Discovery e modifica in conversazione, prezzi e preventivi PDF, multi-tenancy con Capability, API/SDK/MCP, widget leggero per il sito.

Esperimento più economico prima di tutto R1 (raccomandato): motore + fetta A su serramenti e tende, più il widget per il sito, mostrati ad almeno 5 aziende.

Metriche: nessuna nel prodotto per ora `[founder]`. Il successo si conta a mano: aziende paganti.

## 13. Fattibilità tecnica e operativa

- Rischio tecnico principale: il motore di vincoli (valori ammessi, spiegazioni, determinismo) — spike F0.4.
- Lo stack è il bundle SaaS B2B di dev-flow; eve via AI Gateway; residenza UE.
- Rischio operativo: un solo sviluppatore part-time per 222 issue di R1 `[founder, estimate]`. R1 richiederà molti mesi a ritmo part-time.
- Verdetto di inventory: **build** — nessun progetto esistente né strumento installato copre il motore; i concorrenti esistono come prodotti, non come componenti riutilizzabili, salvo il motore remoto di Viamedici.

## 14. Sicurezza, privacy e norme

GDPR (dati dei clienti finali nei preventivi), trasparenza AI Act per l'assistente, dati in UE `[founder]`, nessun addestramento sui documenti dei clienti. Gate pre-deploy `compliance-audit` e `app-security`.

## 15. Go-to-market

Primi clienti tramite contatti diretti e aziende di serramenti locali; la demo è il configuratore di un loro prodotto costruito dal vivo con eve, più il widget sul loro sito `[hypothesis]`. Condizione per allargare: 5 aziende paganti, poi le software house (H1).

## 16. Roadmap di validazione

| H | Ipotesi | Importanza | Evidenze finora | Test più economico credibile | Criterio di successo |
| --- | --- | --- | --- | --- | --- |
| H1 | Le software house pagherebbero per incorporare il motore | Media | nessuna | 3 chiamate con software house italiane di settore | 1 chiede una prova |
| H2 | Le aziende di serramenti sentono il problema abbastanza da pagare | Alta | convinzione del founder | 5 interviste con titolari o commerciali (kit sotto) | 3 su 5 descrivono il problema senza essere imbeccati |
| H3 | Il configuratore nel sito è un motivo d'acquisto | Alta | convinzione del founder | Mostrare il widget nelle stesse interviste | 3 su 5 chiedono quando possono averlo |
| H4 | Costruire il modello parlando con eve convince più di Hive o Mercura | Alta | in parte contraddetta dalle fonti 3 e 6 | Demo dal vivo con un tecnico su un listino reale | Il tecnico valida la bozza in meno di un'ora |
| H5 | Le micro imprese pagano 99–299 € al mese | Alta | nessuna | Domanda sul prezzo a fine intervista + offerta di prevendita | 2 impegni |

Kit di intervista (H2–H5): come fate i preventivi oggi; l'ultimo preventivo passo per passo; cosa va storto; quanto costa; cosa avete provato; il sito oggi; chi decide sul software; cosa vi farebbe pagare. Nessuna domanda sul nostro prodotto fino alla fine.

## 17. Rischi e domande aperte

- **Commerciali:** concorrenti forti e finanziati nello stesso verticale; settore in contrazione dopo gli incentivi `[source 12]`.
- **Prodotto:** un motore "universale" potrebbe essere sovradimensionato per il primo segmento.
- **Operativi:** una persona part-time; R1 è grande.
- **Tecnici:** prestazioni della risoluzione dei vincoli e spiegazioni.
- **Normativi:** GDPR, trasparenza AI Act.
- **Aperte:** prima produttori o rivenditori/installatori? prezzo? quale canale li raggiunge?

## 18. Domande e decisioni

Risposte (19 dicembre 2026):
- Primo cliente: aziende di porte, finestre, zanzariere; non un cliente reale `[founder]`.
- Problema: non hanno un sistema come questo e lo vorrebbero anche nel sito `[founder]`.
- Status quo: un po' di tutto; vogliono modernizzarsi `[founder]`.
- Cuneo: forse il sistema che crea il tutto parlando con il loro tecnico, con massima configurabilità `[founder]` (da verificare).
- Chi paga: sia le aziende di serramenti (abbonamento) sia le software house (integrazione) `[founder]`.
- Successo a 6 mesi: 5 aziende paganti `[founder]`.
- Risorse: da solo, side project part-time, fondi propri `[founder]`.
- Secondo prodotto di test: tende da sole e pergole `[founder]`.
- Configuratore nel sito: in R1, versione leggera (widget + richiesta di preventivo); branding, prezzo pubblico, checkout in R2 `[founder]`.
- Residenza dati: UE `[founder]`.
- Metriche d'uso: non per ora `[founder]`.

Decisioni (bloccate):
- **Bloccata:** tracker GitHub, milestone per fase, label per release, area, priorità, tipo.
- **Bloccata:** motore AI eve; glossario Module, Rule, Constraint, Capability; editor visuale React Flow; un solo livello di comandi per UI, eve e MCP.
- **Bloccata:** roadmap completa R1/R2/R3; nulla tolto dalla visione originale.
- **Bloccata:** residenza dati UE; nessuna metrica d'uso in R1.

Aperte: produttori o rivenditori; prezzo; primo canale.

## 19. Assunzioni e fiducia

Fiducia che il mercato esista: alta `[source 1, 12]`. Fiducia nel cuneo: bassa (concorrenti). Fiducia che il segmento paghi: ignota (nessuna intervista). Fiducia nella fattibilità tecnica: media fino allo spike.

## 20. Approvazione e prossimi passi

Prossimo passo proposto: approvare come esperimento — ambito: spike del motore, fetta A (modello, configurazione, prezzo, preventivo PDF) su serramenti e tende, widget leggero per il sito; obiettivo: mostrarlo a 5 aziende italiane di serramenti e raccogliere evidenze su H2–H5; vincoli: part-time, fondi propri, dati UE; accettazione: 5 interviste fatte e H2/H3 decise. Alternativa: approvare lo sviluppo completo di R1 come pianificato, accettando le ipotesi aperte.

<!-- founder:approval -->
Approved v1 on 2026-12-19T18:46:43Z by the founder: “Approva lo sviluppo completo di R1 (scelta sulla card di decisione, 2026-12-19)”
<!-- /founder:approval -->

## Revision log
