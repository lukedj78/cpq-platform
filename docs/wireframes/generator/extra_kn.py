from common import *
from extra_rf import rn, edges, canvas, aside, legend, shift, mini, kvs
from area_f import src
SCREENS=[]
def add(**k): SCREENS.append(k)
def PP(title, main, **k): return phone_page(title, main, **k)
def KS(main, crumbs, over=''):
    inner=shell(main,'Conoscenza',['Conoscenza']+crumbs,'R2')
    if over: inner=f'<div style="position:relative;width:1440px;height:900px">{inner}{over}</div>'
    return page(' / '.join(crumbs),inner,1440,900)
def KF(body, crumbs, tool='', status=''):
    tb=f'<div style="height:56px;flex-shrink:0;display:flex;align-items:center;gap:10px;padding:0 16px;border-bottom:1px solid #E3E8EF">{tool}</div>'
    sb=f'<div class="m" style="height:32px;flex-shrink:0;border-top:1px solid #E3E8EF;display:flex;align-items:center;gap:18px;padding:0 16px;font-size:12px;color:#4A5A6E">{status}</div>' if status else ''
    main=f'<div style="flex:1;min-height:0;display:flex;flex-direction:column">{tb}<div style="flex:1;min-height:0;display:flex">{body}</div>{sb}</div>'
    return page('Conoscenza',shell(main,'Conoscenza',['Conoscenza']+crumbs,'R2',pad='0',gap=0),1440,900)
def ktabs(on): return '<div class="seg">'+''.join(f'<span{" class=\"on\"" if t==on else ""}>{t}</span>' for t in ['Wiki','Grafo','Fonti','Ricerca','Coerenza'])+'</div>'
R2C=chip('pr','R2')
PAGES=[(0,'Prodotti',False),(1,'Pergola PB-300',True),(1,'Pergola addossata PA-200',False),(1,'Tenda a bracci TB-120',False),(0,'Regole commerciali',False),(1,'Sconti e approvazioni',False),(1,'Posa e trasporto',False),(0,'Eccezioni concordate',False),(0,'Glossario',False)]
def wtree(sel='Pergola PB-300'):
    rows=''.join(f'<div style="display:flex;align-items:center;gap:6px;padding:5px 8px;padding-left:{8+l*16}px;border-radius:6px;font-size:13px;{"background:#E8E9FF;color:#4330E0;font-weight:500" if t==sel else ""}">{I("Folder01" if l==0 else "File01",14)}{t}</div>' for l,t,_ in PAGES)
    return aside(f'{psearch("Cerca nella wiki")}<span class="ml">Pagine · 24</span>{rows}<div class="hint" style="margin-top:auto">eve scrive queste pagine da interviste e documenti. Tu le correggi: le sue proposte partono da qui.</div>',250,'left','Pagine')
def fn(n): return f'<sup class="m" style="color:#6A5BD8;font-size:10px">[{n}]</sup>'
WIKI=(f'<h2 style="font-size:24px;font-weight:500;letter-spacing:-0.01em">Pergola PB-300</h2><div style="display:flex;gap:8px;align-items:center;font-size:12px;color:#5B6B7F">{chip("ok","approvata da Luca D.")}aggiornata da eve 2 giorni fa · 4 fonti</div>'
      f'<p style="font-size:15px;line-height:1.7">Pergola bioclimatica autoportante o addossata, con lamelle orientabili in alluminio. Larghezza da 2.000 a 7.000 mm{fn(1)}, profondità da 2.000 a 5.000 mm{fn(1)}.</p>'
      f'<h3 style="font-size:16px;font-weight:500">Montaggio a incasso</h3><p style="font-size:15px;line-height:1.7">Possibile solo fino a 3.000 mm di profondità{fn(2)}. Per Aurora vale anche con muro portante esistente, su verifica del tecnico{fn(3)}.</p>'
      f'<h3 style="font-size:16px;font-weight:500">Luci grandi</h3><p style="font-size:15px;line-height:1.7">Sopra 4.500 mm serve il montante centrale{fn(1)}; il listino 2027 abbassa la soglia a 4.200 mm{fn(4)}.</p>'
      f'<div style="border-top:1px solid #E3E8EF;padding-top:12px;display:flex;flex-direction:column;gap:6px;font-size:12px">'+''.join(f'<div style="display:flex;gap:8px;align-items:center"><span class="m" style="color:#6A5BD8">[{i}]</span>{s}</div>' for i,s in [(1,src('listino_2026.pdf','p. 12')),(2,src('listino_2027.pdf','p. 14')),(3,src('intervista con Luca','12 dic, 14:20')),(4,src('listino_2027.pdf','p. 13'))])+'</div>')
