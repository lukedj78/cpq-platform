import json, html
from hi import hi
I = hi  # icon helper

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">'
CSS = '''body{margin:0;background:#EEF1F5;color:#0B1D33;font-family:Geist,system-ui,sans-serif;font-size:14px;line-height:1.5}
a{color:#533AFD;text-decoration:none}a:hover{color:#4330E0}
h1,h2,h3,h4,p{margin:0}
.m{font-family:'Geist Mono',ui-monospace,monospace;font-feature-settings:"tnum" 1,"zero" 1}
.ml{font-family:'Geist Mono',ui-monospace,monospace;font-size:11px;font-weight:500;letter-spacing:.04em;text-transform:uppercase;color:#5B6B7F}
.b{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 14px;border-radius:6px;border:1px solid #C9D2DE;background:#fff;color:#0B1D33;font:500 13px Geist,system-ui,sans-serif;cursor:pointer;white-space:nowrap;box-sizing:border-box;text-decoration:none}
.bp{background:#533AFD;border-color:#533AFD;color:#fff}.ba{background:#F1EFFE;border-color:#D9D3FB;color:#4B3FB0}.bg{border-color:transparent;background:transparent}.bd{color:#C8253A}.bdo{color:#C8253A;border-color:#C8253A}.bdf{background:#C8253A;border-color:#C8253A;color:#fff}.bi{width:34px;padding:0}
.c{background:#fff;border:1px solid #E3E8EF;border-radius:10px}
.chip{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:9999px;font:500 12px Geist,system-ui,sans-serif;white-space:nowrap}
.ok{background:#E3F5EB;color:#1A7F4B}.wa{background:#FFF3DC;color:#8F5200}.er{background:#FDE8EA;color:#B81F33}.ne{background:#EEF2F7;color:#4A5A6E}.ai{background:#F1EFFE;color:#5A4BC9}.pr{background:#E8E9FF;color:#4330E0}.dk{background:#0B1D33;color:#fff}
.in{display:flex;align-items:center;gap:8px;height:36px;box-sizing:border-box;border:1px solid #C9D2DE;border-radius:6px;background:#fff;padding:0 10px;font:13px Geist,system-ui,sans-serif;color:#0B1D33;width:100%}
label,.lb{display:block;font-size:13px;font-weight:500;color:#253B53;margin-bottom:6px}
.hint{font-size:12px;color:#5B6B7F;margin-top:6px}
.nav{display:flex;align-items:center;gap:10px;height:34px;padding:0 10px;border-radius:7px;color:#253B53;font-size:14px}.nav.on{background:#DDE3EB;color:#0B1D33;font-weight:500}
.cnt{margin-left:auto;font:500 11px 'Geist Mono',monospace;color:#5B6B7F;background:#fff;border:1px solid #E3E8EF;border-radius:6px;padding:0 6px;line-height:18px}
.t{width:100%;border-collapse:collapse;font-size:13px}.t th{text-align:left;font:500 11px 'Geist Mono',monospace;letter-spacing:.04em;text-transform:uppercase;color:#5B6B7F;padding:10px 16px;border-bottom:1px solid #E3E8EF;white-space:nowrap}.t td{padding:12px 16px;border-bottom:1px solid #EEF2F7;vertical-align:middle}
.tab{display:inline-flex;align-items:center;height:42px;margin-right:22px;color:#5B6B7F;font-size:14px;font-weight:500;border-bottom:2px solid transparent}.tab.on{color:#0B1D33;border-color:#533AFD}
.sk{background:#E6EBF1;border-radius:6px}
.seg{display:inline-flex;padding:3px;background:#EEF2F7;border-radius:8px;gap:2px}.seg>span{padding:4px 12px;border-radius:6px;font-size:13px;color:#4A5A6E;font-weight:500}.seg>.on{background:#fff;color:#0B1D33;box-shadow:0 1px 2px rgba(11,29,51,.08)}
.kbd{font:500 11px 'Geist Mono',monospace;border:1px solid #C9D2DE;border-bottom-width:2px;border-radius:4px;padding:0 5px;color:#4A5A6E;background:#fff}
.sw{width:34px;height:20px;border-radius:9999px;background:#C9D2DE;position:relative;flex-shrink:0}.sw::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:9999px;background:#fff}.sw.on{background:#533AFD}.sw.on::after{left:16px}
.off{opacity:.4}.nav.off,.c.off{opacity:.5}
.cb{width:16px;height:16px;border:1px solid #C9D2DE;border-radius:4px;background:#fff;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}.cb.on{background:#533AFD;border-color:#533AFD;color:#fff}'''

