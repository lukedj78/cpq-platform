# Roadmap

- `roadmap_data.py` — fasi, feature e task (fonte della roadmap e delle issue GitHub). I task nuovi si aggiungono in coda con `_add_tasks` / `_add_feature`: gli id sono posizionali.
- `status.py` — lo stato di ogni task (`fatto`, `in corso`; assente = da fare) con le PR che l'hanno portato avanti. **È il file da toccare dopo ogni PR.**
- `render_md.py` → `roadmap.md`; `render_html.py` + `roadmap.template.html` → `roadmap.html`, la pagina con la grafica dell'app.

## Artefatto

La roadmap è pubblicata come artefatto claude.ai **Roadmap CPQ**, slug `bde66ecc-bc84-416c-b0f7-ca3d3d858dd8`
(https://claude.ai/artifact/QT5iTfBsfv4oNeaY9AtXbd).

## Dopo ogni PR unita

1. Aggiorna `status.py` (stato, numero di PR, `AGGIORNATA`, `ULTIMA_PR`); se il lavoro non ha un task, aggiungilo in `roadmap_data.py`.
2. `python3 roadmap/render_md.py && python3 roadmap/render_html.py`
3. Ripubblica `roadmap/roadmap.html` come `index.html` sull'artefatto con lo slug qui sopra.
