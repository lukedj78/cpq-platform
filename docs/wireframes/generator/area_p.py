from common import *
def pside(active):
    items=[('Building03','Tenant'),('UserMultiple','Utenti'),('Package','Pacchetti di settore'),('UserCircle','Accesso di supporto'),('TestTube01','Valutazione AI'),('Mail01','Email'),('LeftToRightListBullet','Registro'),('UserGroup','Operatori'),('SecurityCheck','Ruoli e permessi'),('Analytics01','Stato della piattaforma'),('CreditCard','Piani'),('ChartLineData01','Consumi'),('CloudServer','Ambienti dedicati'),('Settings02','Impostazioni')]
    # R1: the sections built so far; the others are off («In arrivo»), board update of 2026-12-20 after PR 469.
    built={'Utenti','Pacchetti di settore','Ruoli e permessi','Impostazioni'}
    nav=''.join(f'<a href="#" class="nav{"" if t in built or t==active else " off"}" style="color:{"#fff" if t==active else "#9AA8BA"};{"background:#18243A;font-weight:500" if t==active else ""}">{I(i,18)}{t}</a>' for i,t in items)
    return (f'<nav aria-label="Console della piattaforma" style="width:248px;flex-shrink:0;background:#0A1220;display:flex;flex-direction:column;gap:18px;padding:18px 14px;box-sizing:border-box">'
            f'<div style="display:flex;align-items:center;gap:10px;padding:4px 8px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#7389FF;color:#0A1220;display:flex;align-items:center;justify-content:center;font-size:12px">[N]</span><div style="line-height:1.25"><div style="color:#fff;font-weight:600;font-size:14px">Console</div><div style="font-size:12px;color:#9AA8BA">Gestione della piattaforma</div></div></div>'
            f'<div style="display:flex;flex-direction:column;gap:2px">{nav}</div><div style="margin-top:auto;padding:10px;border-radius:8px;background:#111B2B;color:#9AA8BA;font-size:12px">Sei in modalità operatore. Ogni azione finisce nel registro della piattaforma.</div></nav>')
def S(main,crumbs,active,over=''):
    inner=f'<div style="width:1440px;height:900px;display:flex;background:#0A1220;overflow:hidden">{pside(active)}<div style="flex:1;min-width:0;margin:8px 8px 8px 0;background:#fff;border-radius:14px;display:flex;flex-direction:column;overflow:hidden">{topbar(crumbs)}<main style="flex:1;min-height:0;overflow:hidden;padding:32px 40px;box-sizing:border-box;display:flex;flex-direction:column;gap:24px">{main}</main></div></div>'
    if over: inner=f'<div style="position:relative;width:1440px;height:900px">{inner}{over}</div>'
    return page(' / '.join(crumbs),inner,1440,900)
T=[('AT','Aurora Tende e Pergole','Professional','Tende e pergole',chip('ok','attivo'),'4','4','adesso','164 €'),('SF','Serramenti Ferri','Professional','Serramenti',chip('ok','attivo'),'7','12','1 ora fa','212 €'),('IL','Infissi Lombardi','Starter','Serramenti',chip('wa','prova · 9 gg'),'2','1','ieri','18 €'),('AR','Arredo Ricci','Starter','Nessuno',chip('ok','attivo'),'3','2','3 gg fa','41 €'),('VB','Vetreria Bassi','Professional','Serramenti',chip('er','sospeso'),'5','6','12 gg fa','0 €')]
def p1():
    rows=[(person(a,n),p,chip('ne',k),s,f'<span class="m">{m}</span>',f'<span class="m">{pr}</span>',u,f'<span class="m">{ai}</span>',f'<button class="b bg bi" aria-label="Apri">{I("ArrowRight01",16)}</button>') for a,n,p,k,s,m,pr,u,ai in T]
    main=(phead('Tenant','Le organizzazioni clienti. Ognuna è isolata: dati, modelli, chiavi e registro attività.',btn('Esporta','','Download04')+btn('Nuovo tenant','bp','Add01'))
          + f'<div style="display:flex;gap:16px">{stat("Tenant attivi","4","1 in prova")}{stat("Utenti","19")}{stat("Prodotti pubblicati","25")}{stat("Costo AI a dicembre","435 €","budget 1.000 €")}</div>'
          + f'<div style="display:flex;gap:10px"><div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}Cerca tenant</div><div class="seg"><span class="on">Tutti 5</span><span>In prova 1</span><span>Sospesi 1</span></div></div>'
          + table(['Tenant','Piano','Pacchetto','Stato','Membri','Prodotti','Ultima attività','AI a dic.',''],rows,right=(4,5,7)))
    return S(main,['Console','Tenant'],'Tenant')