def page(title, body, w, h, lang='it'):
    props = json.dumps({"$preview": {"width": w, "height": h}})
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
{CSS}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''

# ---------- navigation ----------
def nav_for(rel):
    r2 = rel in ('R2','R3'); r3 = rel == 'R3'
    g = [(None,[('Home01','Home',None)]),
         ('Catalogo',[('DashboardSquare01','Configuratori','2'),('Package','Prodotti','4')] + ([('Layers01','Famiglie','1')] if r2 else []) + [('Database01','Tabelle dati','4' if r2 else None),('Tag01','Listini','4' if r2 else None)]),
         ('Vendite',[('SlidersHorizontal','Configura',None),('LeftToRightListBullet','Configurazioni','128'),('Invoice01','Preventivi','36'),('UserGroup','Clienti','52' if r2 else None),('Inbox','Richieste dal sito','3')] + ([('PackageDelivered','Ordini','9'),('Stamp01','Approvazioni','2')] if r2 else [])),
        ]
    if r2: g.append(('Conoscenza',[('Book02','Conoscenza',None)]))
    g.append(('Governance',[('SecurityCheck','Revisioni' if not r2 else 'Governance','1')]))
    tail=[]
    if r2: tail += [('PlugSocket','Integrazioni',None),('Analytics01','Analytics',None)]
    tail.append(('Settings01','Impostazioni',None))
    g.append(('Organizzazione',tail))
    return g

# R1: what the app shows off («In arrivo»), board update of 2026-12-20 after PR 469.
SOON_NAV = {'Tabelle dati','Listini','Clienti','Revisioni'}

def sidebar(active, rel='R1'):
    r1 = rel == 'R1'
    ws = 'Workspace Pergole' if rel!='R1' else '4 membri'
    o = ['<nav aria-label="Navigazione principale" style="width: 248px; flex-shrink: 0; display: flex; flex-direction: column; gap: 10px; padding: 14px 14px; box-sizing: border-box">']
    o.append(f'<button class="b bg" style="justify-content: flex-start; gap: 10px; height: 48px; padding: 0 8px; width: 100%"><span class="m" style="width: 30px; height: 30px; border-radius: 7px; background: #0B1D33; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 12px">AT</span><span style="display: flex; flex-direction: column; align-items: flex-start; line-height: 1.25; flex: 1; min-width: 0"><span style="font-weight: 600; font-size: 13px">Aurora Tende e Pergole</span><span style="font-size: 12px; color: #5B6B7F; font-weight: 400">{ws}</span></span>{I("UnfoldMore",16) if False else I("ArrowDown01",16)}</button>')
    for group, items in nav_for(rel):
        x = ['<div style="display: flex; flex-direction: column; gap: 2px">']
        if group: x.append(f'<div style="padding: 2px 10px 4px; font-size: 12px; color: #5B6B7F; font-weight: 500">{group}</div>')
        for icon, label, cnt in items:
            on = ' on' if label == active else (' off' if r1 and label in SOON_NAV else '')
            c = f'<span class="cnt">{cnt}</span>' if cnt else ''
            if on == ' off':  # the count stays as it is: only the section's name and icon fade
                x.append(f'<a href="#" class="nav"><span style="display: flex; opacity: .5">{I(icon,18)}</span><span style="opacity: .5">{label}</span>{c}</a>')
            else:
                x.append(f'<a href="#" class="nav{on}">{I(icon,18)}<span>{label}</span>{c}</a>')
        x.append('</div>'); o.append(''.join(x))
    o.append(f'<div style="margin-top: auto; display: flex; flex-direction: column; gap: 10px"><a href="#" class="c" style="display: flex; align-items: center; gap: 10px; padding: 10px 12px; color: #0B1D33; box-shadow: 0 1px 2px rgba(11,29,51,.06)">{I("SparklesIcon",16) if r1 else '<span style="width: 8px; height: 8px; border-radius: 9999px; background: #7F71E6"></span>'}<span style="font-size: 13px; font-weight: 500">Attività di eve</span><span class="chip ai" style="margin-left: auto">{"In arrivo" if r1 else "1 in attesa"}</span></a></div>'.replace('class="c" style="display: flex', 'class="c' + (' off' if r1 else '') + '" style="display: flex'))
    o.append('</nav>')
    return ''.join(o)

