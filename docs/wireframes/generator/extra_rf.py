from common import *
SCREENS=[]
def add(**k): SCREENS.append(k)
# ---------- React Flow primitives ----------
TONE={'mod':('#0B1D33','Package','Modulo'),'attr':('#4A5A6E','Ruler','Attributo'),'rule':('#533AFD','FlowConnection','Rule'),'con':('#A15C00','SquareLock01','Constraint'),
      'fx':('#1A7F4B','FunctionSquare','Formula'),'cap':('#0F766E','PuzzleIcon','Capability'),'cond':('#533AFD','FilterHorizontal','Condizione'),'act':('#0B1D33','ArrowRight02','Allora'),
      'step':('#0B1D33','UserCheck01','Passo'),'start':('#1A7F4B','Play','Inizio'),'end':('#1A7F4B','Flag02','Fine'),'branch':('#A15C00','GitBranch','Condizione'),'prod':('#0B1D33','CubeIcon' if False else 'Layers01','Prodotto')}
def rn(id,x,y,w,h,tone,title,rows=(),status='',sel=False,mark='',kind=None,body=''):
    c,icn,k=TONE[tone]; k=kind or k
    st={'add':'border:1.5px solid #1A7F4B;background:#F2FAF5','chg':'border:1.5px solid #C77700;background:#FFF9EE','del':'border:1.5px dashed #C8253A;background:#FFF5F6;opacity:.8',
        'eve':'border:1.5px dashed #7F71E6;background:#F6F4FE','err':'border:1.5px solid #C8253A;background:#FFF5F6','ok':'border:1.5px solid #1A7F4B','off':'border:1px solid #DDE3EB;opacity:.55','warn':'border:1.5px solid #C77700'}.get(mark,'border:1px solid #C9D2DE;background:#fff')
    ring='box-shadow:0 0 0 3px #B9B9F9;' if sel else 'box-shadow:0 1px 2px rgba(11,29,51,.06);'
    r=''.join(f'<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 10px;border-top:1px solid #EEF2F7;font-size:11.5px"><span>{a}</span><span class="m" style="color:#4A5A6E;text-align:right">{b}</span></div>' for a,b in rows)
    t=f'text-decoration:line-through;' if mark=='del' else ''
    html=(f'<div data-node="{id}" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;min-height:{h}px;box-sizing:border-box;border-radius:10px;background:#fff;{st};{ring}overflow:hidden">'
          f'<div style="display:flex;align-items:center;gap:6px;padding:7px 10px 2px"><span style="color:{c}">{I(icn,13)}</span><span class="ml" style="color:{c};font-size:10px">{k}</span><span style="margin-left:auto;display:flex;gap:4px">{status}</span></div>'
          f'<div style="padding:0 10px 7px;font-weight:500;font-size:12.5px;line-height:1.35;{t}">{title}</div>{body}{r}</div>')
    return html
def logic(id,x,y,op,mark=''):
    bg={'':'#0B1D33','err':'#C8253A','eve':'#7F71E6','true':'#1A7F4B','false':'#8A97A8'}.get(mark,'#0B1D33')
    return f'<div data-node="{id}" class="m" style="position:absolute;left:{x}px;top:{y}px;width:56px;height:30px;border-radius:9999px;background:{bg};color:#fff;font-size:12px;font-weight:500;display:flex;align-items:center;justify-content:center">{op}</div>'
def edges(spec, nodes, vertical=False):
    o=['<svg width="100%" height="100%" style="position:absolute;inset:0;overflow:visible" aria-hidden="true" fill="none">']; labels=''
    for e in spec:
        a,b=e[0],e[1]; st=e[2] if len(e)>2 else ''; lab=e[3] if len(e)>3 else ''
        ax,ay,aw,ah=nodes[a]; bx,by,bw,bh=nodes[b]
        if vertical: x1,y1,x2,y2=ax+aw/2,ay+ah,bx+bw/2,by; d=f'M{x1} {y1} C {x1} {y1+30}, {x2} {y2-30}, {x2} {y2}'
        else: x1,y1,x2,y2=ax+aw,ay+ah/2,bx,by+bh/2; dx=max(30,(x2-x1)/2); d=f'M{x1} {y1} C {x1+dx} {y1}, {x2-dx} {y2}, {x2} {y2}'
        col,dash,w={'':('#AEB9C7','',1.5),'on':('#533AFD','',2),'err':('#C8253A','',2.2),'eve':('#7F71E6','5 4',1.8),'add':('#1A7F4B','',2),'del':('#C8253A','4 4',1.5),'dash':('#8A97A8','5 4',1.5),'ok':('#1A7F4B','',2),'warn':('#C77700','',2),'off':('#DDE3EB','',1.5)}[st]
        o.append(f'<path d="{d}" stroke="{col}" stroke-width="{w}" {"stroke-dasharray=%s"%chr(34)+dash+chr(34) if dash else ""}></path><circle cx="{x2}" cy="{y2}" r="3" fill="{col}"></circle>')
        if lab: labels+=f'<span class="m" style="position:absolute;left:{(x1+x2)/2-34}px;top:{(y1+y2)/2-9}px;font-size:10px;padding:1px 6px;border-radius:9999px;background:#fff;border:1px solid #E3E8EF;color:{col};white-space:nowrap">{lab}</span>'
    o.append('</svg>'); return ''.join(o)+labels
def controls(zoom='100%'):
    return (f'<div class="c" style="position:absolute;left:14px;bottom:14px;display:flex;align-items:center;gap:2px;padding:3px;z-index:2"><button class="b bg bi" aria-label="Riduci">{I("ZoomOut",15)}</button><span class="m" style="font-size:12px;width:42px;text-align:center">{zoom}</span><button class="b bg bi" aria-label="Ingrandisci">{I("ZoomIn",15)}</button><button class="b bg bi" aria-label="Adatta alla vista">{I("Maximize01",15)}</button></div>'
            f'<div class="c" style="position:absolute;right:14px;bottom:14px;width:140px;height:88px;padding:8px;box-sizing:border-box;z-index:2"><div style="position:relative;width:100%;height:100%">'+''.join(f'<div class="sk" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:12px"></div>' for x,y,w in [(0,8,28),(0,40,28),(38,24,30),(78,8,40),(78,46,40)])+'<div style="position:absolute;inset:0;border:1.5px solid #533AFD;border-radius:4px"></div></div></div>')
