from common import *
from area_d import editor, prod_tabs, S as DS, drawing
P='Pergola addossata PA-200'
def PP(title, main, **k): return phone_page(title, main, **k)
def src(doc='listino_2027.pdf', pg='p. 14'): return f'<span class="chip ne" style="font-size:11px">{I("File01",11)}{doc} · {pg}</span>'
def evepanel(body, title='eve', sub='PA-200 · bozza #3', w=440):
    return (f'<aside aria-label="eve" style="position:absolute;right:0;top:0;bottom:0;width:{w}px;background:#fff;border-left:1px solid #E3E8EF;display:flex;flex-direction:column;box-shadow:-12px 0 32px rgba(11,29,51,.10);z-index:4">'
            f'<div style="height:56px;flex-shrink:0;display:flex;align-items:center;gap:10px;padding:0 12px 0 16px;border-bottom:1px solid #E3E8EF"><span style="width:28px;height:28px;border-radius:8px;background:#F1EFFE;color:#5A4BC9;display:flex;align-items:center;justify-content:center">{I("SparklesIcon",15)}</span><div style="flex:1;line-height:1.25"><b style="font-weight:500">{title}</b><div style="font-size:12px;color:#5B6B7F">{sub}</div></div><button class="b bg bi" aria-label="Chiudi">{I("Cancel01",16)}</button></div>'
            f'<div style="padding:10px 16px 0"><div class="seg"><span class="on">Chat</span><span>Domande 2</span><span>Fonti 3</span></div></div>'
            f'<div style="flex:1;min-height:0;padding:16px;display:flex;flex-direction:column;gap:14px;overflow:hidden">{body}</div></aside>')
def proposal(title, rows, srcs, state='open'):
    r=''.join(f'<div style="display:flex;gap:8px;font-size:13px;padding:4px 0;border-bottom:1px solid #EEF2F7"><span style="flex:1;color:#5B6B7F">{a}</span><span class="m">{b}</span></div>' for a,b in rows)
    if state=='open': act=f'<div style="display:flex;gap:6px">{btn("Rifiuta","bg")}{btn("Modifica")}{btn("Accetta","bp")}</div>'
    elif state=='ok': act=chip('ok','accettata · nella bozza','Tick02')
    else: act=chip('er','respinta dal motore','AlertCircle')
    return f'<div class="c" style="padding:12px;border-color:#D9D3FB;background:#FCFBFF;display:flex;flex-direction:column;gap:8px"><div style="display:flex;gap:6px;align-items:center">{chip("ai","Proposta","SparklesIcon")}<b style="font-weight:500;font-size:13px;flex:1">{title}</b></div>{r}<div style="display:flex;gap:4px;flex-wrap:wrap">{srcs}</div>{act}</div>'
def chat(state=''):
    m=eve_msg('Dal listino 2027 vedo che PA-200 ha 3 larghezze standard e un montante aggiuntivo sopra i 4,5 m. Ti propongo il Modulo «Struttura» con questi attributi.')
    m+=proposal('Aggiungi Rule R-07 · montante centrale',[('Se','larghezza > 4.500 mm'),('Allora','montante_centrale = sì (richiesto)')],src('listino_2027.pdf','p. 14')+src('scheda_PA200.pdf','p. 3'))
    m+=eve_msg('Prima di continuare: la profondità massima è 3.500 o 4.000 mm? Il listino dice 4.000, la scheda tecnica 3.500.')
    if state=='L': m+=eve_msg('<span style="color:#5B6B7F">Sto leggendo «scheda_PA200.pdf», pagina 6 di 12…</span>')+sk('100%',90,10)
    if state=='Er': m+=alert('er','eve non risponde','Il provider AI ha un problema. Le proposte già fatte sono salve e il motore funziona: puoi continuare a modellare a mano.',btn('Riprova','','Refresh'))
    return f'<div style="flex:1;display:flex;flex-direction:column;gap:14px;overflow:hidden">{m}</div>{composer("Rispondi o chiedi una modifica…")}'
def f1(state=''): return editor('rule',overlay_html=evepanel(chat(state)))
def f1_E():
    body=(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center"><span style="width:48px;height:48px;border-radius:12px;background:#F1EFFE;color:#5A4BC9;display:flex;align-items:center;justify-content:center">{I("SparklesIcon",24)}</span><h2 style="font-size:17px;font-weight:500">Raccontami il prodotto</h2><p style="color:#5B6B7F;font-size:14px">Carica listini o schede tecniche, oppure rispondi alle mie domande. Ogni cosa che propongo passa dal motore e la approvi tu.</p>'
          f'<div style="display:flex;flex-direction:column;gap:8px;width:100%">{btn("Carica documenti","","Upload04")}{btn("Inizia l’intervista","ba","Mic01")}</div></div>{composer()}')
    return editor('rule',overlay_html=evepanel(body,sub='PA-200 · nessuna bozza'))
def f1p(state=''):
    msgs=eve_msg('Ti propongo il Modulo «Struttura».')+proposal('Rule R-07 · montante',[('Se','larghezza > 4.500'),('Allora','montante = sì')],src())
    if state=='Er': msgs+=alert('er','eve non risponde','Le proposte fatte sono salve.')
    return PP('PA-200', '', over=fulldrawer('eve', f'<div style="flex:1;display:flex;flex-direction:column;gap:12px;overflow:hidden">{msgs}</div>{composer()}', sub='bozza #3'))
