"""Boards of the 3D view (F3.10.2, ADR 0018): G26 configurator with the 3D view, H10 widget with the 3D view.
The pictures are real renders of the F3.10.3 spike (spike/3d, `tavola_*` scenes), Babylon.js with ui-agent's
viewer-3d studio, from the engine's describeVisual on the "Tende e pergole" pack."""
import base64, os
from common import *
from area_d import drawing
import area_g as g
import area_h as h

_A = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets3d')
def img(name):
    ext = 'png' if os.path.exists(os.path.join(_A, name + '.png')) else 'jpg'
    mime = 'png' if ext == 'png' else 'jpeg'
    return f'data:image/{mime};base64,' + base64.b64encode(open(os.path.join(_A, f'{name}.{ext}'), 'rb').read()).decode()

def ib(icon, label, size=32):
    """An icon button on the viewer (Button variant outline, size icon)."""
    return f'<button class="b" aria-label="{label}" style="width:{size}px;height:{size}px;padding:0;justify-content:center;background:#fff">{I(icon,16)}</button>'

def viewer(pic, h_px, *, mode='3D', views=True, changed=None, phone=False, accent='#533AFD', sha='e1eb38a', ar=True, caption=True):
    seg = f'<div class="seg" style="background:rgba(238,242,247,.92)">' + ''.join(f'<span class="{"on" if m == mode else ""}">{m}</span>' for m in (['3D', 'Pianta'] if phone else ['3D', 'Pianta', 'Prospetto'])) + '</div>'
    top_r = ((f'<button class="b" style="height:32px;background:#fff">{I("AugmentedRealityAr",15)}Vedi in AR <span class="chip pr" style="height:16px;font-size:10px">R2</span></button>' if ar and not phone else '')
             + ib('FullScreen', 'Schermo intero'))
    v = ''.join(f'<span class="{"on" if i == 0 else ""}">{t}</span>' for i, t in enumerate(['3/4', 'Fronte', 'Lato', 'Alto']))
    bottom_l = f'<div class="seg" style="background:rgba(238,242,247,.92)">{v}</div>' if views else ''
    bottom_r = f'<div style="display:flex;gap:6px">{ib("MinusSign","Allontana")}{ib("PlusSign","Avvicina")}{ib("Rotate360","Torna alla vista iniziale")}</div>' if not phone else ib('Rotate360', 'Torna alla vista iniziale')
    note = ''
    if changed:
        note = (f'<div style="position:absolute;left:12px;top:{52 if not phone else 50}px;display:flex;gap:8px;align-items:center;background:#fff;border:1px solid #E3E8EF;border-radius:8px;padding:6px 10px;font-size:12px;box-shadow:0 1px 2px rgba(11,29,51,.06)">'
                f'<span style="width:10px;height:10px;border-radius:3px;background:{accent}"></span>{changed}</div>')
    cap = '' if (phone or not caption) else f'<span class="m" style="position:absolute;right:12px;bottom:52px;font-size:11px;color:#5B6B7F;background:rgba(255,255,255,.85);border-radius:6px;padding:2px 6px">scena dal motore · {sha}</span>'
    return (f'<div role="img" aria-label="Vista 3D della pergola: si gira col dito o col mouse" style="position:relative;height:{h_px}px;border:1px solid #E3E8EF;border-radius:10px;overflow:hidden;background:#F3F5F8;flex-shrink:0">'
            f'<img alt="" src="{pic}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain">'
            f'<div style="position:absolute;left:12px;top:12px">{seg}</div><div style="position:absolute;right:12px;top:12px;display:flex;gap:6px">{top_r}</div>'
            f'{note}<div style="position:absolute;left:12px;bottom:12px">{bottom_l}</div><div style="position:absolute;right:12px;bottom:12px">{bottom_r}</div>{cap}</div>')

def viewer_loading(h_px):
    return (f'<div aria-busy="true" style="position:relative;height:{h_px}px;border:1px solid #E3E8EF;border-radius:10px;overflow:hidden;background:#F3F5F8;display:flex;align-items:center;justify-content:center;flex-shrink:0">'
            f'<div style="opacity:.35">{drawing(420,250,caption="PIANTA · PB-300")}</div>'
            f'<div style="position:absolute;display:flex;gap:8px;align-items:center;background:#fff;border:1px solid #E3E8EF;border-radius:8px;padding:8px 12px;font-size:13px">{I("Loading03",16)}Preparo la vista 3D…</div></div>')

