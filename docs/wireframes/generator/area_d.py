from common import *
P='Pergola bioclimatica PB-300'
def S(main, crumbs, active='Prodotti', rel='R1', **k): return page(' / '.join(crumbs), shell(main, active, crumbs, rel, **k), 1440, 900)
def PS(main, title, **k): return page(title, phone_shell(main, title, **k), 390, 844)

def prod_tabs(on, rel='R1', settings=False):
    # settings: the Impostazioni tab (D22), drawn on the boards measured since it arrived.
    return tabs(['Panoramica','Editor','Prezzi','Disegno','Test','Versioni']+(['Impostazioni'] if settings else []), on, r2=(('Costi','Distinta base','Logistica') if rel!='R1' else ()))

# ---------- D1 products ----------
ROWS=[('Pergola bioclimatica PB-300','PB-300',chip('ok','v4 pubblicata'),chip('wa','Bozza #14 · 3 modifiche'),'<span class="m">42/42</span>','2 ore fa'),
      ('Tenda a bracci TB-120','TB-120',chip('ok','v7 pubblicata'),'<span style="color:#5B6B7F">Nessuna bozza</span>','<span class="m">31/31</span>','ieri'),
      ('Tenda a caduta TC-80','TC-80',chip('ok','v2 pubblicata'),chip('pr','Bozza #9 in revisione'),'<span class="m" style="color:#B81F33">18/19</span>','3 giorni fa'),
      ('Pergola addossata PA-200','PA-200',chip('ne','Mai pubblicata'),chip('ai','Bozza #3 creata da eve',"SparklesIcon"),'<span class="m">0</span>','5 giorni fa')]
LINE={'PB-300':'Pergole','PA-200':'Pergole','TB-120':'Tende da sole','TC-80':'Tende da sole'}
def d1():
    rows=[(f'<div style="display:flex;align-items:center;gap:12px"><span style="width:34px;height:34px;border-radius:8px;background:#EEF2F7;display:flex;align-items:center;justify-content:center">{I("Package",18)}</span><div><div style="font-weight:500">{n}</div><div class="m" style="font-size:12px;color:#5B6B7F">{c}</div></div></div>',LINE[c],p,d,t,u,f'<button class="b bg bi" aria-label="Altre azioni">{I("MoreHorizontal",16)}</button>') for n,c,p,d,t,u in ROWS]
    main = phead('Prodotti','I prodotti di tutti i configuratori. Ogni prodotto ha versioni pubblicate e al massimo una bozza aperta.',
        btn('Descrivi un prodotto a eve','ba','SparklesIcon')+btn('Nuovo prodotto','bp','Add01')) + \
        f'<div style="display:flex;gap:10px;align-items:center"><div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}Cerca per nome o codice</div><div class="seg"><span class="on">Tutti 4</span><span>Pergole 2</span><span>Tende da sole 2</span></div><span style="flex:1"></span><div class="in" style="width:auto;gap:8px;padding:0 16px 0 20px;font-size:14px"><span style="flex:1">Aggiornati di recente</span>{I("ArrowDown01",15)}</div></div>' + \
        table(['Prodotto','Configuratore','Versione','Bozza','Test','Aggiornato',''], rows)
    return S(main,['Catalogo','Prodotti'])
def d1p():
    items=''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;gap:8px"><div style="font-weight:500">{n}</div><span class="m" style="font-size:12px;color:#5B6B7F">{c}</span></div><div style="display:flex;gap:6px;flex-wrap:wrap">{p}{d}</div><div style="font-size:12px;color:#5B6B7F">Test {t} · {u}</div></div>' for n,c,p,d,t,u in ROWS)
    m=f'<div class="in" style="color:#5B6B7F;height:44px">{I("Search01",16)}Cerca prodotti</div>{items}'
    return PS(m,'Prodotti',bottom=pbar(('ba',I('SparklesIcon',16)+'Descrivi a eve'),('bp',I('Add01',16)+'Nuovo')))
def d1_L(): return S(sk_head()+'<div style="display:flex;gap:10px">'+sk('320px',36)+sk('260px',36)+'</div>'+sk_table(6,5),['Catalogo','Prodotti'])
def d1_E():
    m=phead('Prodotti','I modelli di prodotto della tua organizzazione.')+empty('Package','Nessun prodotto, per ora','Racconta a eve cosa vendi, con listini e schede tecniche: prepara una prima bozza del modello che rivedi tu. Oppure parti da zero nell’editor.',
        btn('Crea da zero','', 'Add01')+btn('Descrivi un prodotto a eve','bp','SparklesIcon'),boxed=True)
    return S(m,['Catalogo','Prodotti'])
def d1_Er():
    m=phead('Prodotti','I modelli di prodotto della tua organizzazione.')+alert('er','Non riusciamo a caricare i prodotti','Il servizio non ha risposto in tempo. I tuoi dati sono al sicuro. Codice: <span class="m">CAT-503 · req 7f3a91</span>',btn('Riprova','', 'Refresh'))+sk_table(4,5)
    return S(m,['Catalogo','Prodotti'])
def d1p_L(): return PS(sk('100%',44)+sk_phone_list(6),'Prodotti')

# ---------- D2 overview ----------
def d2(rel='R1'):
    left = card('Bozza aperta', f'<div style="display:flex;gap:8px;flex-wrap:wrap">{chip("wa","Bozza #14")}{chip("ne","basata su v4")}{chip("wa","1 avviso","Alert02")}</div>'
        + kv('Modifiche','3') + kv('Ultima modifica','eve · 2 ore fa',False) + kv('Validazione','0 errori · 1 avviso',False)
        + f'<div style="display:flex;gap:8px">{btn("Apri editor","bp","FlowConnection")}{btn("Vedi modifiche")}</div>')
    mid = card('Versione pubblicata', f'<div style="display:flex;gap:8px">{chip("ok","v4")}<span class="m" style="font-size:12px;color:#5B6B7F;align-self:center">a91f3c2</span></div>'
        + kv('Pubblicata','12 nov 2026, 10:42') + kv('Approvata da','Luca D.',False) + kv('Configurazioni salvate','128') + kv('Usata dal widget','sì',False))
    nums = '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">' + ''.join(f'<div><div class="m" style="font-size:22px;font-weight:500">{v}</div><div style="font-size:13px;color:#5B6B7F">{k}</div></div>' for k,v in [('Moduli','6'),('Attributi','23'),('Regole','17'),('Vincoli','9'),('Formule','5'),('Voci di prezzo','14')]) + '</div>'
    right = card('Il modello in numeri', nums)
    act = ''.join(f'<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7">{a}<div style="flex:1"><div style="font-size:14px">{t}</div><div style="font-size:12px;color:#5B6B7F">{w}</div></div></div>' for a,t,w in [
        (avatar('e','#F1EFFE','#5A4BC9',28),'eve ha aggiunto la regola R-07 «Montante centrale per luci grandi»','2 ore fa · Bozza #14'),
        (avatar('LD','#DDE3EB','#0B1D33',28),'Luca ha portato la larghezza massima da 6.000 a 7.000 mm','3 ore fa · Bozza #14'),
        (avatar('LD','#DDE3EB','#0B1D33',28),'Luca ha pubblicato la v4','12 nov · 42 test passati'),
        ])
    main = phead(P,'',btn('Simula','', 'Play')+btn('Configura','', 'SlidersHorizontal')+btn('Apri editor','bp','FlowConnection'),
                 chips=chip('ok','v4 pubblicata')+chip('wa','Bozza #14'),eyebrow='PB-300') + prod_tabs('Panoramica',rel) + \
        f'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px">{left}{mid}{right}</div>' + \
        f'<div style="display:grid;grid-template-columns:2fr 1fr;gap:16px">{card("Attività recente",act)}{card("Test", kv("Ultima esecuzione","2 ore fa",False)+kv("Passati","42/42")+kv("Copertura regole","17/17")+btn("Apri test studio","","TestTube01"))}</div>'
    return S(main,['Catalogo','Prodotti',P],rel=rel)
def d2p():
    m = f'<div style="display:flex;gap:6px;flex-wrap:wrap">{chip("ok","v4 pubblicata")}{chip("wa","Bozza #14 · 3 modifiche")}</div>' + \
        '<div class="seg" style="overflow:hidden"><span class="on">Panoramica</span><span>Editor</span><span>Prezzi</span><span>Test</span></div>' + \
        card('Bozza aperta', kv('Modifiche','3')+kv('Validazione','1 avviso',False)+btn('Apri gli elementi','bp','FlowConnection','style="height:44px"'),pad=16) + \
        card('Versione pubblicata', kv('Versione','v4 · a91f3c2')+kv('Pubblicata','12 nov 2026')+kv('Configurazioni','128'),pad=16)
    return PS(m,'PB-300',sub=P,back=True)
def d2_L(): return S(sk_head(3)+sk('480px',40)+sk_cards(3,230)+sk_cards(2,200),['Catalogo','Prodotti','…'])