def legend(items): return '<div class="c" style="position:absolute;left:14px;top:14px;display:flex;gap:12px;padding:6px 10px;font-size:12px;z-index:2">'+''.join(f'<span style="display:flex;align-items:center;gap:6px"><span style="width:14px;height:0;border-top:2px {s} {c}"></span>{t}</span>' for c,s,t in items)+'</div>'
def shift(h,dy=34): return f'<div style="position:absolute;left:0;right:0;top:{dy}px;bottom:0">{h}</div>'
def canvas(inner, extra='', ctrl=True):
    return f'<div style="flex:1;min-width:0;position:relative;background-color:#F8FAFD;background-image:radial-gradient(#D5DCE6 1px, transparent 1px);background-size:16px 16px;overflow:hidden">{inner}{extra}{controls() if ctrl else ""}</div>'
def aside(inner, w=360, side='right', label='Proprietà'):
    b='border-left' if side=='right' else 'border-right'
    return f'<aside aria-label="{label}" style="width:{w}px;flex-shrink:0;{b}:1px solid #E3E8EF;padding:18px;display:flex;flex-direction:column;gap:12px;overflow:hidden;box-sizing:border-box">{inner}</aside>'
def rfpage(crumbs, tool, body, status='', active='Prodotti', over='', title='Editor'):
    tb=f'<div style="height:56px;flex-shrink:0;display:flex;align-items:center;gap:10px;padding:0 16px;border-bottom:1px solid #E3E8EF">{tool}</div>'
    sb=f'<div class="m" style="height:32px;flex-shrink:0;border-top:1px solid #E3E8EF;display:flex;align-items:center;gap:18px;padding:0 16px;font-size:12px;color:#4A5A6E">{status}</div>' if status else ''
    main=f'<div style="flex:1;min-height:0;display:flex;flex-direction:column;position:relative">{tb}<div style="flex:1;min-height:0;display:flex">{body}</div>{sb}{over}</div>'
    return page(title,shell(main,active,crumbs,side='',pad='0',gap=0),1440,900)
def prodtabs(on):
    return '<div class="seg">'+''.join(f'<span{" class=on" if t==on else ""}>{t}</span>'.replace('class=on','class="on"') for t in ['Grafo','Rule','Dipendenze','Struttura','Simula','Confronta'])+'</div>'
def mini(inner, h=300):
    return f'<div class="c" style="position:relative;height:{h}px;background-color:#F8FAFD;background-image:radial-gradient(#D5DCE6 1px, transparent 1px);background-size:14px 14px;overflow:hidden">{inner}<span class="chip ne" style="position:absolute;right:8px;bottom:8px">sola lettura</span></div>'
def PP(title, main, **k): return phone_page(title, main, **k)
def kvs(*p): return ''.join(kv(a,b,False) for a,b in p)
DRAFT=chip('wa','Bozza #14')
# ---------- D37 rule builder ----------
def rb_graph(state=''):
    N={'a1':(20,40,170,64),'a2':(20,170,170,64),'a3':(20,300,170,64),'a4':(20,450,170,64),
       'c1':(240,40,190,64),'c2':(240,170,190,64),'c3':(240,300,190,64),'c4':(240,450,190,64),
       'or':(462,252,56,30),'and':(548,120,56,30),'then':(640,100,170,80),'else':(640,420,170,64)}
    tv=lambda b: chip('ok','vero') if b else chip('ne','falso')
    err=state=='Er'
    html=(rn('a1',*N['a1'][:4],'attr','Larghezza',[('valore di prova','4.800 mm')])
        +rn('a2',*N['a2'][:4],'attr','Sensore pioggia',[('valore di prova','sì')])
        +rn('a3',*N['a3'][:4],'attr','Comando',[('valore di prova','motore')])
        +rn('a4',*N['a4'][:4],'attr','Colore RAL' if err else 'Installazione',[('valore di prova','RAL 7016' if err else 'autoportante')])
        +rn('c1',*N['c1'][:4],'cond','Larghezza &gt; 4.500 mm',status=tv(True),sel=not err,mark='ok')
        +rn('c2',*N['c2'][:4],'cond','Sensore pioggia = sì',status=tv(True),mark='ok')
        +rn('c3',*N['c3'][:4],'cond','Comando = motore',status=tv(True),mark='ok')
        +(rn('c4',*N['c4'][:4],'cond','Colore RAL &gt; 4.500',status=chip('er','tipo errato'),mark='err',sel=True) if err else rn('c4',*N['c4'][:4],'cond','Installazione = a incasso',status=tv(False)))
        +logic('or',*N['or'][:2],'OR','true') + logic('and',*N['and'][:2],'AND','err' if err else 'true')
        +rn('then',*N['then'][:4],'act','Richiede Montante centrale',[('nel modulo','Struttura')],status=chip('ok','si applica') if not err else '',mark='' if err else 'ok')
        +rn('else',*N['else'][:4],'act','Altrimenti: nessun effetto',kind='Altrimenti',mark='off'))
    e=[('a1','c1','on'),('a2','c2','on'),('a3','c3','on'),('a4','c4','err' if err else ''),('c1','and','on'),('c2','or','on'),('c3','or','on' ),('c4','and','err' if err else ''),('or','and','on'),('and','then','err' if err else 'on','allora'),('and','else','off','altrimenti')]
    if not err: e=[x for x in e if x[:2]!=('c4','and')]+[('c4','or','off')]
    return edges(e,N)+html
def rb_left():
    rules=[('R-07','Montante centrale per luci grandi',True),('R-03','Sensore solo con motore',False),('R-11','Dimmer con LED',False),('R-14','ZIP e profondità',False)]
    pal=''.join(f'<div class="c" style="display:flex;align-items:center;gap:8px;padding:6px 10px;font-size:13px">{I(i,15)}{t}<span style="margin-left:auto;color:#8A97A8">{I("DragDropVertical",14)}</span></div>' for i,t in [('FilterHorizontal','Condizione'),('GitMerge','AND'),('GitFork','OR'),('Cancel01','NOT'),('ArrowRight02','Azione')])
    lst=''.join(f'<div style="padding:7px 10px;border-radius:6px;font-size:13px;{"background:#E8E9FF;color:#4330E0;font-weight:500" if on else ""}"><span class="m" style="font-size:11px;margin-right:6px">{k}</span>{t}</div>' for k,t,on in rules)
    return aside(f'<span class="ml">Rule del prodotto</span>{lst}<span class="ml" style="margin-top:10px">Trascina nel grafo</span>{pal}',230,'left','Rule')
