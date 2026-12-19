# Knowledge Graph in stile Obsidian, sul componente Knowledge Graph di ui-agent
# (ui-agent-lab.vercel.app/it/docs/components/knowledge-graph): grafo a forze in SVG,
# nota = cerchio, documento = quadrato blu, tag = rombo viola, fonti cambiate = anello ambra,
# bozza = cerchio tratteggiato. In più per il CPQ: elemento del modello = anello con sigla.
from common import I
ACC='#533AFD'; INK='#4A5A6E'; MUT='#9AA6B4'
# id: (x, y, tipo, etichetta, peso)
NODES={
 'prod':(430,120,'note','Prodotti',3),'pb':(430,300,'note','Pergola PB-300',4),'pa':(250,210,'note','Pergola addossata PA-200',2),
 'tb':(620,170,'note','Tenda a bracci TB-120',2),'lam':(355,345,'note','Lamelle orientabili',1),'mont':(520,390,'note','Montante centrale',2),
 'inc':(330,450,'note','Incasso a muro',2),'ecc':(200,520,'note','Eccezioni concordate',2),'sco':(700,330,'note','Sconti e approvazioni',2),
 'pos':(660,470,'note','Posa e trasporto',1),'glo':(560,80,'note','Glossario',1),'led':(185,365,'note','Illuminazione LED',1),
 'mot':(560,250,'draft','Motorizzazione',1),
 'l26':(130,280,'doc','listino_2026.pdf',1),'l27':(600,560,'doc','listino_2027.pdf',1),'st':(120,410,'doc','scheda_PB300.pdf',1),
 'int':(60,580,'doc','Intervista 12 dic',1),'cap':(800,520,'doc','capitolato_posa.pdf',1),
 'tp':(340,60,'tag','pergole',1),'tt':(740,110,'tag','tende',1),'tc':(800,260,'tag','commerciale',1),
 'r07':(470,520,'model','R-07 Montante',1),'c12':(340,600,'model','C-12 Incasso',1),'mst':(200,130,'model','Struttura',1),
 'r19':(120,640,'model','R-19 Sopralluogo',1),'rsc':(800,400,'model','R-22 Sconto max',1),
}
EDGES=[('prod','pb'),('prod','pa'),('prod','tb'),('prod','glo'),('pb','lam'),('pb','mont'),('pb','inc'),('pb','led'),('pb','mot'),('pa','inc'),('pa','lam'),
 ('tb','mot'),('pb','sco'),('sco','pos'),('pos','pb'),('inc','ecc'),('tp','pb'),('tp','pa'),('tt','tb'),('tc','sco'),('tc','pos'),
 ('l26','pb'),('l26','pa'),('l27','mont'),('l27','pb'),('st','lam'),('st','pb'),('int','ecc'),('cap','pos'),
 ('mont','r07'),('inc','c12'),('ecc','c12'),('pa','mst'),('pb','mst'),('ecc','r19'),('sco','rsc')]
DASHED={('pb','mot'),('tb','mot')}   # verso nota non ancora scritta
def _shape(x,y,t,w,cls,ring=''):
    r=4+2*w
    if t=='doc': s=f'<rect x="{x-5}" y="{y-5}" width="10" height="10" rx="1.5" fill="#2F6FDB"/>'
    elif t=='tag': s=f'<rect x="{x-5}" y="{y-5}" width="10" height="10" fill="#7F71E6" transform="rotate(45 {x} {y})"/>'
    elif t=='draft': s=f'<circle cx="{x}" cy="{y}" r="6" fill="#fff" stroke="{INK}" stroke-width="1.2" stroke-dasharray="2 2"/>'
    elif t=='model': s=f'<circle cx="{x}" cy="{y}" r="7" fill="#fff" stroke="#1F2B3A" stroke-width="2"/><circle cx="{x}" cy="{y}" r="2.2" fill="#1F2B3A"/>'
    else: s=f'<circle cx="{x}" cy="{y}" r="{r}" fill="{cls}"/>'
    if ring: s+=f'<circle cx="{x}" cy="{y}" r="{r+5 if t=="note" else 11}" fill="none" stroke="{ring}" stroke-width="1.8"/>'
    return s