def topbar(crumbs, right_extra='', soon=True):
    off = ' off' if soon else ''
    cr = '<span style="color: #8A97A8; margin: 0 8px">/</span>'.join(
        f'<span style="color: {"#0B1D33" if i==len(crumbs)-1 else "#5B6B7F"}">{c}</span>' for i,c in enumerate(crumbs))
    return (f'<header style="height: 64px; flex-shrink: 0; display: flex; align-items: center; gap: 12px; padding: 0 20px; border-bottom: 1px solid #E3E8EF; box-sizing: border-box">'
            f'<button class="b bg bi" aria-label="Chiudi la barra laterale">{I("SidebarLeft",18)}</button><span style="width: 1px; height: 20px; background: #E3E8EF"></span>'
            f'<div style="flex: 1; min-width: 0; font-size: 17px; font-weight: 500; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden">{cr}</div>{right_extra}'
            f'<div class="in{off}" style="width: 260px; color: #5B6B7F">{I("Search01",15)}<span style="flex: 1">Cerca o esegui un comando</span><span class="kbd">⌘K</span></div>'
            f'<button class="b ba{off}">{I("SparklesIcon",15)}Chiedi a eve</button>'
            f'<button class="b bi{off}" aria-label="Notifiche">{I("Notification01",17)}</button>'
            f'<button aria-label="Profilo" class="b bi" style="border-radius: 9999px; background: #0B1D33; color: #fff; border-color: #0B1D33; font-size: 12px">LD</button></header>')

def shell(main, active, crumbs, rel='R1', w=1440, h=900, pad='32px 40px', gap=24, side=None, right_extra=''):
    sb = side if side is not None else sidebar(active, rel)
    return (f'<div style="width: {w}px; height: {h}px; display: flex; background: #EEF1F5; overflow: hidden">{sb}'
            f'<div style="flex: 1; min-width: 0; margin: 8px 8px 8px {0 if sb else 8}px; background: #fff; border: 1px solid #E3E8EF; border-radius: 14px; display: flex; flex-direction: column; overflow: hidden">'
            f'{topbar(crumbs, right_extra, rel == "R1")}<main style="flex: 1; min-height: 0; overflow: hidden; padding: {pad}; box-sizing: border-box; display: flex; flex-direction: column; gap: {gap}px">{main}</main></div></div>')

def phone_shell(main, title, sub='', back=False, bottom='', h=844, pad=16, actions=None):
    main = main.replace('padding: 16px 18px; flex: 1; min-width: 0', 'padding: 14px 16px; flex: none; min-width: 0')
    lead = (f'<button class="b bg bi" aria-label="Indietro" style="width: 44px; height: 44px">{I("ArrowLeft01",22)}</button>' if back
            else f'<button class="b bg bi" aria-label="Menu" style="width: 44px; height: 44px">{I("Menu01",22)}</button>')
    s = f'<div style="font-size: 12px; color: #5B6B7F">{sub}</div>' if sub else ''
    act = actions if actions is not None else f'<button class="b ba bi off" aria-label="Chiedi a eve" style="width: 44px; height: 44px">{I("SparklesIcon",19)}</button>'
    return (f'<div style="width: 390px; height: {h}px; display: flex; flex-direction: column; background: #fff; overflow: hidden; position: relative">'
            f'<header style="height: 60px; flex-shrink: 0; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 4px; border-bottom: 1px solid #E3E8EF">{lead}'
            f'<div style="flex: 1; min-width: 0; line-height: 1.25"><div style="font-weight: 600; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{title}</div>{s}</div>{act}</header>'
            f'<main style="flex: 1; min-height: 0; overflow: hidden; padding: {pad}px; display: flex; flex-direction: column; gap: 14px; box-sizing: border-box; background: #fff">{main}</main>{bottom}</div>')

