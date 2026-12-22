from common import *
from area_d import drawing
P='Pergola bioclimatica PB-300'
ENG='<span class="chip ne m" style="font-size:11px">{}motore v4 · a91f3c2 · 11 ms</span>'.format(I('CpuIcon',12) if False else '')
def eng(ms='11 ms', ok=True): return f'<span class="chip {"ok" if ok else "er"}" style="font-family:Geist Mono,monospace;font-size:11px">{I("Tick02" if ok else "AlertCircle",12)}motore v4 · a91f3c2 · {ms}</span>'
def S(main, crumbs, active='Configura', rel='R1', over='', **k):
    inner=shell(main, active, crumbs, rel, **k)
    if over: inner=f'<div style="position:relative;width:1440px;height:900px">{inner}{over}</div>'
    return page(' / '.join(crumbs), inner, 1440, 900)
def PS(main, title, **k): return page(title, phone_shell(main, title, **k), 390, 844)
def eur(x): return f'<span class="m">{x} €</span>'

# ---------- G2 configurator ----------
STEPS=[('Dimensioni','4.000 × 3.500 mm',True),('Struttura','autoportante',None),('Copertura','lamelle orientabili',False),('Colore','RAL 7016',False),('Accessori','—',False),('Montaggio','—',False)]
def steps_nav(cur=1):
    o=''
    for i,(t,v,done) in enumerate(STEPS):
        on=i==cur; d=i<cur
        mark=I('Tick02',12) if d else str(i+1)
        o+=(f'<a href="#" style="display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:8px;color:#0B1D33;{"background:#F3F5FF;" if on else ""}">'
            f'<span class="m" style="width:22px;height:22px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-size:11px;{"background:#533AFD;color:#fff" if (on or d) else "border:1px solid #C9D2DE;box-sizing:border-box;color:#5B6B7F"}">{mark}</span>'
            f'<span style="flex:1;line-height:1.3"><span style="display:block;font-size:14px;font-weight:{500 if on else 400}">{t}</span><span style="font-size:12px;color:#5B6B7F">{v if (d or on) else "da scegliere"}</span></span></a>')
    return o
def opt(title, sub, price, on=False, off=False):
    st='border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF;' if on else ('background:#F7F9FB;color:#8A97A8;' if off else '')
    rp=(f'<a href="#" style="font-size:12px;display:inline-flex;gap:4px;align-items:center">{I("HelpCircle",13)}Perché non è disponibile?</a>' if off else f'<span class="m" style="font-size:12px;color:#4A5A6E">{price}</span>')
    return (f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px;{st}"><div style="display:flex;gap:8px;align-items:center"><span class="cb {"on" if on else ""}" style="border-radius:9999px">{I("Tick02",11) if on else ""}</span><b style="font-weight:500;flex:1;{"color:#8A97A8" if off else ""}">{title}</b>{I("SquareLock02",14) if off else ""}</div>'
            f'<div style="font-size:12px;color:{"#8A97A8" if off else "#5B6B7F"}">{sub}</div>{rp}</div>')
def summary(price='8.412,00', ms='11 ms', ok=True, extra=''):
    lines=[('Base PB-300','6.180,00'),('Montante centrale · R-07','420,00'),('Lamelle orientabili · 18 pz','1.260,00'),('RAL 7016 · maggiorazione 8%','552,00')]
    l=''.join(f'<div style="display:flex;gap:10px;font-size:13px;padding:6px 0"><span style="flex:1;color:#253B53">{a}</span><span class="m">{b} €</span></div>' for a,b in lines)
    return (f'<aside style="width:340px;flex-shrink:0;border-left:1px solid #E3E8EF;padding:20px;display:flex;flex-direction:column;gap:14px;box-sizing:border-box">'
            f'<div class="ml">Riepilogo</div><div style="border-bottom:1px solid #EEF2F7;padding-bottom:6px">{l}</div>'
            f'<div style="display:flex;align-items:baseline;gap:8px"><span style="flex:1;font-size:13px;color:#5B6B7F">Prezzo di listino, IVA esclusa</span><span class="m" style="font-size:26px;font-weight:500;letter-spacing:-0.02em">{price} €</span></div>'
            f'<div style="display:flex;gap:6px;flex-wrap:wrap">{eng(ms,ok)}</div>{extra}'
            f'<div class="hint" style="margin-top:0">Prezzo e scelte disponibili li calcola il motore: stessa configurazione, stesso risultato.</div>'
            f'<div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">{btn("Aggiungi al preventivo","bp","Invoice01")}{btn("Salva configurazione","","FloppyDisk")}</div></aside>')
def config_body(view=None):
    dims=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Larghezza","4.000 mm",hint="Consentito da 2.000 a 6.000 mm",mono=True)}{field("Profondità","3.500 mm",hint="Consentito da 2.000 a 4.500 mm",mono=True)}</div>')
    inst=(f'<div><span class="lb">Tipo di installazione</span><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">{opt("Autoportante","4 montanti, nessun fissaggio a parete","incluso",on=True)}{opt("Addossata","2 montanti, fissata alla facciata","−340,00 €")}{opt("A incasso","Tra due pareti esistenti","",off=True)}</div></div>')
    mont=(f'<div class="c" style="padding:12px 14px;display:flex;gap:12px;align-items:center"><span style="color:#533AFD">{I("SquareLock02",18)}</span><div style="flex:1"><div style="font-weight:500">Montante centrale</div><div style="font-size:12px;color:#5B6B7F">Obbligatorio oltre 3.600 mm di larghezza · regola <span class="m">R-07</span></div></div><span class="sw on" role="switch" aria-checked="true" aria-disabled="true" aria-label="Montante centrale"></span></div>')
    prev=f'<div class="c" style="padding:12px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:8px;align-items:center"><span class="ml" style="flex:1">Disegno 2D · generato dal motore</span><div class="seg"><span class="on">Pianta</span><span>Prospetto</span></div></div>{drawing(480,250,caption="PIANTA · PB-300")}</div>'
    return (view+dims+mont+inst) if view else (dims+mont+inst+prev)
def g2(over='', price='8.412,00', ok=True, ms='11 ms', top='', view=None):
    center=(f'<div style="flex:1;min-width:0;padding:20px 28px;display:flex;flex-direction:column;gap:16px;overflow:hidden">{top}<div style="display:flex;align-items:center;gap:10px"><span class="ml">Passo 2 di 6</span><h2 style="font-size:20px;font-weight:500;flex:1">Struttura</h2>{btn("Indietro","","ArrowLeft01")}{btn("Avanti","bp")}</div>{config_body(view)}</div>')
    left=f'<nav aria-label="Passi" style="width:230px;flex-shrink:0;border-right:1px solid #E3E8EF;padding:16px 12px;display:flex;flex-direction:column;gap:2px;box-sizing:border-box"><div class="ml" style="padding:0 10px 8px">{P}</div>{steps_nav(1)}</nav>'
    main=f'<div style="display:flex;flex:1;min-height:0">{left}{center}{summary(price,ms,ok)}</div>'
    return S(main,['Vendite','Configura',P],pad='0',gap=0,over=over,right_extra=f'<div class="seg"><span class="on">Guidata</span><span>Compatta <span class="chip pr" style="height:16px;font-size:10px">R2</span></span></div>')
def g2_L():
    left='<div style="width:230px;border-right:1px solid #E3E8EF;padding:16px;display:flex;flex-direction:column;gap:14px;box-sizing:border-box">'+''.join(sk('100%',36) for _ in range(6))+'</div>'
    center='<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:16px">'+sk('240px',22)+'<div style="display:flex;gap:14px">'+sk('50%',56)+sk('50%',56)+'</div>'+sk('100%',56)+'<div style="display:flex;gap:10px">'+sk('33%',96)+sk('33%',96)+sk('33%',96)+'</div>'+sk('100%',260)+'</div>'
    right='<div style="width:340px;border-left:1px solid #E3E8EF;padding:20px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box">'+''.join(sk('100%',14) for _ in range(5))+sk('60%',30)+'</div>'
    return S(f'<div style="display:flex;flex:1;min-height:0" aria-busy="true">{left}{center}{right}</div>',['Vendite','Configura',P],pad='0',gap=0)
def g2_Er():
    top=alert('er','Il motore non ha risposto','Hai cambiato la profondità, ma il calcolo non è arrivato in tempo. Restano valide le scelte e il prezzo di prima. Codice <span class="m">ENG-504 · req 2c81d0</span>',btn('Riprova','','Refresh'))
    return g2(top=top,ok=False,ms='timeout 2.000 ms')
def g2p(view=None):
    m=(f'<div style="display:flex;gap:4px">'+''.join(f'<span style="flex:1;height:4px;border-radius:9999px;background:{"#533AFD" if i<2 else "#DDE3EB"}"></span>' for i in range(6))+'</div>'
       f'<div class="ml">Passo 2 di 6 · Struttura</div>{view or ""}{field("Larghezza","4.000 mm",hint="Da 2.000 a 6.000 mm",mono=True)}{field("Profondità","3.500 mm",hint="Da 2.000 a 4.500 mm",mono=True)}'
       f'{opt("Autoportante","4 montanti, nessun fissaggio a parete","incluso",on=True)}{opt("Addossata","2 montanti, fissata alla facciata","−340,00 €")}{opt("A incasso","Tra due pareti esistenti","",off=True)}')
    bottom=(f'<div style="flex-shrink:0;display:flex;gap:12px;align-items:center;padding:12px 16px 28px;border-top:1px solid #E3E8EF"><div style="flex:1"><div class="m" style="font-size:18px;font-weight:500">8.412,00 €</div><div class="m" style="font-size:11px;color:#5B6B7F">motore v4 · 11 ms</div></div><button class="b bp" style="height:46px;padding:0 24px">Avanti</button></div>')
    return PS(m,'PB-300',sub='Configura',back=True,bottom=bottom)