def wright(): return aside('<span class="ml">Collegata a</span>'+plist([('R-07 Montante centrale','Rule · da [1] e [4]',chip('wa','da aggiornare')),('C-12 Incasso e profondità','Constraint · da [2]',''),('Struttura','Module · da [1]','')])+alert('wa','[1] e [4] dicono cose diverse','La soglia del montante è 4.500 nel 2026 e 4.200 nel 2027. eve propone di aggiornare R-07.')+btn('Vedi la proposta','ba')+'<span class="ml">Storico</span>'+kvs(('v7','eve · 2 gg fa'),('v6','Luca D. · 9 dic')),300)
def f16(state=''):
    tool=f'<b style="font-weight:500">Wiki di eve</b>{R2C}<span style="flex:1"></span>{ktabs("Wiki")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{btn("Chiedi a eve di aggiornare","ba","SparklesIcon")}{btn("Modifica","bp","Edit02")}'
    if state=='L': body=aside(sk_form(6),250,'left')+f'<div style="flex:1;padding:28px 40px;display:flex;flex-direction:column;gap:14px">'+sk('320px',28)+''.join(sk('100%',12) for _ in range(8))+'</div>'+aside(sk_form(3),300)
    elif state=='E': body=f'<div style="flex:1;display:flex">'+empty('BookOpen01','La wiki è vuota','eve la scrive mentre legge i tuoi documenti e ti intervista. Ogni frase avrà la sua fonte e potrai correggerla.',btn('Carica documenti','','Upload04')+btn('Inizia l’intervista','bp','SparklesIcon'))+'</div>'
    else: body=wtree()+f'<article style="flex:1;min-width:0;padding:28px 40px;display:flex;flex-direction:column;gap:14px;overflow:hidden">{WIKI}</article>'+wright()
    return KF(body,['Wiki','Pergola PB-300'],tool,'' if state else '<span>24 pagine · 31 fonti · 58 collegamenti al modello</span><span style="color:#8F5200">● 1 contraddizione</span>')
def f16p(over=''):
    return PP('Pergola PB-300',f'<div style="display:flex;gap:6px">{chip("ok","approvata")}{chip("wa","1 contraddizione")}</div><div style="display:flex;flex-direction:column;gap:12px">'+WIKI.replace('font-size:24px','font-size:20px').split('</h2>',1)[1]+'</div>',sub='Wiki di eve',bottom=pbar(('','Collegamenti'),('bp','Modifica')),over=over)
add(id='F16',name='Wiki di eve',rel='R2',uses=['tree','prose','footnote','alert','full drawer (telefono)'],desktop=f16,phone=f16p,
    states={'L':('Caricamento',lambda: f16('L'),'d'),'E':('Wiki vuota',lambda: f16('E'),'d'),
            'Dp':('Collegamenti · telefono (drawer a tutta altezza)',lambda: f16p(fulldrawer('Collegata a',plist([('R-07 Montante centrale','Rule',chip('wa','da aggiornare')),('C-12','Constraint',''),('Struttura','Module','')]),'',sub='Pergola PB-300')),'phone')})