def pbar(*btns):
    return ('<div style="flex-shrink: 0; display: flex; gap: 8px; padding: 12px 16px 28px; background: #fff; border-top: 1px solid #E3E8EF">'
            + ''.join(f'<button class="b {b[0]}" style="flex: 1; height: 46px">{I(b[2],16) if len(b) > 2 else ""}{b[1]}</button>' for b in btns) + '</div>')

# ---------- pieces ----------
def chip(cls, text, icon=None): return f'<span class="chip {cls}">{I(icon,12) if icon else ""}{text}</span>'
def btn(text, cls='', icon=None, extra=''): return f'<button class="b {cls}" {extra}>{I(icon,15) if icon else ""}{text}</button>'

def phead(title, sub='', actions='', chips='', eyebrow=''):
    e = f'<div class="ml" style="margin-bottom: 6px">{eyebrow}</div>' if eyebrow else ''
    s = f'<p style="color: #5B6B7F; font-size: 15px; margin-top: 6px; max-width: 720px">{sub}</p>' if sub else ''
    return (f'<div style="display: flex; align-items: flex-end; gap: 16px; flex-wrap: wrap"><div style="flex: 1; min-width: 0">{e}'
            f'<div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap"><h1 style="font-size: 28px; font-weight: 500; letter-spacing: -0.025em; line-height: 1.15">{title}</h1>{chips}</div>{s}</div>'
            f'<div style="display: flex; gap: 8px; flex-wrap: wrap">{actions}</div></div>')

def tabs(items, on, r2=()):
    o = '<div role="tablist" style="display: flex; border-bottom: 1px solid #E3E8EF; flex-shrink: 0">'
    for t in items: o += f'<a href="#" role="tab" class="tab{" on" if t==on else ""}">{t}</a>'
    for t in r2: o += f'<a href="#" role="tab" class="tab{" on" if t==on else ""}">{t}<span class="chip pr" style="margin-left: 6px; height: 18px; font-size: 11px">R2</span></a>'
    return o + '</div>'

def table(cols, rows, right=(), card=True):
    th = ''.join(f'<th style="{"text-align: right" if i in right else ""}">{c}</th>' for i,c in enumerate(cols))
    trs = ''.join('<tr>' + ''.join(f'<td style="{"text-align: right" if i in right else ""}">{c}</td>' for i,c in enumerate(r)) + '</tr>' for r in rows)
    t = f'<table class="t"><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table>'
    return f'<div class="c" style="overflow: hidden">{t}</div>' if card else t

def kv(k, v, mono=True):
    return f'<div style="display: flex; justify-content: space-between; gap: 12px; font-size: 13px; padding: 8px 0; border-bottom: 1px solid #EEF2F7"><span style="color: #5B6B7F">{k}</span><span class="{"m" if mono else ""}" style="text-align: right">{v}</span></div>'

def card(title, inner, extra='', pad=20, action=''):
    return f'<section class="c" style="padding: {pad}px; display: flex; flex-direction: column; gap: 14px; {extra}"><div style="display: flex; align-items: center; gap: 8px"><h2 style="font-size: 15px; font-weight: 500; flex: 1">{title}</h2>{action}</div>{inner}</section>'

