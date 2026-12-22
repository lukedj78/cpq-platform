"""Controls the app shows off («In arrivo»): the boards draw them faded, as the page does (PR 469).

SOON maps a board file to the labels of its controls that aren't built yet. The list comes from the
captures: `e2e/boards/capture.spec.ts` writes `<ID>-<variant>.soon.json` beside each render. A label
fades the nearest button (or segmented option) around its text. The shell's own controls (sidebar,
search, eve, notifications) are faded in common.py.
"""
import os
import re

SOON = {
    'D1-desktop': ['Descrivi un prodotto a eve'], 'D1-phone': ['Descrivi a eve'],
    'D2-desktop': ['Simula', 'Disegno'], 'D45-desktop': ['Simula', 'Disegno'],
    'D46-desktop': ['Scarica le note di versione'], 'P6-desktop': ['Formato del pacchetto'],
    'G1-desktop': ['Apri da codice'], 'G1-phone': ['Da codice'],
    'G18-desktop': ['Apri da codice'],
    'G4-desktop': ['Modifica', 'Invia'], 'G4-phone': ['Invia'],
    'G5-desktop': ['Esporta', 'Nuovo preventivo'], 'G5-phone': ['Nuovo preventivo'],
    'G6-desktop': ['Importa CSV'], 'G17-desktop': ['Importa CSV'], 'G7-desktop': ['Configurazioni', 'Attività'], 'G7-phone': ['Configurazioni'],
    **{f'{c}-desktop': ['Organizzazione', 'Capability', 'Chiavi API', 'Pacchetti di settore'] for c in ('C2', 'C7', 'C29', 'C8', 'C6')},
    'P16-desktop': ['Esporta'], 'P17-desktop': ['Apri il tenant'],
    # C38: the R2 sections not built yet, and the preview's PDF and widget views (after its App).
    'C38-desktop': ['Organizzazione', 'Capability', 'Chiavi API', 'Pacchetti di settore', 'Dominio', 'Ruoli e permessi',
                    'Workspace', 'Dati', 'AI', ('Preventivo PDF', 1, 'Anteprima'), ('Widget', 1, 'Anteprima')],
    'P21-desktop': ['Cronologia', 'Accesso e sicurezza', 'AI ed eve', 'Nuovi tenant', 'Manutenzione', 'Carica'],
}

def _add_off(html, start):
    end = html.index('>', start)
    tag = html[start:end]
    tag = tag.replace('class="', 'class="off ', 1) if 'class="' in tag else tag + ' class="off"'
    return html[:start] + tag + html[end:]


def _fade_at(html, pos):
    """Fade the button around pos; else the element the label starts in (a segmented option, a field)."""
    b = html.rfind('<button', 0, pos)
    if b >= 0 and html.find('</button>', b, pos) < 0:
        return _add_off(html, b)
    return _add_off(html, _enclosing(html, pos))


def _enclosing(html, pos):
    """Start of the element whose text holds pos: walk back over the tags, skipping closed elements."""
    depth = 0
    for m in reversed(list(re.finditer(r'<(/?)([a-z][a-z0-9]*)[^>]*?(/?)>', html[:pos + 1]))):
        if m.group(3):
            continue
        if m.group(1):
            depth += 1
        elif depth:
            depth -= 1
        else:
            return m.start()
    raise ValueError('no enclosing element')


# Sidebar counts per board, as the page shows them with its capture's data: {board: {section: count}}.
# Read from the captures' <ID>-<variant>.page.json; a section without a count shows none.
COUNTS = {
    'C2-desktop': {},
    'C6-desktop': {},
    'C8-desktop': {'Configuratori': '2', 'Prodotti': '3'},
    'C38-desktop': {},
    'C29-desktop': {},
    'C7-desktop': {},
    'D1-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '128', 'Revisioni': '1'},
    'D1-Ar': {'Configuratori': '2', 'Prodotti': '3', 'Configurazioni': '128', 'Revisioni': '1'},
    'D2-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '128', 'Revisioni': '1'},
    'D43-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '128', 'Revisioni': '1'},
    **{k: {'Configuratori': '3', 'Prodotti': '4', 'Configurazioni': '133', 'Preventivi': '5', 'Revisioni': '1'} for k in ('D47-desktop', 'D47-E', 'D43-Ar')},
    'D45-desktop': {'Configuratori': '1', 'Prodotti': '1'},
    'D46-desktop': {'Configuratori': '1', 'Prodotti': '1'},
    'G1-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '4', 'Preventivi': '1', 'Revisioni': '1'},
    'G18-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Revisioni': '1'},
    'G2-desktop': {'Configuratori': '1', 'Prodotti': '1', 'Configurazioni': '128'},
    'G26-desktop': {'Configuratori': '1', 'Prodotti': '1', 'Configurazioni': '128'},
    **{f'G27-{v}': {'Configuratori': '1', 'Prodotti': '1', 'Configurazioni': '128'} for v in ('desktop', 'misure', 'dettaglio', 'cambia', 'Er', 'fine')},
    'G4-desktop': {'Configuratori': '1', 'Prodotti': '1', 'Configurazioni': '1', 'Preventivi': '1'},
    'G5-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '5', 'Preventivi': '5', 'Revisioni': '1'},
    **{k: {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '9', 'Preventivi': '9', 'Clienti': '4', 'Revisioni': '1'} for k in ('G6-desktop', 'G17-desktop')},
    'G7-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Configurazioni': '3', 'Preventivi': '3', 'Clienti': '4', 'Revisioni': '1'},
    'G8-desktop': {'Configuratori': '2', 'Prodotti': '3', 'Configurazioni': '131', 'Richieste dal sito': '3'},
    'Z13-desktop': {'Configuratori': '2', 'Prodotti': '4', 'Revisioni': '1'},
}

NAV_COUNTED = ('Configuratori', 'Prodotti', 'Configurazioni', 'Preventivi', 'Clienti', 'Richieste dal sito', 'Revisioni')


def counts(name, html):
    """The sidebar of board `name` with its page's counts."""
    if name not in COUNTS:
        return html
    nav_end = html.find('</nav>')
    head, tail = html[:nav_end], html[nav_end:]
    for label in NAV_COUNTED:
        n = COUNTS[name].get(label)
        pat = re.compile(r'(<span(?: style="opacity: \.5")?>' + re.escape(label) + r'</span>)(<span class="cnt">[^<]*</span>)?')
        head = pat.sub(lambda m: m.group(1) + (f'<span class="cnt">{n}</span>' if n else ''), head, count=1)
    return head + tail


def fade(fname, html):
    if os.environ.get('NO_SOON'):
        return html
    html = counts(fname.replace('.dc.html', ''), html)
    for entry in SOON.get(fname.replace('.dc.html', ''), ()):
        # A label, or (label, nth, after): its nth occurrence (from 1) after the text `after`, for a label the
        # page shows more than once.
        label, nth, after = (entry, 1, None) if isinstance(entry, str) else (tuple(entry) + (None,))[:3]
        # The page's own controls: after the shell's sidebar, which common.py fades by itself.
        main = max(html.find('<main'), 0)
        if after:
            main = html.index('>' + after, main)
        i = html.find('>' + label, main)
        for _ in range(nth - 1):
            i = html.find('>' + label, i + 1)
        if i < 0:
            i = html.find(label, main)
        if i < 0:  # a control in the top bar (the configurator's Guidata | Compatta)
            i = html.find('>' + label)
        if i < 0:
            raise SystemExit(f'soon.py: «{label}» is not on {fname}')
        html = _fade_at(html, i)
    return html
