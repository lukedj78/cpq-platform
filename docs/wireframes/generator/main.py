import sys; sys.path.insert(0,'/home/user/wf')
from build import *
from common import *
import showcase
MODS=sys.argv[1].split(',')
from names_it import N as NIT
import phones; phones.apply()
screens=collect(MODS)
usage={}
for s in screens:
    for u in s.get('uses',[]): usage.setdefault(u,[]).append(s['id'])
DONE={s['id'] for s in screens}
INV=[c for c in (l.split('|') for l in open('/home/user/cpq-platform/docs/wireframes/screen-inventory.md').read().splitlines() if l.startswith('| ') and l.split('|')[1].strip()[:1].isalpha() and l.split('|')[1].strip()[1:].isdigit()) if len(c)>7]  # the superseded boards' table has fewer columns
def index():
    import collections
    by=collections.OrderedDict()
    for c in INV: by.setdefault(c[1].strip()[0],[]).append((c[1].strip(),NIT.get(c[1].strip(),c[2].strip()),c[5].strip()))
    for s in screens:
        if s['id'] not in {x[0] for v in by.values() for x in v}: by.setdefault(s['id'][0],[]).append((s['id'],s['name'],s['rel']))
    nm={s['id']:(s['name'],s['rel']) for s in screens}
    for k in by: by[k]=sorted([(i,nm.get(i,(n,r))[0],nm.get(i,(n,r))[1]) for i,n,r in by[k]],key=lambda x:int(x[0][1:]))
    names=dict(AREAS)
    blocks=''
    for code,_ in AREAS:
        if code not in by: continue
        rows=''.join(f'<a href="{sid}-desktop.dc.html" style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #EEF2F7;color:{"#0B1D33" if sid in DONE else "#5B6B7F"};font-size:13px"><span class="m" style="width:36px;font-size:12px">{sid}</span><span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{n.split(":")[0]}</span><span class="chip {"pr" if r.startswith("R2") else ("dk" if r.startswith("R3") else "ne")}" style="height:18px;font-size:11px">{r.split(" ")[0]}</span>{I("ArrowRight01",14) if sid in DONE else ""}</a>' for sid,n,r in by[code])
        done=sum(1 for x in by[code] if x[0] in DONE)
        blocks+=f'<section class="c" style="padding:18px 20px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;align-items:baseline;gap:8px"><span class="m" style="font-size:20px;font-weight:500">{code}</span><h2 style="font-size:16px;font-weight:500;flex:1">{names[code]}</h2><span class="m" style="font-size:12px;color:#5B6B7F">{done}/{len(by[code])}</span></div>{rows}</section>'
    tot=sum(len(v) for v in by.values())
    inner=(f'<div style="display:flex;gap:16px">{stat("Schermate",str(tot),"R1, R2 e R3")}{stat("Disegnate",str(len(DONE)),"desktop + telefono")}{stat("Stati","L · E · Er · S","per ogni schermata")}{stat("Icone","Hugeicons","free · stroke rounded")}</div>'
           + '<div style="display:flex;gap:10px;align-items:center;font-size:13px;color:#4A5A6E">'+chip('ne','R1')+'prima release'+chip('pr','R2')+chip('dk','R3')+'<span style="margin-left:16px">Le righe grigie sono ancora da disegnare. Un clic, in modalità Prototipo, apre la tavola.</span></div>'
           + f'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start">{blocks}</div>')
    return showcase.frame('CPQ Platform · wireframe','Indice','Tutte le schermate del prodotto, area per area, con la release in cui arrivano. Ogni schermata ha la tavola desktop (1440) e telefono (390), più gli stati: caricamento, vuoto, errore e successo.',inner,6900)
extra=[('index','Indice',[('Main.dc.html',1440,6900,'Indice delle schermate',index(),False)]),
       ('ds','Design system',[('DS-fondamenta.dc.html',1440,1900,'Fondamenta',showcase.foundations(),False),('DS-componenti.dc.html',1440,3600,'Componenti',showcase.components(usage),False),('DS-pattern.dc.html',1440,1900,'Pattern e stati',showcase.patterns(),False),('DS-icone.dc.html',1440,1500,'Icone Hugeicons',showcase.icons(),False)])]
import shutil; shutil.rmtree(ROOT,ignore_errors=True)
s,idx=build(MODS,extra)
print(len(idx['boards']),'boards')