def p1_E(): return S(phead('Tenant','Le organizzazioni clienti.')+empty('Building03','Nessun tenant','Crea il primo tenant per un cliente: inviti l’owner, scegli piano, Capability e pacchetto di settore.',btn('Nuovo tenant','bp','Add01'),boxed=True),['Console','Tenant'],'Tenant')
def p1_L(): return S(sk_head(2)+sk_cards(4,100)+sk_table(5,7),['Console','Tenant'],'Tenant')
CAPS=[('CPQ',True,'incluso'),('eve',True,'500 documenti/mese'),('Widget',True,'2 domini'),('API',True,'10.000 chiamate/mese'),('SDK',True,'richiede API'),('MCP',False,'non nel piano')]
def p2(over=''):
    caps=''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7"><b style="font-weight:500;width:80px" class="m">{c}</b><span style="flex:1;font-size:13px;color:#5B6B7F">{d}</span><span class="sw{" on" if on else ""}" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{c}"></span></div>' for c,on,d in CAPS)
    main=(phead('Aurora Tende e Pergole','',btn('Accedi come supporto','','UserCircle')+btn('Sospendi','bd'),chips=chip('ok','attivo')+chip('ne','Professional'),eyebrow='Tenant · aurora-tende · UE')
          + tabs(['Panoramica','Capability e limiti','Membri','Pacchetti','Registro'],'Capability e limiti')
          + f'<div style="display:grid;grid-template-columns:1.2fr 1fr;gap:20px">{card("Capability",caps,action=chip("ne","Professional"))}'
          + f'<div style="display:flex;flex-direction:column;gap:20px">{card("Limiti del mese",kv("Chiamate API","4.210 / 10.000")+kv("Documenti eve","138 / 500")+kv("Budget AI","164 € / 200 €")+kv("Configurazioni","1.884 / 5.000"))}{card("Ambiente",kv("Regione","UE · Francoforte",False)+kv("Database","condiviso, isolamento RLS",False)+kv("Ambiente dedicato",chip("dk","R3"),False))}</div></div>')
    return S(main,['Console','Tenant','Aurora Tende e Pergole'],'Tenant',over)
def p2_support():
    body=(alert('wa','Il cliente vedrà questo accesso','Compare nel suo registro attività, con il motivo che scrivi.')+select('Durata','30 minuti')+select('Permessi','Solo lettura')+f'<div><label>Motivo</label><div class="in" style="height:72px;align-items:flex-start;padding-top:8px">Ticket #482: il prezzo del RAL 9006 non torna sul preventivo PR-2026-0410</div></div>')
    return p2(overlay(dialog('Accedere come supporto?',body,btn('Annulla')+btn('Accedi per 30 minuti','bp','UserCircle'),w=540,icon='UserCircle')))
def p2_packs():
    PKS=[('TP','Tende e pergole','tende-pergole','v1','4 prodotti',chip('ne','riservato'),True,'riservato a 2 tenant'),
         ('SR','Serramenti','serramenti','v1','nessun prodotto',chip('ok','per tutti'),True,'per tutti i tenant'),
         ('BI','Biciclette','biciclette','v2','nessun prodotto',chip('ne','riservato'),False,'riservato a 1 tenant')]
    rows=''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #EEF2F7">{person(a,n,f"<span class=\'m\'>{i}</span> · {v} · {pr}")}<span style="flex:1"></span>{c}<span class="sw{" on" if on else ""}{" dis" if k=="per tutti i tenant" else ""}" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{n}" style="{"opacity:.5" if k=="per tutti i tenant" else ""}"></span></div>' for a,n,i,v,pr,c,on,k in PKS)
    main=(phead('Aurora Tende e Pergole','',btn('Accedi come supporto','','UserCircle')+btn('Sospendi','bd'),chips=chip('ok','attivo')+chip('ne','Professional'),eyebrow='Tenant · aurora-tende · UE')
          + tabs(['Panoramica','Capability e limiti','Membri','Pacchetti','Registro'],'Pacchetti')
          + f'<div style="display:grid;grid-template-columns:1.2fr 1fr;gap:20px;align-items:start">{card("Pacchetti di settore",rows)}'
          + alert('in','Un pacchetto per tutti non si spegne da qui','Lo limiti a tenant scelti dalla scheda del pacchetto. Un pacchetto riservato lo accendi o lo spegni per questo tenant; i prodotti già creati restano.')+'</div>')
    return S(main,['Console','Tenant','Aurora Tende e Pergole'],'Tenant')
def p3():
    body=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">{field("Nome dell’azienda","Serramenti Ferri S.r.l.")}{field("Indirizzo","serramenti-ferri",mono=True)}{field("Email dell’owner","anna@serramentiferri.it",hint="Riceve l’invito per entrare.")}{select("Piano","Professional")}{select("Pacchetto di settore","Serramenti · v1.2")}{select("Regione dei dati","UE · Francoforte")}</div>'
          + f'<div><span class="lb">Capability</span><div style="display:flex;gap:8px;flex-wrap:wrap">'+''.join(chip('pr' if on else 'ne',c,'Tick02' if on else None) for c,on,d in CAPS)+'</div><div class="hint">Predefinite dal piano. Le puoi cambiare dopo.</div></div>'
          + toggle('Periodo di prova di 30 giorni',True))
    main=phead('Nuovo tenant','Un’organizzazione isolata per un cliente.')+f'<div class="c" style="padding:24px;max-width:860px;display:flex;flex-direction:column;gap:18px">{body}<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Annulla")}{btn("Crea e invita l’owner","bp","Sent")}</div></div>'
    return S(main,['Console','Tenant','Nuovo'],'Tenant')