def rb_right(state=''):
    if state=='Er':
        return aside('<span class="ml">Condizione · nodo 4</span>'+alert('er','Tipo non compatibile','«Colore RAL» è una scelta fra opzioni: non si confronta con un numero. Usa «è» o «è uno fra».',btn('Correggi','', 'MagicWand01'))+select('Attributo','Colore RAL')+select('Operatore','maggiore di')+field('Valore','4.500',mono=True,err='Atteso: un’opzione di Colore RAL'))
    return aside('<span class="ml">Condizione · nodo 1</span>'+select('Attributo','Larghezza')+select('Operatore','maggiore di')+field('Valore','4.500',mono=True,hint='mm · fra 2.000 e 7.000')
        +'<span class="lb" style="margin:0">Espressione generata</span><div class="c m" style="padding:10px 12px;font-size:12px;background:#0B1D33;color:#EDF2F8;line-height:1.7">when all(<br>&nbsp;&nbsp;larghezza &gt; 4500,<br>&nbsp;&nbsp;any(sensore = true,<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;comando = "motore"))<br>then require(montante_centrale)</div>'
        +alert('ok','Il motore la accetta','Tipi coerenti, nessun conflitto con le altre 16 Rule. Con i valori di prova si applica.'))
def d37(state=''):
    tool=f'{DRAFT}<b style="font-weight:500">R-07 · Montante centrale per luci grandi</b><span style="flex:1"></span>{prodtabs("Rule")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{btn("Valori di prova","","TestTube01")}{btn("Salva nella bozza","bp")}'
    if state=='E':
        N={'w':(120,250,220,90),'t':(560,250,220,90)}
        g=edges([('w','t','dash')],N)+rn('w',*N['w'][:4],'cond','Quando…',kind='Condizioni',body='<div style="padding:0 10px 10px;font-size:12px;color:#5B6B7F">Trascina qui una condizione</div>')+rn('t',*N['t'][:4],'act','Allora…',body='<div style="padding:0 10px 10px;font-size:12px;color:#5B6B7F">Scegli cosa succede</div>')
        r=aside(empty('FlowConnection','Rule vuota','Trascina una condizione a sinistra, oppure scrivila a parole e eve la traduce in nodi.',btn('Scrivi a parole','bp','SparklesIcon')))
        return rfpage(['Prodotti','PB-300','Rule','Nuova'],tool.replace('R-07 · Montante centrale per luci grandi','Nuova Rule'),rb_left()+canvas(g)+r,'<span>0 condizioni</span>')
    st='<span style="color:#B81F33">● 1 errore di tipo</span>' if state=='Er' else '<span style="color:#1A7F4B">● valida</span><span>3 condizioni vere su 4</span><span>si applica con i valori di prova</span>'
    return rfpage(['Prodotti','PB-300','Rule','R-07'],tool,rb_left()+canvas(legend([('#533AFD','solid','vero'),('#AEB9C7','solid','falso o non usato')])+shift(rb_graph(state),20))+rb_right(state),st)
def d37p(over=''):
    tree=''.join(f'<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #EEF2F7;padding-left:{12+l*18}px;font-size:14px">{x}</div>' for l,x in [(0,'<span class="chip dk m">AND</span> tutte vere'),(1,'Larghezza &gt; 4.500 mm '+chip('ok','vero')),(1,'<span class="chip dk m">OR</span> almeno una'),(2,'Sensore pioggia = sì '+chip('ok','vero')),(2,'Comando = motore '+chip('ok','vero')),(0,'<b style="font-weight:500">Allora</b> richiede Montante centrale')])
    return PP('R-07',mini(edges([('a','b','on'),('c','b','on'),('b','d','on')],{'a':(14,20,130,40),'c':(14,110,130,40),'b':(170,72,56,30),'d':(240,50,110,70)})+rn('a',14,20,130,40,'cond','Larghezza &gt; 4.500',mark='ok')+rn('c',14,110,130,40,'cond','OR: sensore, motore',mark='ok')+logic('b',170,72,'AND','true')+rn('d',240,50,110,70,'act','Montante centrale',mark='ok'),190)+f'<div class="c" style="overflow:hidden">{tree}</div>',sub='Rule · bozza #14',bottom=pbar(('','Aggiungi'),('bp','Salva')),over=over)
add(id='D37',name='Costruttore visuale di una Rule',rel='R1',uses=['React Flow','logic-node','native-select','code-block','alert','drawer (telefono)'],desktop=d37,phone=d37p,
    states={'E':('Rule vuota',lambda: d37('E'),'d'),'Er':('Tipo non compatibile',lambda: d37('Er'),'d'),
            'Dp':('Modifica condizione · telefono (drawer)',lambda: d37p(drawer('Condizione',select('Attributo','Larghezza')+select('Operatore','maggiore di')+field('Valore','4.500',mono=True,hint='mm'),pbtn('Salva','bp'))),'phone')})
# ---------- D38 dependencies and conflicts ----------
def dep_graph(state=''):
    cyc=state=='Er'
    N={'larg':(20,60,150,46),'prof':(20,200,150,46),'chi':(20,340,150,46),'com':(20,480,150,46),
       'r07':(250,40,180,58),'r14':(250,190,180,58),'r09':(250,330,180,58),'r03':(250,470,180,58),
       'c03':(520,110,180,58),'c05':(520,330,180,58),'mnt':(780,40,140,46),'sens':(780,470,140,46),'r20':(520,520,180,58)}
    m=lambda k,d='': ('err' if cyc and k in ('prof','r14','r09','chi') else d)
    h=(rn('larg',*N['larg'],'attr','Larghezza')+rn('prof',*N['prof'],'attr','Profondità',mark=m('prof'))+rn('chi',*N['chi'],'attr','Tipo chiusura',mark=m('chi'))+rn('com',*N['com'],'attr','Comando')
       +rn('r07',*N['r07'],'rule','R-07 Montante centrale')+rn('r14',*N['r14'],'rule','R-14 ZIP → profondità ≥ 2.500',mark=m('r14'),status=chip('er','ciclo') if cyc else '')
       +rn('r09',*N['r09'],'rule','R-09 Profondità corta → solo ZIP' if cyc else 'R-09 Profondità e vetrata',mark=m('r09'),status=chip('er','ciclo') if cyc else '')
       +rn('r03',*N['r03'],'rule','R-03 Sensore solo con motore',mark='warn',status=chip('wa','conflitto'))
       +rn('c03',*N['c03'],'con','C-03 Superficie ≤ 30 m²')+rn('c05',*N['c05'],'con','C-05 ZIP sconsigliate',mark='warn',status=chip('wa','conflitto'))
       +rn('mnt',*N['mnt'],'attr','Montante centrale')+rn('sens',*N['sens'],'attr','Sensore pioggia')
       +rn('r20',*N['r20'],'rule','R-20 Sconto stagionale',mark='off',status=chip('ne','mai attiva')))
    e=[('larg','r07','','legge'),('r07','mnt','','imposta'),('larg','c03'),('prof','c03'),('chi','r14','err' if cyc else ''),('r14','prof','err' if cyc else '','limita'),('prof','r09','err' if cyc else ''),('r09','chi','err' if cyc else '','limita'),('com','r03','warn'),('r03','sens','warn'),('chi','c05','warn')]
    return edges(e,N)+h