def field(lbl, value, hint='', mono=False, icon=None, err=None, ph=False):
    col = '#5B6B7F' if ph else '#0B1D33'
    bd = 'border-color: #C8253A;' if err else ''
    e = f'<div class="hint" style="color: #B81F33">{err}</div>' if err else (f'<div class="hint">{hint}</div>' if hint else '')
    return f'<div><label>{lbl}</label><div class="in {"m" if mono else ""}" style="{bd} color: {col}">{I(icon,15) if icon else ""}<span style="flex: 1">{value}</span></div>{e}</div>'

def select(lbl, value, hint=''):
    h = f'<div class="hint">{hint}</div>' if hint else ''
    return f'<div><label>{lbl}</label><div class="in"><span style="flex: 1">{value}</span>{I("ArrowDown01",15)}</div>{h}</div>'

def toggle(lbl, on=True, desc=''):
    d = f'<div style="font-size: 12px; color: #5B6B7F">{desc}</div>' if desc else ''
    return f'<div style="display: flex; align-items: center; gap: 12px; padding: 10px 0"><div style="flex: 1"><div style="font-size: 14px; font-weight: 500">{lbl}</div>{d}</div><span class="sw{" on" if on else ""}" role="switch" aria-checked="{"true" if on else "false"}"></span></div>'

def avatar(init, bg='#DDE3EB', fg='#0B1D33', s=30):
    return f'<span style="width: {s}px; height: {s}px; border-radius: 9999px; background: {bg}; color: {fg}; display: inline-flex; align-items: center; justify-content: center; font-size: {int(s*0.38)}px; font-weight: 500; flex-shrink: 0">{init}</span>'

def person(init, name, sub=''):
    s = f'<div style="font-size: 12px; color: #5B6B7F">{sub}</div>' if sub else ''
    return f'<div style="display: flex; align-items: center; gap: 10px">{avatar(init)}<div style="line-height: 1.3"><div style="font-weight: 500">{name}</div>{s}</div></div>'

def stat(label, value, sub='', cls=''):
    s = f'<div style="font-size: 12px; color: #5B6B7F">{sub}</div>' if sub else ''
    return f'<div class="c" style="padding: 16px 18px; flex: 1; min-width: 0"><div style="font-size: 13px; color: #5B6B7F">{label}</div><div class="m" style="font-size: 26px; font-weight: 500; margin: 4px 0 2px; letter-spacing: -0.02em">{value}</div>{s}</div>'

def empty(icon, title, text, actions='', boxed=False, h=None):
    st = 'border: 1px dashed #C9D2DE; border-radius: 12px;' if boxed else ''
    hh = f'height: {h}px;' if h else 'flex: 1;'
    return (f'<div style="{hh} {st} display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 10px; padding: 32px">'
            f'<span style="width: 48px; height: 48px; border-radius: 10px; background: #EEF2F7; display: flex; align-items: center; justify-content: center; color: #253B53">{I(icon,24)}</span>'
            f'<h2 style="font-size: 18px; font-weight: 500; margin-top: 6px">{title}</h2><p style="color: #5B6B7F; max-width: 420px">{text}</p>'
            f'<div style="display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; justify-content: center">{actions}</div></div>')

def alert(kind, title, text, action=''):
    col = {'er':('#FDE8EA','#B81F33','AlertCircle'),'wa':('#FFF3DC','#8F5200','Alert02'),'ok':('#E3F5EB','#1A7F4B','CheckmarkCircle02'),'in':('#EEF2F7','#253B53','InformationCircle'),'ai':('#F1EFFE','#4B3FB0','SparklesIcon')}[kind]
    return (f'<div role="{"alert" if kind=="er" else "status"}" style="display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 10px; background: {col[0]}; color: {col[1]}">{I(col[2],18)}'
            f'<div style="flex: 1"><div style="font-weight: 500">{title}</div><div style="font-size: 13px; opacity: .92">{text}</div></div>{action}</div>')

def sk(w='100%', h=12, r=6, extra=''): return f'<div class="sk" style="width: {w}; height: {h}px; border-radius: {r}px; {extra}"></div>'