def p4():
    t=table(['Quando','Operatore','Tenant','Motivo','Durata','Permessi'],[(f'<span class="m">{a}</span>',person(b[:2].upper(),b),c,d,f'<span class="m">{e}</span>',chip('ne',f)) for a,b,c,d,e,f in [('19 dic 20:02','luca','Aurora Tende e Pergole','Ticket #482: prezzo RAL 9006','30 min','lettura'),('18 dic 11:40','luca','Infissi Lombardi','Onboarding: import listino','60 min','scrittura'),('16 dic 09:15','luca','Serramenti Ferri','Webhook verso ERP','15 min','lettura')]])
    return S(phead('Accesso di supporto','Ogni accesso a un tenant da parte di un operatore, con motivo e durata. Il cliente lo vede nel suo registro.')+t,['Console','Accesso di supporto'],'Accesso di supporto')
def p5():
    svc=''.join(f'<div style="display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid #EEF2F7"><span style="width:8px;height:8px;border-radius:9999px;background:{c}"></span><b style="font-weight:500;flex:1">{n}</b><span class="m" style="font-size:12px;color:#4A5A6E">{m}</span>{chip(k,s)}</div>' for n,m,c,k,s in [('App web','p95 210 ms','#1A7F4B','ok','operativo'),('Motore di configurazione','p95 14 ms · budget 50','#1A7F4B','ok','operativo'),('API v1','99,98 % · 30 gg','#1A7F4B','ok','operativo'),('eve · AI Gateway','2,1 % errori','#A15C00','wa','degradato'),('Coda webhook','4 in ritardo','#1A7F4B','ok','operativo'),('Database (Neon, UE)','connessioni 38 / 100','#1A7F4B','ok','operativo')])
    main=phead('Stato della piattaforma','Servizi, tempi del motore ed errori, per tutti i tenant.',btn('Pagina di stato pubblica','','Globe02'))+f'<div style="display:grid;grid-template-columns:1.2fr 1fr;gap:20px">{card("Servizi",svc)}{card("Incidenti aperti",alert("wa","eve risponde più lentamente","Il provider AI ha latenze alte da 20 minuti. Le configurazioni non sono toccate."))}</div>'
    return S(main,['Console','Stato della piattaforma'],'Stato della piattaforma')
def p6():
    rows=[(person('SR','Serramenti'),'<span class="m">v1.2</span>','Finestre, porte-finestre, scorrevoli, persiane','14 template · 9 tabelle · 31 regole','3',chip('ok','pubblicato')),(person('TP','Tende e pergole'),'<span class="m">v0.9</span>','Tende a bracci, a caduta, pergole bioclimatiche','8 template · 5 tabelle · 22 regole','1',chip('wa','bozza')),(person('AR','Arredo su misura'),'<span class="m">—</span>','Armadi, cabine, librerie','in preparazione','0',chip('ne','idea'))]
    return S(phead('Pacchetti di settore','Moduli, template, tabelle dati e regole tipiche di un settore. Si installano su un tenant senza codice dedicato nel motore.',btn('Nuovo pacchetto','bp','Add01'))+table(['Pacchetto','Versione','Prodotti coperti','Contenuto','Tenant','Stato'],rows,right=(4,)),['Console','Pacchetti di settore'],'Pacchetti di settore')
def pp(title,body): return lambda: page(title,phone_shell(body,title,back=False),390,844)
SCREENS=[
 dict(id='P1',name='Tenant',rel='R1',uses=['sidebar (console)','stat','data-table','segmented-control','empty'],desktop=p1,phone=pp('Tenant',''.join(f'<div class="c" style="padding:12px;display:flex;justify-content:space-between;align-items:center">{person(a,n,p)}{s}</div>' for a,n,p,k,s,*_ in T)),states={'L':('Caricamento',p1_L,'d'),'E':('Vuoto',p1_E,'d')}),
 dict(id='P2',name='Scheda tenant',rel='R1',uses=['tabs','switch','card','alert-dialog'],desktop=p2,states={'sup':('Accesso di supporto',p2_support,'d'),'packs':('Pacchetti del tenant',p2_packs,'d')}),
 dict(id='P3',name='Nuovo tenant',rel='R1',uses=['field','native-select','badge','switch'],desktop=p3),
 dict(id='P4',name='Accesso di supporto',rel='R1',uses=['data-table'],desktop=p4),
 dict(id='P5',name='Stato della piattaforma',rel='R2',uses=['card','badge','alert'],desktop=p5),
]