def d38(state=''):
    tool=f'{DRAFT}<b style="font-weight:500">Dipendenze e conflitti</b><span style="flex:1"></span>{prodtabs("Dipendenze")}<span style="width:1px;height:20px;background:#E3E8EF"></span><div class="seg"><span class="on">Tutto</span><span>Solo problemi</span></div>'
    if state=='L':
        g=''.join(f'<div class="sk" style="position:absolute;left:{x}px;top:{y}px;width:160px;height:50px;border-radius:10px"></div>' for x,y in [(20,60),(20,200),(20,340),(250,40),(250,190),(250,330),(520,110),(520,330)])+'<div class="c" style="position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);padding:10px 14px;display:flex;gap:8px;align-items:center">'+I('Loading03',16)+'Il motore analizza 17 Rule e 9 Constraint…</div>'
        return rfpage(['Prodotti','PB-300','Dipendenze'],tool,canvas(g)+aside(sk_form(4)),'<span>analisi in corso</span>')
    if state=='E':
        probs=alert('ok','Nessun problema','Nessun ciclo, nessun conflitto, tutte le Rule si attivano almeno in un test.')+kvs(('Rule','17'),('Constraint','9'),('Dipendenze','42'))
        g=dep_graph().replace('border:1.5px solid #C77700','border:1px solid #C9D2DE')
        return rfpage(['Prodotti','PB-300','Dipendenze'],tool,canvas(g)+aside(probs),'<span style="color:#1A7F4B">● 0 problemi</span>')
    if state=='Er':
        probs=alert('er','Ciclo: la bozza non si può pubblicare','R-14 limita Profondità in base a Tipo chiusura, e R-09 limita Tipo chiusura in base a Profondità. Il motore non sa quale applicare per prima.')+'<span class="ml">Il ciclo</span><div class="c m" style="padding:10px 12px;font-size:12px;line-height:1.8">Tipo chiusura → R-14 → Profondità<br>Profondità → R-09 → Tipo chiusura</div><span class="ml">Come risolverlo</span>'+''.join(f'<div class="c" style="padding:10px 12px;font-size:13px">{t}</div>' for t in ['Dai a R-14 priorità più alta (P1): il motore la applica prima','Unisci R-09 e R-14 in un’unica Rule','Chiedi a eve di proporre una correzione'])+btn('Chiedi a eve','ba','SparklesIcon')
        return rfpage(['Prodotti','PB-300','Dipendenze'],tool,canvas(legend([('#C8253A','solid','ciclo'),('#C77700','solid','conflitto')])+dep_graph('Er'))+aside(probs),'<span style="color:#B81F33">● 1 ciclo blocca la pubblicazione</span><span style="color:#8F5200">● 1 conflitto</span>')
    probs=('<span class="ml">Trovati dal motore</span>'
        +f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:6px;border-color:#E8A13A"><div style="display:flex;gap:6px;align-items:center">{chip("wa","conflitto")}<b style="font-weight:500;font-size:13px">R-03 e C-05</b></div><span style="font-size:12.5px;color:#4A5A6E">Con ZIP su 3 lati e comando manuale, R-03 toglie il sensore mentre C-05 lo consiglia. Il venditore vede due messaggi opposti.</span><a href="#" style="font-size:13px">Mostra nel grafo</a></div>'
        +f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:6px;align-items:center">{chip("ne","mai attiva")}<b style="font-weight:500;font-size:13px">R-20 Sconto stagionale</b></div><span style="font-size:12.5px;color:#4A5A6E">Nessun test e nessuna configurazione degli ultimi 90 giorni la attiva.</span><a href="#" style="font-size:13px">Genera un test</a></div>'
        +'<span class="ml" style="margin-top:6px">Selezionato · Profondità</span>'+kvs(('Letta da','C-03 · R-09'),('Limitata da','R-14'),('Usata nei prezzi','Struttura al m²')))
    return rfpage(['Prodotti','PB-300','Dipendenze'],tool,canvas(legend([('#AEB9C7','solid','dipendenza'),('#C77700','solid','conflitto')])+dep_graph())+aside(probs),'<span style="color:#1A7F4B">● 0 cicli</span><span style="color:#8F5200">● 1 conflitto</span><span>1 Rule mai attiva</span><span>42 dipendenze</span>')
def d38p(state='', over=''):
    if state=='Er':
        g=edges([('a','b','err'),('b','c','err'),('c','d','err'),('d','a','err')],{'a':(20,16,150,40),'b':(200,16,150,40),'c':(200,110,150,40),'d':(20,110,150,40)})+rn('a',20,16,150,40,'attr','Tipo chiusura',mark='err')+rn('b',200,16,150,40,'rule','R-14',mark='err')+rn('c',200,110,150,40,'attr','Profondità',mark='err')+rn('d',20,110,150,40,'rule','R-09',mark='err')
        return PP('Dipendenze',alert('er','Ciclo fra R-14 e R-09','La bozza non si può pubblicare finché non lo risolvi.')+mini(g,170)+pbtn('Come risolverlo','bp'),sub='PB-300 · bozza #14',over=over)
    return PP('Dipendenze',f'<div style="display:flex;gap:6px">{chip("ok","0 cicli")}{chip("wa","1 conflitto")}{chip("ne","1 mai attiva")}</div>'+plist([('R-03 e C-05','Messaggi opposti con ZIP su 3 lati',chip('wa','conflitto')),('R-20 Sconto stagionale','Mai attivata in 90 giorni',chip('ne','mai attiva'))])+alert('in','Il grafo completo è sul computer','Qui vedi i problemi e li apri uno per uno.'),sub='PB-300 · bozza #14',over=over)
add(id='D38',name='Grafo delle dipendenze e dei conflitti',rel='R1',uses=['React Flow','legend','alert','segmented-control','full drawer (telefono)'],desktop=d38,phone=d38p,
    states={'L':('Analisi in corso',lambda: d38('L'),'d'),'E':('Nessun problema',lambda: d38('E'),'d'),'Er':('Ciclo che blocca la pubblicazione',lambda: d38('Er'),'d'),
            'Erp':('Ciclo · telefono',lambda: d38p('Er'),'phone'),
            'Dp':('Dettaglio conflitto · telefono (drawer a tutta altezza)',lambda: d38p('',fulldrawer('R-03 e C-05',alert('wa','Conflitto','Con ZIP su 3 lati e comando manuale, R-03 toglie il sensore mentre C-05 lo consiglia.')+kvs(('Rule','R-03 · P1'),('Constraint','C-05 · soft'),('Test che lo mostrano','T-041'))+pbtn('Chiedi a eve','ba'),pbtn('Apri R-03','bp'),sub='conflitto')),'phone')})