def sk_table(rows=7, cols=5):
    head = '<div style="display: flex; gap: 24px; padding: 14px 16px; border-bottom: 1px solid #E3E8EF">' + ''.join(sk('90px',10) for _ in range(cols)) + '</div>'
    body = ''.join('<div style="display: flex; gap: 24px; align-items: center; padding: 16px; border-bottom: 1px solid #EEF2F7">' + sk('28px',28,9999) + sk('220px',12) + ''.join(sk(f'{80+20*((i+j)%3)}px',12) for j in range(cols-2)) + '</div>' for i in range(rows))
    return f'<div class="c" style="overflow: hidden" aria-busy="true" aria-label="Caricamento">{head}{body}</div>'

def sk_head(actions=2):
    return ('<div style="display: flex; align-items: flex-end; gap: 16px"><div style="flex: 1; display: flex; flex-direction: column; gap: 10px">' + sk('260px',26) + sk('420px',12) + '</div>'
            + ''.join(sk('120px',34) for _ in range(actions)) + '</div>')

def sk_cards(n=3, h=120):
    return '<div style="display: flex; gap: 16px">' + ''.join(f'<div class="c" style="flex: 1; height: {h}px; padding: 18px; display: flex; flex-direction: column; gap: 12px; box-sizing: border-box">{sk("40%",10)}{sk("60%",22)}{sk("80%",10)}</div>' for _ in range(n)) + '</div>'

def sk_form(n=5):
    return '<div style="display: flex; flex-direction: column; gap: 18px; max-width: 640px">' + ''.join(f'<div style="display: flex; flex-direction: column; gap: 8px">{sk("120px",10)}{sk("100%",36)}</div>' for _ in range(n)) + '</div>'

def sk_phone_list(n=6):
    return ''.join(f'<div class="c" style="padding: 14px; display: flex; gap: 12px; align-items: center">{sk("36px",36,8)}<div style="flex: 1; display: flex; flex-direction: column; gap: 8px">{sk("70%",12)}{sk("45%",10)}</div></div>' for _ in range(n))

def overlay(content, w=520, align='center'):
    al = 'align-items: center; justify-content: center' if align=='center' else 'align-items: stretch; justify-content: flex-end'
    return f'<div style="position: absolute; inset: 0; background: rgba(11,29,51,.38); display: flex; {al}; padding: {"0" if align!="center" else "24px"}">{content}</div>'

def dialog(title, body, actions, w=520, icon=None, tone=None):
    ic = ''
    if icon:
        bg,fg = {'er':('#FDE8EA','#B81F33'),'ai':('#F1EFFE','#4B3FB0')}.get(tone,('#EEF2F7','#253B53'))
        ic = f'<span style="width: 40px; height: 40px; border-radius: 10px; background: {bg}; color: {fg}; display: flex; align-items: center; justify-content: center">{I(icon,20)}</span>'
    return (f'<div role="dialog" aria-modal="true" aria-label="{html.escape(title)}" class="c" style="width: {w}px; max-width: 100%; padding: 24px; display: flex; flex-direction: column; gap: 16px; box-shadow: 0 24px 48px rgba(11,29,51,.18); border-radius: 14px; box-sizing: border-box">'
            f'<div style="display: flex; gap: 14px; align-items: flex-start">{ic}<h2 style="font-size: 18px; font-weight: 500; flex: 1; padding-top: 8px">{title}</h2><button class="b bg bi" aria-label="Chiudi">{I("Cancel01",16)}</button></div>'
            f'{body}<div style="display: flex; justify-content: flex-end; gap: 8px">{actions}</div></div>')