def f17(state=''):
    tool=f'<b style="font-weight:500">Pergola PB-300 · revisione</b>{R2C}<span style="flex:1"></span>{ktabs("Wiki")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{btn("Annulla")}{btn("Approva la pagina","bp")}'
    ed=(f'<div class="c" style="padding:6px 8px;display:flex;gap:4px">'+''.join(f'<button class="b bg bi" aria-label="{a}">{I(i,15)}</button>' for i,a in [('TextBold','Grassetto'),('Heading01','Titolo'),('LeftToRightListBullet','Elenco'),('Link01','Collegamento'),('QuoteUp','Cita una fonte')])+'</div>'
        f'<p style="font-size:15px;line-height:1.8">Sopra <span style="background:#FDE7EA;text-decoration:line-through">4.500 mm</span> <span style="background:#EEEAFE;border-bottom:1.5px dashed #7F71E6">4.200 mm</span> serve il montante centrale{fn(4)}.</p>'
        f'<div class="c" style="padding:12px;background:#F6F4FE;border-color:#CFC9F5;font-size:13px;display:flex;flex-direction:column;gap:8px">{chip("ai","proposta di eve","SparklesIcon")}<span>Aggiorno la soglia secondo il listino 2027. Poi propongo di aggiornare R-07 nella bozza del prodotto.</span>{src("listino_2027.pdf","p. 13")}<div style="display:flex;gap:8px">{btn("Rifiuta","bd")}{btn("Accetta","bp")}</div></div>'
        f'<p style="font-size:15px;line-height:1.8">Possibile solo fino a 3.000 mm di profondità{fn(2)}. <span style="background:#EEF7F1;border-bottom:1.5px solid #1A7F4B">Con muro portante esistente serve un sopralluogo.</span> <span class="chip ne" style="font-size:11px">aggiunto da te · senza fonte</span></p>')
    if state=='Er': ed=alert('er','Non posso approvare: una frase non ha fonte','«Con muro portante esistente serve un sopralluogo» non cita nessun documento né intervista. Aggiungi una fonte o segnala che è una decisione interna.',btn('Segna come decisione interna'))+ed
    if state=='S': ed=alert('ok','Pagina approvata · v8','eve userà questa versione. La proposta su R-07 è nella bozza #15 del prodotto: la rivedi lì.',btn('Apri la bozza','bp'))+ed.replace('background:#FDE7EA;text-decoration:line-through','display:none').replace('background:#EEEAFE;border-bottom:1.5px dashed #7F71E6','')
    body=wtree()+f'<article style="flex:1;min-width:0;padding:24px 40px;display:flex;flex-direction:column;gap:14px;overflow:hidden">{ed}</article>'+aside('<span class="ml">Modifiche in questa revisione</span>'+plist([('Soglia montante','eve · listino p. 13',chip('ai','proposta')),('Muro portante','Luca D.',chip('ne','senza fonte'))])+'<div class="hint">Approvare la pagina non cambia il modello. Le modifiche al prodotto passano sempre da bozza, test e revisione.</div>',300)
    return KF(body,['Wiki','Pergola PB-300','Revisione'],tool)
add(id='F17',name='Modifica e revisione di una pagina della wiki',rel='R2',uses=['rich-text','diff','agent-approval','source-citation','alert'],desktop=f17,
    phone=lambda: PP('Revisione',f'<div class="c" style="padding:12px;background:#F6F4FE;border-color:#CFC9F5;font-size:14px;display:flex;flex-direction:column;gap:8px">{chip("ai","proposta di eve")}<span>Soglia montante: 4.500 → 4.200 mm</span>{src("listino_2027.pdf","p. 13")}<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{btn("Rifiuta")}{btn("Accetta","bp")}</div></div>'+alert('in','La modifica del testo è da computer','Dal telefono accetti o rifiuti le proposte.'),sub='Pergola PB-300',bottom=pbar(('bp','Approva la pagina'))),
    states={'Er':('Frase senza fonte',lambda: f17('Er'),'d'),'S':('Pagina approvata',lambda: f17('S'),'d')})
def kgraph(state=''):
    stale=state=='Er'
    N={'d1':(16,40,160,56),'d2':(16,200,160,56),'d3':(16,380,160,56),'p1':(214,30,180,56),'p2':(214,140,180,56),'p3':(214,260,180,56),'p4':(214,390,180,56),
       'w1':(434,90,170,56),'w2':(434,300,170,56),'m1':(644,30,180,56),'m2':(644,160,180,56),'m3':(644,290,180,56),'m4':(644,420,180,56)}
    h=(rn('d1',*N['d1'],'attr','listino_2026.pdf',kind='Fonte')+rn('d2',*N['d2'],'attr','listino_2027.pdf',kind='Fonte',mark='warn' if stale else '',status=chip('wa','nuova versione') if stale else '')+rn('d3',*N['d3'],'attr','Intervista 12 dic',kind='Fonte')
       +rn('p1',*N['p1'],'attr','p. 12 · misure e soglie',kind='Passaggio')+rn('p2',*N['p2'],'attr','p. 13 · montante 4.200',kind='Passaggio')+rn('p3',*N['p3'],'attr','p. 14 · incasso ≤ 3.000',kind='Passaggio')+rn('p4',*N['p4'],'attr','«con muro portante…»',kind='Passaggio')
       +rn('w1',*N['w1'],'cond','Pergola PB-300',kind='Pagina wiki',sel=not stale)+rn('w2',*N['w2'],'cond','Eccezioni concordate',kind='Pagina wiki')
       +rn('m1',*N['m1'],'mod','Struttura')+rn('m2',*N['m2'],'rule','R-07 Montante centrale',mark='warn' if stale else '',status=chip('wa','fonte cambiata') if stale else '')+rn('m3',*N['m3'],'con','C-12 Incasso')+rn('m4',*N['m4'],'rule','R-19 Sopralluogo',mark='err' if stale else '',status=chip('er','senza fonte') if stale else ''))
    e=[('d1','p1'),('d2','p2','warn' if stale else ''),('d2','p3'),('d3','p4'),('p1','w1','on'),('p2','w1','warn' if stale else 'on'),('p3','w1','on'),('p4','w2'),('w1','m1','on','alimenta'),('w1','m2','warn' if stale else 'on'),('w1','m3','on'),('w2','m3')]
    if not stale: e.append(('w2','m4'))
    return edges(e,N)+h