# ---------- D39 modules and capabilities ----------
def cap(id,x,y,t,mark=''):
    st={'err':'border:1.5px solid #C8253A;background:#FFF5F6;color:#B81F33','eve':'border:1.5px dashed #7F71E6;background:#F6F4FE'}.get(mark,'border:1px solid #9FD3CC;background:#EFFAF8;color:#0F5F58')
    return f'<div data-node="{id}" style="position:absolute;left:{x}px;top:{y}px;width:170px;height:36px;box-sizing:border-box;border-radius:9999px;{st};display:flex;align-items:center;gap:6px;padding:0 12px;font-size:12.5px;font-weight:500">{I("PuzzleIcon",14)}{t}</div>'
def d39(state=''):
    tool=f'{DRAFT}<b style="font-weight:500">Struttura · Module e Capability</b><span style="flex:1"></span>{prodtabs("Struttura")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{btn("Libreria del pacchetto","","Package")}{btn("Aggiungi Module","bp","Add01")}'
    left=aside('<span class="ml">Libreria · Tende e pergole</span>'+''.join(f'<div class="c" style="display:flex;align-items:center;gap:8px;padding:7px 10px;font-size:13px">{I(i,15)}{t}<span style="margin-left:auto;color:#8A97A8">{I("DragDropVertical",14)}</span></div>' for i,t in [('Package','Chiusure ZIP'),('Package','Riscaldamento'),('Package','Audio'),('PuzzleIcon','Alimentazione 24 V'),('PuzzleIcon','Fissaggio a parete')])+'<div class="hint">I Module del pacchetto arrivano con attributi, Rule e prezzi di partenza.</div>',230,'left','Libreria')
    if state=='E':
        g=rn('p',300,250,220,70,'prod','Pergola PA-200',[('Module','0')])
        r=aside(empty('Package','Nessun Module','Un prodotto è fatto di Module: Struttura, Copertura, Accessori. Trascinali dalla libreria del pacchetto o chiedi a eve di proporli.',btn('Chiedi a eve','ba','SparklesIcon')))
        return rfpage(['Prodotti','PA-200','Struttura'],tool,left+canvas(g)+r,'<span>0 Module · 0 Capability</span>')
    err=state=='Er'
    N={'p':(20,300,170,70),'m1':(250,40,200,80),'m2':(250,200,200,80),'m3':(250,360,200,80),'m4':(250,520,200,80),
       'k1':(540,60,170,36),'k2':(540,170,170,36),'k3':(540,290,170,36),'k4':(540,420,170,36),'k5':(540,560,170,36)}
    h=(rn('p',*N['p'],'prod','Pergola PB-300',[('Module','4'),('Capability','5')])
       +rn('m1',*N['m1'],'mod','Struttura',[('attributi','4'),('origine','pacchetto')])+rn('m2',*N['m2'],'mod','Copertura lamelle',[('attributi','2'),('origine','pacchetto')])
       +rn('m3',*N['m3'],'mod','Illuminazione LED',[('attributi','2'),('opzionale','sì')],mark='err' if err else '',status=chip('er','requisito mancante') if err else '')+rn('m4',*N['m4'],'mod','Chiusure laterali',[('attributi','2'),('opzionale','sì')])
       +cap('k1',540,60,'Portata strutturale')+cap('k2',540,170,'Motorizzazione')+cap('k3',540,290,'Alimentazione 24 V','err' if err else '')+cap('k4',540,420,'Illuminazione')+cap('k5',540,560,'Protezione laterale'))
    e=[('p','m1'),('p','m2'),('p','m3'),('p','m4'),('m1','k1','','fornisce'),('m2','k2','','fornisce'),('m4','k5','','fornisce'),('m3','k4','','fornisce')]
    if not err: e.append(('m2','k3','','fornisce'))
    e2=edges(e,N)+'<svg width="100%" height="100%" style="position:absolute;inset:0" fill="none" aria-hidden="true"><path d="M450 400 C 500 400, 500 308, 540 308" stroke="COL" stroke-width="1.8" stroke-dasharray="5 4"></path></svg>'.replace('COL','#C8253A' if err else '#0F766E')+'<span class="m" style="position:absolute;left:452px;top:356px;font-size:10px;padding:1px 6px;border-radius:9999px;background:#fff;border:1px solid #E3E8EF;color:COL">richiede</span>'.replace('COL','#C8253A' if err else '#0F766E')
    if err: r=aside('<span class="ml">Illuminazione LED</span>'+alert('er','Richiede «Alimentazione 24 V», ma nessun Module la fornisce','Hai tolto il comando a motore dalla Copertura: ora i LED non hanno alimentazione. Il motore rifiuterebbe ogni configurazione con LED.')+'<span class="ml">Soluzioni</span>'+''.join(f'<div class="c" style="padding:10px 12px;font-size:13px">{t}</div>' for t in ['Aggiungi il Module «Alimentatore» dalla libreria','Ripristina il comando a motore nella Copertura','Rendi i LED disponibili solo con il motore (nuova Rule)']))
    else: r=aside('<span class="ml">Capability · Alimentazione 24 V</span>'+field('Nome','Alimentazione 24 V')+field('Codice','alimentazione_24v',mono=True)+kvs(('Fornita da','Copertura lamelle (motore)'),('Richiesta da','Illuminazione LED'),('Origine',chip('ne','pacchetto Tende e pergole')))+'<div class="hint">Una Capability è un servizio che un Module offre ad altri. Il motore verifica che ogni requisito sia coperto.</div>')
    st='<span style="color:#B81F33">● 1 requisito scoperto</span>' if err else '<span style="color:#1A7F4B">● tutti i requisiti coperti</span><span>4 Module · 5 Capability</span>'
    return rfpage(['Prodotti','PB-300','Struttura'],tool,left+canvas(legend([('#AEB9C7','solid','contiene, fornisce'),('#0F766E','dashed','richiede')])+e2+h)+r,st)