# F2 upload
FILES=[('listino_2027.pdf','PDF · 48 pagine · 3,2 MB','ok'),('scheda_PA200.pdf','PDF · 12 pagine · 1,1 MB','ok'),('foto_cantiere.jpg','JPG · 4,8 MB','wa')]
def upbody(state=''):
    drop=f'<div style="border:1.5px dashed #C9D2DE;border-radius:10px;padding:28px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center">{I("Upload04",26)}<b style="font-weight:500">Trascina qui listini, schede tecniche, abachi</b><span style="font-size:13px;color:#5B6B7F">PDF, Excel, Word, immagini · fino a 50 MB ciascuno</span>{btn("Scegli file")}</div>'
    def row(n,d,k):
        if state=='L': right=f'<div style="width:120px;height:6px;border-radius:9999px;background:#EEF2F7;overflow:hidden"><div style="width:{64 if k=="ok" else 20}%;height:100%;background:#7F71E6"></div></div>'
        elif state=='Er' and k=='wa': right=chip('er','formato non letto')
        elif state=='S': right=chip('ok','letto','Tick02')
        else: right=chip('ne','pronto')
        return f'<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #EEF2F7">{I("File01",18)}<div style="flex:1"><div class="m" style="font-size:13px">{n}</div><div style="font-size:12px;color:#5B6B7F">{d}</div></div>{right}</div>'
    b=drop+''.join(row(*f) for f in FILES)
    if state=='Er': b+=alert('er','Non riesco a leggere foto_cantiere.jpg','La foto è troppo scura. Caricane una più nitida o descrivi le misure a voce.')
    if state=='S': b+=alert('ok','3 documenti letti','Li trovi nelle fonti del prodotto, con provenienza per pagina. Preparo le proposte.')
    b+=f'<div class="hint" style="margin:0">I documenti restano in UE e non addestrano modelli. La conversione in testo avviene sui nostri server.</div>'
    return b
def f2(state=''):
    act=btn('Chiudi','bp') if state=='S' else btn('Annulla')+btn('Carica e leggi','bp','Upload04')
    return editor('rule',overlay_html=overlay(dialog('Carica documenti per PA-200',upbody(state),act,w=640,icon='Upload04')))
def f2p(state=''): return PP('PA-200', '', over=drawer('Carica documenti', upbody(state).replace('padding:28px','padding:16px'), pbtn('Carica e leggi','bp','Upload04')))
# F3 AI draft review
ITEMS=[('Module','Struttura','3 attributi: larghezza, profondità, montante','listino_2027.pdf · p. 12','alta','open'),('Rule','R-07 montante centrale','larghezza > 4.500 ⇒ montante richiesto','listino_2027.pdf · p. 14','alta','ok'),('Constraint','C-02 profondità max','profondita ≤ 4.000','listino p. 12 · scheda p. 3 (in conflitto)','bassa','open'),('Attribute','Colore struttura','12 RAL da tabella colori_ral','listino_2027.pdf · p. 30','alta','open'),('Formula','Prezzo base','tabella × m² · arrotondato a 1 €','listino_2027.pdf · p. 8','media','no')]
def f3(state=''):
    rows=''
    for k,t,d,s,c,st in ITEMS:
        stc={'open':f'<button class="b bg bi" aria-label="Rifiuta">{I("Cancel01",15)}</button><button class="b bg bi" aria-label="Modifica">{I("PencilEdit02",15)}</button><button class="b bi" aria-label="Accetta">{I("Tick02",15)}</button>','ok':chip('ok','accettata','Tick02'),'no':chip('ne','rifiutata')}[st]
        cc={'alta':'ok','media':'wa','bassa':'er'}[c]
        rows+=f'<tr><td>{chip("ne",k)}</td><td><b style="font-weight:500">{t}</b><div class="m" style="font-size:12px;color:#4A5A6E">{d}</div><div style="font-size:11px;color:#5B6B7F;margin-top:2px">{I("File01",11)} {s}</div></td><td>{chip(cc,c)}</td><td><div style="display:flex;gap:4px;justify-content:flex-end">{stc}</div></td></tr>'
    tbl=f'<div class="c" style="overflow:hidden"><table class="t"><thead><tr><th>Tipo</th><th>Proposta e fonte</th><th>Fiducia</th><th style="text-align:right">Decisione</th></tr></thead><tbody>{rows}</tbody></table></div>'
    viewer=f'<div class="c" style="width:340px;flex-shrink:0;padding:14px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;gap:8px;align-items:center"><span class="m" style="font-size:12px;flex:1">listino_2027.pdf · p. 14</span>{btn("Apri","bg","View")}</div><div style="background:#F7F9FB;border-radius:6px;padding:14px;font-size:12px;line-height:1.7;color:#4A5A6E">…le strutture con luce superiore a <mark style="background:#E6E1FD;color:#0B1D33;padding:0 2px">4,5 m richiedono un montante intermedio</mark> posizionato in mezzeria, fornito di serie…</div><div class="hint" style="margin:0">Il passaggio evidenziato è quello da cui eve ha tratto R-07.</div></div>'
    top=f'<div style="display:flex;gap:8px;align-items:center;font-size:13px">{chip("ne","12 proposte da 2 documenti")}{chip("ok","4 accettate")}{chip("wa","7 da decidere")}{chip("ok","motore: valida se accetti tutto","Tick02")}</div>'
    if state=='Er': top=alert('er','Accettando C-02 la bozza diventa non valida','Il motore trova 0 configurazioni possibili con profondità ≤ 4.000 e la tabella teli che parte da 4.200. Decidi quale fonte vale.')+top
    main=(phead(P,'Le proposte di eve, una per una. Niente entra nella bozza finché non accetti e il motore non la convalida.',btn('Rifiuta le restanti','')+btn('Accetta le 5 ad alta fiducia','bp','Tick02'),eyebrow='Revisione della bozza AI · bozza #3')
          +top+f'<div style="display:flex;gap:20px;min-height:0"><div style="flex:1;min-width:0">{tbl}</div>{viewer}</div>')
    return DS(main,['Prodotti','PA-200','Revisione AI'])