def f18(state=''):
    tool=f'<b style="font-weight:500">Grafo della conoscenza</b>{R2C}<span style="flex:1"></span>{ktabs("Grafo")}<span style="width:1px;height:20px;background:#E3E8EF"></span>{select("","Prodotto: PB-300").replace("<label></label>","")}<div class="seg"><span class="on">Tutto</span><span>Solo problemi</span></div>'
    if state=='L': return KF(canvas(''.join(f'<div class="sk" style="position:absolute;left:{x}px;top:{y}px;width:180px;height:56px;border-radius:10px"></div>' for x,y in [(20,40),(20,200),(250,30),(250,140),(500,90),(740,30),(740,160)]))+aside(sk_form(4),330),['Grafo'],tool,'<span>carico 412 collegamenti…</span>')
    if state=='E': return KF(canvas(empty('Share08','Nessun collegamento ancora','Quando eve legge una fonte e scrive la wiki, qui vedi da dove viene ogni Rule, Constraint e prezzo.',btn('Carica documenti','bp','Upload04'))),['Grafo'],tool)
    if state=='Er': r=aside(alert('wa','Una fonte è cambiata','È arrivato listino_2027.pdf: R-07 si basa su un passaggio superato. eve ha preparato una proposta nella bozza.')+btn('Vedi la proposta','ba')+alert('er','R-19 non ha fonte','La Rule è stata scritta a mano e non è collegata a nessuna pagina o documento.')+btn('Collega una fonte')+'<div class="hint">Il grafo mostra da dove viene la conoscenza. Non cambia il modello: le modifiche passano da bozza e revisione.</div>',330); st='<span style="color:#8F5200">● 1 fonte cambiata</span><span style="color:#B81F33">● 1 elemento senza fonte</span>'
    else: r=aside('<span class="ml">Pagina wiki · Pergola PB-300</span>'+kvs(('Fonti','3 passaggi da 2 documenti'),('Alimenta','Struttura, R-07, C-12'),('Ultima revisione','v7 · approvata'))+'<span class="ml">Percorso selezionato</span><div class="c m" style="padding:10px 12px;font-size:12px;line-height:1.8">listino_2027.pdf p. 14<br>→ wiki: Pergola PB-300<br>→ C-12 Incasso e profondità</div>'+btn('Apri la pagina','','BookOpen01')+'<div class="hint">Il grafo mostra da dove viene la conoscenza. Non cambia il modello: le modifiche passano da bozza e revisione.</div>',330); st='<span style="color:#1A7F4B">● ogni elemento ha una fonte</span><span>31 fonti · 24 pagine · 58 elementi collegati</span>'
    return KF(canvas(legend([('#533AFD','solid','percorso selezionato'),('#C77700','solid','fonte cambiata')])+shift(kgraph(state)))+r,['Grafo'],tool,st)
def f18p(stale=False, over=''):
    chain=lambda a,b,c,mk='': f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:4px;font-size:13px;{"border-color:#E8A13A" if mk else ""}"><span>{src(*a)}</span><span>↓ {b}</span><span>↓ <b style="font-weight:500">{c}</b></span></div>'
    m=(alert('wa','listino_2027.pdf cambia R-07','eve ha preparato una proposta nella bozza.') if stale else '')+chain(('listino_2027.pdf','p. 14'),'wiki: Pergola PB-300','C-12 Incasso')+chain(('listino_2027.pdf','p. 13'),'wiki: Pergola PB-300','R-07 Montante centrale','w' if stale else '')+chain(('intervista','12 dic'),'wiki: Eccezioni concordate','C-12 Incasso')
    return PP('Grafo della conoscenza',m+alert('in','Il grafo completo è sul computer','Qui vedi i percorsi fonte → wiki → modello.'),sub='PB-300',over=over)