def d39p(over=''):
    rows=''.join(f'<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #EEF2F7;padding-left:{12+l*18}px;font-size:14px">{I(i,15)}{t}<span style="margin-left:auto">{s}</span></div>' for l,i,t,s in [(0,'Layers01','Pergola PB-300',''),(1,'Package','Struttura',chip('ne','fornisce 1')),(1,'Package','Copertura lamelle',chip('ne','fornisce 2')),(1,'Package','Illuminazione LED',chip('ne','richiede 1')),(1,'Package','Chiusure laterali',chip('ne','fornisce 1'))])
    return PP('Struttura',f'<div class="c" style="overflow:hidden">{rows}</div>'+'<span class="ml">Capability</span>'+plist([('Alimentazione 24 V','Copertura → LED',chip('ok','coperta')),('Motorizzazione','da Copertura',''),('Protezione laterale','da Chiusure','')]),sub='PB-300 · bozza #14',bottom=pbar(('bp','Aggiungi Module')),over=over)
add(id='D39',name='Struttura: Module e Capability',rel='R1',uses=['React Flow','capability-node','legend','alert','drawer (telefono)'],desktop=d39,phone=d39p,
    states={'E':('Prodotto senza Module',lambda: d39('E'),'d'),'Er':('Requisito scoperto',lambda: d39('Er'),'d'),
            'Dp':('Aggiungi Module · telefono (drawer)',lambda: d39p(drawer('Aggiungi un Module',plist([('Chiusure ZIP','dal pacchetto',''),('Riscaldamento','dal pacchetto',''),('Vuoto','da zero','')]),pbtn('Aggiungi','bp'))),'phone')})
# ---------- D40 diff ----------
def diff_graph():
    N={'m1':(20,40,190,80),'r07':(280,30,220,70),'r14':(280,150,220,70),'c05':(280,270,220,70),'r21':(280,390,220,70),'m5':(20,420,190,70),'fx':(570,90,200,70),'p':(570,250,200,70)}
    h=(rn('m1',*N['m1'],'mod','Struttura',[('Larghezza max','7.000 → 6.500')],mark='chg',status=chip('wa','modificato'))
       +rn('r07',*N['r07'],'rule','R-07 Larghezza &gt; 4.200 mm',[('soglia','4.500 → 4.200')],mark='chg',sel=True,status=chip('wa','modificata'))
       +rn('r14',*N['r14'],'rule','R-14 ZIP → profondità ≥ 2.500',mark='')
       +rn('c05',*N['c05'],'con','C-05 ZIP su più di 2 lati',mark='del',status=chip('er','rimosso'))
       +rn('r21',*N['r21'],'rule','R-21 Riscaldamento solo con chiusure',mark='add',status=chip('ok','aggiunta'))
       +rn('m5',*N['m5'],'mod','Riscaldamento',[('attributi','2')],mark='add',status=chip('ok','aggiunto'))
       +rn('fx',*N['fx'],'fx','F-02 Superficie coperta')+rn('p',*N['p'],'fx','Prezzo riscaldamento',[('valore','390,00 €')],kind='Voce di prezzo',mark='add',status=chip('ok','aggiunta')))
    return edges([('m1','r07','on'),('m1','r14'),('m1','c05','del'),('m5','r21','add'),('m1','fx'),('m5','p','add'),('r07','fx','')],N)+h
def d40(state=''):
    tool=f'<div class="seg"><span>v4 · pubblicata</span></div>{I("ArrowRight01",16)}{DRAFT}<span style="flex:1"></span>{prodtabs("Confronta")}<span style="width:1px;height:20px;background:#E3E8EF"></span>'+toggle('Solo modifiche',False).replace('display:flex','display:inline-flex')
    if state=='L':
        return rfpage(['Prodotti','PB-300','Confronta'],tool,canvas(''.join(f'<div class="sk" style="position:absolute;left:{x}px;top:{y}px;width:200px;height:70px;border-radius:10px"></div>' for x,y in [(20,40),(280,30),(280,150),(280,270),(570,90)]))+aside(sk_form(4)),'<span>confronto in corso</span>')
    r=aside('<span class="ml">R-07 · modificata</span>'+table(['','v4','bozza #14'],[('Soglia','<span class="m" style="color:#B81F33;text-decoration:line-through">4.500 mm</span>','<span class="m" style="color:#1A7F4B">4.200 mm</span>'),('Priorità','<span class="m">P2</span>','<span class="m">P2</span>')],card=True)
        +kvs(('Autore','Marco B. · ieri'),('Motivo','listino 2027, p. 14'),('Test toccati','T-012 · T-019 cambiano esito'))+alert('wa','2 test cambiano esito','Con 4.300 mm ora serve il montante: il prezzo sale di 240,00 €.',btn('Apri i test'))
        +'<span class="ml">Riepilogo</span>'+kvs(('Aggiunti','3'),('Modificati','2'),('Rimossi','1')))
    return rfpage(['Prodotti','PB-300','Confronta'],tool,canvas(legend([('#1A7F4B','solid','aggiunto'),('#C77700','solid','modificato'),('#C8253A','dashed','rimosso')])+shift(diff_graph()))+r,'<span style="color:#1A7F4B">+3</span><span style="color:#8F5200">~2</span><span style="color:#B81F33">−1</span><span>v4 a91f3c2 → bozza #14</span>')
def d40p(over=''):
    return PP('Confronta',f'<div style="display:flex;gap:6px">{chip("ok","+3")}{chip("wa","~2")}{chip("er","−1")}</div>'+plist([('R-07 soglia','4.500 → 4.200 mm',chip('wa','modificata')),('Struttura · Larghezza max','7.000 → 6.500 mm',chip('wa','modificato')),('Riscaldamento','nuovo Module',chip('ok','aggiunto')),('R-21','nuova Rule',chip('ok','aggiunta')),('C-05','Constraint tolto',chip('er','rimosso'))]),sub='v4 → bozza #14',over=over)
add(id='D40',name='Diff visuale tra versioni sul grafo',rel='R1',uses=['React Flow','diff-node','legend','data-table','switch','full drawer (telefono)'],desktop=d40,phone=d40p,
    states={'L':('Confronto in corso',lambda: d40('L'),'d'),'Dp':('Dettaglio modifica · telefono (drawer a tutta altezza)',lambda: d40p(fulldrawer('R-07',table(['','v4','bozza'],[('Soglia','4.500','4.200')])+alert('wa','2 test cambiano esito','Con 4.300 mm ora serve il montante.'),pbtn('Apri i test'),sub='modificata')),'phone')})