def sheet(title, body, actions='', w=440):
    a = f'<div style="display: flex; justify-content: flex-end; gap: 8px; padding: 16px 24px; border-top: 1px solid #E3E8EF">{actions}</div>' if actions else ''
    return (f'<aside role="dialog" aria-label="{html.escape(title)}" style="width: {w}px; height: 100%; background: #fff; display: flex; flex-direction: column; box-shadow: -12px 0 32px rgba(11,29,51,.14)">'
            f'<div style="display: flex; align-items: center; padding: 18px 24px; border-bottom: 1px solid #E3E8EF"><h2 style="font-size: 17px; font-weight: 500; flex: 1">{title}</h2><button class="b bg bi" aria-label="Chiudi">{I("Cancel01",16)}</button></div>'
            f'<div style="flex: 1; overflow: hidden; padding: 20px 24px; display: flex; flex-direction: column; gap: 16px">{body}</div>{a}</aside>')

def bottom_sheet(title, body, actions=''):
    a = f'<div style="display: flex; gap: 8px; padding: 12px 16px 28px">{actions}</div>' if actions else ''
    return (f'<div style="position: absolute; inset: 0; background: rgba(11,29,51,.38); display: flex; flex-direction: column; justify-content: flex-end">'
            f'<div role="dialog" aria-label="{html.escape(title)}" style="background: #fff; border-radius: 16px 16px 0 0; max-height: 86%; display: flex; flex-direction: column">'
            f'<div style="display: flex; justify-content: center; padding: 8px"><span style="width: 36px; height: 4px; border-radius: 9999px; background: #C9D2DE"></span></div>'
            f'<div style="display: flex; align-items: center; padding: 4px 16px 12px"><h2 style="font-size: 17px; font-weight: 500; flex: 1">{title}</h2><button class="b bg bi" aria-label="Chiudi" style="width: 44px; height: 44px">{I("Cancel01",18)}</button></div>'
            f'<div style="padding: 0 16px 8px; display: flex; flex-direction: column; gap: 14px; overflow: hidden">{body}</div>{a}</div></div>')

def eve_msg(text, who='eve'):
    if who=='eve':
        return f'<div style="display: flex; gap: 10px; align-items: flex-start"><span style="width: 28px; height: 28px; border-radius: 8px; background: #F1EFFE; color: #5A4BC9; display: flex; align-items: center; justify-content: center; flex-shrink: 0">{I("SparklesIcon",15)}</span><div style="font-size: 14px; line-height: 1.55; flex: 1">{text}</div></div>'
    return f'<div style="display: flex; justify-content: flex-end"><div style="background: #EEF2F7; border-radius: 12px 12px 4px 12px; padding: 10px 14px; font-size: 14px; max-width: 80%">{text}</div></div>'

def composer(ph='Scrivi a eve…'):
    return (f'<div class="c" style="padding: 10px 12px; display: flex; flex-direction: column; gap: 10px; border-color: #C9D2DE"><div style="color: #5B6B7F; font-size: 14px">{ph}</div>'
            f'<div style="display: flex; align-items: center; gap: 6px"><button class="b bg bi" aria-label="Allega">{I("Attachment01",17)}</button><button class="b bg bi" aria-label="Detta">{I("Mic01",17)}</button><span style="flex: 1"></span><button class="b bp bi" aria-label="Invia">{I("SentIcon",16)}</button></div></div>')

# ---------- phone overlays (DESIGN.md: Dialog -> Drawer on phone, AlertDialog stays centered) ----------
def phone_page(title, main, sub='', back=True, bottom='', over='', pad=16, actions=None):
    inner = phone_shell(main + over, title, sub=sub, back=back, bottom=bottom, pad=pad, actions=actions)
    return page(title, inner, 390, 844)