def kg(w=860,h=780,sel=None,hits=(),changed=(),nosrc=(),only=None,scale=1.0,labels=True,ox=0,oy=50,nodes=None,edges=None):
    N=nodes or NODES; E=edges or EDGES
    if only: E=[e for e in E if e[0] in only and e[1] in only]; N={k:v for k,v in N.items() if k in only}
    P=lambda k:(N[k][0]*scale+ox,N[k][1]*scale+oy)
    nb=set()
    if sel: nb={b if a==sel else a for a,b in E if sel in (a,b)}|{sel}
    lit=nb or set(hits)
    out=[f'<svg viewBox="0 0 {w} {h}" width="100%" height="100%" style="display:block" role="group" aria-label="Grafo della conoscenza">']
    for a,b in E:
        (x1,y1),(x2,y2)=P(a),P(b); on=sel and sel in (a,b)
        dim=lit and not on and not (a in lit and b in lit and not sel)
        col=ACC if on else MUT
        da=' stroke-dasharray="3 3"' if (a,b) in DASHED or N[a][2]=='doc' or N[b][2]=='doc' else ''
        out.append(f'<line x1="{x1:.0f}" y1="{y1:.0f}" x2="{x2:.0f}" y2="{y2:.0f}" stroke="{col}" stroke-width="{1.6 if on else 1}" stroke-opacity="{0.2 if dim else (0.9 if on else 0.6)}"{da}/>')
    for k,(x,y,t,l,wt) in N.items():
        x,y=P(k); dim=lit and k not in lit
        fill=ACC if k==sel else ('#1F2B3A' if k in lit else '#5B6B7F')
        ring='#C77700' if k in changed else ('#D2263C' if k in nosrc else ('#533AFD' if k in hits and not sel else ''))
        out.append(f'<g opacity="{0.28 if dim else 1}">'+_shape(x,y,t,wt,fill,ring))
        if labels is True or (labels=='lit' and k in lit):
            fw='600' if k==sel else '400'
            out.append(f'<text x="{x}" y="{y+(4+2*wt)+15}" text-anchor="middle" font-size="12" font-weight="{fw}" fill="{"#0A2540" if k in lit else INK}" font-family="Inter,system-ui" stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round">{l}</text>')
        out.append('</g>')
    out.append('</svg>')
    return ''.join(out)
def kglegend(extra=True):
    it=[('<span style="width:9px;height:9px;border-radius:50%;background:#5B6B7F"></span>','Pagina wiki'),('<span style="width:9px;height:9px;border-radius:1.5px;background:#2F6FDB"></span>','Fonte'),
        ('<span style="width:8px;height:8px;background:#7F71E6;transform:rotate(45deg)"></span>','Tag'),('<span style="width:9px;height:9px;border-radius:50%;border:2px solid #1F2B3A;box-sizing:border-box"></span>','Elemento del modello'),
        ('<span style="width:11px;height:11px;border-radius:50%;border:1.8px solid #C77700;box-sizing:border-box"></span>','Fonte cambiata'),('<span style="width:10px;height:10px;border-radius:50%;border:1.2px dashed #4A5A6E;box-sizing:border-box"></span>','Da scrivere')]
    if extra: it.append(('<span style="width:11px;height:11px;border-radius:50%;border:1.8px solid #D2263C;box-sizing:border-box"></span>','Senza fonte'))
    return '<div style="position:absolute;left:16px;bottom:14px;display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#4A5A6E;z-index:2">'+''.join(f'<span style="display:flex;align-items:center;gap:6px">{a}{b}</span>' for a,b in it)+'</div>'
def kgzoom(): return '<div style="position:absolute;right:14px;bottom:14px;display:flex;flex-direction:column;gap:6px;z-index:2">'+''.join(f'<button class="b bi" aria-label="{a}">{I(i,15)}</button>' for i,a in [('ZoomIn','Ingrandisci'),('ZoomOut','Riduci'),('Maximize01','Adatta alla vista')])+'</div>'
def kgframe(svg, top='', h=None):
    hs=f'height:{h}px;' if h else 'flex:1;min-height:0;'
    return f'<div class="c" style="position:relative;{hs}background-color:#FBFCFE;background-image:radial-gradient(#DCE2EA 1px, transparent 1px);background-size:20px 20px;overflow:hidden">{top}{svg}{kglegend()}{kgzoom()}</div>'
def kglocal(center, h=220, w=268, keep=None):
    # variante 2 di ui-agent: grafo locale, note a un legame di distanza
    nb=[b if a==center else a for a,b in EDGES if center in (a,b)]
    if keep: nb=[k for k in nb if k in keep]
    import math
    cx,cy=w/2,h/2-6; R=min(w,h)/2-38
    pos={center:(cx,cy)}
    for i,k in enumerate(nb): ang=-math.pi/2+2*math.pi*i/len(nb); pos[k]=(cx+R*math.cos(ang)*1.15,cy+R*math.sin(ang))
    nodes={k:(pos[k][0],pos[k][1],NODES[k][2],NODES[k][3],1 if k!=center else 2) for k in pos}
    s=f'<svg viewBox="0 0 {w} {h}" width="100%" height="{h}" style="display:block" role="group" aria-label="Note collegate">'
    for k in nb:
        da=' stroke-dasharray="3 3"' if NODES[k][2] in ('doc','draft') else ''
        s+=f'<line x1="{cx}" y1="{cy}" x2="{pos[k][0]:.0f}" y2="{pos[k][1]:.0f}" stroke="#1F2B3A" stroke-width="1.2"{da}/>'
    for k,(x,y,t,l,wt) in nodes.items():
        s+=_shape(x,y,t,wt,'#0A2540' if k==center else '#1F2B3A')+(f'<circle cx="{x}" cy="{y}" r="11" fill="none" stroke="#0A2540" stroke-width="1.5"/>' if k==center else '')
        s+=f'<text x="{x}" y="{y+18 if y>=cy else y-12}" text-anchor="middle" font-size="11" fill="#0A2540" font-family="Inter,system-ui" stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round">{l}</text>'
    return f'<div class="c" style="padding:4px;overflow:hidden">{s}</svg></div>'