def f3_L(): return DS(sk_head(2)+sk_cards(4,96)+'<div style="display:flex;gap:20px">'+sk_table(5,4)+sk('400px',300,10)+'</div>',['Prodotti','PA-200','Revisione AI'])
def f3_E(): return DS(phead(P,'')+empty('CheckmarkCircle02','Hai deciso su tutte le proposte','4 accettate, 8 rifiutate. La bozza #3 è valida: puoi aprirla nell’editor o inviarla in revisione.',btn('Apri l’editor','','FlowConnection')+btn('Invia in revisione','bp','Sent'),boxed=True),['Prodotti','PA-200','Revisione AI'])
def f3p(): return PP('Revisione AI', stat('Da decidere','7','su 12')+''.join(f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:6px">{chip("ne",k)}{chip({"alta":"ok","media":"wa","bassa":"er"}[c],c)}</div><b style="font-weight:500">{t}</b><div class="m" style="font-size:12px;color:#4A5A6E">{d}</div><span style="font-size:11px;color:#5B6B7F">{s}</span><div style="display:flex;gap:6px">{btn("Rifiuta")}{btn("Accetta","bp")}</div></div>' for k,t,d,s,c,st in ITEMS[:3]), sub='PA-200')
# F4 questions
QS=[('La profondità massima è 3.500 o 4.000 mm?','Il listino (p. 12) dice 4.000, la scheda (p. 3) 3.500.',['3.500 mm','4.000 mm','Dipende dal modello']),('Il montante centrale si può togliere su richiesta?','Nessun documento lo dice.',['Sì, con supplemento','No, mai'])]
def qbody(empty_=False):
    if empty_: return empty('CheckmarkCircle02','Nessuna domanda aperta','Quando trovo informazioni mancanti o in conflitto, le metto qui.')
    return ''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:8px"><b style="font-weight:500">{q}</b><span style="font-size:13px;color:#5B6B7F">{w}</span><div style="display:flex;gap:6px;flex-wrap:wrap">'+''.join(btn(o) for o in opts)+f'</div><a href="#" style="font-size:13px">Rispondi a parole</a></div>' for q,w,opts in QS)
def f4(e=False): return editor('rule',overlay_html=evepanel(qbody(e)).replace('<span class="on">Chat</span><span>Domande 2</span>','<span>Chat</span><span class="on">Domande 2</span>'))
def f4p(): return PP('PA-200','',over=fulldrawer('Domande di eve',qbody(),sub='2 aperte'))
# F5 change proposal overlay on canvas
def f5():
    body=(f'<p style="color:#253B53">Hai chiesto: «togli il colore RAL 9005, non lo facciamo più».</p>'
          +f'<div class="c m" style="padding:12px;font-size:12px;line-height:1.8;background:#F8FAFD"><span style="color:#B81F33">− colore_struttura: rimuovi opzione RAL 9005</span><br><span style="color:#B81F33">− tabella colori_ral: riga 9005 → inattiva</span><br><span style="color:#1A7F4B">+ R-15: se colore = 9005 (configurazioni salvate) ⇒ avviso «colore fuori produzione»</span></div>'
          +f'<div style="display:flex;gap:16px">{stat("Configurazioni toccate","14","resteranno valide con avviso")}{stat("Test","40/42","2 da aggiornare","wa")}</div>'
          +f'<div class="hint" style="margin:0">Comandi: remove_option, set_table_row, add_rule. Gli stessi che useresti a mano nell’editor. {chip("ok","motore: bozza valida","Tick02")}</div>')
    return editor('attr',overlay_html=overlay(dialog('eve propone 3 modifiche alla bozza',body,btn('Rifiuta')+btn('Modifica')+btn('Applica alla bozza','bp'),w=640,icon='SparklesIcon',tone='ai')))
def f5p(): return PP('PB-300','',over=drawer('eve propone 3 modifiche','<div class="m" style="font-size:12px;line-height:1.7;background:#F8FAFD;border-radius:6px;padding:10px"><span style="color:#B81F33">− RAL 9005</span><br><span style="color:#1A7F4B">+ R-15 avviso</span></div>'+kv('Configurazioni toccate','14')+chip('ok','motore: valida','Tick02'),pbtn('Applica alla bozza','bp')+pbtn('Rifiuta')))
# F6 consistency report (R2)
CONF=[('Profondità massima','4.000 mm','listino_2027.pdf p. 12','3.500 mm','scheda_PA200.pdf p. 3','er'),('Prezzo LED al metro','28,00 €','listino_2027.pdf p. 40','32,00 €','listino_2026.pdf p. 38','wa'),('Garanzia motore','5 anni','scheda p. 9','—','mancante nel listino','ne')]
def f6():
    rows=[(f'<b style="font-weight:500">{a}</b>',f'<span class="m">{b}</span><div style="font-size:11px;color:#5B6B7F">{c}</div>',f'<span class="m">{d}</span><div style="font-size:11px;color:#5B6B7F">{e}</div>',chip(k,{"er":"contraddizione","wa":"differenza","ne":"mancante"}[k]),btn('Decidi','bg')) for a,b,c,d,e,k in CONF]
    main=(phead('Report di coerenza','Dove le tue fonti si contraddicono o hanno buchi. eve non sceglie da sola: decidi tu quale fonte vale.',btn('Rianalizza','','Refresh'),chips=chip('pr','R2'))
          +f'<div style="display:flex;gap:16px">{stat("Contraddizioni","1","","")}{stat("Differenze","1")}{stat("Informazioni mancanti","1")}{stat("Fonti analizzate","6")}</div>'
          +table(['Dato','Fonte A','Fonte B','Tipo',''],rows))
    return page('Coerenza',shell(main,'Fonti e ricerca',['Conoscenza','Coerenza'],'R2'),1440,900)
def f6_L(): return page('Coerenza',shell(sk_head(1)+sk_cards(4,96)+sk_table(4,5),'Fonti e ricerca',['Conoscenza','Coerenza'],'R2'),1440,900)
def f6_E(): return page('Coerenza',shell(phead('Report di coerenza','')+empty('CheckmarkCircle02','Le fonti sono coerenti','Nessuna contraddizione tra i 6 documenti. Rianalizzo da solo quando ne carichi uno nuovo.',boxed=True),'Fonti e ricerca',['Conoscenza','Coerenza'],'R2'),1440,900)
def f6p(): return PP('Coerenza', ''.join(f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:6px">{chip(k,{"er":"contraddizione","wa":"differenza","ne":"mancante"}[k])}<b style="font-weight:500">{a}</b>{kv(c,b)}{kv(e,d)}</div>' for a,b,c,d,e,k in CONF), sub='Conoscenza')
# F7 knowledge search (R2)
def f7():
    ans=(f'<div class="c" style="padding:18px;border-color:#D9D3FB;display:flex;flex-direction:column;gap:10px">{chip("ai","Risposta di eve","SparklesIcon")}<p style="font-size:15px;line-height:1.6">La PB-300 regge un carico neve di <b class="m" style="font-weight:500">120 kg/m²</b> con lamelle chiuse<sup>[1]</sup>. Sopra i 4,5 m di luce serve il montante centrale<sup>[2]</sup>.</p>'
         f'<div style="display:flex;gap:6px">{src("scheda_PB300.pdf","p. 6 [1]")}{src("listino_2027.pdf","p. 14 [2]")}</div></div>')
    docs=table(['Documento','Tipo','Prodotti','Pagine','Caricato'],[(f'<span class="m">{a}</span>',chip('ne',b),c,f'<span class="m">{d}</span>',e) for a,b,c,d,e in [('listino_2027.pdf','listino','PB-300, PA-200','48','2 dic'),('scheda_PB300.pdf','scheda tecnica','PB-300','12','28 nov'),('capitolato_tipo.docx','capitolato','tutti','9','10 nov')]],right=(3,))
    main=(phead('Fonti e ricerca','Tutto quello che eve ha letto, con la pagina da cui viene ogni risposta.',btn('Carica documenti','bp','Upload04'),chips=chip('pr','R2'))
          +f'<div class="in" style="height:44px;font-size:15px">{I("Search01",17)}<span style="flex:1">Che carico neve regge la PB-300?</span><span class="kbd">↵</span></div>'+ans+docs)
    return page('Conoscenza',shell(main,'Fonti e ricerca',['Conoscenza','Fonti e ricerca'],'R2'),1440,900)
def f7_L(): return page('Conoscenza',shell(sk_head(1)+sk('100%',44)+sk('100%',140,10)+sk_table(3,4),'Fonti e ricerca',['Conoscenza'],'R2'),1440,900)
def f7_E(): return page('Conoscenza',shell(phead('Fonti e ricerca','')+empty('Book02','Nessuna fonte','Carica listini, schede tecniche e capitolati: eve li legge e risponde citando la pagina.',btn('Carica documenti','bp','Upload04'),boxed=True),'Fonti e ricerca',['Conoscenza'],'R2'),1440,900)
def f7p(): return PP('Fonti e ricerca', psearch('Che carico neve regge la PB-300?')+'<div class="c" style="padding:12px;border-color:#D9D3FB;font-size:14px;line-height:1.55">'+chip('ai','eve','SparklesIcon')+'<p style="margin-top:6px">120 kg/m² con lamelle chiuse<sup>[1]</sup>.</p>'+src('scheda_PB300.pdf','p. 6')+'</div>'+plist([('listino_2027.pdf','48 pagine',''),('scheda_PB300.pdf','12 pagine','')]), back=False)
# F8 maintenance proposals (R3)
def f8():
    main=(phead('Proposte di manutenzione','Quando cambia una fonte, eve prepara una nuova bozza. Il motore la valida, tu la approvi.',chips=chip('dk','R3'),eyebrow='PB-300')+prod_tabs('Panoramica')
          +f'<div class="c" style="padding:18px;display:flex;flex-direction:column;gap:12px;border-color:#D9D3FB"><div style="display:flex;gap:8px;align-items:center">{chip("ai","eve","SparklesIcon")}<b style="font-weight:500;flex:1">Il listino 2027 è cambiato: lamelle +35,00 €/m², nuovo colore RAL 7022</b><span style="font-size:12px;color:#5B6B7F">oggi 08:12</span></div>'
          +f'<div class="m" style="font-size:12px;line-height:1.8;background:#F8FAFD;border-radius:6px;padding:10px"><span style="color:#8F5200">~ prezzo_lamelle: 120,00 → 155,00 €/m²</span><br><span style="color:#1A7F4B">+ colore_struttura: RAL 7022</span></div>'
          +f'<div style="display:flex;gap:16px">{stat("Bozza proposta","#15")}{stat("Test","42/42","passati","ok")}{stat("Preventivi aperti toccati","6","+2,1 % in media")}</div><div style="display:flex;gap:8px">{btn("Scarta")}{btn("Apri la bozza #15","bp","FlowConnection")}</div></div>')
    return DS(main,['Prodotti','PB-300','Manutenzione'],rel='R3')
def f8_E(): return DS(phead('Proposte di manutenzione','',chips=chip('dk','R3'))+empty('CheckmarkCircle02','Nessuna proposta','Le fonti di PB-300 non sono cambiate dall’ultima versione.',boxed=True),['Prodotti','PB-300','Manutenzione'],rel='R3')
def f8p(): return PP('Manutenzione', chip('ai','eve · oggi 08:12','SparklesIcon')+'<b style="font-weight:500">Listino 2027 cambiato</b>'+kv('Lamelle','120 → 155 €/m²')+kv('Nuovo colore','RAL 7022')+kv('Test','42/42'), sub='PB-300', bottom=pbar(('','Scarta'),('bp','Apri bozza #15')))
# F9 eve activity
JOBS=[('Lettura documenti','listino_2027.pdf, scheda_PA200.pdf','PA-200',chip('ok','finita'),'12 proposte · 2 domande','08:40'),('Intervista di discovery','con Marco Bianchi · 18 min','PA-200',chip('pr','in pausa'),'6 risposte','ieri'),('Modifica in conversazione','«togli RAL 9005»','PB-300',chip('wa','da approvare'),'3 comandi','ieri'),('Generazione test','da PB-300 v4','PB-300',chip('ok','finita'),'8 test proposti','2 gg fa')]
def f9():
    rows=[(f'<b style="font-weight:500">{a}</b><div style="font-size:12px;color:#5B6B7F">{b}</div>',c,d,e,f'<span class="m">{f}</span>') for a,b,c,d,e,f in JOBS]
    main=(phead('Attività di eve','Cosa ha fatto eve e cosa aspetta una tua decisione. eve propone, il motore controlla, tu approvi.',btn('Carica documenti','','Upload04')+btn('Nuova intervista','ba','Mic01'))
          +f'<div style="display:flex;gap:16px">{stat("Da approvare","1","proposta","")}{stat("Domande aperte","2")}{stat("Documenti questo mese","138","su 500")}{stat("Costo AI a dicembre","41,20 €","budget 200 €")}</div>'
          +table(['Attività','Prodotto','Stato','Risultato','Quando'],rows))
    return page('Attività di eve',shell(main,'',['eve','Attività']),1440,900)
def f9_L(): return page('Attività di eve',shell(sk_head(2)+sk_cards(4,96)+sk_table(4,4),'',['eve','Attività']),1440,900)
def f9_E(): return page('Attività di eve',shell(phead('Attività di eve','')+empty('SparklesIcon','eve non ha ancora lavorato','Carica un listino o avvia un’intervista: qui vedrai cosa legge, cosa propone e cosa aspetta te.',btn('Nuova intervista','ba','Mic01')+btn('Carica documenti','bp','Upload04'),boxed=True),'',['eve','Attività']),1440,900)
def f9p(): return PP('Attività di eve', plist([(a,f'{c} · {e}',d) for a,b,c,d,e,f in JOBS]), back=False)
# F10 product sources
def f10():
    rows=[(f'<span class="m">{a}</span>',chip('ne',b),f'<span class="m">{c}</span>',f'<span class="m">{d}</span>',e,btn('Apri','bg','View')) for a,b,c,d,e in [('listino_2027.pdf','listino','48','9','2 dic'),('scheda_PA200.pdf','scheda tecnica','12','3','2 dic'),('intervista_marco.md','intervista','—','6','ieri')]]
    main=phead(P,'I documenti da cui viene il modello. Ogni Rule e ogni prezzo rimanda alla pagina da cui è nato.',btn('Carica','bp','Upload04'),eyebrow='PA-200')+prod_tabs('Panoramica')+table(['Fonte','Tipo','Pagine','Elementi del modello','Caricata',''],rows,right=(2,3))
    return DS(main,['Prodotti','PA-200','Fonti'])
def f10_L(): return DS(sk_head(1)+sk('500px',30)+sk_table(3,5),['Prodotti','PA-200','Fonti'])
def f10_E(): return DS(phead(P,'',eyebrow='PA-200')+prod_tabs('Panoramica')+empty('File01','Nessuna fonte','Questo prodotto è stato modellato a mano. Carica un listino per collegare regole e prezzi alle pagine da cui vengono.',btn('Carica','bp','Upload04'),boxed=True),['Prodotti','PA-200','Fonti'])
def f10p(): return PP('Fonti · PA-200', plist([('listino_2027.pdf','48 pagine · 9 elementi',''),('scheda_PA200.pdf','12 pagine · 3 elementi',''),('intervista_marco.md','6 elementi','')]), bottom=pbar(('bp',I('Upload04',16)+'Carica')))
# F11 document viewer with provenance
def f11(state=''):
    pg=(f'<div style="width:560px;height:720px;background:#fff;box-shadow:0 8px 24px rgba(11,29,51,.12);padding:40px 44px;box-sizing:border-box;font-size:12px;line-height:1.8;color:#4A5A6E;display:flex;flex-direction:column;gap:10px"><b style="font-size:14px;color:#0B1D33">3.2 Strutture e montanti</b><p>La pergola PA-200 è disponibile nelle larghezze 3.000, 4.000 e 5.000 mm.</p>'
        f'<p>Le strutture con luce superiore a <mark style="background:#E6E1FD;color:#0B1D33;padding:1px 2px;outline:2px solid #7F71E6">4,5 m richiedono un montante intermedio</mark> posizionato in mezzeria, fornito di serie e incluso nel prezzo.</p><p>Profondità massima <mark style="background:#FFE8B8;color:#0B1D33;padding:1px 2px">4.000 mm</mark>.</p>'
        + ''.join('<div class="sk" style="height:9px;width:%d%%"></div>'%w for w in [96,88,92,70,94,85,60,90,78]) + '</div>')
    if state=='L': pg=sk('560px',720,4,'background:#fff')
    side=(f'<div style="width:360px;display:flex;flex-direction:column;gap:12px"><div class="ml">Elementi tratti da questa pagina</div>'
          +''.join(f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:4px;{"border-color:#7F71E6" if i==0 else ""}"><div style="display:flex;gap:6px">{chip("ne",k)}{chip("ok" if i==0 else "wa",s)}</div><b style="font-weight:500">{t}</b></div>' for i,(k,t,s) in enumerate([('Rule','R-07 montante centrale','nel modello'),('Constraint','C-02 profondità ≤ 4.000','in conflitto')])))
    if state=='Er': side=alert('er','Pagina non leggibile','La pagina 15 è una scansione senza testo. eve l’ha saltata: se contiene regole, descrivile a voce.')+side
    main=(phead('listino_2027.pdf','',btn('Scarica','','Download04'),chips=chip('ne','pagina 14 di 48'),eyebrow='Fonte · PA-200')
          +f'<div style="display:flex;gap:24px;flex:1;min-height:0"><div style="flex:1;background:#EEF1F5;border-radius:10px;display:flex;justify-content:center;padding:20px;overflow:hidden">{pg}</div>{side}</div>')
    return DS(main,['Prodotti','PA-200','Fonti','listino_2027.pdf'])
def f11p(): return PP('listino_2027.pdf', '<div style="background:#EEF1F5;border-radius:8px;padding:10px"><div style="background:#fff;padding:14px;font-size:12px;line-height:1.7">Le strutture con luce superiore a <mark style="background:#E6E1FD;padding:0 2px">4,5 m richiedono un montante intermedio</mark>…</div></div>'+plist([('R-07 montante centrale','Rule · nel modello',chip('ok','ok')),('C-02 profondità','Constraint',chip('wa','conflitto'))]), sub='p. 14 di 48')
# F12 discovery interview full page
def f12(state=''):
    conv=(eve_msg('Partiamo dalla struttura. Quali larghezze producete per la PA-200, e c’è un limite oltre il quale cambia qualcosa?')+eve_msg('Facciamo 3, 4 e 5 metri. Sopra i 4 e mezzo mettiamo sempre un montante in mezzo.','me')
          +eve_msg('Chiaro. Lo registro come Rule: <span class="m">larghezza &gt; 4.500 ⇒ montante centrale richiesto</span>. Il montante si paga a parte o è incluso?'))
    if state=='L': conv+=eve_msg('<span style="color:#5B6B7F">Sto trascrivendo…</span>')
    prog=''.join(f'<div style="display:flex;gap:10px;align-items:center;padding:6px 0;font-size:13px"><span class="cb {"on" if d else ""}" style="border-radius:9999px">{I("Tick02",11) if d else ""}</span><span style="flex:1">{t}</span><span class="m" style="font-size:12px;color:#5B6B7F">{n}</span></div>' for t,d,n in [('Struttura e misure',True,'4'),('Montanti e rinforzi',False,'1'),('Copertura',False,'0'),('Colori e finiture',False,'0'),('Prezzi',False,'0'),('Vincoli di produzione',False,'0')])
    draft=card('Bozza che sto costruendo',kv('Module','2')+kv('Attributi','5')+kv('Rule','1')+f'<div>{chip("ok","motore: valida","Tick02")}</div>')
    main=(f'<div style="display:flex;gap:24px;flex:1;min-height:0"><div style="flex:1;display:flex;flex-direction:column;gap:16px;max-width:760px"><div style="display:flex;align-items:center;gap:10px"><h1 style="font-size:24px;font-weight:500;flex:1">Intervista su PA-200</h1>{chip("pr","con Marco Bianchi")}{btn("Metti in pausa","","Pause")}</div>'
          +f'<div style="flex:1;display:flex;flex-direction:column;gap:16px;overflow:hidden">{conv}</div>{composer("Rispondi a voce o scrivi…")}</div>'
          +f'<div style="width:340px;display:flex;flex-direction:column;gap:16px">{card("Argomenti",prog)}{draft}</div></div>')
    return page('Intervista',shell(main,'',['eve','Intervista PA-200']),1440,900)
def f12p(): return PP('Intervista PA-200', eve_msg('Quali larghezze producete?')+eve_msg('3, 4 e 5 metri.','me')+eve_msg('Sopra i 4,5 m c’è il montante?')+composer('Rispondi…'), sub='argomento 2 di 6')
# F13 ingestion progress
def ingbody(state=''):
    steps=[('Caricato','3 file · 9,1 MB',True),('Convertito in testo','64 pagine',True),('Letto da eve','pagina 38 di 64',None),('Proposte pronte','—',False)]
    if state=='S': steps=[(a,b if a!='Letto da eve' else '64 pagine',True) for a,b,_ in steps[:3]]+[('Proposte pronte','12 proposte · 2 domande',True)]
    o=''.join(f'<div style="display:flex;gap:12px;align-items:center;padding:8px 0"><span style="width:22px;height:22px;border-radius:9999px;display:flex;align-items:center;justify-content:center;{"background:#1A7F4B;color:#fff" if d else ("background:#F1EFFE;color:#5A4BC9" if d is None else "border:1px solid #C9D2DE")}">{I("Tick02",12) if d else (I("Loading03",12) if d is None else "")}</span><span style="flex:1">{a}</span><span class="m" style="font-size:12px;color:#5B6B7F">{b}</span></div>' for a,b,d in steps)
    if state=='Er': o+=alert('er','Lettura interrotta a pagina 38','Il documento contiene una tabella che non riesco a interpretare. Le 37 pagine lette sono salve.',btn('Riprendi da p. 39'))
    return o
def f13(state=''):
    w=f'<div class="c" style="position:absolute;right:24px;bottom:24px;width:400px;padding:16px;display:flex;flex-direction:column;gap:4px;box-shadow:0 12px 32px rgba(11,29,51,.16)"><div style="display:flex;gap:8px;align-items:center">{chip("ai","eve","SparklesIcon")}<b style="font-weight:500;flex:1">Sto leggendo listino_2027.pdf</b><button class="b bg bi" aria-label="Riduci">{I("ArrowDown01",15)}</button></div>{ingbody(state)}</div>'
    return editor('rule',overlay_html=w)
def f13p(state=''): return PP('PA-200','',over=drawer('Sto leggendo i documenti',ingbody(state)))
# F14 from customer document to quote (R2)
def f14(state=''):
    pos=[('P1','Finestra 2 ante · 1.200 × 1.400','abaco p. 1 · F01 × 6','ok'),('P2','Porta-finestra · 900 × 2.200','abaco p. 1 · PF02 × 2','ok'),('P3','Scorrevole · 3.000 × 2.400','abaco p. 2 · S01','er'),('P4','Persiana alla romana','abaco p. 2 · per F01','wa')]
    rows=''.join(f'<tr><td class="m">{a}</td><td><b style="font-weight:500">{b}</b><div style="font-size:12px;color:#5B6B7F">{c}</div></td><td>{chip(k,{"ok":"valida","er":"non valida","wa":"da completare"}[k])}</td><td><div style="display:flex;gap:4px;justify-content:flex-end">{btn("Apri","bg")}</div></td></tr>' for a,b,c,k in pos)
    tbl=f'<div class="c" style="overflow:hidden"><table class="t"><thead><tr><th>Pos.</th><th>Proposta di eve</th><th>Motore</th><th></th></tr></thead><tbody>{rows}</tbody></table></div>'
    doc=f'<div class="c" style="width:420px;flex-shrink:0;padding:14px;display:flex;flex-direction:column;gap:8px"><span class="m" style="font-size:12px">abaco_villa_rossi.pdf · p. 1</span><div style="height:420px;background:#F7F9FB;border-radius:6px;position:relative">'+''.join(f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;border:2px solid #7F71E6;border-radius:3px"></div>' for x,y,w,h in [(30,40,80,90),(140,40,60,140),(230,60,150,100)])+'</div></div>'
    top=alert('ai','eve ha trovato 4 posizioni in abaco_villa_rossi.pdf','Il motore le ha già controllate. P3 non è valida: lo scorrevole arriva a 2.800 mm di larghezza (R-21).')
    if state=='Er': top=alert('er','Non riesco a leggere le misure','Il documento è una foto inclinata. Prova una scansione o inserisci le posizioni a mano.')
    if state=='L': tbl=sk_table(4,3); top=alert('ai','eve sta leggendo il documento…','Di solito ci vuole meno di un minuto.')
    main=(phead('Da documento a preventivo','eve legge abachi, piante e capitolati e propone le posizioni. Il motore le valida, tu confermi.',btn('Aggiungi le 2 valide al preventivo','bp','Invoice01'),chips=chip('pr','R2'),eyebrow='PR-2026-0415 · Villa Rossi')
          +top+f'<div style="display:flex;gap:20px">{f"<div style=\'flex:1\'>{tbl}</div>"}{doc}</div>')
    return page('Da documento',shell(main,'Preventivi',['Vendite','Preventivi','PR-2026-0415'],'R2'),1440,900)
def f14p(): return PP('Da documento', alert('ai','4 posizioni trovate','P3 non è valida (R-21).')+plist([('P1 · Finestra 2 ante × 6','abaco p. 1',chip('ok','valida')),('P3 · Scorrevole 3.000','abaco p. 2',chip('er','non valida'))]), sub='PR-2026-0415', bottom=pbar(('bp','Aggiungi le 2 valide')))
# F15 eve settings per product (R2)
def f15():
    body=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:16px">{card("Fonti che eve può usare",toggle("listino_2027.pdf",True)+toggle("scheda_PA200.pdf",True)+toggle("listino_2026.pdf",False,"Vecchio: escluso dalle risposte"))}</div>'
          +f'<div style="display:flex;flex-direction:column;gap:16px">{card("Cosa può fare eve",toggle("Proporre modifiche alla bozza",True)+toggle("Generare test",True)+toggle("Rispondere ai venditori nel configuratore",True,"R2 · assistente di configurazione"))}{card("Limiti",field("Proposte per richiesta","20",mono=True)+field("Budget su questo prodotto","30,00 € / mese",mono=True))}</div></div>')
    main=phead(P,'Cosa eve legge e cosa può fare su questo prodotto. Non può mai pubblicare: serve sempre una persona.',btn('Salva','bp'),chips=chip('pr','R2'),eyebrow='PA-200 · eve')+body
    return DS(main,['Prodotti','PA-200','eve'],rel='R2')
def f15p(): return PP('eve · PA-200', toggle('listino_2027.pdf',True)+toggle('listino_2026.pdf',False)+toggle('Proporre modifiche',True)+toggle('Generare test',True)+field('Budget','30,00 € / mese',mono=True), bottom=pbar(('bp','Salva')))
SCREENS=[
 dict(id='F1',name='Pannello di eve',rel='R1',uses=['sheet','agent-message','agent-approval','composer','drawer (telefono)'],desktop=f1,phone=f1p,states={'L':('eve sta leggendo',lambda: f1('L'),'d'),'E':('Prima conversazione',f1_E,'d'),'Er':('eve non disponibile',lambda: f1('Er'),'d'),'Erp':('eve non disponibile · telefono',lambda: f1p('Er'),'phone')}),
 dict(id='F2',name='Carica documenti',rel='R1',uses=['dialog','file-input','progress','alert'],desktop=f2,phone=f2p,states={'L':('Caricamento',lambda: f2('L'),'d'),'Er':('File non leggibile',lambda: f2('Er'),'d'),'S':('Letti',lambda: f2('S'),'d')}),
 dict(id='F3',name='Revisione della bozza AI',rel='R1',uses=['data-table','agent-approval','document viewer','stat'],desktop=f3,phone=f3p,states={'L':('Caricamento',f3_L,'d'),'E':('Tutto deciso',f3_E,'d'),'Er':('Conflitto con il motore',lambda: f3('Er'),'d')}),
 dict(id='F4',name='Domande aperte di eve',rel='R1',uses=['sheet','button-group'],desktop=f4,phone=f4p,states={'E':('Nessuna domanda',lambda: f4(True),'d')}),
 dict(id='F5',name='Proposta di modifica di eve',rel='R1',uses=['dialog','code-diff','stat'],desktop=f5,phone=f5p),
 dict(id='F6',name='Report di coerenza',rel='R2',uses=['stat','data-table','empty'],desktop=f6,phone=f6p,states={'L':('Caricamento',f6_L,'d'),'E':('Tutto coerente',f6_E,'d')}),
 dict(id='F7',name='Conoscenza: fonti e ricerca',rel='R2',uses=['search','agent-message','data-table'],desktop=f7,phone=f7p,states={'L':('Caricamento',f7_L,'d'),'E':('Vuoto',f7_E,'d')}),
 dict(id='F8',name='Proposte di manutenzione',rel='R3',uses=['code-diff','stat'],desktop=f8,phone=f8p,states={'E':('Nessuna proposta',f8_E,'d')}),
 dict(id='F9',name='Attività di eve',rel='R1',uses=['stat','data-table','empty'],desktop=f9,phone=f9p,states={'L':('Caricamento',f9_L,'d'),'E':('Vuoto',f9_E,'d')}),
 dict(id='F10',name='Fonti del prodotto',rel='R1',uses=['data-table','empty'],desktop=f10,phone=f10p,states={'L':('Caricamento',f10_L,'d'),'E':('Vuoto',f10_E,'d')}),
 dict(id='F11',name='Documento con provenienza',rel='R1',uses=['document viewer','highlight','card'],desktop=f11,phone=f11p,states={'L':('Caricamento',lambda: f11('L'),'d'),'Er':('Pagina non leggibile',lambda: f11('Er'),'d')}),
 dict(id='F12',name='Intervista di discovery',rel='R1',uses=['agent-message','composer','checklist'],desktop=f12,phone=f12p,states={'L':('Trascrizione',lambda: f12('L'),'d')}),
 dict(id='F13',name='Avanzamento della lettura',rel='R1',uses=['toast','steps','drawer (telefono)'],desktop=f13,phone=f13p,states={'Er':('Lettura interrotta',lambda: f13('Er'),'d'),'S':('Proposte pronte',lambda: f13('S'),'d')}),
 dict(id='F14',name='Da documento a preventivo',rel='R2',uses=['data-table','document viewer','alert'],desktop=f14,phone=f14p,states={'L':('eve sta leggendo',lambda: f14('L'),'d'),'Er':('Documento illeggibile',lambda: f14('Er'),'d')}),
 dict(id='F15',name='Impostazioni di eve sul prodotto',rel='R2',uses=['switch','field'],desktop=f15,phone=f15p),
]