def drawer(title, body, actions=''):
    """Bottom drawer used on phone in place of a Dialog."""
    a = ''
    if actions:
        a = f'<div style="display:flex;flex-direction:column;gap:8px;padding:12px 16px 28px;border-top:1px solid #E3E8EF">{actions}</div>'
    return (f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;flex-direction:column;justify-content:flex-end;z-index:5">'
            f'<div role="dialog" aria-modal="true" aria-label="{html.escape(title)}" style="background:#fff;border-radius:16px 16px 0 0;max-height:88%;display:flex;flex-direction:column">'
            f'<div style="display:flex;justify-content:center;padding:8px"><span style="width:36px;height:4px;border-radius:9999px;background:#C9D2DE"></span></div>'
            f'<div style="display:flex;align-items:center;padding:2px 12px 10px 16px"><h2 style="font-size:17px;font-weight:500;flex:1">{title}</h2><button class="b bg bi" aria-label="Chiudi" style="width:44px;height:44px">{I("Cancel01",18)}</button></div>'
            f'<div style="padding:0 16px 12px;display:flex;flex-direction:column;gap:14px;overflow:hidden">{body}</div>{a}</div></div>')
def fulldrawer(title, body, actions='', sub=''):
    """Full-height drawer used on phone in place of a Sheet or side panel."""
    a = f'<div style="display:flex;gap:8px;padding:12px 16px 28px;border-top:1px solid #E3E8EF">{actions}</div>' if actions else ''
    s = f'<div style="font-size:12px;color:#5B6B7F">{sub}</div>' if sub else ''
    return (f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;flex-direction:column;justify-content:flex-end;z-index:5">'
            f'<div role="dialog" aria-modal="true" aria-label="{html.escape(title)}" style="background:#fff;border-radius:16px 16px 0 0;height:94%;display:flex;flex-direction:column">'
            f'<div style="display:flex;justify-content:center;padding:8px"><span style="width:36px;height:4px;border-radius:9999px;background:#C9D2DE"></span></div>'
            f'<div style="display:flex;align-items:center;padding:2px 12px 10px 16px;border-bottom:1px solid #E3E8EF"><div style="flex:1"><h2 style="font-size:17px;font-weight:500">{title}</h2>{s}</div><button class="b bg bi" aria-label="Chiudi" style="width:44px;height:44px">{I("Cancel01",18)}</button></div>'
            f'<div style="flex:1;min-height:0;padding:14px 16px;display:flex;flex-direction:column;gap:14px;overflow:hidden">{body}</div>{a}</div></div>')
def palert(title, text, actions, tone=None, icon='Alert02', body='', title_size=17, text_color='#4A5A6E'):
    """AlertDialog on phone: stays a centered dialog."""
    bg,fg = {'er':('#FDE8EA','#B81F33')}.get(tone,('#EEF2F7','#253B53'))
    return (f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;align-items:center;justify-content:center;padding:20px;z-index:5">'
            f'<div role="alertdialog" aria-modal="true" aria-label="{html.escape(title)}" class="c" style="width:100%;padding:20px;display:flex;flex-direction:column;gap:12px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)">'
            f'<span style="width:40px;height:40px;border-radius:10px;background:{bg};color:{fg};display:flex;align-items:center;justify-content:center">{I(icon,20)}</span>'
            f'<h2 style="font-size:{title_size}px;font-weight:500">{title}</h2><p style="color:{text_color};font-size:14px">{text}</p>{body}'
            f'<div style="display:flex;flex-direction:column;gap:8px">{actions}</div></div></div>')
def pbtn(text, cls='', icon=None): return f'<button class="b {cls}" style="height:46px;width:100%">{I(icon,16) if icon else ""}{text}</button>'
def pcard(title, inner): return card(title, inner, pad=14)
def plist(items):
    """items: (title, sub, right)"""
    return ''.join(f'<div class="c" style="padding:12px 14px;display:flex;gap:10px;align-items:center"><div style="flex:1;min-width:0"><div style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{t}</div><div style="font-size:12px;color:#5B6B7F">{s}</div></div>{r}</div>' for t,s,r in items)
def psearch(ph='Cerca'): return f'<div class="in" style="height:44px;color:#5B6B7F">{I("Search01",16)}{ph}</div>'
def ptabs(items, on):
    return '<div style="display:flex;gap:6px;overflow:hidden;flex-shrink:0">' + ''.join(f'<span class="chip {"pr" if t==on else "ne"}" style="height:30px;padding:0 12px;font-size:13px">{t}</span>' for t in items) + '</div>'
