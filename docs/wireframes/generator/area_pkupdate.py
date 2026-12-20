"""D45, D46: a product created from an industry pack takes a newer version of the pack.
The product is a copy: a new pack version never changes it by itself. The studio says an update is
there (D45); the modeler compares the pack's changes with their own, picks a side on each conflict
(D46), and the result becomes a new draft that goes through review and publication as usual."""
from common import *
from area_d import S, PS, prod_tabs

SCREENS = []
def add(**k): SCREENS.append(k)

P = 'Tenda a pergola TP-100'
PACK = 'Tende e pergole'

# ---------------- D45: the product page says an update is there ----------------
def d45():
    pack = card('Pacchetto di settore', kv('Nato da', PACK + ' v1', False) + kv('Modifiche del pacchetto', '4') + kv('In conflitto con le tue', '2')
                + f'<div style="display:flex;gap:8px">{btn("Vedi l’aggiornamento", "bp", "ArrowUp02")}</div>')
    mid = card('Versione pubblicata', f'<div style="display:flex;gap:8px">{chip("ok", "v3")}<span class="m" style="font-size:12px;color:#5B6B7F;align-self:center">7c20e1d</span></div>'
               + kv('Pubblicata', '2 dic 2026, 16:05') + kv('Approvata da', 'Giulia N.', False) + kv('Configurazioni salvate', '64') + kv('Usata dal widget', 'no', False))
    nums = '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">' + ''.join(
        f'<div><div class="m" style="font-size:22px;font-weight:500">{v}</div><div style="font-size:13px;color:#5B6B7F">{k}</div></div>'
        for k, v in [('Moduli', '4'), ('Attributi', '14'), ('Regole', '9'), ('Vincoli', '5'), ('Formule', '3'), ('Voci di prezzo', '11')]) + '</div>'
    act = ''.join(f'<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7">{a}<div style="flex:1"><div style="font-size:14px">{t}</div><div style="font-size:12px;color:#5B6B7F">{w}</div></div></div>' for a, t, w in [
        (avatar('P', '#E8E9FF', '#4330E0', 28), f'È uscita la v2 del pacchetto {PACK}', '18 dic · 4 modifiche'),
        (avatar('GN', '#DDE3EB', '#0B1D33', 28), 'Giulia ha pubblicato la v3', '2 dic · 28 test passati'),
    ])
    main = (phead(P, '', btn('Simula', '', 'Play') + btn('Configura', '', 'SlidersHorizontal') + btn('Apri editor', 'bp', 'FlowConnection'),
                  chips=chip('ok', 'v3 pubblicata'), eyebrow='TP-100')
            + alert('in', f'{PACK} v2 è disponibile', 'Questo prodotto è nato dalla v1 ed è una tua copia: non cambia da solo. Guarda cosa cambia e scegli cosa prendere.',
                    btn('Vedi l’aggiornamento', '', 'ArrowRight01'))
            + prod_tabs('Panoramica')
            + f'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px">{pack}{mid}{card("Il modello in numeri", nums)}</div>'
            + f'<div style="display:grid;grid-template-columns:2fr 1fr;gap:16px">{card("Attività recente", act)}{card("Test", kv("Ultima esecuzione", "2 dic", False) + kv("Passati", "28/28") + kv("Copertura regole", "9/9") + btn("Apri test studio", "", "TestTube01"))}</div>')
    return S(main, ['Catalogo', 'Prodotti', P])

def d45p():
    m = (f'<div style="display:flex;gap:6px;flex-wrap:wrap">{chip("ok", "v3 pubblicata")}{chip("pr", PACK + " v2", "ArrowUp02")}</div>'
         + alert('in', f'{PACK} v2 è disponibile', 'Il prodotto è una tua copia della v1: non cambia da solo.')
         + '<div class="seg" style="overflow:hidden"><span class="on">Panoramica</span><span>Editor</span><span>Prezzi</span><span>Test</span></div>'
         + card('Pacchetto di settore', kv('Nato da', PACK + ' v1', False) + kv('Modifiche', '4') + kv('In conflitto', '2'), pad=16)
         + card('Versione pubblicata', kv('Versione', 'v3 · 7c20e1d') + kv('Pubblicata', '2 dic 2026') + kv('Configurazioni', '64'), pad=16))
    return PS(m, 'TP-100', sub=P, back=True, bottom=pbar(('bp', I('ArrowUp02', 16) + 'Vedi l’aggiornamento')))

# ---------------- D46: compare and choose ----------------
# (kind chip, kind, title, pack side, your side or None, default choice)
# The capture's data, worded as the page words a change: the element, the field when it is one, and its values.
CONFLICTS = [
    ('pr', 'Modificato', 'Listino · Tenda al m² · amount', 'Pacchetto: 5500 → 6000', 'Tuo: 5500 → 5000', 'mine'),
    ('er', 'Rimosso', 'Regola r_motore_sensori', 'Pacchetto: lo toglie', 'Tuo: priority 0 → 1', 'mine'),
]
CHANGES = [
    ('pr', 'Modificato', 'Attributo Larghezza (mm) · max', '13.000 → 14.000'),
    ('ai', 'Aggiunto', 'Listino · Telo Blackout', 'nuovo nel pacchetto'),
]
def radio(on): return f'<span class="cb {"on" if on else ""}" style="border-radius:9999px">{I("Tick02", 12) if on else ""}</span>'
def check(on=True): return f'<span class="cb {"on" if on else ""}">{I("Tick02", 12) if on else ""}</span>'