# ---------- G26 configurator with the 3D view ----------
# Desktop and phone: the configurator of G2 with the 3D view the page draws (regenerated from the page,
# Luca's choice on 2026-12-20). The picture is the page's own viewer: Babylon from the engine's scene.
def real_viewer(name, h_px, nudge=0):
    return (f'<div role="img" aria-label="Vista 3D della pergola: si gira col dito o col mouse" style="margin-top:{nudge}px;margin-bottom:{-nudge}px;height:{h_px}px;border:1px solid #E3E8EF;border-radius:10px;overflow:hidden;background:#EEF2F7;flex-shrink:0">'
            f'<img alt="" src="{img(name)}" style="display:block;width:100%;height:100%"></div>')
def g26_page():
    return g.g2(view=real_viewer('g26-page', 370, 0))
def g26p_page():
    return g.g2p(view=real_viewer('g26-page-phone', 246))

def g26_center(pic, *, sha='e1eb38a', changed=None, top='', loading=False, unsupported=False, width='4.000 mm'):
    dims = (f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Larghezza",width,hint="Consentito da 2.000 a 6.000 mm",mono=True)}{field("Profondità","3.500 mm",hint="Consentito da 2.000 a 4.500 mm",mono=True)}</div>')
    inst = (f'<div><span class="lb">Tipo di installazione</span><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">{g.opt("Autoportante","4 montanti, nessun fissaggio a parete","incluso",on=True)}{g.opt("Addossata","2 montanti, fissata alla facciata","−340,00 €")}{g.opt("A incasso","Tra due pareti esistenti","",off=True)}</div></div>')
    if loading:
        view = viewer_loading(372)
    elif unsupported:
        view = (alert('in', 'La vista 3D non è disponibile su questo dispositivo', 'Il browser non ha WebGL. Ti mostriamo il disegno 2D: misure e scelte sono le stesse.')
                + f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:8px;align-items:center"><span class="ml" style="flex:1">Disegno 2D · generato dal motore</span><div class="seg"><span class="on">Pianta</span><span>Prospetto</span></div></div>{drawing(480,200,caption="PIANTA · PB-300")}</div>')
    else:
        view = viewer(pic, 372, changed=changed, sha=sha)
    return (f'<div style="flex:1;min-width:0;padding:20px 28px;display:flex;flex-direction:column;gap:16px;overflow:hidden">{top}'
            f'<div style="display:flex;align-items:center;gap:10px"><span class="ml">Passo 2 di 6</span><h2 style="font-size:20px;font-weight:500;flex:1">Struttura</h2>{btn("Indietro","","ArrowLeft01")}{btn("Avanti","bp")}</div>'
            f'{view}{dims}{inst}</div>')

def g26(pic=None, price='8.412,00', sha='e1eb38a', **k):
    pic = pic or img('g2')
    left = f'<nav aria-label="Passi" style="width:230px;flex-shrink:0;border-right:1px solid #E3E8EF;padding:16px 12px;display:flex;flex-direction:column;gap:2px;box-sizing:border-box"><div class="ml" style="padding:0 10px 8px">{g.P}</div>{g.steps_nav(1)}</nav>'
    main = f'<div style="display:flex;flex:1;min-height:0">{left}{g26_center(pic, sha=sha, **k)}{g.summary(price)}</div>'
    return g.S(main, ['Vendite', 'Configura', g.P], pad='0', gap=0, right_extra='<div class="seg"><span class="on">Guidata</span><span>Compatta <span class="chip pr" style="height:16px;font-size:10px">R2</span></span></div>')

def g26_changed():
    return g26(img('g2-5500'), sha='14b5d63', width='5.500 mm', changed='Aggiunti: 1 campata, 2 montanti, 21 lamelle')

def g26p(pic=None, changed=None):
    pic = pic or img('g2')
    m = (f'<div style="display:flex;gap:4px">' + ''.join(f'<span style="flex:1;height:4px;border-radius:9999px;background:{"#533AFD" if i < 2 else "#DDE3EB"}"></span>' for i in range(6)) + '</div>'
         f'{viewer(pic, 250, views=False, phone=True, changed=changed)}'
         f'<div class="ml">Passo 2 di 6 · Struttura</div>{field("Larghezza","4.000 mm",hint="Da 2.000 a 6.000 mm",mono=True)}{field("Profondità","3.500 mm",hint="Da 2.000 a 4.500 mm",mono=True)}'
         f'{g.opt("Autoportante","4 montanti, nessun fissaggio a parete","incluso",on=True)}')
    bottom = (f'<div style="flex-shrink:0;display:flex;gap:12px;align-items:center;padding:12px 16px 28px;border-top:1px solid #E3E8EF"><div style="flex:1"><div class="m" style="font-size:18px;font-weight:500">8.412,00 €</div><div class="m" style="font-size:11px;color:#5B6B7F">motore v4 · 11 ms</div></div><button class="b bp" style="height:46px;padding:0 24px">Avanti</button></div>')
    return g.PS(m, 'PB-300', sub='Configura', back=True, bottom=bottom)

# ---------- G27 configurator with the price in the bottom bar ----------
# Steps across the top, the 3D on the left, the choices on the right, the price in a bar at the bottom
# (Luca, 2026-12-21). The pictures are the page's own viewer at the new size; the data is the PB-300 pack's.
G27_STEPS = [('Dimensioni', '4.000 × 3.500 mm'), ('Struttura', 'Autoportante'), ('Copertura', 'Lamelle orientabili'),
             ('Colore', 'RAL 7016'), ('Accessori', 'Nessuno'), ('Montaggio', 'Montaggio incluso')]
G27_LINES = [('Base PB-300', '6.180,00'), ('Montante centrale · R-07', '420,00'), ('Lamelle orientabili · 18 pz', '1.260,00'),
             ('RAL 7016 · maggiorazione 8%', '552,00')]

# What a required choice still missing says (Luca, 2026-12-22: the way on stays closed until it is made).
G27_HOLD = 'Per andare avanti manca: Tipo di installazione'

def g27_steps(cur, wrong=False, hold=False):
    o = ''
    for i, (t, v) in enumerate(G27_STEPS):
        on, d = i == cur, i < cur
        mark = I('AlertCircle', 13) if on and wrong else (I('Tick02', 12) if d else str(i + 1))
        dot = ('background:#C8253A;color:#fff' if on and wrong else 'background:#533AFD;color:#fff' if on or d
               else 'border:1px solid #C9D2DE;box-sizing:border-box;color:#5B6B7F')
        sub = 'da correggere' if on and wrong else (v if d or (on and cur != 0) else 'da scegliere')
        ink = '#B81F33' if on and wrong else '#5B6B7F'
        if hold and i == 1:
            # Seen, and a required choice still missing: the number stays, in the warning's colour.
            sub = 'da scegliere' if on else 'manca Tipo di installazione'
            if not on:
                ink, dot = '#8F5200', 'border:1.5px solid #8F5200;box-sizing:border-box;color:#8F5200'
        o += (f'<a href="#" {"aria-current=step" if on else ""} style="flex:1;min-width:0;display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:8px;color:#0B1D33;{"background:#F3F5FF" if on else ""}">'
              f'<span class="m" style="width:22px;height:22px;flex-shrink:0;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-size:11px;{dot}">{mark}</span>'
              f'<span style="min-width:0;line-height:1.3"><span style="display:block;font-size:14px;font-weight:{500 if on else 400}">{t}</span>'
              f'<span style="display:block;font-size:12px;color:{ink};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{sub}</span></span></a>')
    return f'<nav aria-label="Passi" style="height:64px;flex-shrink:0;box-sizing:border-box;display:flex;gap:4px;align-items:center;padding:0 12px;border-bottom:1px solid #E3E8EF">{o}</nav>'

def g27_opt(title, sub, price, on=False, note=''):
    """A choice as a row: the price difference on the right, always with its sign."""
    st = 'border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF;' if on else ''
    n = f'<div style="display:flex;gap:6px;align-items:center;font-size:12px;color:#8F5200">{I("Alert02",13)}{note}</div>' if note else ''
    return (f'<div class="c" style="padding:14px;display:flex;gap:12px;align-items:flex-start;{st}"><span class="cb {"on" if on else ""}" style="border-radius:9999px;margin-top:2px">{I("Tick02",11) if on else ""}</span>'
            f'<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><b style="font-weight:500">{title}</b><div style="font-size:12px;color:#5B6B7F">{sub}</div>{n}</div>'
            f'<span class="m" style="font-size:13px;color:#4A5A6E;white-space:nowrap">{price}</span></div>')

G27_INST = (g27_opt('Autoportante', '4 montanti, nessun fissaggio a parete', 'incluso', on=True)
            + g27_opt('Addossata', '2 montanti, fissata alla facciata', '−340,00 €')
            + g27_opt('A incasso', 'Tra due pareti esistenti', '−420,00 €', note='Cambia anche: Larghezza'))
G27_OPEN = (g27_opt('Autoportante', '4 montanti, nessun fissaggio a parete', '') + g27_opt('Addossata', 'Fissata alla parete, 2 montanti', '')
            + g27_opt('A incasso', 'Tra due pareti, senza montanti', ''))
G27_POST = (f'<div class="c" style="padding:12px 14px;display:flex;gap:12px;align-items:center"><span style="color:#533AFD">{I("SquareLock02",18)}</span><div style="flex:1"><div style="font-weight:500">Montante centrale</div>'
            f'<div style="font-size:12px;color:#5B6B7F">Obbligatorio oltre 3.600 mm di larghezza · regola R-07</div></div><span class="sw on" role="switch" aria-checked="true" aria-disabled="true" aria-label="Montante centrale"></span></div>')

def g27_measure(lbl, value, at, hint='', err=None):
    """A measure: the field for the exact number, the slider under it over the same range (Luca, 2026-12-21)."""
    bd = 'border-color:#C8253A;' if err else ''
    line = f'<div style="font-size:12px;color:#B81F33">{err}</div>' if err else f'<div style="font-size:12px;color:#5B6B7F">{hint}</div>'
    return (f'<div style="display:flex;flex-direction:column;gap:6px"><label style="margin:0">{lbl}</label><div class="in m" style="{bd}"><span style="flex:1">{value}</span></div>'
            f'<div role="slider" aria-label="{lbl}" aria-valuetext="{value}" style="height:28px;display:flex;align-items:center"><div style="position:relative;flex:1;height:4px;border-radius:6px;background:#DDE3EB">'
            f'<div style="position:absolute;left:0;top:0;bottom:0;width:{at}%;border-radius:6px;background:#533AFD"></div><span style="position:absolute;left:calc({at}% - 9px);top:-7px;width:18px;height:18px;border-radius:9999px;background:#0B1D33"></span></div></div>{line}</div>')

G27_SIZES = g27_measure('Larghezza', '4.000 mm', 50, 'Da 2.000 a 6.000 mm') + g27_measure('Profondità', '3.500 mm', 60, 'Da 2.000 a 4.500 mm')
def g27_wide(tall=False):
    use = '<button class="b" style="height:44px;align-self:flex-start;margin-top:-6px">Usa 6.000 mm</button>' if tall else f'<div style="margin-top:-8px">{btn("Usa 6.000 mm")}</div>'
    return g27_measure('Larghezza', '6.500 mm', 100, err='Il massimo è 6.000 mm.') + use + g27_measure('Profondità', '3.500 mm', 60, 'Da 2.000 a 4.500 mm')

# The colour step: a sample per option, from the pack's data (sectors/ral.ts). PB-300 comes in RAL only; a model with
# wood finishes lists them under a heading of their own, by name (Luca, 2026-12-21).
G27_RAL = [('7016', 'Grigio antracite', '#383E42', 'incluso'), ('9010', 'Bianco puro', '#F1EDE1', '−552,00 €'), ('7035', 'Grigio luce', '#C5C7C4', 'stesso prezzo'),
           ('7039', 'Grigio quarzo', '#6B665E', 'stesso prezzo'), ('9006', 'Alluminio brillante', '#A1A1A0', 'stesso prezzo'), ('9007', 'Alluminio grigiastro', '#868581', 'stesso prezzo'),
           ('9005', 'Nero intenso', '#0E0E10', 'stesso prezzo'), ('8017', 'Marrone cioccolata', '#442F29', 'stesso prezzo'), ('6005', 'Verde muschio', '#114232', 'stesso prezzo')]

def g27_colors(phone=False):
    o = ''
    for i, (code, name, hexa, price) in enumerate(G27_RAL):
        st = 'border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF;' if i == 0 else ''
        sw = f'<span style="width:36px;height:36px;box-sizing:border-box;flex-shrink:0;border-radius:4px;border:1px solid #C9D2DE;background:{hexa}"></span>'
        cb = f'<span class="cb {"on" if i == 0 else ""}" style="border-radius:9999px">{I("Tick02",11) if i == 0 else ""}</span>'
        tx = (f'<span style="{"flex-basis:100%" if phone else "flex:1"};min-width:0;display:flex;flex-direction:column"><b style="font-weight:500">RAL {code}</b><span style="font-size:12px;color:#5B6B7F">{name}</span>'
              f'<span class="m" style="font-size:12px;color:#5B6B7F">{price}</span></span>')
        o += (f'<div class="c" style="padding:14px;display:flex;gap:10px;align-items:flex-start;{"flex-wrap:wrap;" if phone else ""}{st}">'
              + (f'{sw}<span style="flex:1"></span>{cb}{tx}' if phone else f'{sw}{tx}{cb}') + '</div>')
    return (f'<div><span class="lb">Colore</span><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><span style="grid-column:1/-1;font-size:12px;color:#5B6B7F">Tinte unite</span>{o}</div>'
            '<div style="font-size:12px;color:#5B6B7F;margin-top:10px">I colori a schermo sono indicativi: fa fede il campione reale.</div></div>')

def g27_choices(cur, wrong=False, hold=False):
    if cur == 0:
        body = g27_wide() if wrong else G27_SIZES
    elif cur == 3:
        body = g27_colors()
    elif cur == 5:
        body = ('<div><span class="lb">Montaggio</span><div style="display:flex;flex-direction:column;gap:10px">'
                + g27_opt('Montaggio incluso', 'Lo monta la nostra squadra', 'incluso', on=True) + g27_opt('Solo fornitura', 'Il cliente la monta da sé', 'stesso prezzo') + '</div></div>')
    else:
        body = f'<div><span class="lb">Tipo di installazione</span><div style="display:flex;flex-direction:column;gap:10px">{G27_INST}</div></div>{G27_POST}'
    held = hold and cur == 1
    if held:
        body = f'<div><span class="lb">Tipo di installazione</span><div style="display:flex;flex-direction:column;gap:10px">{G27_OPEN}</div></div>'
    back = '' if cur == 0 else btn('Indietro', '', 'ArrowLeft01')
    fwd = '' if cur == 5 else btn('Avanti: ' + G27_STEPS[cur + 1][0], 'bp off' if wrong or held else 'bp')
    note = f'<span style="flex:1;text-align:right;font-size:12px;color:#8F5200">{G27_HOLD}</span>' if held else '<span style="flex:1"></span>'
    return (f'<section aria-label="Scelte" style="min-width:0;border-left:1px solid #E3E8EF;display:flex;flex-direction:column">'
            f'<div style="flex:1;min-height:0;padding:20px;display:flex;flex-direction:column;gap:16px;overflow:hidden"><div><span class="ml">Passo {cur+1} di 6</span><h2 style="font-size:20px;font-weight:500;margin-top:4px">{G27_STEPS[cur][0]}</h2></div>{body}</div>'
            f'<div style="display:flex;gap:8px;align-items:center;padding:0 20px 20px">{back}{note}{fwd}</div></section>')

def g27_bar(open_=False, last=False, wrong=False, hold=False):
    if hold:
        return (f'<footer aria-label="Preventivo" style="flex-shrink:0;border-top:1px solid #E3E8EF;background:#fff"><div style="height:71px;box-sizing:border-box;display:flex;align-items:center;gap:14px;padding:0 20px"><span class="chip wa m" style="font-size:11px">Incompleta</span>'
                f'<span style="font-size:13px;color:#5B6B7F">Il prezzo arriva quando la configurazione è completa e valida.</span><span style="flex:1"></span>{btn("Salva configurazione","","FloppyDisk")}{btn("Aggiungi al preventivo","off","Invoice01")}</div></footer>')
    lines = ''
    if open_:
        l = ''.join(f'<div style="display:flex;gap:10px;font-size:13px"><span style="flex:1;color:#253B53">{a}</span><span class="m">{b} €</span></div>' for a, b in G27_LINES)
        lines = (f'<div style="height:108px;box-sizing:border-box;padding:16px 20px 14px;border-bottom:1px solid #EEF2F7;display:flex;flex-direction:column;gap:12px"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 48px">{l}</div>'
                 f'<div style="font-size:12px;color:#5B6B7F;margin-top:auto">Prezzo calcolato dal motore, <span class="m">v4 · a91f3c2</span></div></div>')
    note = ('<span style="font-size:13px;color:#B81F33">Prezzo di prima. Da correggere: Larghezza</span>' if wrong
            else '<span style="font-size:13px;color:#5B6B7F">Listino, IVA esclusa</span>')
    return (f'<footer aria-label="Preventivo" style="flex-shrink:0;border-top:1px solid #E3E8EF;background:#fff">{lines}'
            f'<div style="height:71px;box-sizing:border-box;display:flex;align-items:center;gap:14px;padding:0 20px"><span class="m" style="font-size:26px;font-weight:500;letter-spacing:-0.02em;{"color:#8A97A8" if wrong else ""}">8.412,00 €</span>{note}'
            f'<button class="b bg" aria-expanded="{"true" if open_ else "false"}" style="color:#533AFD">{"Chiudi il dettaglio" if open_ else "Vedi il dettaglio"}{I("ArrowDown01" if open_ else "ArrowUp01",15)}</button><span style="flex:1"></span>'
            f'{btn("Salva configurazione","off" if wrong else "","FloppyDisk")}{btn("Aggiungi al preventivo","off" if wrong else ("bp" if last else ""),"Invoice01")}</div></footer>')

def g27_stale(top):
    return (f'<div role="status" style="position:absolute;left:50%;transform:translateX(-50%);top:{top}px;background:#FFF3DC;color:#8F5200;border-radius:8px;padding:8px 12px;font-size:13px;display:flex;gap:8px;align-items:center;white-space:nowrap">{I("Alert02",15)}Il disegno mostra ancora 4.000 mm</div>')

def g27_viewer(name, h_px, stale=None):
    # The capture holds the viewer's own border: no second one here.
    return (f'<div role="img" aria-label="Vista 3D della pergola: si gira col dito o col mouse" style="position:relative;height:{h_px}px;border-radius:10px;overflow:hidden;flex-shrink:0">'
            f'<img alt="" src="{img(name)}" style="display:block;width:100%;height:100%">{g27_stale(stale) if stale else ""}</div>')

def g27(cur=1, open_=False, over='', wrong=False, hold=False):
    pic, h_px = ('g27-page-open', 534) if open_ else ('g27-page', 642)
    view = f'<div style="min-width:0;padding:20px">{g27_viewer(pic, h_px, 64 if wrong else None)}</div>'
    main = f'{g27_steps(cur, wrong, hold)}<div style="display:grid;grid-template-columns:minmax(0,6fr) minmax(0,4fr);grid-template-rows:minmax(0,1fr);flex:1;min-height:0">{view}{g27_choices(cur, wrong, hold)}</div>{g27_bar(open_, cur == 5, wrong, hold)}'
    return g.S(main, ['Vendite', 'Configura', g.P], pad='0', gap=0, over=over, right_extra='<div class="seg"><span class="on">Guidata</span><span>Compatta <span class="chip pr" style="height:16px;font-size:10px">R2</span></span></div>')

def g27_change_body():
    row = lambda t, a, b: (f'<div style="display:flex;gap:12px;align-items:center;padding:12px 14px;border-bottom:1px solid #EEF2F7"><div style="flex:1;font-weight:500">{t}</div>'
                           f'<span style="font-size:13px;color:#5B6B7F">{a}</span>{I("ArrowRight01",14)}<span style="font-size:13px">{b}</span></div>')
    return ('<p style="color:#253B53">A incasso arriva a 3.000 mm di larghezza. Il resto della configurazione non cambia.</p>'
            f'<div class="c" style="overflow:hidden">{row("Tipo di installazione","Autoportante","A incasso")}{row("Larghezza","<span class=m>4.000 mm</span>","<span class=m>3.000 mm</span>")}{row("Montante centrale","Presente","Assente").replace("border-bottom:1px solid #EEF2F7","")}</div>'
            '<div style="display:flex;align-items:baseline;gap:10px"><span style="flex:1;color:#5B6B7F">Nuovo prezzo</span><span class="m" style="font-size:13px;color:#1A7F4B">−420,00 €</span><span class="m" style="font-size:20px;font-weight:500">7.992,00 €</span></div>')

def g27_change():
    return g27(over=overlay(dialog('“A incasso” cambia altre 2 scelte', g27_change_body(), btn('Annulla') + btn('Accetta le modifiche', 'bp'), w=560, icon='Alert02')))

def g27p(over='', wrong=False, sizes=False, colors=False, hold=False):
    at = 1 if wrong or sizes else 4 if colors else 2
    bars = '<div style="display:flex;gap:4px">' + ''.join(f'<span style="flex:1;height:4px;border-radius:9999px;background:{"#C8253A" if wrong and i == 0 else "#533AFD" if i < at else "#DDE3EB"}"></span>' for i in range(6)) + '</div>'
    if wrong:
        body = g27_wide(tall=True)
    elif sizes:
        body = G27_SIZES
    elif colors:
        body = g27_colors(phone=True)
    elif hold:
        body = f'<div><span class="lb">Tipo di installazione</span><div style="display:flex;flex-direction:column;gap:10px">{G27_OPEN}</div></div>'
    else:
        body = f'<div><span class="lb">Tipo di installazione</span><div style="display:flex;flex-direction:column;gap:10px">{G27_INST}</div></div>{G27_POST}'
    m = f'{bars}<div class="ml">Passo {at} di 6 · {G27_STEPS[at - 1][0]}</div>{g27_viewer("g27-page-phone", 248)}{body}{over}'
    sub = '<span style="font-size:12px;color:#B81F33">Da correggere: Larghezza</span>' if wrong else f'<span style="font-size:12px;color:#533AFD;font-weight:500;display:flex;gap:4px;align-items:center">Vedi il dettaglio{I("ArrowUp01",13)}</span>'
    if hold:
        sub = f'<span style="font-size:12px;color:#8F5200">{G27_HOLD}</span>'
    bottom = (f'<div style="flex-shrink:0;display:flex;gap:12px;align-items:center;padding:12px 16px 28px;border-top:1px solid #E3E8EF"><div style="flex:1"><div class="m" style="font-size:18px;font-weight:500;{"color:#8A97A8" if wrong else ""}">{"—" if hold else "8.412,00 €"}</div>{sub}</div><button class="b bp{" off" if wrong or hold else ""}" style="height:46px;padding:0 24px">Avanti</button></div>')
    return g.PS(m, 'PB-300', sub='Configura', back=True, bottom=bottom)

def g27_detail_body():
    l = ''.join(kv(a, f'{b} €') for a, b in G27_LINES)
    body = (f'<div>{l}</div><div style="display:flex;align-items:baseline;gap:8px"><span style="flex:1;font-size:13px;color:#5B6B7F">Listino, IVA esclusa</span><span class="m" style="font-size:22px;font-weight:500">8.412,00 €</span></div>'
            '<div style="font-size:12px;color:#5B6B7F">Prezzo calcolato dal motore, <span class="m">v4 · a91f3c2</span></div>')
    return body, pbtn('Aggiungi al preventivo', 'bp', 'Invoice01') + pbtn('Salva configurazione', '', 'FloppyDisk')

def g27p_detail():
    return g27p(over=drawer('Dettaglio del prezzo', *g27_detail_body()))

def g27_detail():
    """The phone's drawer on a computer too, its content a 560px column in the middle (Luca, 2026-12-22)."""
    body, actions = g27_detail_body()
    col = 'width:560px;max-width:100%;box-sizing:border-box;margin:0 auto'
    return g27(over=(
        '<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;flex-direction:column;justify-content:flex-end;z-index:5">'
        '<div role="dialog" aria-modal="true" aria-label="Dettaglio del prezzo" style="background:#fff;border-radius:16px 16px 0 0;padding:8px 24px 32px">'
        '<div style="display:flex;justify-content:center;padding:8px"><span style="width:40px;height:4px;border-radius:9999px;background:#C9D2DE"></span></div>'
        f'<div style="{col};display:flex;flex-direction:column;gap:16px"><h2 style="font-size:17px;font-weight:500;text-align:center;padding-top:8px">Dettaglio del prezzo</h2>{body}'
        f'<div style="display:flex;flex-direction:column;gap:8px">{actions}</div></div></div></div>'))

def g27p_change():
    return g27p(over=drawer('“A incasso” cambia altre 2 scelte', g27_change_body(), pbtn('Accetta le modifiche', 'bp') + pbtn('Annulla')))

# ---------- H10 widget with the 3D view ----------
def h10(over=''):
    left = (f'<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:16px;min-width:0">{h.wsteps(1)}'
            f'{viewer(img("widget"), 330, accent=h.G, caption=False)}'
            f'<h2 style="font-size:20px;font-weight:500">Come la installi?</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">{h.wopt("Autoportante","In giardino o sul prato",on=True)}{h.wopt("Addossata","Fissata alla facciata di casa")}{h.wopt("A incasso","Tra due muri",off=True)}</div>'
            f'<div style="display:flex;gap:8px;margin-top:auto"><button class="b" style="height:44px">Indietro</button><span style="flex:1"></span>{h.gbtn("Avanti",full=False)}</div></div>')
    right = (f'<div style="width:380px;flex-shrink:0;border-left:1px solid #E3E8EF;padding:20px 24px;display:flex;flex-direction:column;gap:14px;background:#FCFDFE">'
             f'{field("Larghezza","4.000 mm",hint="Da 2.000 a 6.000 mm",mono=True)}{field("Profondità","3.500 mm",hint="Da 2.000 a 4.500 mm",mono=True)}'
             f'{kv("Colore","RAL 9010 · bianco puro",False)}{h.price_box(False)}<div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">{h.gbtn("Richiedi il preventivo")}{h.code_line()}</div></div>')
    return page('Widget', h.site(h.wframe(left + right + over)), 1440, 900)

def h10p():
    inner = (h.wsteps(1) + viewer(img('widget'), 240, views=False, phone=True, accent=h.G)
             + '<h2 style="font-size:18px;font-weight:500">Come la installi?</h2>' + h.wopt('Autoportante', 'In giardino', on=True) + h.wopt('Addossata', 'Alla facciata') + h.code_line())
    return page('Widget', h.phsite(inner, h.wbar('Avanti')), 390, 844)

SCREENS = [
    dict(id='G26', name='Configuratore con vista 3D', rel='R1', uses=['viewer-3d', 'segmented-control', 'button', 'field', 'radio-card', 'stepper', 'motore'],
         desktop=g26_page, phone=g26p_page,
         states={'diff': ('Parti cambiate evidenziate', g26_changed, 'd'),
                 'L': ('Caricamento della vista 3D', lambda: g26(loading=True), 'd'),
                 'Er': ('3D non disponibile: disegno 2D', lambda: g26(unsupported=True), 'd')}),
    dict(id='G27', name='Configuratore con il preventivo in basso', rel='R1', uses=['viewer-3d', 'stepper', 'segmented-control', 'button', 'field', 'radio-card', 'switch', 'dialog', 'drawer', 'motore'],
         desktop=g27, phone=g27p,
         states={'misure': ('Passo delle misure, con il cursore', lambda: g27(0), 'd'),
                 'dettaglio': ('Dettaglio del prezzo, dal basso', g27_detail, 'd'),
                 'cambia': ('Avviso: la scelta ne cambia altre', g27_change, 'd'),
                 'Er': ('Misura oltre il limite', lambda: g27(0, wrong=True), 'd'),
                 'colore': ('Passo Colore: campioni RAL', lambda: g27(3), 'd'),
                 'manca': ('Scelta obbligatoria mancante: Avanti chiuso', lambda: g27(1, hold=True), 'd'),
                 'indietro': ('Tornando indietro, il passo dice cosa manca', lambda: g27(0, hold=True), 'd'),
                 'manca-tel': ('Scelta obbligatoria mancante: Avanti chiuso', lambda: g27p(hold=True), 'phone'),
                 'fine': ('Ultimo passo', lambda: g27(5), 'd'),
                 'misure-tel': ('Passo delle misure, con il cursore', lambda: g27p(sizes=True), 'phone'),
                 'dettaglio-tel': ('Dettaglio del prezzo, dal basso', g27p_detail, 'phone'),
                 'cambia-tel': ('Avviso: la scelta ne cambia altre', g27p_change, 'phone'),
                 'colore-tel': ('Passo Colore: campioni RAL', lambda: g27p(colors=True), 'phone'),
                 'Er-tel': ('Misura oltre il limite', lambda: g27p(wrong=True), 'phone')}),
    dict(id='H10', name='Widget: vista 3D', rel='R1', uses=['viewer-3d', 'segmented-control', 'radio-card', 'tema del tenant'], desktop=h10, phone=h10p, states={}),
]