# ---------- D41 eve proposals on graph ----------
def d41(state=''):
    tool=f'{DRAFT}<span class="chip ai">{I("SparklesIcon",12)}3 proposte di eve</span><span style="flex:1"></span>{prodtabs("Grafo")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{btn("Rifiuta tutte")}{btn("Accetta le valide","bp")}'
    N={'m1':(20,60,190,80),'m3':(20,260,190,70),'r07':(290,40,220,70),'p1':(290,170,240,80),'p2':(290,300,240,80),'p3':(600,170,220,80),'c03':(600,40,200,70)}
    acc=state=='S'; bad=state=='Er'
    pm=lambda k: '' if acc else ('err' if (bad and k=='p2') else 'eve')
    pst=lambda k: chip('ok','accettata') if acc else (chip('er','il motore la rifiuta') if (bad and k=='p2') else chip('ai','proposta'))
    if state=='E':
        g=edges([('m1','r07'),('m1','c03')],N)+rn('m1',*N['m1'],'mod','Struttura')+rn('m3',*N['m3'],'mod','Illuminazione LED')+rn('r07',*N['r07'],'rule','R-07 Montante centrale')+rn('c03',*N['c03'],'con','C-03 Superficie ≤ 30 m²')
        r=aside(empty('SparklesIcon','Nessuna proposta aperta','Chiedi a eve di rileggere il listino o di controllare i casi limite: le proposte compaiono qui sul grafo, in viola.',btn('Chiedi a eve','ba','SparklesIcon')))
        return rfpage(['Prodotti','PB-300','Grafo'],tool.replace('3 proposte di eve','0 proposte'),canvas(g)+r,'<span>0 proposte</span>')
    g=(edges([('m1','r07'),('m1','c03'),('m1','p1','' if acc else 'eve'),('m3','p2','' if acc else ('err' if bad else 'eve')),('p1','p3','' if acc else 'eve')],N)
       +rn('m1',*N['m1'],'mod','Struttura')+rn('m3',*N['m3'],'mod','Illuminazione LED')+rn('r07',*N['r07'],'rule','R-07 Montante centrale')+rn('c03',*N['c03'],'con','C-03 Superficie ≤ 30 m²')
       +rn('p1',*N['p1'],'con','C-12 A incasso → profondità ≤ 3.000',[('fonte','listino 2027 · p. 14')],mark=pm('p1'),status=pst('p1'),sel=not acc and not bad)
       +rn('p2',*N['p2'],'rule','R-22 LED: massimo 6 strisce' if not bad else 'R-22 LED: superficie ≥ 40 m²',[('fonte','scheda LED · p. 3')],mark=pm('p2'),status=pst('p2'),sel=bad)
       +rn('p3',*N['p3'],'fx','Prezzo incasso +12 %',[('fonte','listino 2027 · p. 21')],kind='Voce di prezzo',mark=pm('p3'),status=pst('p3')))
    if acc:
        r=aside(alert('ok','3 proposte accettate nella bozza #14','Ora sono modifiche normali: i test le controllano e la pubblicazione passa dalla revisione.',btn('Esegui i test','bp'))+kvs(('Accettate da','Luca D. · ora'),('Registro','3 voci, con fonte')))
        st='<span style="color:#1A7F4B">● 3 accettate</span><span>bozza #14 · 6 modifiche</span>'
    elif bad:
        r=aside('<span class="ml">Proposta 2 di 3</span>'+alert('er','Il motore rifiuta questa proposta','R-22 chiede superficie ≥ 40 m², ma C-03 limita la superficie a 30 m²: i LED non sarebbero mai disponibili.')+'<div class="c" style="padding:12px;font-size:13px;background:#F6F4FE;border-color:#CFC9F5">Fonte: scheda LED p. 3 · «per superfici fino a 40 m²»<br><span style="color:#5B6B7F">eve ha letto «fino a» come minimo.</span></div>'+f'<div style="display:flex;flex-wrap:wrap;gap:8px">{btn("Rifiuta","bd")}{btn("Correggi a mano")}{btn("Chiedi a eve di rivederla","ba","SparklesIcon")}</div>')
        st='<span style="color:#B81F33">● 1 proposta rifiutata dal motore</span><span>2 valide</span>'
    else:
        r=aside('<span class="ml">Proposta 1 di 3</span><b style="font-weight:500">C-12 · A incasso → profondità ≤ 3.000 mm</b>'+'<div class="c" style="padding:12px;font-size:13px;background:#F6F4FE;border-color:#CFC9F5;line-height:1.5">«Il montaggio a incasso è previsto per profondità fino a 3.000 mm.»<br><span class="m" style="font-size:11px;color:#5B6B7F">listino 2027 · p. 14 · riga 8</span></div>'
            +kvs(('Tipo','Constraint · hard'),('Impatto','12 configurazioni salvate diventano non valide'),('Test generati','T-051, T-052'))+alert('ok','Il motore la accetta','Nessun conflitto con le altre Rule.')
            +f'<div style="display:flex;gap:8px;margin-top:auto">{btn("Rifiuta","bd")}{btn("Modifica")}{btn("Accetta","bp")}</div><div class="hint">eve propone, il motore verifica, tu decidi. Nulla va online senza revisione.</div>')
        st='<span style="color:#6A5BD8">● 3 proposte</span><span>tutte verificate dal motore</span>'
    return rfpage(['Prodotti','PB-300','Grafo'],tool,canvas(legend([('#7F71E6','dashed','proposta di eve'),('#AEB9C7','solid','modello attuale')])+g)+r,st)
def d41p(over=''):
    cards=''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:8px;border:1.5px dashed #7F71E6;background:#F6F4FE"><div style="display:flex;gap:6px;align-items:center">{chip("ai","proposta")}<span class="m" style="font-size:11px;color:#5B6B7F">{s}</span></div><b style="font-weight:500">{t}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{btn("Rifiuta")}{btn("Accetta","bp")}</div></div>' for t,s in [('C-12 A incasso → profondità ≤ 3.000 mm','listino p. 14'),('R-22 LED: massimo 6 strisce','scheda LED p. 3'),('Prezzo incasso +12 %','listino p. 21')])
    return PP('Proposte di eve',cards,sub='PB-300 · bozza #14',over=over)
add(id='D41',name='Proposte di eve sul grafo',rel='R1',uses=['React Flow','agent-approval','source-citation','alert','drawer (telefono)'],desktop=d41,phone=d41p,
    states={'E':('Nessuna proposta',lambda: d41('E'),'d'),'Er':('Proposta rifiutata dal motore',lambda: d41('Er'),'d'),'S':('Proposte accettate',lambda: d41('S'),'d'),
            'Dp':('Fonte della proposta · telefono (drawer)',lambda: d41p(drawer('Fonte · listino p. 14','<div class="c" style="padding:12px;font-size:14px;background:#F6F4FE;border-color:#CFC9F5">«Il montaggio a incasso è previsto per profondità fino a 3.000 mm.»</div>'+kvs(('Impatto','12 configurazioni'),('Test','T-051, T-052')),pbtn('Accetta','bp'))),'phone')})