# ---------- D3 editor ----------
def node(x,y,w,kind,title,rows,sel=False,status=None,tone='mod'):
    colors={'mod':('#0B1D33','Package'),'rule':('#533AFD','FlowConnection'),'con':('#A15C00','SquareLock01'),'fx':('#1A7F4B','FunctionSquare')}
    c,icn=colors[tone]
    ring='box-shadow:0 0 0 3px #B9B9F9;border-color:#533AFD;' if sel else 'box-shadow:0 1px 2px rgba(11,29,51,.06);'
    st=f'<span style="margin-left:auto">{status}</span>' if status else ''
    r=''.join(f'<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 12px;border-top:1px solid #EEF2F7;font-size:12px"><span>{a}</span><span class="m" style="color:#4A5A6E">{b}</span></div>' for a,b in rows)
    return (f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;background:#fff;border:1px solid #C9D2DE;border-radius:10px;{ring}overflow:hidden">'
            f'<div style="display:flex;align-items:center;gap:8px;padding:9px 12px"><span style="color:{c}">{I(icn,15)}</span><span class="ml" style="color:{c}">{kind}</span>{st}</div>'
            f'<div style="padding:0 12px 8px;font-weight:500;font-size:13px">{title}</div>{r}</div>')
EDGES='''<svg width="100%" height="100%" style="position:absolute;inset:0" aria-hidden="true" fill="none" stroke-width="1.5">
<path d="M244 96 C 270 96, 270 66, 296 66" stroke="#C9D2DE"></path><path d="M244 96 C 270 96, 270 276, 296 276" stroke="#C9D2DE"></path><path d="M244 96 C 270 96, 270 456, 296 456" stroke="#C9D2DE"></path>
<path d="M244 130 C 400 130, 420 96, 536 96" stroke="#533AFD" stroke-dasharray="4 3"></path><path d="M244 130 C 380 150, 420 290, 536 290" stroke="#C9D2DE"></path><path d="M244 164 C 380 200, 420 300, 536 300" stroke="#C9D2DE"></path>
<path d="M516 490 C 526 490, 526 470, 536 470" stroke="#C9D2DE"></path><path d="M244 130 C 300 300, 300 640, 296 640" stroke="#C9D2DE"></path></svg>'''
def graph(sel='rule', err=False):
    n=[node(24,40,220,'Modulo','Struttura',[('Larghezza','2.000–7.000 mm'),('Profondità','2.000–5.000 mm'),('Altezza','2.200–3.000 mm'),('Colore RAL','3 opzioni')],sel=='attr',chip('ne','base')),
       node(296,30,220,'Modulo','Copertura lamelle',[('Comando','motore · manuale'),('Sensore pioggia','sì · no')]),
       node(296,240,220,'Modulo','Illuminazione LED',[('Strisce LED','0–4'),('Dimmer','sì · no')],status=chip('ne','opzionale')),
       node(296,420,220,'Modulo','Chiusure laterali',[('Tipo','vetrata · ZIP · nessuna'),('Lati','0–3')],status=chip('ne','opzionale')),
       node(536,40,250,'Regola · R-07','Se Larghezza &gt; 4.500 mm, richiede Montante centrale',[('Priorità','P2'),('Usata in','3 test')],sel=='rule',chip('ok','valida','Tick02'),'rule'),
       node(536,250,250,'Vincolo · C-03 · hard','Larghezza × Profondità ≤ 30 m²',[('Stato','sempre rispettato')],False,chip('er','2 errori','AlertCircle') if err else chip('ok','valido','Tick02'),'con'),
       node(536,420,250,'Vincolo · C-05 · soft','ZIP su più di 2 lati sconsigliate con vento forte',[('Effetto','avviso al venditore')],False,chip('wa','1 avviso','Alert02'),'con'),
       node(296,580,220,'Formula · F-02','Superficie coperta',[('Espressione','L × P ÷ 10⁶'),('Tipo','decimale · m²')],sel=='fx',None,'fx')]
    return ''.join(n)
def palette():
    items=[('Package','Modulo'),('TextIcon' if False else 'Ruler','Attributo'),('FlowConnection','Regola'),('SquareLock01','Vincolo'),('FunctionSquare','Formula'),('Tag01','Voce di prezzo')]
    a=''.join(f'<div class="c" style="display:flex;align-items:center;gap:10px;padding:6px 10px;font-size:13px;cursor:grab">{I(i,16)}{t}<span style="margin-left:auto;color:#8A97A8">{I("DragDropVertical",14)}</span></div>' for i,t in items)
    tree=''.join(f'<div style="display:flex;align-items:center;gap:6px;padding:3px 8px;border-radius:6px;font-size:13px;{"background:#E8E9FF;color:#4330E0;" if on else ""}padding-left:{8+lvl*16}px">{I(ic,14)}{t}</div>' for lvl,ic,t,on in [
        (0,'Package','Struttura',False),(1,'Ruler','Larghezza',False),(1,'Ruler','Profondità',False),(1,'Ruler','Altezza',False),(1,'Ruler','Colore RAL',False),(0,'Package','Copertura lamelle',False),(0,'Package','Illuminazione LED',False),(0,'Package','Chiusure laterali',False),(0,'FlowConnection','Regole · 17',True),(0,'SquareLock01','Vincoli · 9',False),(0,'FunctionSquare','Formule · 5',False)])
    return f'<aside aria-label="Elementi" style="width:230px;flex-shrink:0;border-right:1px solid #E3E8EF;padding:16px 14px;display:flex;flex-direction:column;gap:10px;overflow:hidden;box-sizing:border-box"><div class="ml">Trascina per aggiungere</div>{a}<div class="ml" style="margin-top:10px">Struttura del modello</div>{tree}</aside>'

def panel_rule():
    return (f'<div class="ml">Regola · R-07</div>{field("Nome","Montante centrale per luci grandi")}'
            f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">{select("Priorità","P2 · media")}{select("Tipo","Richiede")}</div>'
            f'<div><span class="lb">Condizione</span><div class="c m" style="padding:10px 12px;font-size:12px;background:#F8FAFD">larghezza &gt; 4500 mm</div><a href="#" style="font-size:13px;display:inline-block;margin-top:6px">Modifica la condizione</a></div>'
            f'<div><span class="lb">Azione</span><div class="c" style="padding:10px 12px;font-size:13px">Richiede <b style="font-weight:500">Montante centrale</b> nel modulo Struttura</div></div>'
            + kv('Stato',chip('ok','Valida','Tick02'),False)+kv('Usata nei test','T-012 · T-019 · T-033')+kv('Origine',chip('ai','proposta da eve, accettata da Luca','SparklesIcon'),False)
            + f'<div style="display:flex;gap:8px;margin-top:auto">{btn("Duplica","","Copy01")}{btn("Elimina","bd","Delete02")}</div>')
def panel_attr():
    opts=''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #EEF2F7;font-size:13px">{I("DragDropVertical",14,color="#8A97A8")}<span style="width:14px;height:14px;border-radius:4px;background:{c};border:1px solid #C9D2DE"></span><span class="m" style="width:72px">{k}</span><span style="flex:1">{n}</span><span class="m" style="color:#4A5A6E">{p}</span></div>' for c,k,n,p in [('#F4F4F0','RAL 9010','Bianco puro','+0,00 €'),('#383E42','RAL 7016','Grigio antracite','+0,00 €'),('#A5A8A6','RAL 9006','Alluminio brillante','+4 %')])
    return (f'<div class="ml">Attributo · Struttura</div>{field("Nome","Colore RAL")}{field("Codice","colore_ral",mono=True,hint="Usato da regole, formule, API e SDK.")}'
            f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">{select("Tipo","Scelta singola")}{select("Valore predefinito","RAL 7016")}</div>'
            f'<div><span class="lb">Opzioni</span>{opts}<a href="#" style="font-size:13px;display:inline-flex;gap:6px;margin-top:8px">{I("Add01",14)}Aggiungi opzione</a></div>'
            + toggle('Obbligatorio',True,'Il preventivo non parte senza un valore.') + toggle('Visibile nel widget',True))
def panel_cond():
    row=lambda a,b,c: f'<div style="display:grid;grid-template-columns:1.2fr 1fr 1fr 32px;gap:6px;align-items:center"><div class="in">{a}</div><div class="in">{b}</div><div class="in m">{c}</div><button class="b bg bi" aria-label="Rimuovi">{I("Cancel01",14)}</button></div>'
    return (f'<div class="ml">Condizione · R-07</div><div style="display:flex;align-items:center;gap:8px;font-size:13px">Quando sono vere <div class="seg"><span class="on">tutte</span><span>almeno una</span></div></div>'
            + row('Larghezza','maggiore di','4.500 mm') + row('Sensore pioggia','è','sì')
            + f'<div style="display:flex;gap:12px">{btn("Condizione","bg","Add01")}{btn("Gruppo","bg","Add01")}</div>'
            + f'<div style="font-size:13px;font-weight:500">Allora</div><div style="display:grid;grid-template-columns:1fr 1.4fr;gap:6px"><div class="in">richiede</div><div class="in">Montante centrale</div></div>'
            + f'<div><span class="lb">Espressione</span><div class="c m" style="padding:10px 12px;font-size:12px;background:#0B1D33;color:#EDF2F8;line-height:1.7">when all(<br>&nbsp;&nbsp;larghezza &gt; 4500,<br>&nbsp;&nbsp;sensore_pioggia = true)<br>then require(montante_centrale)</div></div>'
            + alert('ok','Espressione valida','Tipi coerenti. Nessun conflitto con le altre 16 regole.'))
