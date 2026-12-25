# Dati dei clienti e modelli AI (F4.1.3)

**Regola: i dati dei clienti non addestrano nessun modello.** Né i nostri (non ne addestriamo e non facciamo
fine-tuning), né quelli dei fornitori a cui eve manda le richieste. Vale per ogni strada con cui eve raggiunge un
modello (ADR 0002, ADR 0006, `apps/web/agent/lib/model.ts`).

## Che cosa arriva al modello

Solo quello che serve al turno di eve: il messaggio della persona, le istruzioni di eve, i risultati degli strumenti
(il modello o la bozza del prodotto, le scelte della configurazione, la risposta del motore). Ogni risultato arriva
recintato come dato (`<app-data>`, `<draft-data>`), mai come istruzione. Le chiavi, le sessioni e i dati di altre
organizzazioni non arrivano mai al modello: gli strumenti leggono con il ruolo e l'organizzazione della persona.

## Strada per strada

| Strada | Chi ha il contratto con il fornitore | Perché non c'è addestramento |
| --- | --- | --- |
| Modello della piattaforma via Vercel AI Gateway (`EVE_MODEL=gateway:…`) | la piattaforma | ogni richiesta porta `providerOptions.gateway.disallowPromptTraining: true` (funzione `noTraining`): il Gateway la manda solo a fornitori vincolati a non addestrare e, se non ce n'è uno, la rifiuta. Vercel stesso non usa prompt e risposte per addestrare. |
| Account Anthropic della piattaforma (`EVE_MODEL=anthropic`, usato per le eval) | la piattaforma | API commerciale di Anthropic: «Anthropic may not train models on Customer Content from Services» (Commercial Terms, sezione B). |
| Chiave dell'organizzazione (BYOK, tavola C14) | l'organizzazione | la richiesta va con la sua chiave all'API commerciale di Anthropic, con gli stessi termini. Il Gateway non c'entra, quindi il filtro del Gateway non serve e non si applica. |
| Modello finto (`EVE_MODEL=fake`) | nessuno | non chiama nessuno. |

Un valore di `EVE_MODEL` sconosciuto spegne eve invece di sceglierne uno a caso, e una chiave dell'organizzazione che
non funziona fa fallire il turno: eve non passa da sola a un'altra strada.

## Eval e test

Le eval (`apps/web/evals`) e i test usano dati di prova (i pacchetti di settore e i casi scritti nel repository), mai
dati di un cliente.

## Quando si rivede

- Un nuovo fornitore o una nuova strada verso un modello: entra solo con una garanzia scritta di non addestramento,
  e questa tabella si aggiorna nella stessa PR.
- I termini citati sono quelli in vigore il 2026-12-25: [Anthropic Commercial Terms](https://www.anthropic.com/legal/commercial-terms),
  [AI Gateway, Disallow Prompt Training](https://vercel.com/docs/ai-gateway/security-and-compliance/disallow-prompt-training).
  Si ricontrollano a ogni revisione di ADR 0006.