# ---------- D42 simulation on graph ----------
def d42(state=''):
    bad=state=='Er'
    tool=f'{DRAFT}<b style="font-weight:500">Simula una configurazione</b><span style="flex:1"></span>{prodtabs("Simula")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{btn("Salva come test","","TestTube01")}{btn("Ricalcola","bp","Refresh")}'
    left=aside('<span class="ml">Valori</span>'+field('Larghezza','7.000' if bad else '4.800',mono=True,hint='mm')+field('Profondità','5.000' if bad else '3.500',mono=True,hint='mm')+select('Installazione','autoportante')+select('Comando','motore')+select('Strisce LED','2')+btn('Valori casuali validi','bg','Shuffle'),260,'left','Valori')
    if state=='L':
        return rfpage(['Prodotti','PB-300','Simula'],tool,left+canvas(''.join(f'<div class="sk" style="position:absolute;left:{x}px;top:{y}px;width:200px;height:80px;border-radius:10px"></div>' for x,y in [(20,40),(20,220),(280,40),(280,200),(540,100)]))+aside(sk_form(4)),'<span>il motore calcola…</span>')
    N={'w':(20,30,200,70),'d':(20,140,200,70),'ins':(20,260,200,128),'r07':(280,30,220,70),'c12':(280,200,220,70),'c03':(280,330,220,70),'r11':(280,450,220,70),'pr':(560,140,200,110)}
    opts='<div style="padding:4px 10px 8px;display:flex;flex-direction:column;gap:4px;font-size:11.5px"><span style="display:flex;gap:6px;align-items:center">'+I('Tick02',12)+'autoportante <span class="chip ok" style="height:16px;font-size:10px">scelto</span></span><span style="display:flex;gap:6px;align-items:center">'+I('Tick02',12)+'addossata</span><span style="display:flex;gap:6px;align-items:center;color:#B81F33">'+I('Cancel01',12)+'a incasso · escluso da C-12</span></div>'
    h=(rn('w',*N['w'],'attr','Larghezza',[('valore','7.000 mm' if bad else '4.800 mm')],mark='err' if bad else '')
       +rn('d',*N['d'],'attr','Profondità',[('valore','5.000 mm' if bad else '3.500 mm')],mark='err' if bad else '')
       +rn('ins',*N['ins'],'attr','Installazione',body=opts)
       +rn('r07',*N['r07'],'rule','R-07 Montante centrale',status=chip('ok','attivata'),mark='ok')
       +rn('c12',*N['c12'],'con','C-12 Incasso → profondità ≤ 3.000',status=chip('wa','esclude 1 valore'),mark='warn')
       +rn('c03',*N['c03'],'con','C-03 Superficie ≤ 30 m²',[('superficie','35,0 m²' if bad else '16,8 m²')],status=chip('er','violato') if bad else chip('ok','rispettato'),mark='err' if bad else 'ok')
       +rn('r11',*N['r11'],'rule','R-11 Dimmer con LED',status=chip('ne','non attivata'),mark='off')
       +rn('pr',*N['pr'],'fx','Prezzo',[('totale','—' if bad else '9.120,00 €'),('firma','a91f3c2')],kind='Risultato',mark='err' if bad else 'ok',status=chip('er','non valida') if bad else chip('ok','valida')))
    e=[('w','r07','on'),('d','c12','warn'),('c12','ins','warn','esclude'),('w','c03','err' if bad else 'ok'),('d','c03','err' if bad else 'ok'),('r07','pr','on'),('c03','pr','err' if bad else 'ok')]
    if bad: r=aside(alert('er','Configurazione non valida','C-03: 7.000 × 5.000 mm fanno 35 m², oltre il limite di 30 m².')+'<span class="ml">Valori più vicini validi</span>'+plist([('Profondità 4.250 mm','stessa larghezza',btn('Usa','bg')),('Larghezza 6.000 mm','stessa profondità',btn('Usa','bg'))]))
    else: r=aside('<span class="ml">Perché questo risultato</span>'+''.join(f'<div style="display:flex;gap:10px;font-size:13px;padding:6px 0;border-bottom:1px solid #EEF2F7"><span class="m" style="color:#5B6B7F;width:18px">{i+1}</span><span>{t}</span></div>' for i,t in enumerate(['Larghezza 4.800 &gt; 4.500: R-07 aggiunge il Montante centrale (+240,00 €)','Profondità 3.500 &gt; 3.000: C-12 esclude «a incasso»','Superficie 16,8 m² ≤ 30: C-03 rispettato','Strisce LED 2, Dimmer no: R-11 non si attiva','Prezzo da listino 2027, arrotondato a 2 decimali']))+kvs(('Totale','9.120,00 €'),('Motore','v4 · a91f3c2 · 12 ms')))
    st='<span style="color:#B81F33">● non valida · 1 Constraint violato</span>' if bad else '<span style="color:#1A7F4B">● valida</span><span>2 Rule attivate · 1 valore escluso</span><span>12 ms</span>'
    return rfpage(['Prodotti','PB-300','Simula'],tool,left+canvas(legend([('#533AFD','solid','attivata'),('#C77700','solid','esclude'),('#DDE3EB','solid','non attivata')])+shift(edges(e,N)+h))+r,st)
def d42p(bad=False, over=''):
    f=field('Larghezza','7.000' if bad else '4.800',mono=True)+field('Profondità','5.000' if bad else '3.500',mono=True)+select('Installazione','autoportante')
    res=alert('er','Non valida','C-03: superficie 35 m² oltre 30 m².') if bad else alert('ok','Valida · 9.120,00 €','motore v4 · a91f3c2 · 12 ms')+plist([('A incasso','escluso da C-12: profondità &gt; 3.000',chip('er','escluso')),('Montante centrale','aggiunto da R-07',chip('ok','+240 €'))])
    return PP('Simula',f+res,sub='PB-300 · bozza #14',bottom=pbar(('','Perché'),('bp','Ricalcola')),over=over)
add(id='D42',name='Simulazione sul grafo',rel='R1',uses=['React Flow','trace','field','alert','full drawer (telefono)'],desktop=d42,phone=d42p,
    states={'L':('Calcolo in corso',lambda: d42('L'),'d'),'Er':('Configurazione non valida',lambda: d42('Er'),'d'),'Erp':('Non valida · telefono',lambda: d42p(True),'phone'),
            'Dp':('Perché · telefono (drawer a tutta altezza)',lambda: d42p(False,fulldrawer('Perché questo risultato',plist([('1. R-07','Montante centrale +240,00 €',''),('2. C-12','esclude a incasso',''),('3. C-03','16,8 m² ≤ 30',''),('4. R-11','non attivata','')]),'',sub='motore v4 · a91f3c2')),'phone')})
