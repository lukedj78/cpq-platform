from common import *
from area_d import editor, prod_tabs, S as DS
from area_f import evepanel, proposal, src
P='Pergola bioclimatica PB-300'
def PP(title, main, **k): return phone_page(title, main, **k)
TC=[('T-01','Larghezza 5.000 richiede montante','larghezza=5000','montante_centrale = richiesto','ok','manuale'),('T-02','A incasso esclude profondità 3.500','installazione=a_incasso, profondita=3500','non valida · C-12','ok','manuale'),('T-03','Prezzo 4.000 × 3.500 RAL 7016','4000 × 3500, RAL 7016','prezzo = 8.412,00 €','er','eve'),('T-04','LED disponibili solo con motore','led=sì, motore=no','non valida · R-11','ok','eve'),('T-05','Profondità minima 2.000','profondita=1999','fuori dominio','ok','manuale')]
def e1(over=''):
    rows=[(f'<span class="m">{a}</span>',f'<b style="font-weight:500">{b}</b>',f'<span class="m" style="font-size:12px">{c}</span>',f'<span class="m" style="font-size:12px">{d}</span>',chip('ok','passa','Tick02') if k=='ok' else chip('er','fallisce','AlertCircle'),chip('ai','eve','SparklesIcon') if o=='eve' else chip('ne','manuale')) for a,b,c,d,k,o in TC]
    main=(phead(P,'',btn('Proposte di eve','ba','SparklesIcon')+btn('Nuovo test','','Add01')+btn('Esegui tutti','bp','Play'),eyebrow='PB-300 · bozza #14')+prod_tabs('Test')
          +f'<div style="display:flex;gap:16px">{stat("Test","42")}{stat("Passano","41","","")}{stat("Falliscono","1","T-03")}{stat("Regole coperte","15 / 17","88 %")}</div>'
          +table(['ID','Caso','Input','Atteso','Ultimo esito','Origine'],rows))
    return DS(main,['Prodotti','PB-300','Test'],over=over) if False else page('Test',shell(main,'Prodotti',['Prodotti','PB-300','Test']) if not over else f'<div style="position:relative;width:1440px;height:900px">{shell(main,"Prodotti",["Prodotti","PB-300","Test"])}{over}</div>',1440,900)
def e1_L(): return DS(sk_head(3)+sk('560px',30)+sk_cards(4,96)+sk_table(5,5),['Prodotti','PB-300','Test'])
def e1_E(): return DS(phead(P,'',eyebrow='PB-300')+prod_tabs('Test')+empty('TestTube01','Nessun test','I test bloccano l’invio in revisione se una regola cambia comportamento. eve può proporne una prima serie partendo dal modello e dai documenti.',btn('Scrivi un test','','Add01')+btn('Chiedi a eve','ba','SparklesIcon'),boxed=True),['Prodotti','PB-300','Test'])
def e1p(): return PP('Test · PB-300', f'<div style="display:flex;gap:8px">{stat("Passano","41")}{stat("Falliscono","1")}</div>'+plist([(f'{a} · {b}',d,chip('ok','passa') if k=='ok' else chip('er','fallisce')) for a,b,c,d,k,o in TC]), sub='bozza #14', bottom=pbar(('',I('Add01',16)+'Nuovo'),('bp',I('Play',16)+'Esegui tutti')))
# E2 test editor (sheet)
def e2body(err=False):
    b=(field('Nome','Prezzo 4.000 × 3.500 RAL 7016')+'<span class="lb" style="margin:0">Input</span>'
       +''.join(f'<div style="display:grid;grid-template-columns:140px 1fr;gap:8px;align-items:center"><span class="m" style="font-size:12px">{a}</span><div class="in" style="height:30px"><span class="m">{v}</span></div></div>' for a,v in [('larghezza','4000'),('profondita','3500'),('colore','RAL 7016')])
       +'<span class="lb" style="margin:0">Atteso</span>'+f'<div style="display:grid;grid-template-columns:140px 1fr;gap:8px;align-items:center"><span class="m" style="font-size:12px">prezzo</span><div class="in" style="height:30px{";border-color:#C8253A" if err else ""}"><span class="m">8.412,00 €</span></div></div>')
    if err: b+=alert('er','Fallisce: il motore calcola 8.447,00 €','Differenza di 35,00 € su «lamelle»: la tabella prezzi è cambiata nella bozza #14. Aggiorna l’atteso o controlla la tabella.',btn('Usa 8.447,00 €'))
    else: b+=chip('ok','passa con la bozza #14 · 6 ms','Tick02')
    return b