add(id='F18',name='Grafo della conoscenza',rel='R2',uses=['React Flow','legend','alert','native-select','full drawer (telefono)'],desktop=f18,phone=f18p,
    states={'L':('Caricamento',lambda: f18('L'),'d'),'E':('Nessun collegamento',lambda: f18('E'),'d'),'Er':('Fonte cambiata ed elemento senza fonte',lambda: f18('Er'),'d'),
            'Erp':('Fonte cambiata · telefono',lambda: f18p(True),'phone')})
def f19(state=''):
    q=f'<div class="in" style="height:48px;font-size:15px">{I("Search01",17)}<span style="flex:1">quando serve il montante centrale sulla PB-300?</span><span class="kbd">↵</span></div>'
    if state=='L': b=sk('100%',120,10)+sk_table(3,3)
    elif state=='E': b=empty('Search01','Nessuna fonte risponde','Non ho trovato passaggi né pagine della wiki su questo. Posso chiederlo a te in un’intervista breve.',btn('Rispondi a eve','ba','SparklesIcon'),boxed=True)
    else:
        ans=f'<div class="c" style="padding:16px 18px;border-color:#D9D3FB;display:flex;flex-direction:column;gap:10px">{chip("ai","risposta di eve","SparklesIcon")}<p style="font-size:15px;line-height:1.6">Dal listino 2027 serve sopra 4.200 mm di larghezza{fn(1)}; nel 2026 la soglia era 4.500{fn(2)}. Nel modello pubblicato R-07 usa ancora 4.500: c’è una proposta aperta per aggiornarla{fn(3)}.</p><div style="display:flex;gap:6px;flex-wrap:wrap">{src("listino_2027.pdf","p. 13")}{src("listino_2026.pdf","p. 12")}<span class="chip ne" style="font-size:11px">{I("FlowConnection",11)}R-07 · bozza #15</span></div><div class="hint" style="margin:0">Risposta informativa: per sapere se una configurazione vale, fa fede il motore.</div></div>'
        N={'a':(14,20,150,44),'b':(190,20,150,44),'c':(366,20,150,44)}
        path=mini(edges([('a','b','on'),('b','c','on')],N)+rn('a',*N['a'],'attr','listino 2027 p. 13',kind='Fonte')+rn('b',*N['b'],'cond','Pergola PB-300',kind='Wiki')+rn('c',*N['c'],'rule','R-07',kind='Rule'),96)
        res=table(['Risultato','Tipo','Come l’ho trovato'],[(src('listino_2027.pdf','p. 13'),chip('ne','passaggio'),'somiglianza 0,91'),('Pergola PB-300 · «Luci grandi»',chip('pr','wiki'),'collegata al passaggio'),('R-07 Montante centrale',chip('ne','Rule'),'2 passi nel grafo')])
        b=ans+'<span class="ml">Percorso nel grafo</span>'+path+res
    return KS(phead('Ricerca','Vettori sui documenti più i collegamenti del grafo. Ogni risultato con la sua fonte.',chips=R2C)+ktabs('Ricerca')+q+b,['Ricerca'])
add(id='F19',name='Ricerca ibrida con percorso nel grafo',rel='R2',uses=['input-group','source-citation','data-table','React Flow (mini)','empty'],desktop=f19,
    phone=lambda: PP('Ricerca',psearch('quando serve il montante?')+f'<div class="c" style="padding:12px;border-color:#D9D3FB;font-size:14px;line-height:1.55">{chip("ai","eve")}<p style="margin-top:6px">Sopra 4.200 mm dal listino 2027{fn(1)}.</p>{src("listino_2027.pdf","p. 13")}</div>'+plist([('listino_2027.pdf p. 13','passaggio',''),('Pergola PB-300','wiki',''),('R-07','Rule · 2 passi','')])),
    states={'L':('Caricamento',lambda: f19('L'),'d'),'E':('Nessuna fonte',lambda: f19('E'),'d')})
