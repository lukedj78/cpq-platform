# Roadmap

- `roadmap_data.py` — fasi, feature e task (fonte della roadmap e delle issue GitHub). I task nuovi si aggiungono in coda con `_add_tasks` / `_add_feature`: gli id sono posizionali.
- `status.py` — lo stato di ogni task (`fatto`, `in corso`; assente = da fare) con le PR che l'hanno portato avanti. **Lo tocca solo la PR unica della roadmap.**
- `render_md.py` → `roadmap.md`; `render_html.py` + `roadmap.template.html` → `roadmap.html`, la pagina con la grafica dell'app.
- `flow_data.py` — il flusso dell'applicazione: passi, chi agisce, ingressi e uscite, ognuno con i task che lo realizzano.
  Lo stato non si scrive qui: viene da `status.py`. `render_flow.py` + `flow.template.html` → `flow.html`
  (lo lancia anche `render_html.py`).

## Artefatto

La roadmap è pubblicata come artefatto claude.ai **Roadmap CPQ**, slug `bde66ecc-bc84-416c-b0f7-ca3d3d858dd8`
(https://claude.ai/artifact/QT5iTfBsfv4oNeaY9AtXbd).

Il flusso dell'applicazione è l'artefatto **Flusso dell'applicazione CPQ**, slug `0db4b657-72b8-4bab-b509-ce3af96e5510`
(https://claude.ai/artifact/2hAT1aEqoiLeWHKw9UkfDR).

## Nella PR unica della roadmap (dopo ogni gruppo di merge, almeno una volta al giorno)

Le PR di funzionalità non toccano `roadmap/`: chi le fa passa le righe da segnare a chi tiene la roadmap.

1. Aggiorna `status.py` (stato, numero di PR, `AGGIORNATA`, `ULTIMA_PR`); se il lavoro non ha un task, aggiungilo in `roadmap_data.py`.
2. `python3 roadmap/render_md.py && python3 roadmap/render_html.py` (rigenera anche `flow.html`).
3. Ripubblica `roadmap/roadmap.html` e `roadmap/flow.html`, ognuno come `index.html` sul suo artefatto.
4. Se il lavoro aggiunge un ingresso, un'uscita o un passo al flusso, aggiornalo in `flow_data.py` con i suoi task.