# ---------- G3 why unavailable ----------
def g3():
    body=(f'<p style="color:#253B53">Il motore ha escluso questa scelta. Ecco le regole che la bloccano, con i valori della tua configurazione.</p>'
          f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;gap:8px;align-items:center">{chip("ne","Vincolo","SquareLock02")}<span class="m" style="font-size:12px">R-12 · v4</span></div>'
          f'<div class="m" style="font-size:13px;background:#F7F9FB;border-radius:6px;padding:10px">installazione = "a_incasso" ⇒ profondita ≤ 3.000</div>'
          f'<div style="font-size:13px">Hai scelto profondità <b class="m" style="font-weight:500">3.500 mm</b>, che supera il limite di 500 mm.</div></div>'
          f'<span class="lb" style="margin:0">Per renderla disponibile</span>'
          f'<div class="c" style="padding:12px 14px;display:flex;gap:12px;align-items:center"><div style="flex:1"><div style="font-weight:500">Porta la profondità a 3.000 mm</div><div style="font-size:12px;color:#5B6B7F">Cambia 1 scelta · il resto resta com’è</div></div><span class="m" style="font-size:13px">−610,00 €</span></div>'
          f'<div class="hint" style="margin:0">Spiegazione calcolata dal motore, non da eve. {eng("3 ms")}</div>')
    return g2(over=overlay(dialog('Perché “A incasso” non è disponibile',body,btn('Chiudi')+btn('Applica e scegli A incasso','bp'),w=560,icon='HelpCircle')))

# ---------- G1 configurations ----------
CF=[('CFG-2412-7KQ','Pergola PB-300','Bianchi Costruzioni',chip('ok','valida'),'8.412,00','widget · oggi 10:42'),
    ('CFG-2412-3MX','Tenda a bracci TB-120','Rossi Maria',chip('pr','in preventivo'),'2.140,00','Giulia · ieri'),
    ('CFG-2412-9AD','Tenda a caduta TC-80','Hotel Lido',chip('wa','incompleta'),'—','Marco · 2 gg fa'),
    ('CFG-2411-4TT','Pergola PB-300','Ristorante Il Faro',chip('ne','v3 · da ricalcolare'),'10.960,00','Giulia · 3 sett. fa')]
def g1():
    rows=[(f'<span class="m">{a}</span>',b,c,d,eur(e) if e!='—' else '—',f'<span style="color:#5B6B7F">{f}</span>',f'<button class="b bg bi" aria-label="Altre azioni">{I("MoreHorizontal",16)}</button>') for a,b,c,d,e,f in CF]
    main=(phead('Configurazioni','Ogni configurazione salvata, dal team o dal widget sul sito. Il codice la riapre identica.',btn('Apri da codice','','QrCode')+btn('Nuova configurazione','bp','Add01'))
          +f'<div style="display:flex;gap:10px"><div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}Cerca per codice, cliente o prodotto</div><div class="seg"><span class="on">Tutte 128</span><span>Valide 96</span><span>Incomplete 21</span><span>Dal widget 34</span></div></div>'
          +table(['Codice','Prodotto','Cliente','Stato','Prezzo','Origine',''],rows,right=(4,)))
    return S(main,['Vendite','Configurazioni'],'Configurazioni')
