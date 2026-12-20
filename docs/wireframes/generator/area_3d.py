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
    dict(id='H10', name='Widget: vista 3D', rel='R1', uses=['viewer-3d', 'segmented-control', 'radio-card', 'tema del tenant'], desktop=h10, phone=h10p, states={}),
]