def e2(err=False): return e1(over=overlay(sheet('Test T-03',e2body(err),btn('Elimina','bd')+btn('Esegui','','Play')+btn('Salva','bp'),w=480),align='right'))
def e2p(err=False): return PP('Test · PB-300','',over=fulldrawer('Test T-03',e2body(err),pbtn('Salva','bp')))
# E3 run report
def e3(state=''):
    if state=='L':
        body=f'<div class="c" style="padding:18px;display:flex;flex-direction:column;gap:10px"><b style="font-weight:500">Esecuzione in corso · 28 di 42</b><div style="height:8px;border-radius:9999px;background:#EEF2F7;overflow:hidden"><div style="width:66%;height:100%;background:#533AFD"></div></div></div>'+sk_table(5,4)
    else:
        fails=[('T-03','Prezzo 4.000 × 3.500 RAL 7016','8.412,00 €','8.447,00 €','lamelle: tabella prezzi cambiata')] if state!='S' else []
        body=f'<div style="display:flex;gap:16px">{stat("Passati",str(42-len(fails)),"",)}{stat("Falliti",str(len(fails)))}{stat("Durata","412 ms","motore v4 → bozza #14")}{stat("Firma",'<span style="font-size:16px">a91f3c2 → 7d21be0</span>')}</div>'
        if state=='S': body+=alert('ok','42 test su 42 passano','La bozza #14 si può inviare in revisione.',btn('Invia in revisione','bp','Sent'))
        else: body+=table(['Test','Caso','Atteso','Ottenuto','Perché'],[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',f'<span class="m" style="color:#B81F33">{d}</span>',e) for a,b,c,d,e in fails])+alert('in','La spiegazione viene dal motore','Per ogni test fallito vedi quali Rule e Constraint hanno deciso, con i valori in gioco.')
        if state=='Er': body=alert('er','L’esecuzione si è fermata','Il modello della bozza non è valido (2 errori in C-03). Correggi nell’editor e riesegui.',btn('Apri l’editor','','FlowConnection'))
    main=phead('Esecuzione #128','',btn('Riesegui','','Refresh'),eyebrow='PB-300 · Test')+body
    return DS(main,['Prodotti','PB-300','Test','#128'])
def e3p(): return PP('Esecuzione #128', stat('Passati','41')+stat('Falliti','1')+plist([('T-03 · Prezzo 4.000 × 3.500','atteso 8.412 · ottenuto 8.447',chip('er','fallito'))]), sub='PB-300')
# E4 simulate
def e4(state=''):
    left=''.join(f'<div style="display:grid;grid-template-columns:160px 1fr;gap:10px;align-items:center;padding:4px 0"><span style="font-size:13px">{a}</span><div class="in" style="height:32px"><span class="m" style="flex:1">{b}</span>{I("ArrowDown01",13)}</div></div>' for a,b in [('Larghezza','5.000 mm'),('Profondità','3.500 mm'),('Installazione','a incasso'),('Lamelle','orientabili'),('Colore','RAL 7016'),('LED','sì')])
    trace=(f'<div class="c m" style="padding:14px;font-size:12px;line-height:1.9;background:#F8FAFD">'
           '<span style="color:#1A7F4B">✓</span> R-07 larghezza 5000 &gt; 4500 ⇒ montante_centrale = richiesto<br>'
           '<span style="color:#B81F33">✗</span> C-12 installazione = a_incasso ⇒ profondita ≤ 3000 · <b>violato</b> (3500)<br>'
           '<span style="color:#1A7F4B">✓</span> R-11 led = sì ⇒ motore richiesto · motore = Somfy io<br>'
           '<span style="color:#5B6B7F">·</span> F-01 prezzo_base = tab_prezzi[5000][3500] = 7.420,00<br>'
           '<span style="color:#5B6B7F">·</span> F-04 maggiorazione_ral = 8 % · 593,60</div>')
    res=f'<div style="display:flex;gap:16px">{stat("Esito","non valida","1 vincolo violato")}{stat("Prezzo","—","non calcolato se non valida")}{stat("Motore","9 ms","bozza #14")}</div>'
    if state=='L': trace=sk('100%',180,10); res=sk_cards(3,90)
    main=(phead('Simula una configurazione','Prova qualsiasi combinazione e guarda passo per passo cosa decide il motore.',btn('Salva come test','','Add01')+btn('Apri nel configuratore','','SlidersHorizontal'),eyebrow='PB-300 · bozza #14')
          +f'<div style="display:grid;grid-template-columns:420px 1fr;gap:24px"><div class="c" style="padding:16px 18px">{left}</div><div style="display:flex;flex-direction:column;gap:16px">{res}{trace}</div></div>')
    return DS(main,['Prodotti','PB-300','Simula'])
def e4p(): return PP('Simula', kv('Larghezza','5.000 mm')+kv('Installazione','a incasso')+alert('er','Non valida','C-12: profondità 3.500 > 3.000.')+'<div class="c m" style="font-size:11px;line-height:1.8;padding:10px;background:#F8FAFD">✓ R-07 montante richiesto<br>✗ C-12 violato<br>✓ R-11 motore</div>', sub='PB-300 · bozza #14', bottom=pbar(('bp','Salva come test')))
# E5 tests proposed by eve
def e5body(state=''):
    if state=='L': return eve_msg('<span style="color:#5B6B7F">Sto leggendo il modello e il listino per proporti dei test…</span>')+sk('100%',110,10)+sk('100%',110,10)
    if state=='E': return empty('CheckmarkCircle02','Nessun test da aggiungere','Le 17 regole sono già coperte dai tuoi test.')
    return (eve_msg('Ho trovato 2 regole senza test. Ti propongo 3 casi; il motore li ha già eseguiti sulla bozza.')
            +proposal('T-43 · R-14 sensore pioggia richiede motore',[('Input','sensore=sì, motore=no'),('Atteso','non valida · R-14')],src('listino_2027.pdf','p. 22'))
            +proposal('T-44 · R-16 LED oltre 6 m',[('Input','larghezza=6000, led=sì'),('Atteso','2 alimentatori')],src('scheda_PB300.pdf','p. 9')))
def e5(state=''): return e1(over=evepanel(e5body(state),title='Test proposti da eve',sub='PB-300 · bozza #14'))
def e5p(): return PP('Test · PB-300','',over=fulldrawer('Test proposti da eve',e5body()))
# E6 run history
RUNS=[('#128','oggi 10:44','bozza #14','41/42','412 ms','Luca D.'),('#127','oggi 09:10','bozza #14','42/42','398 ms','eve'),('#126','ieri','v4','42/42','401 ms','CI · pubblicazione')]
def e6():
    rows=[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',chip('ok' if d=='42/42' else 'er',d),f'<span class="m">{e}</span>',f) for a,b,c,d,e,f in RUNS]
    return DS(phead(P,'',eyebrow='PB-300 · Test')+prod_tabs('Test')+'<div class="seg" style="align-self:flex-start"><span>Casi</span><span class="on">Esecuzioni</span><span>Copertura</span></div>'+table(['Esecuzione','Quando','Modello','Esito','Durata','Avviata da'],rows),['Prodotti','PB-300','Test','Esecuzioni'])
def e6_L(): return DS(sk_head(0)+sk('520px',30)+sk_table(4,5),['Prodotti','PB-300','Test'])
def e6_E(): return DS(phead(P,'',eyebrow='PB-300 · Test')+prod_tabs('Test')+empty('Play','Nessuna esecuzione','Esegui i test: ogni esecuzione resta qui con modello, firma e risultati.',btn('Esegui tutti','bp','Play'),boxed=True),['Prodotti','PB-300','Test'])
def e6p(): return PP('Esecuzioni', plist([(f'{a} · {c}',f'{b} · {f}',chip('ok' if d=='42/42' else 'er',d)) for a,b,c,d,e,f in RUNS]), sub='PB-300')
# E7 rule coverage (R2)
def e7(state=''):
    rules=[('R-07 montante centrale','6','ok'),('R-11 LED richiede motore','3','ok'),('R-14 sensore pioggia','0','er'),('R-16 LED oltre 6 m','0','er'),('C-12 incasso e profondità','4','ok'),('F-04 maggiorazione RAL','2','ok')]
    t=table(['Regola','Test che la attivano','Copertura'],[(f'<b style="font-weight:500">{a}</b>',f'<span class="m">{b}</span>',chip('ok','coperta') if k=='ok' else chip('er','mai attivata')) for a,b,k in rules],right=(1,))
    main=phead(P,'',btn('Chiedi a eve i test mancanti','ba','SparklesIcon'),chips=chip('pr','R2'),eyebrow='PB-300 · Copertura')+f'<div style="display:flex;gap:16px">{stat("Copertura","88 %","15 su 17")}{stat("Mai attivate","2")}</div>'+(sk_table(6,3) if state=='L' else t)
    return DS(main,['Prodotti','PB-300','Test','Copertura'],rel='R2')
def e7p(): return PP('Copertura', stat('Copertura','88 %','15 su 17')+plist([('R-14 sensore pioggia','0 test',chip('er','mai')),('R-16 LED oltre 6 m','0 test',chip('er','mai')),('R-07 montante','6 test',chip('ok','ok'))]), sub='PB-300')
# E8 batch simulation (R2)
def e8(state=''):
    t=table(['Riga','Configurazione','Esito','Prezzo','Note'],[(f'<span class="m">{a}</span>',b,chip(k,c),f'<span class="m">{d}</span>',e) for a,b,c,d,e,k in [('1','4.000 × 3.500 · RAL 7016','valida','8.412,00 €','','ok'),('2','5.000 × 3.500 · incasso','non valida','—','C-12','er'),('3','3.000 × 3.000 · addossata','valida','5.120,00 €','','ok'),('4','6.500 × 4.000','non valida','—','fuori dominio larghezza','er')]],right=(3,))
    top=f'<div style="display:flex;gap:16px">{stat("Righe","1.240")}{stat("Valide","1.102","88,9 %")}{stat("Non valide","138")}{stat("Tempo","2,1 s","motore 1,7 ms per riga")}</div>'
    if state=='L': top=f'<div class="c" style="padding:16px"><b style="font-weight:500">Simulazione in corso · 640 di 1.240</b><div style="height:8px;border-radius:9999px;background:#EEF2F7;margin-top:10px;overflow:hidden"><div style="width:52%;height:100%;background:#533AFD"></div></div></div>'; t=sk_table(4,4)
    if state=='Er': top=alert('er','Il CSV ha colonne sconosciute','«larg_cm» non corrisponde a nessun attributo. Collega la colonna o rinominala in «larghezza».',btn('Collega colonne'))
    main=phead('Simulazione in blocco','Carica un CSV di configurazioni reali e vedi cosa direbbe il motore con la bozza, prima di pubblicarla.',btn('Scarica risultati','','Download04')+btn('Carica CSV','bp','Upload04'),chips=chip('pr','R2'),eyebrow='PB-300 · bozza #14')+top+t
    return DS(main,['Prodotti','PB-300','Simula','In blocco'],rel='R2')
def e8p(): return PP('Simulazione in blocco', stat('Valide','1.102','su 1.240')+plist([('Riga 2 · 5.000 × 3.500 incasso','C-12',chip('er','non valida')),('Riga 4 · 6.500 × 4.000','fuori dominio',chip('er','non valida'))]), sub='PB-300', bottom=pbar(('bp','Carica CSV')))
SCREENS=[
 dict(id='E1',name='Casi di test',rel='R1',uses=['data-table','stat','badge','empty'],desktop=e1,phone=e1p,states={'L':('Caricamento',e1_L,'d'),'E':('Vuoto',e1_E,'d')}),
 dict(id='E2',name='Editor del caso di test',rel='R1',uses=['sheet','field','alert','drawer (telefono)'],desktop=e2,phone=e2p,states={'Er':('Test che fallisce',lambda: e2(True),'d'),'Erp':('Fallisce · telefono',lambda: e2p(True),'phone')}),
 dict(id='E3',name='Report di esecuzione',rel='R1',uses=['stat','data-table','progress','alert'],desktop=e3,phone=e3p,states={'L':('In corso',lambda: e3('L'),'d'),'Er':('Esecuzione fermata',lambda: e3('Er'),'d'),'S':('Tutti passano',lambda: e3('S'),'d')}),
 dict(id='E4',name='Simula una configurazione',rel='R1',uses=['native-select','trace','stat'],desktop=e4,phone=e4p,states={'L':('Calcolo',lambda: e4('L'),'d')}),
 dict(id='E5',name='Test proposti da eve',rel='R1',uses=['sheet','agent-approval'],desktop=e5,phone=e5p,states={'L':('eve sta preparando',lambda: e5('L'),'d'),'E':('Niente da proporre',lambda: e5('E'),'d')}),
 dict(id='E6',name='Storico delle esecuzioni',rel='R1',uses=['data-table','segmented-control','empty'],desktop=e6,phone=e6p,states={'L':('Caricamento',e6_L,'d'),'E':('Vuoto',e6_E,'d')}),
 dict(id='E7',name='Copertura delle regole',rel='R2',uses=['data-table','stat'],desktop=e7,phone=e7p,states={'L':('Caricamento',lambda: e7('L'),'d')}),
 dict(id='E8',name='Simulazione in blocco',rel='R2',uses=['file-input','data-table','progress'],desktop=e8,phone=e8p,states={'L':('In corso',lambda: e8('L'),'d'),'Er':('Colonne sconosciute',lambda: e8('Er'),'d')}),
]