def panel_fx():
    code='<div class="c m" style="background:#0B1D33;color:#EDF2F8;font-size:12px;line-height:1.8;padding:10px 0;display:flex"><div style="color:#5B6B7F;padding:0 10px;text-align:right">1<br>2<br>3</div><div><span style="color:#9AA8BA">// superficie in m²</span><br>superficie = larghezza * profondita<br>&nbsp;&nbsp;/ <span style="color:#FFB86B">1_000_000</span></div></div>'
    return (f'<div class="ml">Formula · F-02</div>{field("Nome","Superficie coperta")}<div><span class="lb">Espressione</span>{code}</div>'
            + alert('wa','Arrotondamento non dichiarato','Il risultato è un decimale: indica come arrotondarlo prima di usarlo nei prezzi.','<a href="#" style="font-size:13px;color:#8F5200;white-space:nowrap">Correggi</a>')
            + kv('Tipo del risultato','decimale · m²') + f'<div><span class="lb">Prova con valori</span><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{field("Larghezza","4.000 mm",mono=True)}{field("Profondità","3.500 mm",mono=True)}</div></div>'
            + kv('Risultato','<b style="font-weight:500">14,00 m²</b>'))
PANELS={'rule':panel_rule,'attr':panel_attr,'cond':panel_cond,'fx':panel_fx}
def editor(sel='rule', err=False, title='D3', overlay_html=''):
    sel_node = {'rule':'rule','cond':'rule','attr':'attr','fx':'fx'}[sel]
    tool=(f'<div style="height:56px;flex-shrink:0;display:flex;align-items:center;gap:10px;padding:0 16px;border-bottom:1px solid #E3E8EF">'
          f'{chip("wa","Bozza #14")}<span style="font-size:13px;color:#5B6B7F">3 modifiche · salvata 10 s fa</span><span style="flex:1"></span>'
          f'<div class="seg"><span class="on">Grafo</span><span>Elenco</span></div><span style="width:1px;height:20px;background:#E3E8EF"></span>'
          f'<button class="b bg bi" aria-label="Annulla">{I("Undo02",16)}</button><button class="b bg bi" aria-label="Ripeti">{I("Redo02",16)}</button>'
          f'{btn("Valida","","CheckmarkCircle02")}{btn("Simula","","Play")}{btn("Invia in revisione","bp","Sent")}</div>')
    canvas=(f'<div style="flex:1;min-width:0;position:relative;background-color:#F8FAFD;background-image:radial-gradient(#D5DCE6 1px, transparent 1px);background-size:16px 16px;overflow:hidden">{EDGES}{graph(sel_node,err)}'
            f'<div class="c" style="position:absolute;left:16px;bottom:16px;display:flex;align-items:center;gap:2px;padding:3px">'
            f'<button class="b bg bi" aria-label="Riduci">{I("ZoomOut",16)}</button><span class="m" style="font-size:12px;width:44px;text-align:center">100%</span><button class="b bg bi" aria-label="Ingrandisci">{I("ZoomIn",16)}</button><button class="b bg bi" aria-label="Adatta">{I("Maximize01",16)}</button></div>'
            f'<div class="c" style="position:absolute;right:16px;bottom:16px;width:150px;height:96px;background:#fff;padding:8px;box-sizing:border-box"><div style="position:relative;width:100%;height:100%"><div class="sk" style="position:absolute;left:0;top:6px;width:30px;height:30px"></div><div class="sk" style="position:absolute;left:40px;top:2px;width:30px;height:16px"></div><div class="sk" style="position:absolute;left:40px;top:30px;width:30px;height:16px"></div><div class="sk" style="position:absolute;left:40px;top:54px;width:30px;height:16px"></div><div style="position:absolute;left:80px;top:2px;width:42px;height:18px;border-radius:4px;background:#B9B9F9"></div><div class="sk" style="position:absolute;left:80px;top:34px;width:42px;height:16px"></div><div style="position:absolute;inset:0;border:1.5px solid #533AFD;border-radius:4px"></div></div></div></div>')
    side=f'<aside aria-label="Proprietà" style="width:380px;flex-shrink:0;border-left:1px solid #E3E8EF;padding:20px;display:flex;flex-direction:column;gap:14px;overflow:hidden;box-sizing:border-box">{PANELS[sel]()}</aside>'
    status=(f'<div class="m" style="height:34px;flex-shrink:0;border-top:1px solid #E3E8EF;display:flex;align-items:center;gap:18px;padding:0 16px;font-size:12px;color:#4A5A6E">'
            + (f'<span style="color:#B81F33">{I("AlertCircle",13)} 2 errori</span>' if err else f'<span style="color:#1A7F4B">● 0 errori</span>')
            + '<span style="color:#8F5200">● 1 avviso</span><span>17 regole · 9 vincoli · 5 formule</span><span style="flex:1"></span><span>motore 14 ms p95</span><span>v4 → bozza #14</span></div>')
    body=f'<div style="flex:1;min-height:0;display:flex;flex-direction:column;position:relative">{tool}<div style="flex:1;min-height:0;display:flex">{palette()}{canvas}{side}</div>{status}{overlay_html}</div>'
    return page('Editor visuale',shell(body,'Prodotti',['Prodotti','PB-300','Editor'],side='',pad='0',gap=0),1440,900)
def d3_err():
    ov=('<div style="position:absolute;left:246px;right:396px;top:68px">'+alert('er','2 errori impediscono l’invio in revisione','C-03: con Larghezza 7.000 e Profondità 5.000 la superficie (35 m²) supera il limite di 30 m². Riduci i massimi o cambia il vincolo.',btn('Mostrami','', 'View'))+'</div>')
    return editor('rule',True,overlay_html=ov)
def d3_E():
    body=(f'<div style="flex:1;display:flex;position:relative">{palette()}<div style="flex:1;background-color:#F8FAFD;background-image:radial-gradient(#D5DCE6 1px, transparent 1px);background-size:16px 16px;display:flex">'
          + empty('FlowConnection','Il modello è vuoto','Trascina un Modulo dalla colonna a sinistra, oppure chiedi a eve di proporre la struttura partendo da un listino o da una scheda tecnica.',btn('Carica un listino','', 'Upload04')+btn('Chiedi a eve','bp','SparklesIcon')) + '</div></div>')
    return page('Editor vuoto',shell(body,'Prodotti',['Prodotti','PA-200','Editor'],side='',pad='0',gap=0),1440,900)
def d3_L():
    body=('<div style="flex:1;display:flex;flex-direction:column"><div style="height:56px;border-bottom:1px solid #E3E8EF;display:flex;align-items:center;gap:10px;padding:0 16px">'+sk('90px',22,9999)+sk('180px',12)+'<span style="flex:1"></span>'+sk('120px',32)+sk('120px',32)+sk('160px',32)+'</div>'
          '<div style="flex:1;display:flex"><div style="width:230px;border-right:1px solid #E3E8EF;padding:16px;display:flex;flex-direction:column;gap:10px">'+''.join(sk('100%',34) for _ in range(6))+'</div>'
          '<div style="flex:1;position:relative;background:#F8FAFD">'+''.join(f'<div class="sk" style="position:absolute;left:{x}px;top:{y}px;width:220px;height:{h}px;border-radius:10px"></div>' for x,y,h in [(24,40,170),(296,30,100),(296,240,100),(296,420,100),(536,40,120),(536,250,90)])+'<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:10px;color:#4A5A6E" class="c"><div style="padding:10px 14px;display:flex;gap:10px;align-items:center">'+I("Loading03",16)+'Carico il modello e lo valido…</div></div></div>'
          '<div style="width:380px;border-left:1px solid #E3E8EF;padding:20px">'+sk_form(5)+'</div></div></div>')
    return page('Editor in caricamento',shell(body,'Prodotti',['Prodotti','PB-300','Editor'],side='',pad='0',gap=0),1440,900)
def d3p(panel=None):
    cards=''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px;{"border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF;" if i==0 else ""}"><div style="display:flex;gap:8px;align-items:center"><span class="ml" style="color:#533AFD">{k}</span><span style="margin-left:auto">{s}</span></div><div style="font-weight:500;font-size:14px">{t}</div><div style="font-size:12px;color:#5B6B7F">{d}</div></div>' for i,(k,t,d,s) in enumerate([
        ('R-07','Se Larghezza &gt; 4.500 mm, richiede Montante centrale','Priorità P2 · 3 test',chip('ok','valida')),
        ('R-03','Sensore pioggia solo con comando a motore','Priorità P1 · 2 test',chip('ok','valida')),
        ('R-11','Dimmer solo con almeno 1 striscia LED','Priorità P3 · 1 test',chip('ok','valida')),
        ('R-14','ZIP richiede profondità ≥ 2.500 mm','Priorità P2 · 0 test',chip('wa','senza test'))]))
    m=(f'<div style="display:flex;gap:6px">{chip("wa","Bozza #14")}{chip("ok","0 errori")}{chip("wa","1 avviso")}</div>'
       '<div class="seg"><span>Moduli</span><span class="on">Regole 17</span><span>Vincoli 9</span><span>Formule</span></div>'
       + alert('in','Il grafo si modifica da computer','Dal telefono puoi rivedere e correggere ogni elemento.') + cards)
    bottom=pbar(('', I('Add01',16)+'Aggiungi'),('bp',I('Sent',16)+'Invia in revisione'))
    inner=phone_shell(m,'Editor · PB-300',sub='Bozza #14 · 3 modifiche',back=True,bottom=bottom)
    if panel:
        titles={'rule':'Regola R-07','attr':'Colore RAL','cond':'Condizione R-07','fx':'Formula F-02'}
        inner=inner[:-6]+bottom_sheet(titles[panel],PANELS[panel](),btn('Annulla','','',"style='flex:1;height:46px'")+btn('Salva nella bozza','bp','',"style='flex:1;height:46px'"))+'</div>'
    return page('Editor telefono',inner,390,844)