def g1_L(): return S(sk_head()+'<div style="display:flex;gap:10px">'+sk('320px',36)+sk('380px',36)+'</div>'+sk_table(7,6),['Vendite','Configurazioni'],'Configurazioni')
def g1_E(): return S(phead('Configurazioni','')+empty('SlidersHorizontal','Nessuna configurazione salvata','Configura un prodotto per un cliente, oppure aspetta le prime dal widget sul tuo sito. Se il cliente ti manda un codice, aprilo da qui.',btn('Apri da codice','','QrCode')+btn('Configura un prodotto','bp','SlidersHorizontal'),boxed=True),['Vendite','Configurazioni'],'Configurazioni')
def g1p(): return PS(f'<div class="in" style="height:44px;color:#5B6B7F">{I("Search01",16)}Cerca codice o cliente</div>'+''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between"><span class="m" style="font-size:13px">{a}</span>{d}</div><div style="font-weight:500">{b}</div><div style="display:flex;justify-content:space-between;font-size:12px;color:#5B6B7F"><span>{c}</span><span class="m">{e} €</span></div></div>' for a,b,c,d,e,f in CF),'Configurazioni',bottom=pbar(('',I('QrCode',16)+'Da codice'),('bp',I('Add01',16)+'Nuova')))

# ---------- G14 open from code ----------
def g14():
    body=(field('Codice configurazione','CFG-2411-4TT',mono=True,icon='QrCode',hint='Lo trovi nell’email del cliente o sotto il configuratore del sito.')
          +f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:4px"><div style="display:flex;gap:8px;align-items:center"><b style="font-weight:500;flex:1">Pergola PB-300 · 5.000 × 4.000</b>{chip("ne","creata con v3")}</div>{kv("Cliente","Ristorante Il Faro",False)}{kv("Origine","widget · 28 nov",False)}{kv("Prezzo con v3","10.960,00 €")}{kv("Prezzo con v4 (attuale)","11.240,00 €")}</div>'
          +alert('wa','Il listino è cambiato dalla v3','Il motore ha ricalcolato con la versione pubblicata oggi: stesse scelte, +280,00 € per il nuovo prezzo delle lamelle. Puoi anche riaprirla con la v3.'))
    return S(phead('Configurazioni',''),['Vendite','Configurazioni'],'Configurazioni',over=overlay(dialog('Apri da codice',body,btn('Annulla')+btn('Aggiungi al preventivo','','Invoice01')+btn('Apri nel configuratore','bp'),w=600,icon='QrCode')))

# ---------- G5 quotes ----------
Q=[('PR-2026-0412','Bianchi Costruzioni','1',chip('ne','bozza'),'10.262,64','oggi'),('PR-2026-0410','Hotel Lido','5',chip('pr','inviato'),'38.420,00','ieri'),('PR-2026-0402','Rossi Maria','1',chip('ok','accettato'),'2.611,00','12 dic'),('PR-2026-0391','Ristorante Il Faro','2',chip('wa','scade fra 3 gg'),'13.712,80','2 dic'),('PR-2026-0377','Studio Verdi','1',chip('er','scaduto'),'5.870,00','14 nov')]
def g5():
    rows=[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',d,eur(e),f'<span style="color:#5B6B7F">{f}</span>') for a,b,c,d,e,f in Q]
    main=(phead('Preventivi','Più posizioni, voci extra, disegni e PDF. Ogni prezzo viene dal motore, versione per versione.',btn('Esporta','','Download04')+btn('Nuovo preventivo','bp','Add01'))
          +f'<div style="display:flex;gap:16px">{stat("Aperti","12","187.400 € in totale")}{stat("Inviati questo mese","19")}{stat("Tasso di accettazione","42 %","ultimi 90 gg")}{stat("Scadono questa settimana","3","",)}</div>'
          +f'<div style="display:flex;gap:10px"><div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}Cerca numero o cliente</div><div class="seg"><span class="on">Tutti 36</span><span>Bozze 5</span><span>Inviati 12</span><span>Accettati 14</span></div></div>'
          +table(['Numero','Cliente','Posizioni','Stato','Totale','Aggiornato'],rows,right=(2,4)))
    return S(main,['Vendite','Preventivi'],'Preventivi')
def g5_L(): return S(sk_head()+sk_cards(4,96)+sk_table(6,5),['Vendite','Preventivi'],'Preventivi')
def g5_E(): return S(phead('Preventivi','')+empty('Invoice01','Nessun preventivo','Un preventivo raccoglie una o più configurazioni e voci extra come trasporto o montaggio. Parti da una configurazione o creane uno vuoto.',btn('Da una configurazione','','SlidersHorizontal')+btn('Nuovo preventivo','bp','Add01'),boxed=True),['Vendite','Preventivi'],'Preventivi')
def g5p(): return PS(''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between"><span class="m" style="font-size:13px">{a}</span>{d}</div><div style="font-weight:500">{b}</div><div style="display:flex;justify-content:space-between;font-size:12px;color:#5B6B7F"><span>{c} posizioni · {f}</span><span class="m" style="color:#0B1D33">{e} €</span></div></div>' for a,b,c,d,e,f in Q),'Preventivi',bottom=pbar(('bp',I('Add01',16)+'Nuovo preventivo')))

# ---------- G13 quote editor (multi-position) ----------
POS=[('1','Pergola bioclimatica PB-300','4.000 × 3.500 · autoportante · RAL 7016','CFG-2412-7KQ','1','8.412,00'),('2','Tenda a caduta TC-80','2.400 × 2.600 · tessuto Tempotest · motore','CFG-2412-5RB','3','1.148,00'),('3','Tenda a bracci TB-120','4.500 × 3.000 · telecomando','CFG-2412-8JN','1','2.140,00')]
EXTRA=[('Trasporto · zona B','da tabella zone_consegna','1','180,00'),('Montaggio in quota','voce libera','1','450,00')]
def thumb(): return f'<span style="width:56px;height:40px;border:1px solid #E3E8EF;border-radius:6px;display:inline-flex;overflow:hidden;flex-shrink:0">{drawing(56,40)}</span>'
def g13(over=''):
    prow=''.join(f'<tr><td class="m">{n}</td><td><div style="display:flex;gap:12px;align-items:center">{thumb()}<div><div style="font-weight:500">{t}</div><div style="font-size:12px;color:#5B6B7F">{d}</div><div class="m" style="font-size:11px;color:#5B6B7F">{c}</div></div></div></td><td class="m" style="text-align:right">{q}</td><td class="m" style="text-align:right">{p} €</td><td><button class="b bg bi" aria-label="Azioni posizione">{I("MoreHorizontal",16)}</button></td></tr>' for n,t,d,c,q,p in POS)
    erow=''.join(f'<tr><td>{I("Add01",14)}</td><td><div style="font-weight:500">{t}</div><div style="font-size:12px;color:#5B6B7F">{d}</div></td><td class="m" style="text-align:right">{q}</td><td class="m" style="text-align:right">{p} €</td><td><button class="b bg bi" aria-label="Azioni voce">{I("MoreHorizontal",16)}</button></td></tr>' for t,d,q,p in EXTRA)
    tbl=(f'<div class="c" style="overflow:hidden"><table class="t"><thead><tr><th style="width:40px">Pos.</th><th>Configurazione</th><th style="text-align:right">Q.tà</th><th style="text-align:right">Importo</th><th style="width:40px"></th></tr></thead><tbody>{prow}'
         f'<tr><td colspan="5" style="background:#F7F9FB" class="ml">Voci extra</td></tr>{erow}</tbody></table>'
         f'<div style="display:flex;gap:8px;padding:12px 16px">{btn("Aggiungi posizione","","SlidersHorizontal")}{btn("Da codice","","QrCode")}{btn("Voce extra","","Add01")}</div></div>')
    tot=''.join(kv(a,b) for a,b in [('Posizioni','13.996,00 €'),('Voci extra','630,00 €'),('Sconto cliente · 5 %','−731,30 €'),('Imponibile','13.894,70 €'),('IVA 22 %','3.056,83 €')])
    right=card('Totale',tot+f'<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="color:#5B6B7F">Totale</span><span class="m" style="font-size:24px;font-weight:500">16.951,53 €</span></div><div>{eng("18 ms")}</div><div class="hint" style="margin:0">Ricalcolato a ogni modifica. Sconti oltre il 10 % chiedono approvazione da R2.</div>',extra='width:340px;flex-shrink:0')
    main=(phead('PR-2026-0412','',btn('Anteprima PDF','','View')+btn('Invia al cliente','bp','Sent'),chips=chip('ne','bozza'),eyebrow='Preventivo · Bianchi Costruzioni · valido fino al 18 gen')
          +f'<div style="display:flex;gap:20px;align-items:flex-start;min-height:0"><div style="flex:1;min-width:0">{tbl}</div>{right}</div>')
    return S(main,['Vendite','Preventivi','PR-2026-0412'],'Preventivi',over=over)
def g13_extra():
    body=(f'<div class="seg"><span class="on">Da tabella dati</span><span>Voce libera</span></div>{select("Tabella","zone_consegna")}{select("Riga","Zona B · Lombardia, Piemonte · 180,00 €")}{field("Quantità","1",mono=True)}'
          +'<div class="hint" style="margin:0">Le voci da tabella restano legate alla riga: se il listino cambia, il motore lo segnala.</div>')
    return g13(over=overlay(dialog('Aggiungi voce extra',body,btn('Annulla')+btn('Aggiungi','bp'),w=520,icon='Add01')))
def g13p():
    m=''.join(f'<div class="c" style="padding:12px;display:flex;gap:12px;align-items:center">{thumb()}<div style="flex:1;min-width:0"><div style="font-weight:500;font-size:14px">{n}. {t}</div><div style="font-size:12px;color:#5B6B7F">q.tà {q}</div></div><span class="m" style="font-size:13px">{p} €</span></div>' for n,t,d,c,q,p in POS)
    m+=card('Voci extra',''.join(kv(t,p+' €') for t,d,q,p in EXTRA),pad=14)+card('Totale',kv('Imponibile','13.894,70 €')+kv('Totale IVA inclusa','16.951,53 €'),pad=14)
    return PS(m,'PR-2026-0412',sub='Bianchi Costruzioni · bozza',back=True,bottom=pbar(('',I('Add01',16)+'Posizione'),('bp',I('Sent',16)+'Invia')))

# ---------- G4 preview + PDF ----------
def a4():
    rows=''.join(f'<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #EEF2F7;font-size:11px">{thumb()}<div style="flex:1"><b style="font-weight:500">{n}. {t}</b><div style="color:#5B6B7F">{d}</div></div><span class="m">{q} ×</span><span class="m" style="width:72px;text-align:right">{p} €</span></div>' for n,t,d,c,q,p in POS[:1])
    return (f'<div style="width:520px;height:740px;background:#fff;box-shadow:0 8px 24px rgba(11,29,51,.12);padding:36px 40px;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;font-size:11px">'
            f'<div style="display:flex;justify-content:space-between"><div><div style="font-weight:600;font-size:14px">Aurora Tende e Pergole</div></div><div style="text-align:right"><div class="ml">Preventivo</div><div class="m" style="font-size:13px">PR-2026-0412</div><div style="color:#5B6B7F">19 dic 2026</div></div></div>'
            f'<div style="background:#F7F9FB;border-radius:6px;padding:10px"><b style="font-weight:500">Bianchi Costruzioni S.r.l.</b></div>{rows}'
            f'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;margin-top:6px"><span>Imponibile <span class="m">8.412,00 €</span></span><span>IVA 22 % <span class="m">1.850,64 €</span></span><b class="m" style="font-size:14px;font-weight:500">10.262,64 €</b></div>'
            f'<div style="margin-top:auto;border-top:1px solid #E3E8EF;padding-top:8px;color:#5B6B7F" class="m">Calcolato con PB-300 v4 · firma a91f3c2 · pagina 1 di 1</div></div>')
def g4(rel='R1'):
    side=card('Invio',field('A','email del cliente',ph=True)+select('Modello email','Preventivo standard')+f'<div style="display:flex;gap:8px">{btn("Scarica PDF","","Download04")}{btn("Invia","bp","Sent")}</div>')
    side+=card('Stato',''.join(f'<div style="display:flex;gap:10px;font-size:13px;padding:4px 0"><span style="width:8px;height:8px;border-radius:9999px;background:{c};margin-top:6px"></span><span style="flex:1">{t}</span><span class="m" style="font-size:12px;color:#5B6B7F">{w}</span></div>' for t,w,c in [('Creato da Giulia','09:12','#8A97A8'),('Prezzi calcolati · versione 4','09:12','#533AFD'),('In attesa di invio','—','#C9D2DE')]))
    if rel!='R1':
        side+=card('Margine e consegna',kv('Margine','31,4 %')+kv('Costo da distinta base','9.532,00 €')+kv('Consegna stimata','12 feb 2027',False),action=chip('pr','R2'))
    main=(phead('PR-2026-0412','',btn('Modifica','','PencilEdit02'),chips=chip('ne','bozza')+chip('ne','Riproducibile'),eyebrow='Anteprima del preventivo')
          +f'<div style="display:flex;gap:24px;flex:1;min-height:0"><div style="flex:1;background:#EEF1F5;border-radius:10px;display:flex;justify-content:center;padding:20px;overflow:hidden">{a4()}</div><div style="width:360px;display:flex;flex-direction:column;gap:16px">{side}</div></div>')
    return S(main,['Vendite','Preventivi','PR-2026-0412','Anteprima'],'Preventivi',rel=rel)
def g4_L(): return S(sk_head(1)+'<div style="display:flex;gap:24px;flex:1"><div style="flex:1;background:#EEF1F5;border-radius:10px;display:flex;justify-content:center;padding:20px">'+sk('520px',640,4,'background:#fff')+'</div><div style="width:360px;display:flex;flex-direction:column;gap:16px">'+sk('100%',200,10)+sk('100%',140,10)+'</div></div>',['Vendite','Preventivi','PR-2026-0412','Anteprima'],'Preventivi')

# ---------- G6/G7 customers ----------
# By name, as the app lists them. Every customer is on the base price list until the price lists (D30, D31) come.
C=[('BC','Bianchi Costruzioni','Impresa edile · Bergamo','Listino base','4','52.300,00'),('HL','Hotel Lido','Hotel · Rimini','Listino base','2','38.420,00'),('RI','Ristorante Il Faro','Ristorazione · Genova','Listino base','2','13.712,80'),('RM','Rossi Maria','Privato · Milano','Listino base','1','2.611,00')]
def g6_main():
    rows=[(person(a,b,c),d,f'<span class="m">{e}</span>',eur(f)) for a,b,c,d,e,f in C]
    return phead('Clienti','Aziende e privati a cui fai preventivi, con il loro listino.',btn('Importa CSV','','Upload04')+btn('Nuovo cliente','bp','Add01'))+f'<div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}Cerca clienti</div>'+table(['Cliente','Listino','Preventivi','Valore preventivato'],rows,right=(2,3))
def g6(): return S(g6_main(),['Vendite','Clienti'],'Clienti')
def g6_L(): return S(sk_head()+sk('320px',36)+sk_table(6,4),['Vendite','Clienti'],'Clienti')
def g6_E(): return S(phead('Clienti','')+empty('UserGroup','Nessun cliente','Aggiungi i clienti a mano o importali da un CSV. Le richieste dal sito creano il cliente da sole.',btn('Importa CSV','','Upload04')+btn('Nuovo cliente','bp','Add01'),boxed=True),['Vendite','Clienti'],'Clienti')
def g6p(): return PS(''.join(f'<div class="c" style="padding:14px;display:flex;justify-content:space-between;align-items:center">{person(a,b,d)}<span class="m" style="font-size:12px">{e}</span></div>' for a,b,c,d,e,f in C),'Clienti',bottom=pbar(('bp',I('Add01',16)+'Nuovo cliente')))
def g7(rel='R1'):
    info=card('Anagrafica',kv('Partita IVA','01987650163')+kv('Email','ufficio@bianchicostruzioni.it',False)+kv('Telefono','035 123 4567')+kv('Indirizzo','Via Roma 4, Bergamo',False))
    # The discounts of a customer's own price list come with D31.
    pl=card('Listino applicato',kv('Listino','Listino base',False)+'<div class="hint" style="margin:0">Il motore applica il listino a ogni configurazione per questo cliente.</div>')
    if rel!='R1': pl+=card('Condizioni commerciali',kv('Pagamento','30 gg fine mese',False)+kv('Fido','25.000 €')+kv('Esposizione attuale','8.200 €'),action=chip('pr','R2'))
    q=table(['Numero','Stato','Totale'],[(f'<span class="m">{a}</span>',d,eur(e)) for a,b,c,d,e,f in Q[:3]],right=(2,))
    main=(phead('Bianchi Costruzioni','',btn('Modifica','','PencilEdit02')+btn('Nuovo preventivo','bp','Add01'),eyebrow='Cliente · impresa edile')+tabs(['Panoramica','Preventivi','Configurazioni','Attività'],'Panoramica')
          +f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:20px">{info}</div><div style="display:flex;flex-direction:column;gap:20px">{pl}</div></div>{q}')
    return S(main,['Vendite','Clienti','Bianchi Costruzioni'],'Clienti',rel=rel)
def g7_L(): return S(sk_head(2)+sk('400px',30)+'<div style="display:flex;gap:20px">'+sk('50%',200,10)+sk('50%',200,10)+'</div>'+sk_table(3,3),['Vendite','Clienti','…'],'Clienti')

# ---------- G8 requests from site ----------
RQ=[('Luca Marini','Pergola PB-300 · 5.000 × 4.000','CFG-2412-7KQ','oggi 10:42',True),('Sara Conti','Tenda a bracci TB-120','CFG-2412-2LP','ieri 18:10',False),('B&B La Corte','Tenda a caduta TC-80 × 4','CFG-2412-6WE','17 dic',False)]
def g8():
    lst=''.join(f'<a href="#" style="display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-bottom:1px solid #EEF2F7;color:#0B1D33;{"background:#F3F5FF" if s else ""}"><div style="display:flex;gap:8px"><b style="font-weight:{600 if s else 500};flex:1">{n}</b><span style="font-size:12px;color:#5B6B7F">{w}</span></div><span style="font-size:13px;color:#253B53">{p}</span><span class="m" style="font-size:11px;color:#5B6B7F">{c}</span></a>' for n,p,c,w,s in RQ)
    det=(f'<div style="display:flex;gap:10px;align-items:center"><h2 style="font-size:20px;font-weight:500;flex:1">Luca Marini</h2>{chip("pr","nuova")}{btn("Archivia","","Archive")}{btn("Crea preventivo","bp","Invoice01")}</div>'
         f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">{card("Contatto",kv("Email","l.marini@esempio.it",False)+kv("Telefono","333 000 1122")+kv("CAP","24121")+kv("Messaggio","Per il dehors del bar, vorrei montaggio a marzo.",False))}'
         f'{card("Configurazione dal sito",kv("Codice","CFG-2412-7KQ")+kv("Prodotto","Pergola PB-300 v4",False)+kv("Prezzo di listino","11.240,00 €")+f"<div>{eng()}</div>")}</div>'
         f'<div class="c" style="padding:12px">{drawing(860,260)}</div>')
    main=(phead('Richieste dal sito','Arrivano dal widget sul tuo sito, con la configurazione già fatta dal cliente.')
          +f'<div style="display:flex;gap:0;flex:1;min-height:0" class="c"><div style="width:320px;border-right:1px solid #E3E8EF;overflow:hidden"><div style="padding:10px"><div class="seg"><span class="on">Nuove 3</span><span>Gestite</span><span>Archiviate</span></div></div>{lst}</div><div style="flex:1;min-width:0;padding:20px;display:flex;flex-direction:column;gap:16px;overflow:hidden">{det}</div></div>')
    return S(main,['Vendite','Richieste dal sito'],'Richieste dal sito')
def g8_L(): return S(sk_head(0)+'<div class="c" style="display:flex;flex:1"><div style="width:320px;border-right:1px solid #E3E8EF;padding:14px;display:flex;flex-direction:column;gap:16px">'+''.join(sk('100%',44) for _ in range(5))+'</div><div style="flex:1;padding:20px;display:flex;flex-direction:column;gap:16px">'+sk('300px',24)+'<div style="display:flex;gap:20px">'+sk('50%',180,10)+sk('50%',180,10)+'</div>'+sk('100%',240,10)+'</div></div>',['Vendite','Richieste dal sito'],'Richieste dal sito')
def g8_E(): return S(phead('Richieste dal sito','')+empty('Inbox','Ancora nessuna richiesta','Quando un visitatore configura un prodotto sul tuo sito e chiede un preventivo, la richiesta arriva qui con il codice della configurazione.',btn('Imposta il widget','bp','CodeSquare'),boxed=True),['Vendite','Richieste dal sito'],'Richieste dal sito')
def g8p(): return PS(''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:4px"><div style="display:flex;justify-content:space-between"><b style="font-weight:500">{n}</b><span style="font-size:12px;color:#5B6B7F">{w}</span></div><span style="font-size:13px">{p}</span><span class="m" style="font-size:11px;color:#5B6B7F">{c}</span></div>' for n,p,c,w,s in RQ),'Richieste dal sito')

# ---------- R2: G9 eve assistant, G10 fix, G11/G12 approvals ----------
def g9(state=''):
    msgs=eve_msg('Mi serve una pergola per il dehors di un ristorante, 5 metri per 4, antracite, con luci.','me')
    if state=='L':
        msgs+=eve_msg('<span style="color:#5B6B7F">Sto preparando una proposta e la passo al motore per il controllo…</span>')+sk('100%',120,10)
    elif state=='Er':
        msgs+=eve_msg('Ho proposto larghezza 7.000 mm per coprire anche l’ingresso.')+alert('er','Il motore ha respinto la proposta','Larghezza 7.000 mm supera il massimo di 6.000 mm · regola <span class="m">R-02</span>. Niente è stato cambiato nella configurazione.')+eve_msg('Posso proporti due pergole affiancate da 3.500 mm, oppure restare a 6.000 mm. Quale preferisci?')
    else:
        prop=''.join(f'<div style="display:flex;gap:8px;font-size:13px;padding:5px 0;border-bottom:1px solid #EEF2F7"><span style="flex:1;color:#5B6B7F">{a}</span><span class="m">{b}</span></div>' for a,b in [('Larghezza','5.000 mm'),('Profondità','4.000 mm'),('Colore','RAL 7016'),('Accessori','LED perimetrali')])
        msgs+=eve_msg('Ecco una proposta. Il motore l’ha già controllata.')+f'<div class="c" style="padding:12px;border-color:#D9D3FB;display:flex;flex-direction:column;gap:8px"><div style="display:flex;gap:6px">{chip("ai","Proposta di eve","SparklesIcon")}{chip("ok","valida","Tick02")}</div>{prop}<div style="display:flex;justify-content:space-between;font-size:13px"><span>Nuovo prezzo</span><b class="m" style="font-weight:500">11.240,00 €</b></div><div class="hint" style="margin:0">Fonte: richiesta del cliente · catalogo PB-300 v4</div><div style="display:flex;gap:8px">{btn("Scarta")}{btn("Applica 4 scelte","bp")}</div></div>'
    body=f'<div style="flex:1;display:flex;flex-direction:column;gap:14px;overflow:hidden">{msgs}</div>{composer("Descrivi cosa serve al cliente…")}'
    return g2(over=overlay(sheet('Assistente di configurazione',body),align='right'))
def g10(state=''):
    if state=='L': body='<p style="color:#5B6B7F">Il motore cerca la correzione più piccola…</p>'+sk('100%',90,10)+sk('100%',90,10)
    elif state=='E': body=alert('wa','Nessuna correzione trovata','Non esiste una configurazione valida che mantenga RAL 7016 e A incasso con 6.000 mm. Togli uno dei vincoli che hai fissato.')+''.join(f'<div class="c" style="padding:10px 12px;display:flex;gap:10px;align-items:center">{I("SquareLock02",15)}<span style="flex:1">{t}</span>{btn("Sblocca","bg")}</div>' for t in ['Colore RAL 7016','Installazione a incasso','Larghezza 6.000 mm'])
    else:
        alts=''.join(f'<div class="c" style="padding:14px;display:flex;gap:12px;align-items:center;{"border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF" if i==0 else ""}"><div style="flex:1"><div style="font-weight:500">{t}</div><div style="font-size:12px;color:#5B6B7F">{d}</div></div><span class="m" style="font-size:13px">{p}</span></div>' for i,(t,d,p) in enumerate([('Correzione minima · 1 scelta','Profondità 3.500 → 3.000 mm','−610,00 €'),('Alternativa · 1 scelta','Installazione a incasso → autoportante','+0,00 €'),('Alternativa · 2 scelte','Addossata, profondità 3.200 mm','−520,00 €')]))
        body=f'<p>La configurazione ha 1 conflitto: <b style="font-weight:500">A incasso</b> con profondità <span class="m">3.500 mm</span> (regola <span class="m">R-12</span>).</p>{alts}<div class="hint" style="margin:0">Calcolate dal motore, ordinate per numero di scelte cambiate. {eng("24 ms")}</div>'
    return g2(over=overlay(dialog('Correggi la configurazione',body,btn('Annulla')+btn('Applica','bp'),w=600,icon='Wrench01')),rel='R2') if False else g2(over=overlay(dialog('Correggi la configurazione',body,btn('Annulla')+btn('Applica','bp'),w=600,icon='Wrench01')))
AP=[('PR-2026-0410','Hotel Lido','Giulia','14 %','38.420,00','oggi'),('PR-2026-0405','Bianchi Costruzioni','Marco','12 %','21.300,00','ieri')]
def g11():
    rows=[(f'<span class="m">{a}</span>',b,c,f'<span class="m">{d}</span>',eur(e),f,btn('Rifiuta','bg')+btn('Approva','bp')) for a,b,c,d,e,f in AP]
    return S(phead('Approvazioni','Preventivi con sconti oltre il limite del venditore. Il motore li blocca finché qualcuno approva.')+'<div class="seg" style="align-self:flex-start"><span class="on">Da decidere 2</span><span>Decise</span></div>'+table(['Preventivo','Cliente','Chiesto da','Sconto','Totale','Quando',''],rows,right=(3,4)),['Vendite','Approvazioni'],'Approvazioni',rel='R2')
def g11_L(): return S(sk_head(0)+sk('200px',32)+sk_table(4,6),['Vendite','Approvazioni'],'Approvazioni',rel='R2')
def g11_E(): return S(phead('Approvazioni','')+empty('Stamp01','Niente da approvare','Quando un venditore supera il suo sconto massimo, la richiesta arriva qui.',boxed=True),['Vendite','Approvazioni'],'Approvazioni',rel='R2')
def g12(state=''):
    if state=='S': body=alert('ok','Richiesta inviata a Paola (responsabile vendite)','Il preventivo resta in bozza finché non decide. Ti avvisiamo per email.'); act=btn('Chiudi','bp')
    else:
        body=(field('Sconto richiesto','14 %',mono=True,err='Oltre il limite assoluto del 20 % non si può chiedere.' if state=='Er' else None,hint='' if state=='Er' else 'Il tuo limite è 10 %. Serve l’approvazione di un responsabile.')
              +f'<div><label>Motivo</label><div class="in" style="height:72px;align-items:flex-start;padding-top:8px">Cliente ricorrente, ordine di 5 pergole entro marzo.</div></div>'+kv('Margine dopo lo sconto','24,1 %'))
        if state=='Er': body=body.replace('14 %','24 %')
        act=btn('Annulla')+btn('Invia richiesta','bp','Sent')
    return g13(over=overlay(dialog('Chiedi l’approvazione dello sconto',body,act,w=520,icon='Stamp01')))

def g4p_sent():
    # Sent, waiting for the answer: on a phone the bar records it (Luca, 2026-12-22); the PDF stays as an icon.
    paper=('<div style="background:#EEF1F5;border-radius:10px;padding:12px;display:flex;justify-content:center"><div style="width:250px;height:340px;background:#fff;box-shadow:0 4px 12px rgba(11,29,51,.1);padding:14px;box-sizing:border-box;font-size:8px;display:flex;flex-direction:column;gap:6px"><b style="font-size:10px">Aurora Tende e Pergole</b><span class="m">PR-2026-0412</span>'
           +''.join(f'<div style="display:flex;justify-content:space-between;border-bottom:1px solid #EEF2F7;padding:3px 0"><span>{n}. {t}</span><span class="m">{p} €</span></div>' for n,t,d,c,q,p in POS[:1])
           +'<b class="m" style="align-self:flex-end;font-size:10px;margin-top:auto">10.262,64 €</b></div></div>')
    bar=('<div style="flex-shrink: 0; display: flex; gap: 8px; padding: 12px 16px 28px; background: #fff; border-top: 1px solid #E3E8EF">'
         +f'<button class="b bi" style="height: 46px; width: 46px" aria-label="PDF">{I("Download04",16)}</button>'
         +f'<button class="b" style="flex: 1; height: 46px">{I("Cancel01",16)}Rifiutato</button>'
         +f'<button class="b" style="flex: 1; height: 46px">{I("Tick02",16)}Accettato</button></div>')
    return phone_page('PR-2026-0412',paper+kv('Stato','inviato',False)+kv('Versione','v4 · a91f3c2'),sub='Anteprima',bottom=bar)
SCREENS=[
 dict(id='G1',name='Configurazioni',rel='R1',uses=['data-table','segmented-control','empty','skeleton'],desktop=g1,phone=g1p,states={'L':('Caricamento',g1_L,'d'),'E':('Vuoto',g1_E,'d')}),
 dict(id='G2',name='Configuratore',rel='R1',uses=['stepper','field','radio-card','switch','segmented-control','badge','motore'],desktop=g2,phone=g2p,states={'L':('Caricamento',g2_L,'d'),'Er':('Errore del motore',g2_Er,'d')}),
 dict(id='G3',name='Perché non è disponibile',rel='R1',uses=['dialog','code','badge'],desktop=g3),
 dict(id='G14',name='Apri da codice',rel='R1',uses=['dialog','field','alert'],desktop=g14),
 dict(id='G13',name='Preventivo: posizioni e voci extra',rel='R1',uses=['data-table','card','dialog','segmented-control'],desktop=g13,phone=g13p,states={'x':('Voce extra',g13_extra,'d')}),
 dict(id='G4',name='Anteprima del preventivo',rel='R1 (+R2)',uses=['document preview','card','timeline'],desktop=g4,states={'L':('Caricamento',g4_L,'d'),'r2':('Con margine e consegna R2',lambda: g4('R2'),'d'),'Sp':('Inviato · telefono: Accettato o Rifiutato',g4p_sent,'phone')}),
 dict(id='G5',name='Preventivi',rel='R1',uses=['data-table','stat','segmented-control','empty'],desktop=g5,phone=g5p,states={'L':('Caricamento',g5_L,'d'),'E':('Vuoto',g5_E,'d')}),
 dict(id='G6',name='Clienti',rel='R1',uses=['data-table','empty'],desktop=g6,phone=g6p,states={'L':('Caricamento',g6_L,'d'),'E':('Vuoto',g6_E,'d')}),
 dict(id='G7',name='Scheda cliente',rel='R1 (+R2)',uses=['tabs','card','data-table'],desktop=g7,states={'L':('Caricamento',g7_L,'d'),'r2':('Con condizioni R2',lambda: g7('R2'),'d')}),
 dict(id='G8',name='Richieste dal sito',rel='R1',uses=['inbox list','card','segmented-control'],desktop=g8,phone=g8p,states={'L':('Caricamento',g8_L,'d'),'E':('Vuoto',g8_E,'d')}),
 dict(id='G9',name='Assistente di configurazione',rel='R2',uses=['sheet','agent-message','agent-approval','composer'],desktop=g9,states={'L':('eve sta preparando',lambda: g9('L'),'d'),'Er':('Proposta respinta dal motore',lambda: g9('Er'),'d')}),
 dict(id='G10',name='Correggi la configurazione',rel='R2',uses=['dialog','radio-card'],desktop=g10,states={'L':('Calcolo',lambda: g10('L'),'d'),'E':('Nessuna correzione',lambda: g10('E'),'d')}),
 dict(id='G11',name='Approvazioni dei preventivi',rel='R2',uses=['data-table','segmented-control','empty'],desktop=g11,states={'L':('Caricamento',g11_L,'d'),'E':('Vuoto',g11_E,'d')}),
 dict(id='G12',name='Richiesta di approvazione sconto',rel='R2',uses=['dialog','field'],desktop=g12,states={'Er':('Errore',lambda: g12('Er'),'d'),'S':('Inviata',lambda: g12('S'),'d')}),
]

# ================= additions: full coverage =================
def PP(title, main, **k): return phone_page(title, main, **k)
def qrows(): return plist([(f'{n}. {t}',f'q.tà {q} · <span class="m">{c}</span>',f'<span class="m">{p} €</span>') for n,t,d,c,q,p in POS])
# G13 phone drawer for extra item
def g13_extra_p(): return PP('PR-2026-0412', qrows(), over=drawer('Aggiungi voce extra', '<div class="seg"><span class="on">Da tabella dati</span><span>Voce libera</span></div>'+select('Tabella','zone_consegna')+select('Riga','Zona B · 180,00 €')+field('Quantità','1',mono=True), pbtn('Aggiungi','bp')))
# G15 send quote
def g15(state=''):
    if state=='S':
        body=alert('ok','Preventivo inviato a ufficio@bianchicostruzioni.it','Con il PDF in allegato e il link per vederlo online. Lo trovi nello storico del preventivo.'); act=btn('Chiudi','bp')
    else:
        body=(field('A','ufficio@bianchicostruzioni.it',err='Indirizzo non valido: manca il dominio.' if state=='Er' else None)+field('Cc','giulia@auroratende.it')+select('Modello','Preventivo standard')
              +f'<div><label>Messaggio</label><div class="in" style="height:88px;align-items:flex-start;padding-top:8px">Buongiorno, in allegato il preventivo per le tre posizioni concordate in sopralluogo…</div></div>'
              +f'<div class="c" style="padding:10px 12px;display:flex;gap:10px;align-items:center">{I("File01",18)}<span class="m" style="flex:1;font-size:13px">PR-2026-0412.pdf · 3 pagine · 412 KB</span>{chip("ok","riproducibile")}</div>')
        if state=='Er': body=body.replace('ufficio@bianchicostruzioni.it','ufficio@bianchi')
        act=btn('Annulla')+btn('Invia','bp','Sent')
    return S(phead('PR-2026-0412',''),['Vendite','Preventivi','PR-2026-0412'],'Preventivi',over=overlay(dialog('Invia il preventivo',body,act,w=600,icon='Sent')))
def g15p(state=''):
    body=field('A','ufficio@bianchicostruzioni.it')+select('Modello','Preventivo standard')+f'<div class="c" style="padding:10px;display:flex;gap:8px;align-items:center">{I("File01",16)}<span class="m" style="font-size:12px">PR-2026-0412.pdf · 3 pagine</span></div>'
    if state=='S': body=alert('ok','Preventivo inviato','Con PDF e link online.')
    return PP('PR-2026-0412', qrows(), over=drawer('Invia il preventivo', body, pbtn('Chiudi','bp') if state=='S' else pbtn('Invia','bp','Sent')))
# G16 revisions
REV=[('Rev. 3','oggi 10:40','Giulia','Ricalcolo con PB-300 v4','16.951,53','bozza'),('Rev. 2','12 dic','Giulia','Sconto cliente 5 %, aggiunto montaggio in quota','16.320,10','inviata'),('Rev. 1','9 dic','Marco','Prima versione dopo il sopralluogo','15.890,00','sostituita')]
def g16():
    rows=[(f'<b style="font-weight:500">{a}</b>',f'<span class="m">{b}</span>',person(c[:2].upper(),c),d,eur(e),chip('ne' if f!='inviata' else 'pr',f),btn('Confronta','bg')) for a,b,c,d,e,f in REV]
    main=(phead('PR-2026-0412','Ogni invio crea una revisione: prezzi, versioni dei modelli e PDF restano come allora.',btn('Confronta Rev. 2 e 3','','GitCompare'),chips=chip('ne','bozza'),eyebrow='Revisioni del preventivo')
          +tabs(['Posizioni','Anteprima','Revisioni','Attività'],'Revisioni')+table(['Revisione','Data','Autore','Cambiamenti','Totale','Stato',''],rows,right=(4,))
          +alert('in','Perché il totale è cambiato tra Rev. 2 e Rev. 3','Il motore ha ricalcolato con PB-300 v4: il prezzo delle lamelle è salito di 35,00 €/m². Le scelte del cliente non sono cambiate.'))
    return S(main,['Vendite','Preventivi','PR-2026-0412','Revisioni'],'Preventivi')
def g16p(): return PP('Revisioni', plist([(f'{a} · {f}',f'{b} · {d}',f'<span class="m">{e} €</span>') for a,b,c,d,e,f in REV]), sub='PR-2026-0412')
# G17 new customer
def g17(state=''):
    body=(f'<div class="seg"><span class="on">Azienda</span><span>Privato</span></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Ragione sociale","Studio Verdi Architetti")}{field("Partita IVA","IT0198765" if state=="Er" else "IT01987650163",mono=True,err="La partita IVA deve avere 11 cifre." if state=="Er" else None)}{field("Email","info@studioverdi.it")}{field("Telefono","02 555 0101",mono=True)}{select("Listino","Listino base")}{field("CAP","20121",mono=True,hint="Serve per zona di consegna e trasporto.")}</div>')
    return S(g6_main(),['Vendite','Clienti'],'Clienti',over=overlay(dialog('Nuovo cliente',body,btn('Annulla')+btn('Crea cliente','bp'),w=640,icon='UserAdd01')))
def g17p(state=''): return PP('Clienti', plist([(b,d,'') for a,b,c,d,e,f in C]), back=False, over=drawer('Nuovo cliente', '<div class="seg"><span class="on">Azienda</span><span>Privato</span></div>'+field('Ragione sociale','Studio Verdi Architetti')+field('Partita IVA','IT0198765' if state else 'IT01987650163',mono=True,err='Servono 11 cifre.' if state else None)+select('Listino','Listino base'), pbtn('Crea cliente','bp')))
# G18 choose product
# Only published products: PA-200 has never been published (D1, D43).
PRODS=[('Pergola bioclimatica PB-300','PB-300','v4','Pergole'),('Tenda a bracci TB-120','TB-120','v7','Tende da sole'),('Tenda a caduta TC-80','TC-80','v2','Tende da sole')]
def pimg(w=220,h=120): return f'<div data-picture-slot="cover" style="width:100%;height:{h}px;border-radius:8px;background:#EEF2F7;display:flex;align-items:center;justify-content:center;color:#4A5A6E;font-size:12px">Foto prodotto</div>'
def g18():
    cards=''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:10px">{pimg()}<div style="display:flex;gap:8px;align-items:center"><b style="font-weight:500;flex:1">{n}</b>{chip("ok",v)}</div><div style="font-size:12px;color:#5B6B7F"><span class="m">{c}</span> · {f}</div>{btn("Configura","bp","SlidersHorizontal")}</div>' for n,c,v,f in PRODS)
    main=(phead('Configura','Scegli il configuratore e il prodotto. Vedi solo le versioni pubblicate.',btn('Apri da codice','','QrCode'))
          +f'<div style="display:flex;gap:10px"><div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}Cerca prodotto</div><div class="seg"><span class="on">Tutti 3</span><span>Pergole 1</span><span>Tende da sole 2</span></div></div>'
          +f'<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px">{cards}</div>')
    return S(main,['Vendite','Configura'])
def g18_L(): return S(sk_head(1)+sk('420px',36)+'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">'+''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:10px">{sk("100%",120,8)}{sk("70%",14)}{sk("40%",10)}{sk("100%",34)}</div>' for _ in range(4))+'</div>',['Vendite','Configura'])
def g18_E(): return S(phead('Configura','')+empty('SlidersHorizontal','Nessun prodotto pubblicato','Un prodotto si può configurare quando ha una versione approvata. Chiedi al modellatore di pubblicarne uno.',btn('Vai ai prodotti','bp','Package'),boxed=True),['Vendite','Configura'])
def g18p(): return PP('Configura', psearch('Cerca prodotto')+''.join(f'<div class="c" style="padding:12px;display:flex;gap:12px;align-items:center"><div data-picture-slot="cover" style="width:64px;height:48px;border-radius:6px;background:#EEF2F7"></div><div style="flex:1"><b style="font-weight:500;font-size:14px">{n}</b><div style="font-size:12px;color:#5B6B7F">{f} · {v}</div></div>{I("ArrowRight01",16)}</div>' for n,c,v,f in PRODS), back=False)
# G19 public online quote (end customer)
def pubframe(inner, w=1440, h=900):
    return f'<div style="width:{w}px;height:{h}px;background:#F7F9FB;overflow:hidden;display:flex;flex-direction:column"><header style="height:64px;background:#fff;border-bottom:1px solid #E3E8EF;display:flex;align-items:center;padding:0 40px;gap:12px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#2F6B4F;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">AT</span><b style="font-weight:600">Aurora Tende e Pergole</b><span style="flex:1"></span><span style="font-size:13px;color:#5B6B7F">Preventivo PR-2026-0412</span></header>{inner}</div>'
def g19(state=''):
    rows=''.join(f'<div style="display:flex;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid #EEF2F7">{thumb()}<div style="flex:1"><b style="font-weight:500">{n}. {t}</b><div style="font-size:13px;color:#5B6B7F">{d}</div></div><span class="m">{q} ×</span><span class="m" style="width:100px;text-align:right">{p} €</span></div>' for n,t,d,c,q,p in POS)
    if state=='S': side=alert('ok','Preventivo accettato','Grazie! Aurora Tende e Pergole ti manda la conferma d’ordine entro 2 giorni lavorativi.')
    elif state=='Er': side=alert('er','Questo preventivo è scaduto il 18 gen','I prezzi potrebbero essere cambiati. Chiedi una nuova revisione con un clic.',btn('Chiedi una revisione'))
    else: side=(f'<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="color:#5B6B7F">Totale IVA inclusa</span><span class="m" style="font-size:28px;font-weight:500">16.951,53 €</span></div><div class="hint" style="margin:0">Valido fino al 18 gen 2027</div>'
                f'<label style="display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:13px"><span class="cb on">{I("Tick02",12)}</span>Accetto le condizioni di vendita</label>'
                +btn('Accetta il preventivo','','CheckmarkCircle02','style="background:#2F6B4F;border-color:#2F6B4F;color:#fff;height:44px"')+btn('Scarica il PDF','','Download04','style="height:44px"')+btn('Chiedi una modifica','bg'))
    inner=f'<div style="flex:1;display:flex;gap:32px;padding:32px 120px;min-height:0"><div class="c" style="flex:1;padding:24px 28px;overflow:hidden"><div class="ml">Bianchi Costruzioni S.r.l.</div><h1 style="font-size:26px;font-weight:500;margin:6px 0 12px">Il tuo preventivo</h1>{rows}<div style="padding-top:12px">{kv("Voci extra","630,00 €")}{kv("Sconto 5 %","−731,30 €")}{kv("IVA 22 %","3.056,83 €")}</div></div><div class="c" style="width:360px;padding:24px;display:flex;flex-direction:column;gap:14px;align-self:flex-start">{side}</div></div>'
    return page('Preventivo online',pubframe(inner),1440,900)
def g19p(state=''):
    tot='<div class="c" style="padding:14px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>Totale IVA incl.</span><b class="m" style="font-size:20px;font-weight:500">16.951,53 €</b></div></div>'
    b=pbar(('','PDF'),('bp','Accetta'))
    if state=='S': tot=alert('ok','Preventivo accettato','Ricevi la conferma d’ordine entro 2 giorni.'); b=''
    return page('Preventivo online',phone_shell(plist([(f'{n}. {t}',f'q.tà {q}',f'<span class="m">{p} €</span>') for n,t,d,c,q,p in POS])+tot,'Il tuo preventivo',sub='Aurora Tende e Pergole',actions='',bottom=b),390,844)
# G20/G21/G22 orders
ORD=[('OR-2026-0088','Rossi Maria','PR-2026-0402',chip('pr','in produzione'),'2.611,00','consegna 20 gen'),('OR-2026-0087','Hotel Lido','PR-2026-0388',chip('ok','confermato'),'36.180,00','consegna 3 feb'),('OR-2026-0081','B&B La Corte','PR-2026-0370',chip('ne','consegnato'),'4.420,00','12 dic')]
def g20():
    rows=[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',d,eur(e),f) for a,b,c,d,e,f in ORD]
    main=phead('Ordini','Nascono da un preventivo accettato. Configurazione, prezzi e versione del modello sono bloccati.',btn('Esporta','','Download04'))+f'<div style="display:flex;gap:16px">{stat("Ordini aperti","9")}{stat("Valore aperto","124.300 €")}{stat("Consegne questa settimana","2")}</div>'+table(['Ordine','Cliente','Dal preventivo','Stato','Totale','Consegna'],rows,right=(4,))
    return S(main,['Vendite','Ordini'],'Ordini',rel='R2')
def g20_L(): return S(sk_head(1)+sk_cards(3,96)+sk_table(5,5),['Vendite','Ordini'],'Ordini',rel='R2')
def g20_E(): return S(phead('Ordini','')+empty('PackageDelivered','Nessun ordine','Quando un cliente accetta un preventivo, puoi trasformarlo in ordine con la conferma d’ordine già pronta.',btn('Vai ai preventivi','bp','Invoice01'),boxed=True),['Vendite','Ordini'],'Ordini',rel='R2')
def g20p(): return PP('Ordini', plist([(f'{a}',f'{b} · {f}',d) for a,b,c,d,e,f in ORD]), back=False)
def g21():
    tl=''.join(f'<div style="display:flex;gap:10px;font-size:13px;padding:6px 0"><span style="width:8px;height:8px;border-radius:9999px;background:{c};margin-top:6px"></span><span style="flex:1">{t}</span><span class="m" style="font-size:12px;color:#5B6B7F">{w}</span></div>' for t,w,c in [('Preventivo accettato online','14 dic','#1A7F4B'),('Conferma d’ordine inviata','14 dic','#1A7F4B'),('In produzione · struttura','16 dic','#533AFD'),('Consegna prevista','20 gen','#C9D2DE')])
    main=(phead('OR-2026-0088','',btn('Conferma d’ordine PDF','','Download04')+btn('Invia al gestionale','','Sent'),chips=chip('pr','in produzione'),eyebrow='Ordine · Rossi Maria · da PR-2026-0402')
          +f'<div style="display:grid;grid-template-columns:1.3fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:20px">{table(["Pos.","Configurazione","Codice","Importo"],[("1","Tenda a bracci TB-120 · 4.500 × 3.000","<span class=\'m\'>CFG-2412-3MX</span>",eur("2.140,00"))],right=(3,))}{card("Distinta base",kv("Righe","14")+kv("Articoli","TEL-TMP-450, BRC-120 ×2, MOT-SOM-40…",False),action=chip("pr","R2"))}</div>'
          +f'<div style="display:flex;flex-direction:column;gap:20px">{card("Stato",tl)}{card("Bloccato al momento dell’ordine",kv("Modello","TB-120 v7 · 77c1e0a")+kv("Listino","base 2026")+kv("Totale","2.611,00 €"))}</div></div>')
    return S(main,['Vendite','Ordini','OR-2026-0088'],'Ordini',rel='R2')
def g21_L(): return S(sk_head(2)+'<div style="display:flex;gap:20px">'+sk('60%',300,10)+sk('40%',300,10)+'</div>',['Vendite','Ordini','…'],'Ordini',rel='R2')
def g21p(): return PP('OR-2026-0088', chip('pr','in produzione')+pcard('Posizioni',kv('TB-120 · 4.500 × 3.000','2.140,00 €'))+pcard('Stato',kv('Accettato','14 dic',False)+kv('In produzione','16 dic',False)+kv('Consegna','20 gen',False))+pcard('Bloccato',kv('Modello','TB-120 v7')), sub='Rossi Maria', bottom=pbar(('',I('Download04',16)+'PDF'),('bp','Al gestionale')))
def g22(state=''):
    body=(kv('Preventivo','PR-2026-0402 · accettato il 14 dic',False)+kv('Totale','2.611,00 €')+select('Data di consegna richiesta','20 gen 2027')+toggle('Invia la conferma d’ordine al cliente',True)+toggle('Invia l’ordine al gestionale (webhook order.created)',True))
    if state=='Er': body=alert('er','Il modello TB-120 v7 è stato deprecato','Il motore deve ricalcolare con la v8 prima di creare l’ordine: prezzo +42,00 €.',btn('Ricalcola'))+body
    return S(phead('PR-2026-0402',''),['Vendite','Preventivi','PR-2026-0402'],'Preventivi',rel='R2',over=overlay(dialog('Trasforma in ordine',body,btn('Annulla')+btn('Crea l’ordine','bp','PackageDelivered'),w=560,icon='PackageDelivered')))
def g22p(): return PP('PR-2026-0402', plist([('1. Tenda a bracci TB-120','q.tà 1','<span class="m">2.140,00 €</span>')]), over=drawer('Trasforma in ordine', kv('Totale','2.611,00 €')+select('Consegna richiesta','20 gen 2027')+toggle('Conferma al cliente',True), pbtn('Crea l’ordine','bp')))
# G23 compact configurator
def g23():
    groups=[('Dimensioni',[('Larghezza','4.000 mm'),('Profondità','3.500 mm'),('Altezza','2.600 mm')]),('Struttura',[('Installazione','Autoportante'),('Montante centrale','sì · R-07')]),('Copertura',[('Lamelle','orientabili · 18'),('Motore','Somfy io')]),('Colore',[('Struttura','RAL 7016'),('Lamelle','RAL 9010')]),('Accessori',[('LED','perimetrali'),('Sensore pioggia','sì')]),('Montaggio',[('Montaggio','incluso'),('Zona','B')])]
    g=''.join(f'<div class="c" style="padding:14px 16px"><div class="ml" style="margin-bottom:8px">{t}</div>'+''.join(f'<div style="display:grid;grid-template-columns:140px 1fr;gap:10px;align-items:center;padding:4px 0"><span style="font-size:13px;color:#5B6B7F">{a}</span><div class="in" style="height:30px"><span class="m" style="flex:1;font-size:13px">{b}</span>{I("ArrowDown01",13)}</div></div>' for a,b in it)+'</div>' for t,it in groups)
    main=f'<div style="display:flex;flex:1;min-height:0"><div style="flex:1;padding:20px 28px;display:grid;grid-template-columns:1fr 1fr;gap:14px;align-content:start">{g}</div>{area_summary()}</div>'
    return S(main,['Vendite','Configura',P],rel='R2',pad='0',gap=0,right_extra='<div class="seg"><span>Guidata</span><span class="on">Compatta</span></div>')
def area_summary(): return summary()
def g23_L(): return S('<div style="display:flex;flex:1"><div style="flex:1;padding:20px 28px;display:grid;grid-template-columns:1fr 1fr;gap:14px">'+''.join(sk('100%',130,10) for _ in range(6))+'</div><div style="width:340px;border-left:1px solid #E3E8EF;padding:20px;display:flex;flex-direction:column;gap:12px">'+''.join(sk('100%',14) for _ in range(6))+'</div></div>',['Vendite','Configura',P],rel='R2',pad='0',gap=0)
def g23p(): return PP('PB-300 · compatta', ''.join(kv(a,b) for a,b in [('Larghezza','4.000 mm'),('Profondità','3.500 mm'),('Installazione','Autoportante'),('Lamelle','orientabili'),('Colore','RAL 7016'),('LED','perimetrali')]), bottom='<div style="flex-shrink:0;display:flex;gap:12px;align-items:center;padding:12px 16px 28px;border-top:1px solid #E3E8EF"><div style="flex:1"><div class="m" style="font-size:18px">8.412,00 €</div><div class="m" style="font-size:11px;color:#5B6B7F">motore v4 · 11 ms</div></div><button class="b bp" style="height:46px">Al preventivo</button></div>')
# G24/G25 dealer portal
def dside(active):
    items=[('Home01','Home'),('SlidersHorizontal','Configura'),('Invoice01','Preventivi'),('UserGroup','Clienti'),('Settings01','Il mio marchio')]
    nav=''.join(f'<a href="#" class="nav{" on" if t==active else ""}">{I(i,18)}{t}</a>' for i,t in items)
    return f'<nav aria-label="Portale rivenditori" style="width:248px;flex-shrink:0;display:flex;flex-direction:column;gap:18px;padding:18px 14px;box-sizing:border-box"><div style="display:flex;gap:10px;align-items:center;padding:4px 8px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#B5462E;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">OS</span><div style="line-height:1.25"><b style="font-weight:600;font-size:13px">Ombre Sud</b><div style="font-size:12px;color:#5B6B7F">Rivenditore di Aurora</div></div></div><div style="display:flex;flex-direction:column;gap:2px">{nav}</div></nav>'
def DS_(main,crumbs,active):
    return page(' / '.join(crumbs),shell(main,active,crumbs,'R2',side=dside(active)),1440,900)
def g24():
    cards=''.join(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:8px">{pimg(h=96)}<b style="font-weight:500">{n}</b><div style="display:flex;justify-content:space-between;font-size:12px"><span style="color:#5B6B7F">netto da</span><span class="m">{p} €</span></div>{btn("Configura","bp")}</div>' for n,p in [('Pergola PB-300','2.583,06'),('Tenda a bracci TB-120','1.020,00'),('Tenda a caduta TC-80','412,30')])
    main=(phead('Buongiorno, Ombre Sud','Il catalogo di Aurora Tende e Pergole con il tuo listino netto. I preventivi escono con il tuo marchio.',btn('Nuovo preventivo','bp','Add01'))
          +f'<div style="display:flex;gap:16px">{stat("Preventivi aperti","6")}{stat("Ricarico medio","32 %")}{stat("Ordini a dicembre","4")}</div>'
          +f'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px">{cards}</div>')
    return DS_(main,['Portale rivenditori'],'Home')
def g24_L(): return DS_(sk_head(1)+sk_cards(3,96)+'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">'+''.join(sk('100%',220,10) for _ in range(3))+'</div>',['Portale rivenditori'],'Home')
def g24_E(): return DS_(phead('Buongiorno, Ombre Sud','')+empty('Package','Il produttore non ha ancora condiviso prodotti','Aurora Tende e Pergole sceglie quali prodotti e listini vedi. Ti avvisiamo appena li condivide.',boxed=True),['Portale rivenditori'],'Home')
def g24p(): return PP('Ombre Sud', stat('Preventivi aperti','6')+plist([(n,f'netto da {p} €',I('ArrowRight01',16)) for n,p in [('Pergola PB-300','2.583,06'),('Tenda a bracci TB-120','1.020,00')]]), sub='Portale rivenditori', back=False, bottom=pbar(('bp',I('Add01',16)+'Nuovo preventivo')))
def g25():
    t=table(['Pos.','Configurazione','Netto Aurora','Ricarico','Prezzo al cliente'],[('1','Pergola PB-300 · 4.000 × 3.500',eur('7.150,20'),'<span class="m">30 %</span>',eur('9.295,26')),('2','Tenda a caduta TC-80 × 2',eur('1.951,60'),'<span class="m">35 %</span>',eur('2.634,66'))],right=(2,3,4))
    brand=card('Il tuo marchio sul PDF',f'<div style="display:flex;gap:12px;align-items:center"><div data-picture-slot="contain" style="width:56px;height:56px;border-radius:8px;background:#EEF2F7"></div><div style="font-size:13px;color:#5B6B7F">Logo, intestazione e condizioni di Ombre Sud. Aurora non compare al cliente finale.</div></div>'+toggle('Mostra «prodotto da Aurora Tende e Pergole»',False))
    main=(phead('PR-OS-0031','',btn('Anteprima PDF','','View')+btn('Invia al cliente','bp','Sent'),chips=chip('ne','bozza'),eyebrow='Preventivo del rivenditore · Famiglia Esposito')
          +f'<div style="display:grid;grid-template-columns:1.5fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:16px">{t}{alert("in","Il netto lo calcola il motore di Aurora","Il ricarico è tuo e il cliente non vede il netto. Sotto il 20 % di ricarico serve l’ok di Aurora.")}</div><div style="display:flex;flex-direction:column;gap:16px">{brand}{card("Totale",kv("Netto Aurora","9.101,80 €")+kv("Tuo margine","2.828,12 €")+kv("Totale al cliente","11.929,92 €"))}</div></div>')
    return DS_(main,['Portale rivenditori','Preventivi','PR-OS-0031'],'Preventivi')
def g25p(): return PP('PR-OS-0031', plist([('1. Pergola PB-300','netto 7.150,20 € · +30 %','<span class="m">9.295,26 €</span>'),('2. TC-80 × 2','netto 1.951,60 € · +35 %','<span class="m">2.634,66 €</span>')])+pcard('Totale',kv('Tuo margine','2.828,12 €')+kv('Al cliente','11.929,92 €')), sub='Famiglia Esposito', bottom=pbar(('','PDF'),('bp','Invia')))

SCREENS += [
 dict(id='G15',name='Invia il preventivo',rel='R1',uses=['dialog','field','alert'],desktop=g15,phone=g15p,states={'Er':('Errore',lambda: g15('Er'),'d'),'S':('Inviato',lambda: g15('S'),'d'),'Sp':('Inviato · telefono',lambda: g15p('S'),'phone')}),
 dict(id='G16',name='Revisioni del preventivo',rel='R1',uses=['tabs','data-table','alert'],desktop=g16,phone=g16p),
 dict(id='G17',name='Nuovo cliente',rel='R1',uses=['dialog','segmented-control','field'],desktop=g17,phone=g17p,states={'Er':('Errore',lambda: g17('Er'),'d'),'Erp':('Errore · telefono',lambda: g17p('Er'),'phone')}),
 dict(id='G18',name='Scegli il prodotto',rel='R1',uses=['card','segmented-control','empty','skeleton'],desktop=g18,phone=g18p,states={'L':('Caricamento',g18_L,'d'),'E':('Vuoto',g18_E,'d')}),
 dict(id='G19',name='Preventivo online',rel='R2',uses=['card','checkbox','alert'],desktop=g19,phone=g19p,states={'Er':('Scaduto',lambda: g19('Er'),'d'),'S':('Accettato',lambda: g19('S'),'d'),'Sp':('Accettato · telefono',lambda: g19p('S'),'phone')}),
 dict(id='G20',name='Ordini',rel='R2',uses=['stat','data-table','empty'],desktop=g20,phone=g20p,states={'L':('Caricamento',g20_L,'d'),'E':('Vuoto',g20_E,'d')}),
 dict(id='G21',name='Dettaglio ordine',rel='R2',uses=['data-table','card','timeline'],desktop=g21,phone=g21p,states={'L':('Caricamento',g21_L,'d')}),
 dict(id='G22',name='Trasforma in ordine',rel='R2',uses=['dialog','switch','alert'],desktop=g22,phone=g22p,states={'Er':('Modello deprecato',lambda: g22('Er'),'d')}),
 dict(id='G23',name='Configuratore compatto',rel='R2',uses=['native-select','segmented-control'],desktop=g23,phone=g23p,states={'L':('Caricamento',g23_L,'d')}),
 dict(id='G24',name='Portale rivenditori',rel='R2',uses=['sidebar (rivenditore)','stat','card','empty'],desktop=g24,phone=g24p,states={'L':('Caricamento',g24_L,'d'),'E':('Vuoto',g24_E,'d')}),
 dict(id='G25',name='Preventivo del rivenditore',rel='R2',uses=['data-table','switch','card'],desktop=g25,phone=g25p),
]
for s in SCREENS:
    if s['id']=='G13': s['states']['xp']=('Voce extra · telefono',g13_extra_p,'phone')
SCREENS.sort(key=lambda s:int(s['id'][1:]))