def conflict_row(k, a, t, pack, mine, choice):
    opts = ''.join(f'<div style="display:flex;gap:8px;align-items:center;font-size:13px">{radio(choice == c)}{lbl}</div>' for c, lbl in [('mine', 'Tieni la tua'), ('pack', 'Prendi quella del pacchetto')])
    return (f'<div style="display:flex;gap:14px;padding:16px 0;border-bottom:1px solid #EEF2F7"><span class="chip {k}" style="height:24px">{a}</span>'
            f'<div style="flex:1;display:flex;flex-direction:column;gap:4px"><div style="font-weight:500">{t}</div>'
            f'<div class="m" style="font-size:12px;color:#4A5A6E">{pack}</div><div class="m" style="font-size:12px;color:#4A5A6E">{mine}</div>'
            f'<div style="display:flex;gap:18px;margin-top:6px">{opts}</div></div>{chip("er", "Conflitto")}</div>')

def change_row(k, a, t, d):
    return (f'<div style="display:flex;gap:14px;padding:16px 0;border-bottom:1px solid #EEF2F7;align-items:flex-start">{check()}<span class="chip {k}" style="height:24px">{a}</span>'
            f'<div style="flex:1"><div style="font-weight:500">{t}</div><div class="m" style="font-size:12px;color:#4A5A6E;margin-top:2px">{d}</div></div>{chip("ok", "valida")}</div>')

def d46(state=''):
    left = (f'<div class="c" style="flex:1;padding:4px 20px"><div style="font-size:15px;font-weight:500;padding-top:16px">2 conflitti con le tue modifiche</div>'
            + ''.join(conflict_row(*c) for c in CONFLICTS)
            + '<div style="font-size:15px;font-weight:500;padding-top:20px">2 modifiche del pacchetto</div>'
            + ''.join(change_row(*c) for c in CHANGES) + '</div>')
    steps = ''.join(f'<div style="display:flex;gap:10px;align-items:center;font-size:14px;padding:6px 0">{I(i, 18, color=c)}{t}</div>' for i, c, t in [
        ('CheckmarkCircle02', '#1A7F4B', 'Diventa la Bozza #2, basata sulla v1'),
        ('CheckmarkCircle02', '#1A7F4B', 'La v1 resta in uso finché non pubblichi'),
        ('CheckmarkCircle02', '#1A7F4B', 'I preventivi già fatti non cambiano'),
        ('CheckmarkCircle02', '#1A7F4B', 'Le altre 3 tue modifiche restano'),
    ])
    if state == 'B':
        action = alert('wa', 'C’è già la Bozza #3 aperta', 'Pubblicala o scartala, poi torna qui: l’aggiornamento parte sempre dall’ultima versione pubblicata.', btn('Apri la bozza'))
    else:
        action = btn('Crea la bozza aggiornata', 'bp', 'ArrowUp02', 'style="width:100%"')
    right = card('Cosa succede', steps + action, extra='width:400px;flex-shrink:0')
    main = (phead(f'Aggiornamento a {PACK} v2', 'Le modifiche del pacchetto dalla v1 alla v2, confrontate con le tue. Scegli cosa prendere: diventa una nuova bozza che rivedi e pubblichi come sempre.',
                  btn('Scarica le note di versione', '', 'Download04'), chips=chip('pr', '4 modifiche'), eyebrow='TENDA-PERGOLA · nato da ' + PACK + ' v1')
            + f'<div style="display:flex;gap:24px;align-items:flex-start">{left}{right}</div>')
    return S(main, ['Catalogo', 'Prodotti', 'TENDA-PERGOLA', 'Aggiornamento'])

def d46p():
    cards = ''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:6px"><span class="chip {k}">{a}</span>{chip("er", "Conflitto")}</div>'
                    f'<div style="font-weight:500">{t}</div><div class="m" style="font-size:12px;color:#4A5A6E">{p}</div><div class="m" style="font-size:12px;color:#4A5A6E">{m_}</div>'
                    f'<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">' + ''.join(f'<div style="display:flex;gap:8px;align-items:center;font-size:14px">{radio(ch == c)}{lbl}</div>' for c, lbl in [('mine', 'Tieni la tua'), ('pack', 'Prendi quella del pacchetto')]) + '</div></div>'
                    for k, a, t, p, m_, ch in CONFLICTS)
    cards += ''.join(f'<div class="c" style="padding:14px;display:flex;gap:10px;align-items:flex-start">{check()}<div style="flex:1;display:flex;flex-direction:column;gap:4px"><span class="chip {k}" style="align-self:flex-start">{a}</span><div style="font-weight:500">{t}</div><div class="m" style="font-size:12px;color:#4A5A6E">{d}</div></div></div>' for k, a, t, d in CHANGES)
    return PS(cards, 'Aggiornamento', sub=f'{PACK} v2 · 4 modifiche', back=True, bottom=pbar(('bp', I('ArrowUp02', 16) + 'Crea la bozza aggiornata')))

add(id='D45', name='Prodotto con un aggiornamento del pacchetto', rel='R1', uses=['alert', 'card', 'badge', 'button'], desktop=d45, phone=d45p)
add(id='D46', name='Aggiornamento dal pacchetto', rel='R1', uses=['item', 'radio-group', 'checkbox', 'badge', 'card', 'alert'], desktop=d46, phone=d46p,
    states={'B': ('Bozza già aperta', lambda: d46('B'), 'd')})