# ---------- D8 pricing ----------
def d8(rel='R1'):
    rows=[('Struttura · base','al m²','sempre','185,00 €/m²'),('Montante centrale','fisso','richiesto da R-07','240,00 €'),('Striscia LED','per unità','Strisce LED ≥ 1','95,00 €'),('Dimmer','fisso','Dimmer = sì','70,00 €'),('Sensore pioggia','fisso','Sensore = sì','160,00 €'),('Colore RAL 9006','percentuale','Colore = RAL 9006','+4 % struttura'),('Chiusura ZIP','per lato','Tipo = ZIP','680,00 €'),('Vetrata scorrevole','al m lineare','Tipo = vetrata','420,00 €/m')]
    t=table(['Voce','Tipo','Si applica se','Valore',''],[(f'<b style="font-weight:500">{a}</b>',chip('ne',b),f'<span class="m" style="font-size:12px">{c}</span>',f'<span class="m">{d}</span>',f'<button class="b bg bi" aria-label="Modifica">{I("Edit02",15)}</button>') for a,b,c,d in rows],right=(3,))
    br=''.join(f'<div style="display:flex;justify-content:space-between;font-size:13px;padding:7px 0;border-bottom:1px solid #EEF2F7"><span>{a}<div class="m" style="font-size:11px;color:#5B6B7F">{b}</div></span><span class="m">{c}</span></div>' for a,b,c in [('Struttura','4,00 × 3,50 = 14,00 m² × 185,00','2.590,00'),('Strisce LED','2 × 95,00','190,00'),('Colore RAL 9006','+4 % di 2.590,00','103,60'),('Sensore pioggia','fisso','160,00')])
    sim=card('Prova il listino',f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{field("Larghezza","4.000 mm",mono=True)}{field("Profondità","3.500 mm",mono=True)}</div><div style="font-size:12px;color:#5B6B7F">LED 2 · RAL 9006 · sensore pioggia</div>{br}<div style="display:flex;justify-content:space-between;align-items:baseline;padding-top:6px"><span style="font-weight:500">Totale, IVA esclusa</span><span class="m" style="font-size:22px;font-weight:500">3.043,60 €</span></div><div class="m" style="font-size:11px;color:#5B6B7F">arrotondamento al centesimo · metà per eccesso</div>',extra='width:380px;flex-shrink:0')
    main=(phead(P,'',btn('Importa da Excel','','Upload04')+btn('Nuova voce','bp','Add01'),eyebrow='PB-300')+prod_tabs('Prezzi',rel)
          + f'<div style="display:flex;gap:10px;align-items:center"><div class="in" style="width:260px"><span style="flex:1">Listino base 2027 · EUR</span>{I("ArrowDown01",15)}</div>{chip("ne","IVA esclusa")}{chip("ne","valido dal 1 gen 2027")}<span style="flex:1"></span><a href="#" style="font-size:13px">Gestisci listini</a></div>'
          + f'<div style="display:flex;gap:20px;align-items:flex-start;min-height:0"><div style="flex:1;min-width:0">{t}</div>{sim}</div>')
    return S(main,['Prodotti','PB-300','Prezzi'],rel=rel)
def d8p():
    rows=''.join(f'<div style="display:flex;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid #EEF2F7"><div><div style="font-weight:500;font-size:14px">{a}</div><div style="font-size:12px;color:#5B6B7F">{b}</div></div><span class="m">{c}</span></div>' for a,b,c in [('Struttura · base','al m² · sempre','185,00 €/m²'),('Montante centrale','fisso · R-07','240,00 €'),('Striscia LED','per unità','95,00 €'),('Sensore pioggia','fisso','160,00 €'),('Colore RAL 9006','percentuale','+4 %'),('Chiusura ZIP','per lato','680,00 €')])
    m=f'<div class="in" style="height:44px"><span style="flex:1">Listino base 2027 · EUR</span>{I("ArrowDown01",15)}</div><div>{rows}</div>'
    return PS(m,'Prezzi · PB-300',back=True,bottom=pbar(('',I('Play',16)+'Prova'),('bp',I('Add01',16)+'Nuova voce')))
def d8_E():
    main=phead(P,'',btn('Nuova voce','bp','Add01'),eyebrow='PB-300')+prod_tabs('Prezzi')+empty('Tag01','Nessun prezzo per questo prodotto','Aggiungi le voci a mano, importa il tuo listino da Excel o lascia che eve le legga da un PDF.',btn('Importa da Excel','','Upload04')+btn('Leggi un PDF con eve','ba','SparklesIcon')+btn('Nuova voce','bp','Add01'),boxed=True)
    return S(main,['Prodotti','PB-300','Prezzi'])
def d8_Er():
    main=phead(P,'',btn('Nuova voce','bp','Add01'),eyebrow='PB-300')+prod_tabs('Prezzi')+alert('er','Importazione non riuscita: 3 righe da correggere','Riga 14: «€ 1.200,5O» non è un numero. Righe 22 e 23: la voce «Motore Somfy» non corrisponde a nessuna opzione del modello.',btn('Scarica il report','', 'Download04'))+sk_table(5,4)
    return S(main,['Prodotti','PB-300','Prezzi'])
def d8_L(): return S(sk_head(2)+sk('480px',40)+'<div style="display:flex;gap:20px">'+'<div style="flex:1">'+sk_table(8,4)+'</div>'+sk('380px',420,10)+'</div>',['Prodotti','PB-300','Prezzi'])

# ---------- D9 draft ----------
CH=[('ai','Aggiunta','Regola R-07 «Montante centrale per luci grandi»','Se Larghezza &gt; 4.500 mm, richiede Montante centrale','eve · dal listino 2027, pag. 4',chip('ok','valida')),
    ('pr','Modificato','Attributo Larghezza · massimo','6.000 mm → 7.000 mm','Luca · 3 ore fa',chip('wa','1 avviso')),
    ('er','Rimossa','Opzione RAL 1013 «Bianco perla»','Non più a listino dal 2027','Luca · 3 ore fa',chip('ok','valida'))]
def d9():
    items=''.join(f'<div style="display:flex;gap:14px;padding:16px 0;border-bottom:1px solid #EEF2F7"><span class="chip {k}" style="height:24px">{a}</span><div style="flex:1"><div style="font-weight:500">{t}</div><div class="m" style="font-size:12px;color:#4A5A6E;margin-top:2px">{d}</div><div style="font-size:12px;color:#5B6B7F;margin-top:4px">{w}</div></div>{s}<button class="b bg" style="height:30px">Annulla</button></div>' for k,a,t,d,w,s in CH)
    check=card('Prima di inviare',''.join(f'<div style="display:flex;gap:10px;align-items:center;font-size:14px;padding:6px 0">{I(i,18,color=c)}{t}</div>' for i,c,t in [('CheckmarkCircle02','#1A7F4B','Validazione: 0 errori'),('Alert02','#A15C00','1 avviso: C-05 sulle chiusure ZIP'),('CheckmarkCircle02','#1A7F4B','Test: 42 su 42 passati'),('CheckmarkCircle02','#1A7F4B','Nessuna configurazione salvata diventa non valida')])
               + f'<div><label>Note per chi approva</label><div class="in" style="height:86px;align-items:flex-start;padding-top:8px;color:#5B6B7F">Listino 2027: nuove larghezze fino a 7 m…</div></div>'+select('Chi approva','Giulia Neri · owner')+btn('Invia in revisione','bp','Sent','style="width:100%"'),extra='width:400px;flex-shrink:0')
    main=(phead('Bozza #14','Modifiche fatte da te ed eve rispetto alla v4 pubblicata. Finché non viene approvata, i venditori e il widget continuano a usare la v4.',btn('Scarta la bozza','bd','Delete02'),chips=chip('wa','3 modifiche'),eyebrow='PB-300 · basata su v4')
          + f'<div style="display:flex;gap:24px;align-items:flex-start"><div class="c" style="flex:1;padding:4px 20px">{items}</div>{check}</div>')
    return S(main,['Prodotti','PB-300','Bozza #14'])
def d9p():
    items=''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:6px"><span class="chip {k}">{a}</span>{s}</div><div style="font-weight:500">{t}</div><div class="m" style="font-size:12px;color:#4A5A6E">{d}</div><div style="font-size:12px;color:#5B6B7F">{w}</div></div>' for k,a,t,d,w,s in CH)
    return PS(items,'Bozza #14',sub='PB-300 · 3 modifiche',back=True,bottom=pbar(('bp',I('Sent',16)+'Invia in revisione')))
def d9_E():
    main=phead('Bozza','',eyebrow='PB-300 · v4 pubblicata')+empty('Edit02','Nessuna modifica in corso','La v4 è quella in uso. Le modifiche che fai nell’editor, o che accetti da eve, finiscono qui prima di andare in revisione.',btn('Apri editor','bp','FlowConnection'),boxed=True)
    return S(main,['Prodotti','PB-300','Bozza'])

# ---------- D10 review ----------
def d10():
    diff=lambda t,a,b: f'<div class="c" style="overflow:hidden"><div style="padding:10px 16px;border-bottom:1px solid #E3E8EF;font-weight:500;font-size:14px">{t}</div><div style="display:grid;grid-template-columns:1fr 1fr"><div class="m" style="padding:12px 16px;font-size:12px;background:#FDF3F4;color:#8E1626;border-right:1px solid #E3E8EF;line-height:1.7">{a}</div><div class="m" style="padding:12px 16px;font-size:12px;background:#F0FAF4;color:#145F38;line-height:1.7">{b}</div></div></div>'
    d=(diff('Regola R-07 · aggiunta','—','+ when larghezza &gt; 4500<br>+ then require(montante_centrale)')
       + diff('Attributo Larghezza','− max: 6000 mm','+ max: 7000 mm')
       + diff('Opzione RAL 1013','− RAL 1013 · Bianco perla','—'))
    side=(card('Impatto',kv('Configurazioni salvate','128')+kv('Restano valide','125')+kv('Da rivedere',chip('wa','3'),False)+kv('Test','42/42')+kv('Variazione prezzo media','+0,8 %')+'<a href="#" style="font-size:13px">Vedi le 3 configurazioni</a>')
          + card('Richiesta da',person('LD','Luca D.','oggi, 15:20')+'<div style="font-size:13px;color:#253B53;background:#F8FAFD;border-radius:8px;padding:10px 12px">Listino 2027: nuove larghezze fino a 7 m, con montante centrale obbligatorio sopra i 4,5 m.</div>')
          + f'<div style="display:flex;flex-direction:column;gap:8px"><div class="in" style="height:72px;align-items:flex-start;padding-top:8px;color:#5B6B7F">Commento (facoltativo)</div><div style="display:flex;gap:8px">{btn("Richiedi modifiche","","Edit02","style=\'flex:1\'")}{btn("Approva e pubblica v5","bp","Tick02","style=\'flex:1\'")}</div></div>')
    main=(phead('Revisione: bozza #14 → v5','Confronta con la v4 pubblicata. Approvando, la v5 diventa quella usata da venditori, widget, API e SDK.',chips=chip('pr','In attesa della tua approvazione'),eyebrow='PB-300')
          + f'<div style="display:flex;gap:24px;align-items:flex-start;min-height:0"><div style="flex:1;display:flex;flex-direction:column;gap:12px"><div style="display:flex;gap:10px"><div class="seg"><span class="on">Affiancato</span><span>In linea</span></div><span style="flex:1"></span><span class="m" style="font-size:12px;color:#5B6B7F;align-self:center">v4 a91f3c2 → bozza 5e02b7d</span></div>{d}</div><div style="width:380px;flex-shrink:0;display:flex;flex-direction:column;gap:16px">{side}</div></div>')
    return S(main,['Governance','Revisioni','PB-300'],active='Revisioni')
def d10p():
    m=(f'{chip("pr","In attesa della tua approvazione")}'+card('Modifiche',kv('Aggiunte','1')+kv('Modificate','1')+kv('Rimosse','1'),pad=16)
       +card('Impatto',kv('Configurazioni','128')+kv('Da rivedere','3')+kv('Test','42/42'),pad=16)
       +'<div class="c m" style="padding:12px;font-size:12px;background:#F0FAF4;color:#145F38">+ R-07 require(montante_centrale)<br>+ larghezza max 7000</div>')
    return PS(m,'Revisione bozza #14',sub='PB-300 → v5',back=True,bottom=pbar(('', 'Richiedi modifiche'),('bp','Approva')))
def d10_S():
    m=empty('CheckmarkCircle02','v5 pubblicata','Da adesso venditori, widget, API e SDK usano la v5. Le 3 configurazioni da rivedere sono state segnalate ai venditori che le hanno create.',btn('Vedi la v5','')+btn('Torna alle revisioni','bp'))
    return S(m,['Governance','Revisioni','PB-300'],active='Revisioni')

# ---------- D11 versions ----------
def d11(rel='R1', dialog_html=''):
    rows=[(chip('wa','bozza #14'),'<span class="m">5e02b7d</span>','Luca D.','in corso','—',btn('Apri','bg')),
          (chip('ok','v4 · in uso'),'<span class="m">a91f3c2</span>','Giulia N.','12 nov 2026','128',btn('Confronta','bg','GitCompare')),
          (chip('ne','v3 · deprecata'),'<span class="m">77c0d1e</span>','Giulia N.','2 set 2026','41',btn('Confronta','bg','GitCompare')+(btn('Ripristina','bg','Undo02') if rel!='R1' else '')),
          (chip('ne','v2 · deprecata'),'<span class="m">0b9e44a</span>','Luca D.','18 giu 2026','6',btn('Confronta','bg','GitCompare')+(btn('Ripristina','bg','Undo02') if rel!='R1' else '')),
          (chip('ne','v1 · deprecata'),'<span class="m">c31f8a0</span>','Luca D.','3 mag 2026','0',btn('Confronta','bg','GitCompare'))]
    main=(phead(P,'',btn('Confronta due versioni','','GitCompare'),eyebrow='PB-300')+prod_tabs('Versioni',rel,settings=True)
          +'<p style="color:#5B6B7F">Le versioni pubblicate non cambiano mai: sono identificate da un hash e ogni configurazione ricorda la versione con cui è stata fatta.</p>'
          + table(['Versione','Hash','Approvata da','Data','Configurazioni',''],rows,right=(4,)))
    return page('Versioni',shell(main+dialog_html,'Prodotti',['Prodotti','PB-300','Versioni'],rel),1440,900) if not dialog_html else page('Ripristino',f'<div style="position:relative;width:1440px;height:900px">{shell(main,"Prodotti",["Prodotti","PB-300","Versioni"],rel)}{dialog_html}</div>',1440,900)
def d11p():
    it=''.join(f'<div class="c" style="padding:14px;display:flex;justify-content:space-between;align-items:center"><div style="display:flex;flex-direction:column;gap:4px">{a}<span class="m" style="font-size:12px;color:#5B6B7F">{h} · {d}</span></div>{I("ArrowRight01",18)}</div>' for a,h,d in [(chip('wa','bozza #14'),'5e02b7d','in corso'),(chip('ok','v4 · in uso'),'a91f3c2','12 nov'),(chip('ne','v3'),'77c0d1e','2 set'),(chip('ne','v2'),'0b9e44a','18 giu'),(chip('ne','v1'),'c31f8a0','3 mag')])
    return PS(it,'Versioni · PB-300',back=True)

# ---------- R2 ----------
def d12():
    mat=table(['Elemento','PB-300','PB-400','PA-200'],[(f'<b style="font-weight:500">{a}</b>',b,c,d) for a,b,c,d in [
        ('Modulo Struttura',chip('ne','ereditato'),chip('pr','sovrascritto'),chip('pr','sovrascritto')),('Copertura lamelle',chip('ne','ereditato'),chip('ne','ereditato'),chip('ne','ereditato')),
        ('Larghezza max','<span class="m">7.000</span>','<span class="m">9.000</span>','<span class="m">6.000</span>'),('Regola R-07','attiva','attiva',chip('ne','esclusa')),('Listino','Base 2027','Base 2027 +12 %','Base 2027')]])
    main=(phead('Famiglia Pergole','Moduli, regole e prezzi condivisi. Ogni variante eredita dalla famiglia e sovrascrive solo ciò che cambia.',btn('Nuova variante','bp','Add01'),chips=chip('pr','R2'),eyebrow='Famiglia · 3 varianti')
          + f'<div style="display:flex;gap:16px">{stat("Moduli condivisi","4")}{stat("Regole condivise","12")}{stat("Varianti","3")}{stat("Configurazioni","171")}</div>' + mat)
    return S(main,['Catalogo','Famiglie','Pergole'],active='Famiglie',rel='R2')
def d12p(): return PS(card('Varianti',kv('PB-300','v4')+kv('PB-400','v1')+kv('PA-200','bozza'),pad=16)+card('Condivisi',kv('Moduli','4')+kv('Regole','12'),pad=16),'Famiglia Pergole',back=True)
def d13():
    rows=[('CFG-2291','Rossi Serramenti','7.200 × 4.000 mm','Larghezza oltre il nuovo massimo','Porta a 7.000 mm'),('CFG-2310','Studio Verdi','RAL 1013','Opzione rimossa','Passa a RAL 9010'),('CFG-2402','Hotel Lago Blu','ZIP su 3 lati','Nuovo vincolo C-05','Nessuna: va rivista')]
    main=(phead('Migra le configurazioni a v5','128 configurazioni salvate usano la v4. Ecco cosa succede portandole alla v5.',chips=chip('pr','R2'),eyebrow='PB-300')
          + f'<div style="display:flex;gap:16px">{stat("Migrano senza modifiche","119","nessun cambio di prezzo")}{stat("Con correzione automatica","6","prezzo medio +1,2 %")}{stat("Da rivedere a mano","3")}</div>'
          + table(['Configurazione','Cliente','Valore','Motivo','Correzione proposta'],[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',d,e) for a,b,c,d,e in rows])
          + f'<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Esporta report","","Download04")}{btn("Migra 125 configurazioni","bp","ArrowRight01")}</div>')
    return S(main,['Prodotti','PB-300','Migrazione'],rel='R2')
def d13p(): return PS(stat('Senza modifiche','119')+stat('Correzione automatica','6')+stat('Da rivedere','3'),'Migra a v5',back=True,bottom=pbar(('bp','Migra 125')))
def d14():
    dlg=overlay(dialog('Ripristinare la v3 come versione in uso?','<p style="color:#253B53">Creiamo la <b style="font-weight:500">v5</b>, identica alla v3. La v4 resta nello storico. Le nuove configurazioni useranno la v5; quelle esistenti restano sulla loro versione.</p>'+kv('Configurazioni sulla v4','128')+kv('Test della v3','40/40')+alert('wa','La v3 non ha la regola R-07','I preventivi sopra i 4,5 m non richiederanno il montante centrale.'),
                       btn('Annulla')+btn('Ripristina come v5','bp','Undo02'),icon='Undo02'))
    return d11('R2',dlg)
def d15():
    rows=[('Profili in alluminio','materiale','al m lineare','18,40 €'),('Lamelle','materiale','al m²','42,00 €'),('Motore lamelle','acquisto','fisso','210,00 €'),('Lavorazione','manodopera','al m²','26,00 €'),('Imballo','fisso','fisso','35,00 €')]
    main=(phead(P,'',btn('Nuovo costo','bp','Add01'),eyebrow='PB-300')+prod_tabs('Costi','R2',)
          + f'<div style="display:flex;gap:16px">{stat("Margine medio","38,2 %","ultimi 30 preventivi")}{stat("Obiettivo","35 %")}{stat("Soglia di approvazione","25 %","sotto, serve un responsabile")}</div>'
          + table(['Voce di costo','Tipo','Unità','Costo'],[(f'<b style="font-weight:500">{a}</b>',chip('ne',b),c,f'<span class="m">{d}</span>') for a,b,c,d in rows],right=(3,)))
    return S(main,['Prodotti','PB-300','Costi'],rel='R2')
def d16():
    rows=[('PRF-ALU-120','Profilo montante 120×120','ceil(altezza / 1000) × 4','pz','sempre'),('LAM-200-RAL','Lamella 200 mm','ceil(larghezza / 200)','pz','sempre'),('MNT-CTR-01','Montante centrale','1','pz','R-07'),('LED-STR-5M','Striscia LED 5 m','strisce_led','pz','LED ≥ 1'),('ZIP-TEL-01','Telo ZIP','lati_zip','pz','Tipo = ZIP')]
    main=(phead(P,'Ogni configurazione genera la sua distinta base, pronta per la produzione o per l’ERP.',btn('Esporta CSV','','Download04')+btn('Nuova riga','bp','Add01'),eyebrow='PB-300')+prod_tabs('Distinta base','R2')
          + table(['Codice articolo','Descrizione','Quantità','Unità','Condizione'],[(f'<span class="m">{a}</span>',b,f'<span class="m" style="font-size:12px">{c}</span>',d,f'<span class="m" style="font-size:12px">{e}</span>') for a,b,c,d,e in rows]))
    return S(main,['Prodotti','PB-300','Distinta base'],rel='R2')
def d17():
    t1=table(['Modulo','Produzione'],[('Struttura','<span class="m">8 gg</span>'),('Copertura lamelle','<span class="m">5 gg</span>'),('Illuminazione LED','<span class="m">2 gg</span>'),('Chiusure ZIP','<span class="m">10 gg</span>')],right=(1,))
    t2=table(['Zona','Costo','Tempi'],[('Nord','<span class="m">120,00 €</span>','<span class="m">2–3 gg</span>'),('Centro','<span class="m">150,00 €</span>','<span class="m">3–4 gg</span>'),('Sud e isole','<span class="m">220,00 €</span>','<span class="m">5–7 gg</span>')],right=(1,2))
    main=(phead(P,'',btn('Salva','bp'),eyebrow='PB-300')+prod_tabs('Logistica','R2')
          + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">{card("Tempi di produzione",t1)}{card("Trasporto per zona",t2)}</div>'
          + alert('in','Stima per una configurazione tipo','PB-300 4 × 3,5 m con ZIP, consegna a Milano: produzione 10 gg + trasporto 2–3 gg → <b class="m" style="font-weight:500">3 settimane circa</b>.'))
    return S(main,['Prodotti','PB-300','Logistica'],rel='R2')
def simple_phone(title, cards): return lambda: PS(''.join(card(t,c,pad=16) for t,c in cards),title,back=True)

SCREENS=[
 dict(id='D1',name='Prodotti',rel='R1',uses=['data-table','page-header','segmented-control','input-group','badge','button','empty','skeleton','alert'],desktop=d1,phone=d1p,
      states={'L':('Caricamento',d1_L,'d'),'E':('Vuoto',d1_E,'d'),'Er':('Errore',d1_Er,'d'),'Lp':('Caricamento · telefono',d1p_L,'phone')}),
 dict(id='D2',name='Panoramica prodotto',rel='R1',uses=['page-header','tabs','card','stat','timeline','badge','button'],desktop=d2,phone=d2p,states={'L':('Caricamento',d2_L,'d'),'r2':('Con schede R2',lambda: d2('R2'),'d')}),
 dict(id='D3',name='Editor visuale',rel='R1',uses=['React Flow','toolbar','segmented-control','tree','sortable','field','switch','badge','kbd','sheet (telefono)'],desktop=lambda: editor('rule'),phone=d3p,
      states={'L':('Caricamento',d3_L,'d'),'E':('Vuoto',d3_E,'d'),'Er':('Errore di validazione',d3_err,'d')}),
 dict(id='D4',name='Pannello proprietà del nodo',rel='R1',uses=['field','native-select','badge','agent-attribution'],desktop=lambda: editor('rule'),phone=lambda: d3p('rule')),
 dict(id='D5',name='Attributo e opzioni',rel='R1',uses=['field','sortable','color-picker','switch'],desktop=lambda: editor('attr'),phone=lambda: d3p('attr')),
 dict(id='D6',name='Costruttore di condizioni',rel='R1',uses=['segmented-control','combobox','number-input','code-block','alert'],desktop=lambda: editor('cond'),phone=lambda: d3p('cond')),
 dict(id='D7',name='Editor di formule',rel='R1',uses=['code-editor','alert','number-input'],desktop=lambda: editor('fx'),phone=lambda: d3p('fx')),
 dict(id='D8',name='Listino prezzi',rel='R1',uses=['data-table','card','field','badge','empty','alert'],desktop=d8,phone=d8p,states={'L':('Caricamento',d8_L,'d'),'E':('Vuoto',d8_E,'d'),'Er':('Errore di importazione',d8_Er,'d')}),
 dict(id='D9',name='Modifiche della bozza',rel='R1',uses=['item','badge','textarea','native-select','button','empty'],desktop=d9,phone=d9p,states={'E':('Vuoto',d9_E,'d')}),
 dict(id='D10',name='Revisione e approvazione',rel='R1',uses=['code-diff','agent-approval','card','textarea','button'],desktop=d10,phone=d10p,states={'S':('Pubblicata',d10_S,'d')}),
 dict(id='D11',name='Storico versioni',rel='R1',uses=['data-table','badge','button'],desktop=d11,phone=d11p),
 dict(id='D12',name='Famiglie e varianti',rel='R2',uses=['data-table','stat','badge'],desktop=d12,phone=d12p),
 dict(id='D13',name='Migrazione delle configurazioni',rel='R2',uses=['stat','data-table','button'],desktop=d13,phone=d13p),
 dict(id='D14',name='Ripristino di una versione',rel='R2',uses=['alert-dialog','alert'],desktop=d14),
 dict(id='D15',name='Costi e margini',rel='R2',uses=['stat','data-table'],desktop=d15,phone=simple_phone('Costi · PB-300',[('Margine',kv('Medio','38,2 %')+kv('Obiettivo','35 %')+kv('Soglia','25 %'))])),
 dict(id='D16',name='Distinta base',rel='R2',uses=['data-table','button'],desktop=d16,phone=simple_phone('Distinta base',[('Righe',kv('PRF-ALU-120','4 pz')+kv('LAM-200-RAL','20 pz')+kv('MNT-CTR-01','1 pz'))])),
 dict(id='D17',name='Tempi e logistica',rel='R2',uses=['card','data-table','alert'],desktop=d17,phone=simple_phone('Logistica',[('Produzione',kv('Struttura','8 gg')+kv('ZIP','10 gg')),('Trasporto',kv('Nord','120,00 €')+kv('Sud e isole','220,00 €'))])),
]

# ---------- generic features (agnostic core) ----------
def d18():
    rows=[('Colori RAL','colori_ral','codice · nome · supplemento %','213','ieri',chip('ne','pacchetto Tende')),('Profili alluminio','profili','codice · sezione mm · kg/m · costo €/m','48','3 gg fa',chip('ne','mia')),('Zone di consegna','zone_consegna','CAP da · CAP a · zona','96','1 mese fa',chip('ne','mia')),('Tessuti','tessuti','codice · collezione · gruppo prezzo','310','2 mesi fa',chip('ne','pacchetto Tende'))]
    t=table(['Tabella','Nome nel modello','Colonne','Righe','Aggiornata','Origine'],[(f'<b style="font-weight:500">{a}</b>',f'<span class="m">{b}</span>',f'<span style="font-size:12px;color:#4A5A6E">{c}</span>',f'<span class="m">{d}</span>',e,f) for a,b,c,d,e,f in rows],right=(3,))
    main=phead('Tabelle dati','Dati di riferimento che regole, formule e prezzi leggono: colori, profili, materiali, zone. Si importano da Excel e sono versionate con il modello.',btn('Importa da Excel','','Upload04')+btn('Nuova tabella','bp','Add01'))+t
    return S(main,['Catalogo','Tabelle dati'],active='Tabelle dati')
def d18_E(): return S(phead('Tabelle dati','Dati di riferimento per regole, formule e prezzi.')+empty('Database01','Nessuna tabella dati','Importa un foglio Excel con colori, profili o materiali: ogni colonna diventa un campo che puoi usare nelle regole.',btn('Nuova tabella','','Add01')+btn('Importa da Excel','bp','Upload04'),boxed=True),['Catalogo','Tabelle dati'],active='Tabelle dati')
def d19():
    cols=''.join(f'<div style="display:grid;grid-template-columns:1fr 24px 1fr 140px;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #EEF2F7"><span class="m" style="font-size:13px">{a}</span>{I("ArrowRight01",14)}<div class="in" style="height:32px"><span class="m" style="flex:1">{b}</span>{I("ArrowDown01",14)}</div>{c}</div>' for a,b,c in [('Codice','codice',chip('ne','testo · chiave')),('Descrizione','nome',chip('ne','testo')),('Sezione (mm)','sezione_mm',chip('ne','intero · mm')),('Peso kg/m','peso_kg_m',chip('ne','decimale')),('Costo €/m','costo_eur_m',chip('wa','2 righe non numeriche'))])
    prev=table(['codice','nome','sezione_mm','peso_kg_m','costo_eur_m'],[('<span class="m">PRF-120</span>','Montante 120×120','<span class="m">120</span>','<span class="m">4,82</span>','<span class="m">18,40</span>'),('<span class="m">PRF-150</span>','Montante 150×150','<span class="m">150</span>','<span class="m">6,10</span>','<span class="m">23,90</span>'),('<span class="m">PRF-TR</span>','Trave perimetrale','<span class="m">200</span>','<span class="m">7,35</span>','<span class="m" style="color:#B81F33">n.d.</span>')])
    main=(phead('Importa «profili_2027.xlsx»','Collega le colonne del foglio ai campi della tabella. Niente viene salvato finché non confermi.',chips=chip('ne','foglio «Profili» · 48 righe'))
          +f'<div style="display:grid;grid-template-columns:1fr 1.2fr;gap:24px"><div class="c" style="padding:16px 20px"><div class="ml" style="margin-bottom:6px">Colonne</div>{cols}</div><div style="display:flex;flex-direction:column;gap:12px">{alert("wa","2 righe da correggere","Riga 31 e 44: il costo non è un numero. Puoi saltarle o correggerle nel foglio.")}{prev}</div></div>'
          +f'<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Annulla")}{btn("Salta 2 righe e importa 46","bp","Upload04")}</div>')
    return S(main,['Catalogo','Tabelle dati','Importa'],active='Tabelle dati')
def drawing(w=560,h=360,dark=False,caption='PIANTA · scala 1:50 · PB-300 · CFG-2412'):
    st='#0B1D33'
    return (f'<svg width="{w}" height="{h}" viewBox="0 0 560 360" role="img" aria-label="Disegno tecnico in pianta e prospetto" style="background:#fff">'
            '<g fill="none" stroke="#0B1D33" stroke-width="1.5"><rect x="60" y="40" width="300" height="200"></rect><rect x="60" y="40" width="14" height="14" fill="#0B1D33"></rect><rect x="346" y="40" width="14" height="14" fill="#0B1D33"></rect><rect x="60" y="226" width="14" height="14" fill="#0B1D33"></rect><rect x="346" y="226" width="14" height="14" fill="#0B1D33"></rect><rect x="203" y="226" width="14" height="14" fill="#533AFD" stroke="#533AFD"></rect>'
            + ''.join(f'<line x1="{74}" y1="{60+i*18}" x2="{346}" y2="{60+i*18}" stroke="#8A97A8" stroke-width="1"></line>' for i in range(10))
            + '</g><g stroke="#533AFD" stroke-width="1" fill="#533AFD" font-family="Geist Mono, monospace" font-size="11"><line x1="60" y1="270" x2="360" y2="270"></line><line x1="60" y1="264" x2="60" y2="276"></line><line x1="360" y1="264" x2="360" y2="276"></line><text x="180" y="290" stroke="none">4.000 mm</text>'
            '<line x1="390" y1="40" x2="390" y2="240"></line><line x1="384" y1="40" x2="396" y2="40"></line><line x1="384" y1="240" x2="396" y2="240"></line><text x="400" y="145" stroke="none">3.500 mm</text>'
            '<text x="190" y="222" stroke="none" font-size="10">montante centrale · R-07</text></g>'
            f'<g font-family="Geist Mono, monospace" font-size="10" fill="#4A5A6E"><text x="60" y="330">{caption}</text><text x="420" y="330">lamelle 10 × 200 mm</text></g></svg>')
def d20():
    schema='<div class="c m" style="background:#0B1D33;color:#EDF2F8;font-size:12px;line-height:1.75;padding:12px 14px">view "pianta" scale 1:50 {<br>&nbsp;&nbsp;rect larghezza × profondita<br>&nbsp;&nbsp;repeat montante at corners<br>&nbsp;&nbsp;if montante_centrale: place at mid(bottom)<br>&nbsp;&nbsp;repeat lamella every 200 mm<br>&nbsp;&nbsp;dimension larghezza, profondita<br>}</div>'
    main=(phead(P,'',btn('Anteprima PDF','','View')+btn('Salva','bp'),eyebrow='PB-300')+prod_tabs('Disegno')
          +f'<div style="display:flex;gap:24px;align-items:flex-start"><div style="width:420px;display:flex;flex-direction:column;gap:12px"><span class="lb">Schema del disegno</span>{schema}<div class="hint">Lo schema è dichiarativo: il motore lo trasforma in un disegno sempre uguale per la stessa configurazione. Vale per finestre, tende o armadi.</div>{select("Configurazione di prova","4.000 × 3.500 · montante centrale")}</div>'
          +f'<div class="c" style="flex:1;padding:16px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;gap:8px"><div class="seg"><span class="on">Pianta</span><span>Prospetto</span></div><span style="flex:1"></span>{chip("ok","generato dal motore · 9 ms","Tick02")}</div>{drawing()}</div></div>')
    return S(main,['Prodotti','PB-300','Disegno'])
SCREENS += [
 dict(id='D18',name='Tabelle dati',rel='R1',uses=['data-table','badge','empty'],desktop=d18,phone=simple_phone('Tabelle dati',[('Tabelle',kv('colori_ral','213 righe')+kv('profili','48 righe')+kv('zone_consegna','96 righe'))]),states={'E':('Vuoto',d18_E,'d')}),
 dict(id='D19',name='Importa una tabella da Excel',rel='R1',uses=['file-input','combobox','data-table','alert'],desktop=d19),
 dict(id='D20',name='Disegno tecnico 2D',rel='R1',uses=['code-editor','segmented-control','badge'],desktop=d20),
]

def d21():
    opts=''.join(f'<div class="c" style="padding:16px;display:flex;gap:14px;align-items:flex-start;{"border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF" if s else ""}"><span style="color:{c}">{I(i,22)}</span><div><b style="font-weight:500">{t}</b><div style="font-size:13px;color:#5B6B7F">{x}</div></div></div>' for i,c,t,x,s in [('Package','#4330E0','Da un template del pacchetto','Il pacchetto del configuratore: Tende e pergole · 8 template.',True),('SparklesIcon','#5A4BC9','Racconta il prodotto a eve','eve legge listini e schede e propone una bozza da rivedere.',False),('Copy01','#253B53','Duplica un prodotto','Parti da PB-300 e cambia solo ciò che serve.',False),('Add01','#253B53','Da zero','Un modello vuoto nell’editor.',False)])
    tpl=''.join(f'<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #EEF2F7;font-size:14px"><span class="cb {"on" if i==0 else ""}" style="border-radius:9999px">{I("Tick02",12) if i==0 else ""}</span>{t}<span class="m" style="margin-left:auto;font-size:12px;color:#5B6B7F">{m}</span></div>' for i,(t,m) in enumerate([('Pergola bioclimatica','6 moduli · 17 regole'),('Tenda a bracci','4 moduli · 9 regole'),('Tenda a caduta','3 moduli · 6 regole')]))
    body=f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:10px">{opts}</div><div style="display:flex;flex-direction:column;gap:12px">{select("Configuratore","Pergole")}{field("Nome","Pergola bioclimatica PB-400")}{field("Codice","PB-400",mono=True)}<span class="lb">Template</span>{tpl}</div></div>'
    return page('Nuovo prodotto',f'<div style="position:relative;width:1440px;height:900px">{shell(phead("Prodotti",""),"Prodotti",["Catalogo","Prodotti"])}{overlay(dialog("Nuovo prodotto",body,btn("Annulla")+btn("Crea la bozza","bp"),w=900))}</div>',1440,900)
SCREENS.insert(1,dict(id='D21',name='Nuovo prodotto',rel='R1',uses=['dialog','radio-group','field'],desktop=d21))

# ---------- D43 configurators: one per product line, each from its Industry Pack ----------
CFGS=[('Pergole','Tende e pergole',[('Pergola bioclimatica PB-300','v4'),('Pergola addossata PA-200','—')],'1 pubblicato su 2','2 ore fa'),
      ('Tende da sole','Tende e pergole',[('Tenda a bracci TB-120','v7'),('Tenda a caduta TC-80','v2')],'2 pubblicati su 2','ieri')]
def cfg_card(n,pk,prods,pub,upd):
    rows=''.join(f'<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #EEF2F7;font-size:14px">{I("Package",16)}<span style="flex:1">{t}</span><span class="m" style="font-size:12px;color:#5B6B7F">{v}</span></div>' for t,v in prods)
    return (f'<div class="c" style="padding:20px;display:flex;flex-direction:column;gap:12px"><div style="display:flex;gap:12px;align-items:center">'
            f'<span style="width:40px;height:40px;border-radius:10px;background:#EEF2F7;display:flex;align-items:center;justify-content:center">{I("DashboardSquare01",20)}</span>'
            f'<div style="flex:1"><div style="font-weight:500;font-size:16px">{n}</div><div style="font-size:13px;color:#5B6B7F">{pub} · aggiornato {upd}</div></div>{chip("ne",pk,"Package")}<button class="b bg bi" aria-label="Altre azioni">{I("MoreHorizontal",16)}</button></div>'
            f'{f"<div>{rows}</div>" if rows else ""}<div style="display:flex;gap:8px">{btn("Apri i prodotti","","ArrowRight01")}{btn("Nuovo prodotto","bg","Add01")}</div></div>')
def d43_main(cfgs=CFGS):
    return (phead('Configuratori','Ogni configuratore raccoglie i prodotti di una linea e parte da un pacchetto di settore. Il venditore e il widget lo aprono con tutti i suoi prodotti.',btn('Archiviati','bg','Archive')+btn('Nuovo configuratore','bp','Add01'))
          +f'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px">{"".join(cfg_card(*c) for c in cfgs)}</div>')
def d43():
    return S(d43_main(),['Catalogo','Configuratori'],'Configuratori')
def d43p_items(cfgs=CFGS):
    return ''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-weight:500">{n}</b><span style="display:flex;gap:4px;align-items:center">{chip("ne",pk.split(" · ")[0])}<button class="b bg bi" aria-label="Altre azioni" style="width:32px;height:32px">{I("MoreHorizontal",16)}</button></span></div><div style="font-size:12px;color:#5B6B7F">{len(prods)} prodotti · {pub}</div></div>' for n,pk,prods,pub,upd in cfgs)
def d43p():
    return PS(d43p_items(),'Configuratori',bottom=pbar(('bp',I('Add01',16)+'Nuovo configuratore')))
def d43_E():
    m=phead('Configuratori','')+empty('DashboardSquare01','Nessun configuratore, per ora','Un configuratore raccoglie i prodotti di una linea, come serramenti o tende. Scegli il pacchetto di settore da cui partire: porta con sé moduli, tabelle e regole tipiche.',btn('Nuovo configuratore','bp','Add01'),boxed=True)
    return S(m,['Catalogo','Configuratori'],'Configuratori')
def d44():
    opts=''.join(f'<div class="c" style="padding:16px;display:flex;gap:14px;align-items:flex-start;{"border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF" if s else ""}"><span style="color:#4330E0">{I(i,22)}</span><div><b style="font-weight:500">{t}</b><div style="font-size:13px;color:#5B6B7F">{x}</div></div></div>' for i,t,x,s in [('Package','Tende e pergole','Pergole, tende a bracci e a caduta · 8 template, con tabelle e regole tipiche.',True),('Package','Serramenti','Finestre, porte e zanzariere · 11 template.',False),('Add01','Nessun pacchetto','Parti da zero: moduli e regole li costruisci tu.',False)])
    body=f'<div style="display:flex;flex-direction:column;gap:14px">{field("Nome","Tende da sole",hint="La linea di prodotti, come la vede il venditore.")}<span class="lb">Pacchetto di settore</span>{opts}</div>'
    return page('Nuovo configuratore',f'<div style="position:relative;width:1440px;height:900px">{shell(phead("Configuratori",""),"Configuratori",["Catalogo","Configuratori"])}{overlay(dialog("Nuovo configuratore",body,btn("Annulla")+btn("Crea il configuratore","bp"),w=560))}</div>',1440,900)
# ---------- D47 archive or delete a configurator (from the card's menu on D43) ----------
CONTENT=[('Package','2 prodotti','1 pubblicato, 1 in bozza'),('File02','133 configurazioni','restano leggibili e riapribili'),('Invoice01','5 preventivi','restano ricostruibili, con la versione da cui sono nati')]
# Behind D47: D43's two lines and «Su misura», still empty, which D47 E deletes.
SU_MISURA=[('Su misura','Nessun pacchetto',[],'0 pubblicati su 0','2 minuti fa')]
def d47_main(): return d43_main(CFGS+SU_MISURA)
def _d47_dialog(title, icon, tone, body, action, phone=False):
    bg,fg = ('#FDE8EA','#B81F33') if tone=='er' else ('#E8E9FF','#533AFD')
    acts = (f'<div style="display:flex;flex-direction:column;gap:8px">{pbtn(action,"bdf")}{pbtn("Annulla")}</div>' if phone
            else f'<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Annulla")}{btn(action,"bdf")}</div>')
    box = (f'<div role="alertdialog" aria-modal="true" aria-label="{title}" class="c" style="box-sizing:border-box;width:{"100%" if phone else "570px"};padding:{20 if phone else 24}px;display:flex;flex-direction:column;gap:{12 if phone else 14}px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)">'
           f'<span style="width:40px;height:40px;border-radius:10px;background:{bg};color:{fg};display:flex;align-items:center;justify-content:center">{I(icon,20)}</span>'
           f'<h2 style="font-size:18px;font-weight:500">{title}</h2>{body}{acts}</div>')
    if phone: return f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;align-items:center;justify-content:center;padding:20px;z-index:5">{box}</div>'
    return overlay(box)
ATEXT='Sparisce dai configuratori e dalla scelta del prodotto, nell\'app e sul sito. Lo ripristini quando vuoi da «Archiviati».'
WARN=alert('wa','Lo usa il widget del sito','Dopo l\'archiviazione il widget non mostra più questi prodotti ai visitatori.')
def d47_body():
    rows=''.join(f'<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #EEF2F7;font-size:14px">{I(i,16)}<span style="flex:1">{t}</span><span style="font-size:12px;color:#5B6B7F">{x}</span></div>' for i,t,x in CONTENT)
    return f'<p style="color:#4A5A6E;font-size:14px">{ATEXT}</p><div><span class="lb">Cosa contiene</span><div style="margin-top:6px">{rows}</div></div>'+WARN
def d47():
    return page('Archivia il configuratore',f'<div style="position:relative;width:1440px;height:900px">{shell(d47_main(),"Configuratori",["Catalogo","Configuratori"])}{_d47_dialog("Archiviare «Pergole»?","Archive","","".join([d47_body()]),"Archivia")}</div>',1440,900)
def d47p():
    pa=_d47_dialog('Archiviare «Pergole»?','Archive','',f'<p style="color:#4A5A6E;font-size:14px">{ATEXT}</p>'+WARN,'Archivia',phone=True)
    return phone_page('Configuratori',d43p_items(CFGS+SU_MISURA),back=False,bottom=pbar(('bp',I('Add01',16)+'Nuovo configuratore')),over=pa)
def d47_E():
    body='<p style="color:#4A5A6E;font-size:14px">Non contiene prodotti: lo elimini del tutto. Non si può annullare.</p>'
    return page('Elimina il configuratore',f'<div style="position:relative;width:1440px;height:900px">{shell(d47_main(),"Configuratori",["Catalogo","Configuratori"])}{_d47_dialog("Eliminare «Su misura»?","Delete02","er",body,"Elimina")}</div>',1440,900)
def d43_Ar():
    cards=''.join(f'<div class="c" style="padding:20px;display:flex;gap:12px;align-items:center"><span style="width:40px;height:40px;border-radius:10px;background:#EEF2F7;display:flex;align-items:center;justify-content:center;color:#5B6B7F">{I("DashboardSquare01",20)}</span><div style="flex:1"><div style="font-weight:500;font-size:16px">{n}</div><div style="font-size:13px;color:#5B6B7F">{x}</div></div>{btn("Ripristina","","ArchiveRestore")}</div>' for n,x in [('Coperture','3 prodotti · archiviato da Sara Conti il 2 dicembre')])
    m=phead('Configuratori archiviati','Non compaiono nella scelta del prodotto né sul sito. Configurazioni e preventivi restano leggibili.',btn('Configuratori','','ArrowLeft01'))+f'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px">{cards}</div>'
    return S(m,['Catalogo','Configuratori','Archiviati'],'Configuratori')
SCREENS.append(dict(id='D43',name='Configuratori',rel='R1',uses=['card','page-header','badge','button','empty'],desktop=d43,phone=d43p,states={'E':('Vuoto',d43_E,'d'),'Ar':('Archiviati',d43_Ar,'d')}))
SCREENS.append(dict(id='D47',name='Archivia o elimina un configuratore',rel='R1',uses=['dialog','alert','item'],desktop=d47,phone=d47p,states={'E':('Senza prodotti: elimina',d47_E,'d')}))
SCREENS.append(dict(id='D44',name='Nuovo configuratore',rel='R1',uses=['dialog','radio-group','field'],desktop=d44))
