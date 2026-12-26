from common import *
def S(main, crumbs, active='Impostazioni', rel='R1', w=1440, over=''):
    inner=shell(main, active, crumbs, rel)
    if over: inner=f'<div style="position:relative;width:1440px;height:900px">{inner}{over}</div>'
    return page(' / '.join(crumbs), inner, 1440, 900)
def PS(main, title, **k): return page(title, phone_shell(main, title, **k), 390, 844)
SET=[('R1',[('Building03','Organizzazione'),('UserGroup','Membri'),('DashboardSquare01','Capability'),('Key01','Chiavi API'),('Bot','Agenti collegati'),('Webhook','Webhook'),('Globe02','Widget'),('LeftToRightListBullet','Registro attività')]),
     ('R1',[('Package','Pacchetti di settore')]),
     ('R2',[('PaintBoard','Marchio'),('Globe','Dominio'),('SecurityCheck','Ruoli e permessi'),('Layers01','Workspace'),('Database01','Dati'),('SparklesIcon','AI')]),
     ('R3',[('Lock','SSO'),('CreditCard','Piano e fatturazione'),('Analytics01','Utilizzo'),('Shield01','Sicurezza')])]
def setnav(active, rel):
    rk={'R1':1,'R2':2,'R3':3}[rel]; o='<nav aria-label="Impostazioni" style="width:220px;flex-shrink:0;display:flex;flex-direction:column;gap:2px">'
    for r,items in SET:
        if {'R1':1,'R2':2,'R3':3}[r]>rk: continue
        for ic,t in items:
            o+=f'<a href="#" class="nav{" on" if t==active else ""}">{I(ic,17)}{t}</a>'
    return o+'</nav>'
def settings(active, sub, body, rel='R1', actions='', chips='', over=''):
    title=active
    main=phead('Impostazioni','')+f'<div style="display:flex;gap:40px;min-height:0;flex:1">{setnav(active,rel)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:20px">{phead2(title,sub,actions,chips)}{body}</div></div>'
    return S(main,['Impostazioni',active],rel=rel,over=over)
def phead2(t,s,a='',c=''):
    return f'<div style="display:flex;align-items:flex-end;gap:12px"><div style="flex:1"><div style="display:flex;gap:8px;align-items:center"><h2 style="font-size:20px;font-weight:500">{t}</h2>{c}</div><p style="color:#5B6B7F;margin-top:4px;max-width:720px">{s}</p></div><div style="display:flex;gap:8px">{a}</div></div>'
def setp(active, body, rel='R1'): return PS(body, active, back=True)

# C1 dashboard
def c1(rel='R1'):
    todo=''.join(f'<a href="#" style="display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid #EEF2F7;color:#0B1D33">{ic}<div style="flex:1"><div style="font-weight:500;font-size:14px">{t}</div><div style="font-size:12px;color:#5B6B7F">{d}</div></div>{I("ArrowRight01",16)}</a>' for ic,t,d in [
        (f'<span style="color:#4330E0">{I("SecurityCheck",18)}</span>','Approva la revisione di PB-300 → v5','Luca D. · 3 modifiche · 42/42 test'),
        (f'<span style="color:#253B53">{I("Inbox",18)}</span>','3 nuove richieste dal sito','La più vecchia ha 2 giorni'),
        (f'<span style="color:#5A4BC9">{I("SparklesIcon",18)}</span>','eve ha 2 domande su PA-200','Servono per completare la bozza #3'),
        (f'<span style="color:#8F5200">{I("Alert02",18)}</span>','Il webhook verso il gestionale fallisce','4 consegne non riuscite da ieri')])
    q=table(['Preventivo','Cliente','Prodotto','Totale','Stato'],[(f'<span class="m">PR-2026-{n}</span>',c,p,f'<span class="m">{t}</span>',s) for n,c,p,t,s in [('0412','Rossi Serramenti','PB-300','8.420,00 €',chip('ok','accettato')),('0411','Hotel Lago Blu','TB-120 ×6','12.960,00 €',chip('pr','inviato')),('0410','Studio Verdi','PB-300','3.043,60 €',chip('ne','bozza')),('0409','B&amp;B La Corte','TC-80 ×4','2.180,00 €',chip('er','scaduto'))]],right=(3,))
    chart=''
    if rel!='R1':
        bars=''.join(f'<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:4px;align-items:center"><div style="width:100%;height:{h}px;background:{"#533AFD" if i==11 else "#B9B9F9"};border-radius:4px 4px 0 0"></div><span class="m" style="font-size:10px;color:#5B6B7F">{m}</span></div>' for i,(h,m) in enumerate(zip([40,52,48,61,70,66,80,92,88,101,110,124],['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'])))
        chart=card('Preventivi per mese',f'<div style="display:flex;gap:8px;height:150px;align-items:flex-end">{bars}</div>',action=chip('pr','R2'))
    main=(phead('Buongiorno, Luca','Ecco cosa ti aspetta oggi in Aurora Tende e Pergole.',btn('Nuovo preventivo','bp','Add01'))
          + f'<div style="display:flex;gap:16px">{stat("Preventivi a dicembre","36","184.320 € in totale")}{stat("Tasso di accettazione","41 %","+6 punti su novembre")}{stat("Richieste dal sito","3","nuove")}{stat("Prodotti pubblicati","3 / 4","1 in revisione")}</div>'
          + f'<div style="display:grid;grid-template-columns:1fr 1.4fr;gap:20px">{card("Da fare",todo)}{chart or card("Ultimi preventivi",q,action="<a href=\'#\' style=\'font-size:13px\'>Tutti</a>")}</div>')
    return S(main,['Home'],active='Home',rel=rel)
def c1p():
    m=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">{stat("Preventivi","36")}{stat("Richieste","3")}</div>'
       + card('Da fare',''.join(f'<div style="padding:10px 0;border-bottom:1px solid #EEF2F7;font-size:14px">{t}</div>' for t in ['Approva la revisione di PB-300','3 nuove richieste dal sito','eve ha 2 domande su PA-200']),pad=16))
    return PS(m,'Home',sub='Aurora Tende e Pergole')
def c1_E():
    steps=''.join(f'<div style="display:flex;gap:14px;align-items:center;padding:14px 0;border-bottom:1px solid #EEF2F7"><span class="cb {"on" if d else ""}" style="width:20px;height:20px;border-radius:9999px">{I("Tick02",12) if d else ""}</span><div style="flex:1"><div style="font-weight:500;{"text-decoration:line-through;color:#5B6B7F" if d else ""}">{t}</div><div style="font-size:13px;color:#5B6B7F">{s}</div></div>{"" if d else btn(b,"bp" if i==1 else "")}</div>' for i,(t,s,b,d) in enumerate([('Crea l’organizzazione','Fatto adesso','',True),('Racconta a eve il tuo primo prodotto','Con listini e schede tecniche, in 20 minuti','Inizia con eve',False),('Invita il team','Modellatori e venditori','Invita',False),('Metti il configuratore sul tuo sito','Una riga di codice','Vedi come',False)]))
    main=phead('Benvenuto in Aurora Tende e Pergole','Quattro passi per fare il primo preventivo senza errori.')+f'<div class="c" style="padding:8px 24px;max-width:820px">{steps}</div>'
    return S(main,['Home'],active='Home')
def c1_L(): return S(sk_head(1)+sk_cards(4,110)+'<div style="display:grid;grid-template-columns:1fr 1.4fr;gap:20px">'+sk('100%',320,10)+sk_table(4,5)+'</div>',['Home'],active='Home')

# C2 members
MEM=[('LD','Luca D.','luca@auroratende.it','Owner','Attivo','adesso'),('GN','Giulia Neri','giulia@auroratende.it','Owner','Attivo','ieri'),('MB','Marco Bianchi','marco@auroratende.it','Modellatore','Attivo','2 ore fa'),('SR','Sara Russo','sara@auroratende.it','Venditore','Attivo','3 giorni fa')]
def c2(over=''):
    t=table(['Persona','Ruolo','Stato','Ultimo accesso',''],[(person(a,n,e),f'<div class="in" style="width:160px;height:32px"><span style="flex:1">{r}</span>{I("ArrowDown01",14)}</div>',chip('ok',s),u,f'<button class="b bg bi" aria-label="Altre azioni">{I("MoreHorizontal",16)}</button>') for a,n,e,r,s,u in MEM])
    inv=table(['Invito','Ruolo','Scade',''],[('<span class="m">paolo@auroratende.it</span>','Venditore','tra 5 giorni',btn('Invia di nuovo','bg')+btn('Revoca','bg bd'))])
    body=t+'<h3 style="font-size:15px;font-weight:500">Inviti in attesa · 1</h3>'+inv
    return settings('Membri','Chi lavora nella tua organizzazione e cosa può fare.',body,actions=btn('Invita','bp','UserAdd01'),over=over)
def c2p(): return setp('Membri',''.join(f'<div class="c" style="padding:12px;display:flex;align-items:center;gap:10px">{person(a,n,r)}<span style="margin-left:auto">{I("ArrowRight01",16)}</span></div>' for a,n,e,r,s,u in MEM)+btn('Invita','bp','UserAdd01','style="height:46px"'))
def c2_E(): return settings('Membri','Chi lavora nella tua organizzazione.',empty('UserGroup','Per ora ci sei solo tu','Invita i modellatori che costruiscono i prodotti e i venditori che fanno i preventivi.',btn('Invita il team','bp','UserAdd01'),boxed=True))
def c2_L(): return settings('Membri','Chi lavora nella tua organizzazione.',sk_table(4,4))
def c3(state=None):
    body=(f'<div><label>Email</label><div class="in" style="height:auto;min-height:36px;flex-wrap:wrap;padding:5px 8px;gap:6px">{chip("ne","paolo@auroratende.it")}{chip("ne","anna@auroratende.it")}<span style="color:#5B6B7F">Aggiungi altre…</span></div><div class="hint">Separa più indirizzi con una virgola.</div></div>'
          + select('Ruolo','Venditore','Può configurare e fare preventivi. Non modifica i modelli.') + f'<div><label>Messaggio (facoltativo)</label><div class="in" style="height:72px;align-items:flex-start;padding-top:8px;color:#5B6B7F">Ciao, ti aggiungo al configuratore…</div></div>')
    if state=='Er': body=alert('er','anna@auroratende.it fa già parte di un’altra organizzazione','Può accettare l’invito e passare da una all’altra dal menu in alto.')+body
    dlg=overlay(dialog('Invita persone',body,btn('Annulla')+btn('Invia 2 inviti','bp','Sent'),w=540,icon='UserAdd01'))
    if state=='S':
        dlg=('<div role="status" class="c" style="position:absolute;right:24px;bottom:24px;padding:14px 16px;display:flex;gap:10px;align-items:center;box-shadow:0 12px 32px rgba(11,29,51,.16)">'+I('CheckmarkCircle02',18,color='#1A7F4B')+'<div><b style="font-weight:500">2 inviti inviati</b><div style="font-size:13px;color:#5B6B7F">Valgono 7 giorni.</div></div>'+btn('Annulla','bg')+'</div>')
    return c2(dlg)
# C4 capabilities
CAPS=[('SlidersHorizontal','Configuratore e preventivi','CPQ','Attiva','Incluso nel piano',True),('SparklesIcon','eve','AI','Attiva','138 su 500 documenti questo mese',True),('Globe02','Widget sul sito','Widget','Attiva','2 domini autorizzati',True),('Key01','API REST','API','Attiva','4.210 su 10.000 chiamate',True),('CodeIcon' if False else 'Package','SDK TypeScript','SDK','Attiva','Richiede le API',True),('PlugSocket','Server MCP','MCP','Non attiva','Non incluso nel tuo piano',False)]
def c4():
    rows=''.join(f'<div style="display:flex;gap:14px;align-items:center;padding:16px 0;border-bottom:1px solid #EEF2F7"><span style="width:38px;height:38px;border-radius:9px;background:#EEF2F7;display:flex;align-items:center;justify-content:center">{I(i,19)}</span><div style="flex:1"><div style="display:flex;gap:8px;align-items:center"><b style="font-weight:500">{t}</b><span class="m" style="font-size:11px;color:#5B6B7F">{k}</span></div><div style="font-size:13px;color:#5B6B7F">{d}</div></div>{chip("ok" if on else "ne",s)}{btn("Chiedi l’attivazione") if not on else ""}</div>' for i,t,k,s,d,on in CAPS)
    return settings('Capability','Le funzioni della piattaforma attive per la tua organizzazione. Dipendono dal piano e le attiva chi gestisce la piattaforma.',f'<div class="c" style="padding:4px 20px">{rows}</div>')
def c4p(): return setp('Capability',''.join(f'<div class="c" style="padding:12px;display:flex;justify-content:space-between;align-items:center"><b style="font-weight:500">{t}</b>{chip("ok" if on else "ne",s)}</div>' for i,t,k,s,d,on in CAPS))
def c4_L(): return settings('Capability','Le funzioni attive per la tua organizzazione.',sk_table(6,3))
# C5 API keys
def c5(over=''):
    t=table(['Nome','Chiave','Permessi','Ultimo uso','Creata da',''],[(f'<b style="font-weight:500">{n}</b>',f'<span class="m">{k}</span>',sc,u,c,f'<button class="b bg bi" aria-label="Altre azioni">{I("MoreHorizontal",16)}</button>') for n,k,sc,u,c in [
        ('Gestionale','cpq_live_7Fa2…','<div style="display:flex;gap:4px">'+chip('ne','configure')+chip('ne','quote:read')+'</div>','2 min fa','Luca D.'),('Sito e-commerce','cpq_live_Qe91…',chip('ne','configure'),'ieri','Luca D.'),('Test locale','cpq_test_08cd…','<div style="display:flex;gap:4px">'+chip('ne','configure')+chip('wa','model:write')+'</div>','mai','Marco B.')]])
    return settings('Chiavi API','Per il gestionale, il sito e l’SDK. Ogni chiamata finisce nel registro attività.',t+alert('in','Le chiavi «test» usano i modelli in bozza','Le chiavi «live» vedono solo le versioni pubblicate.'),actions=btn('Documentazione','','BookOpen01')+btn('Nuova chiave','bp','Add01'),over=over)
def c5_S():
    body=(alert('wa','Copiala adesso','Per sicurezza non la mostriamo più. Se la perdi, ne crei una nuova.')+f'<div class="c m" style="padding:12px 14px;display:flex;align-items:center;gap:10px;background:#F8FAFD;font-size:13px"><span style="flex:1">cpq_live_7Fa2kQ9xT3mVb81LcRzW0pYh</span>{btn("Copia","","Copy01")}</div>'+kv('Permessi','configure · quote:read')+kv('Scade','mai'))
    return c5(overlay(dialog('Chiave «Gestionale» creata',body,btn('Ho copiato la chiave','bp'),w=560,icon='Key01')))
def c5_E(): return settings('Chiavi API','Per il gestionale, il sito e l’SDK.',empty('Key01','Nessuna chiave API','Crea una chiave per collegare il gestionale o usare l’SDK. Puoi limitarne i permessi.',btn('Leggi la guida','','BookOpen01')+btn('Nuova chiave','bp','Add01'),boxed=True))
# C6 webhooks
def c6(err=False, over=''):
    ep=table(['Endpoint','Eventi','Stato',''],[('<span class="m">https://erp.auroratende.it/hooks/cpq</span>','quote.accepted · quote.created',chip('er','4 errori') if err else chip('ok','ok'),btn('Prova','bg','Play')),('<span class="m">https://hooks.zapier.com/…/8812</span>','request.created',chip('ok','ok'),btn('Prova','bg','Play'))])
    log=table(['Quando','Evento','Endpoint','Risposta','Durata'],[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',d,f'<span class="m">{e}</span>') for a,b,c,d,e in [('20:14:02','quote.accepted','erp.auroratende.it',chip('er','500') if err else chip('ok','200'),'1.204 ms'),('19:58:40','request.created','hooks.zapier.com',chip('ok','200'),'318 ms'),('19:41:11','quote.created','erp.auroratende.it',chip('er','timeout') if err else chip('ok','200'),'10.000 ms' if err else '402 ms')]])
    e=alert('er','Il gestionale non risponde da ieri alle 18:20','4 consegne non riuscite. Riproviamo con attese crescenti per 24 ore, poi le mettiamo in pausa.',btn('Riprova ora','','Refresh')) if err else ''
    return settings('Webhook','Avvisa i tuoi sistemi quando succede qualcosa. Le consegne sono firmate.',e+ep+'<h3 style="font-size:15px;font-weight:500">Ultime consegne</h3>'+log,actions=btn('Nuovo endpoint','bp','Add01'),over=over)
C6_EVENTS=[('request.created','Richiesta dal sito','Un cliente invia la configurazione dal widget.',True),('quote.created','Preventivo creato','Con righe, prezzi e versione del modello.',False),('quote.accepted','Preventivo accettato','Il momento in cui il gestionale apre l’ordine.',True),('model.published','Versione pubblicata','Un prodotto ha una nuova versione.',False)]
def c6_N():
    ev=''.join(f'<div style="display:flex;gap:10px;align-items:flex-start;padding:6px 0"><span class="cb {"on" if on else ""}" style="flex-shrink:0;margin-top:2px">{I("Tick02",12) if on else ""}</span><div><div style="font-size:14px">{lbl} <span class="m" style="font-size:12px;color:#5B6B7F">{k}</span></div><div style="font-size:13px;color:#5B6B7F">{d}</div></div></div>' for k,lbl,d,on in C6_EVENTS)
    body=(field('Indirizzo','https://erp.auroratende.it/hooks/cpq',hint='Solo https. Lo chiamiamo con un POST firmato.',mono=True)
          + field('Nome (facoltativo)','Gestionale')
          + f'<div><span class="lb">Eventi</span>{ev}</div>')
    return c6(over=overlay(dialog('Nuovo endpoint',body,btn('Annulla')+btn('Crea endpoint','bp','Add01'),w=560,icon='Webhook')))
def c6_S():
    body=(alert('wa','Copia il segreto adesso','Per sicurezza non lo mostriamo più. Se lo perdi, ne generi uno nuovo dall’endpoint.')
          + f'<div class="c m" style="padding:12px 14px;display:flex;align-items:center;gap:10px;background:#F8FAFD;font-size:13px"><span style="flex:1">whsec_Mf9QKr8GKYqrTwjUPD8ILPZIo2La</span>{btn("Copia","","Copy01")}</div>'
          + kv('Firma','Standard Webhooks · header webhook-signature') + kv('Eventi','request.created · quote.accepted'))
    return c6(over=overlay(dialog('Endpoint «Gestionale» creato',body,btn('Ho copiato il segreto','bp'),w=560,icon='Webhook')))
def c6_E(): return settings('Webhook','Avvisa i tuoi sistemi quando succede qualcosa.',empty('Webhook','Nessun endpoint','Aggiungi un indirizzo e scegli gli eventi: preventivo creato, accettato, richiesta dal sito.',btn('Nuovo endpoint','bp','Add01'),boxed=True))
def c6_L(): return settings('Webhook','Avvisa i tuoi sistemi.',sk_table(2,3)+sk_table(4,5))
# C7 audit
def c7(over=''):
    rows=[('20:14:31',person('e','eve'),'ha proposto una modifica','PB-300 · bozza #14',chip('ai','eve')),('20:10:02',person('LD','Luca D.'),'ha accettato la proposta R-07','PB-300 · bozza #14',chip('ne','app')),('19:58:40','<span class="m">cpq_live_7Fa2…</span>','ha creato il preventivo','PR-2026-0412',chip('ne','API')),('19:12:15',person('MB','Marco B.'),'ha cambiato il ruolo di Sara in Venditore','Membri',chip('ne','app')),('18:40:09','<span class="m">claude-desktop</span>','ha letto il modello','TB-120 v7',chip('ne','MCP'))]
    t=table(['Ora','Chi','Cosa','Su cosa','Da'],[(f'<span class="m">{a}</span>',b,c,d,e) for a,b,c,d,e in rows])
    f=f'<div style="display:flex;gap:8px">{select("","Tutte le persone")}{select("","Tutte le origini")}{select("","Ultimi 7 giorni")}<span style="flex:1"></span></div>'.replace('<label></label>','')
    return settings('Registro attività','Ogni modifica, da qualunque parte arrivi: app, eve, API o MCP. Non si può cancellare.',f+t,actions=btn('Esporta CSV','','Download04'),over=over)
def c7_E(): return settings('Registro attività','Ogni modifica, da qualunque parte arrivi.',empty('Search01','Nessuna attività con questi filtri','Prova un periodo più lungo o togli il filtro sull’origine.',btn('Togli i filtri'),boxed=True))
# C8 widget
def c8():
    code='<div class="c m" style="background:#0B1D33;color:#EDF2F8;font-size:12px;padding:14px 16px;line-height:1.7">&lt;script src="https://[dominio]/widget.js"<br>&nbsp;&nbsp;data-org="aurora-tende" data-product="pb_300"<br>&nbsp;&nbsp;data-lang="it" async&gt;&lt;/script&gt;</div>'
    body=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:16px">'
          + f'<div><span class="lb">Prodotti nel widget</span>'+''.join(f'<div style="display:flex;gap:10px;align-items:center;padding:6px 0;font-size:14px"><span class="cb {"on" if on else ""}">{I("Tick02",12) if on else ""}</span>{t}</div>' for t,on in [('Pergola bioclimatica PB-300',True),('Tenda a bracci TB-120',True),('Tenda a caduta TC-80',False)])+'</div>'
          + f'<div><label>Domini autorizzati</label><div class="in" style="height:auto;min-height:36px;flex-wrap:wrap;padding:5px 8px;gap:6px">{chip("ne","auroratende.it")}</div><div class="hint">Il widget non si carica su altri siti.</div></div>'
          + select('Le richieste arrivano a','Tutti i commerciali') + '</div>'
          + f'<div style="display:flex;flex-direction:column;gap:12px"><span class="lb">Codice da incollare</span>{code}<div style="display:flex;gap:8px">{btn("Copia il codice","","Copy01")}{btn("Apri l’anteprima","","View")}</div>{alert("in","Prezzo indicativo nel widget","Il cliente vede il prezzo, IVA inclusa, mentre sceglie. Il preventivo resta del venditore.").replace("</div></div>",'</div><span class="sw" role="switch" aria-checked="false" aria-label="Prezzo indicativo nel widget" style="margin-top:8px;display:block"></span></div></div>',1).replace("background: #EEF2F7; color: #253B53","background: #F1EFFE; color: #4B3FB0")}</div></div>')
    return settings('Widget','Il configuratore dentro il tuo sito: il cliente sceglie, il venditore riceve la richiesta.',body)
# C9 org
def c9():
    body=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:820px">{field("Ragione sociale","Aurora Tende e Pergole S.r.l.")}{field("Partita IVA","IT01234567890",mono=True)}{field("Indirizzo dell’organizzazione","aurora-tende",mono=True)}{select("Lingua predefinita","Italiano")}{select("Valuta","EUR · €")}{select("IVA sui preventivi","22 %")}</div>'
          + f'<div style="display:flex;gap:16px;align-items:center"><div data-picture-slot="contain" style="width:72px;height:72px;border-radius:10px;background:#EEF2F7;display:flex;align-items:center;justify-content:center;font-size:11px;color:#4A5A6E">Logo</div><div><b style="font-weight:500">Logo</b><div style="font-size:13px;color:#5B6B7F">Compare su preventivi PDF e widget. PNG o SVG.</div></div>{btn("Carica","","Upload04")}</div>'
          + f'<div class="c" style="padding:14px 16px;display:flex;gap:12px;align-items:center">{I("Globe02",18)}<div style="flex:1"><b style="font-weight:500">Dati ospitati nell’Unione europea</b><div style="font-size:13px;color:#5B6B7F">Database, file e modelli AI restano in UE. Non si può cambiare.</div></div>{chip("ne","UE · Francoforte")}</div>'
          + f'<div style="display:flex;justify-content:flex-end">{btn("Salva","bp")}</div>')
    return settings('Organizzazione','I dati della tua azienda.',body)
def c9_L(): return settings('Organizzazione','I dati della tua azienda.',sk_form(6))
# C10 profile
def c10():
    body=(f'<div style="display:flex;gap:16px;align-items:center">{avatar("LD","#0B1D33","#fff",56)}<div><b style="font-weight:500">Luca D.</b><div style="font-size:13px;color:#5B6B7F">luca@auroratende.it · Owner</div></div></div>'
          + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:820px">{field("Nome e cognome","Luca D.")}{field("Email","luca@auroratende.it")}{select("Lingua","Italiano")}{select("Tema","Come il sistema")}</div>'
          + card('Accesso',kv('Passkey','MacBook · iPhone',False)+kv('Codice via email','sempre disponibile',False)+kv('Sessioni attive','2 · Mac, iPhone',False)+'<div style="display:flex;gap:8px">'+btn('Aggiungi una passkey','','Add01')+btn('Esci dalle altre sessioni','','Logout01')+'</div>',extra='max-width:820px'))
    return S(phead('Profilo','')+body,['Profilo'],active='')
def c10p(): return PS(f'<div style="display:flex;gap:12px;align-items:center">{avatar("LD","#0B1D33","#fff",48)}<div><b style="font-weight:500">Luca D.</b><div style="font-size:13px;color:#5B6B7F">Owner</div></div></div>'+select('Lingua','Italiano')+select('Tema','Come il sistema')+kv('Passkey','2 dispositivi',False)+btn('Esci','','Logout01','style="height:46px"'),'Profilo',back=True)
# R2
def c11():
    perms=['Vedere i prodotti','Modificare i modelli','Approvare e pubblicare','Fare preventivi','Sconti oltre soglia','Gestire membri','Gestire chiavi API']
    roles=['Owner','Admin','Product engineer','AI modeler','Sales manager','Venditore','Viewer']
    M=[[1,1,1,1,1,1,1],[1,1,1,1,1,1,1],[1,1,0,1,0,0,0],[1,1,0,0,0,0,0],[1,0,0,1,1,0,0],[1,0,0,1,0,0,0],[1,0,0,0,0,0,0]]
    rows=[(f'<b style="font-weight:500">{p}</b>',*[f'<span class="cb {"on" if M[r][i] else ""}">{I("Tick02",12) if M[r][i] else ""}</span>' for r in range(len(roles))]) for i,p in enumerate(perms)]
    return settings('Ruoli e permessi','Cosa può fare ogni ruolo. I permessi si controllano sul server, anche per eve, API e MCP.',table(['Permesso']+roles,rows),rel='R2',actions=btn('Nuovo ruolo','bp','Add01'),chips=chip('pr','R2'))
def c12():
    cards=''.join(f'<div class="c" style="padding:18px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;gap:8px;align-items:center">{I("Layers01",18)}<b style="font-weight:500">{n}</b></div><div style="font-size:13px;color:#5B6B7F">{d}</div><div class="m" style="font-size:12px">{p} prodotti · {m} membri</div></div>' for n,d,p,m in [('Pergole','Pergole bioclimatiche e addossate','2','3'),('Tende','Tende a bracci e a caduta','2','2'),('Rivenditori','Listini e configuratori per la rete','4','5')])
    return settings('Workspace','Spazi separati dentro l’organizzazione, ognuno con i suoi prodotti e membri.',f'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px">{cards}</div>',rel='R2',actions=btn('Nuovo workspace','bp','Add01'),chips=chip('pr','R2'))
def c13():
    body=(card('Backup',kv('Ultimo backup','oggi 03:00 · completo',False)+kv('Conservati','30 giorni',False)+kv('Ultimo ripristino provato','1 dic 2026 · riuscito',False))
          + card('Conservazione',select('Cancella preventivi scaduti dopo','24 mesi')+select('Cancella documenti caricati dopo','Mai'))
          + card('Esporta',f'<p style="font-size:14px;color:#4A5A6E">Un archivio con modelli, listini, preventivi e registro attività, in JSON e CSV.</p>{btn("Prepara l’export","","Download04")}')
          + f'<section class="c" style="padding:20px;border-color:#F3B7BF;display:flex;gap:16px;align-items:center"><div style="flex:1"><b style="font-weight:500;color:#B81F33">Cancella l’organizzazione</b><div style="font-size:13px;color:#5B6B7F">Tutto viene cancellato dopo 30 giorni. Prima puoi ancora annullare.</div></div>{btn("Cancella…","bd","Delete02")}</section>')
    return settings('Dati','Backup, conservazione, export e cancellazione, come chiede il GDPR.',f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">{body}</div>',rel='R2',chips=chip('pr','R2'))
def c14():
    body=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:860px">{select("Provider","Gateway della piattaforma · UE")}{select("Modello per eve","Consigliato dalla piattaforma")}</div>'
          + card('Usa la tua chiave (BYOK)',toggle('Usa una chiave della mia organizzazione',False,'I costi AI vanno sul tuo account del provider.')+field('Chiave del provider','sk-…',mono=True,ph=True),extra='max-width:860px')
          + card('Regole sui dati',toggle('I miei documenti non addestrano modelli',True)+toggle('Solo provider con dati in UE',True)+field('Budget mensile AI','200,00 €',mono=True,hint='Oltre il budget eve si ferma e ti avvisa.'),extra='max-width:860px'))
    return settings('AI','Come eve usa i modelli AI per la tua organizzazione.',body,rel='R2',chips=chip('pr','R2'),actions=btn('Salva','bp'))
def c15():
    prev=f'<div class="c" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:12px;background:#fff"><div class="ml">Anteprima</div><b style="font-weight:500;font-size:18px">Pergola bioclimatica</b>{field("Larghezza","4.000 mm",mono=True)}{field("Profondità","3.500 mm",mono=True)}<div style="display:flex;justify-content:space-between;align-items:baseline"><span>Da</span><span class="m" style="font-size:22px">3.043,60 €</span></div><button class="b" style="background:#2F6B4F;border-color:#2F6B4F;color:#fff;height:42px">Richiedi il preventivo</button></div>'
    form=f'<div style="width:360px;display:flex;flex-direction:column;gap:14px"><div><label>Colore principale</label><div class="in"><span style="width:18px;height:18px;border-radius:4px;background:#2F6B4F"></span><span class="m">#2F6B4F</span></div></div>{select("Carattere","Come il mio sito")}{select("Angoli","Arrotondati · 8 px")}{toggle("Mostra il prezzo al pubblico",True)}{toggle("Permetti l’acquisto dal sito",False,"Richiede un account di pagamento")}</div>'
    return settings('Widget','Aspetto del configuratore nel tuo sito.',f'<div style="display:flex;gap:24px">{form}{prev}</div>',rel='R2',chips=chip('pr','R2'),actions=btn('Salva','bp'))
def c16():
    body=(alert('in','Dominio da verificare','Aggiungi questo record TXT al DNS di auroratende.it: <span class="m">cpq-verify=8f21c0…</span>')+f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:860px">{select("Protocollo","SAML 2.0")}{field("Dominio","auroratende.it",mono=True)}{field("URL dei metadati","https://login.microsoftonline.com/…/federationmetadata.xml",mono=True)}{select("Ruolo per i nuovi utenti","Viewer")}</div>'+toggle('Obbliga l’SSO per tutti tranne gli owner',False))
    return settings('SSO','Accesso con l’account aziendale (SAML o OIDC).',body,rel='R3',chips=chip('dk','R3'),actions=btn('Prova la connessione','','Play')+btn('Salva','bp'))
def c17():
    inv=table(['Fattura','Periodo','Importo','Stato',''],[(f'<span class="m">{a}</span>',b,f'<span class="m">{c}</span>',chip('ok','pagata'),btn('PDF','bg','Download04')) for a,b,c in [('INV-2026-12','dicembre 2026','[IMPORTO]'),('INV-2026-11','novembre 2026','[IMPORTO]')]])
    body=(f'<div style="display:flex;gap:16px">{stat("Piano","Professional","rinnovo il 1 gen 2027")}{stat("Metodo di pagamento","•••• 4242","scade 08/28")}{stat("Prossimo addebito","[IMPORTO]","1 gen 2027")}</div>'+inv)
    return settings('Piano e fatturazione','Piano, fatture e metodo di pagamento.',body,rel='R3',chips=chip('dk','R3'),actions=btn('Cambia piano','bp'))
def c18():
    meter=lambda t,u,m,p,c: f'<div style="padding:14px 0;border-bottom:1px solid #EEF2F7"><div style="display:flex;justify-content:space-between;font-size:14px"><b style="font-weight:500">{t}</b><span class="m">{u} / {m}</span></div><div style="height:8px;border-radius:9999px;background:#EEF2F7;margin-top:8px;overflow:hidden"><div style="width:{p}%;height:100%;background:{c}"></div></div></div>'
    body=f'<div class="c" style="padding:4px 20px">'+meter('Chiamate API','4.210','10.000',42,'#533AFD')+meter('Configurazioni','1.884','5.000',38,'#533AFD')+meter('Documenti letti da eve','138','500',28,'#7F71E6')+meter('Prodotti pubblicati','4','∞',4,'#533AFD')+meter('Consumo AI','164,20 €','200,00 €',82,'#A15C00')+'</div>'
    return settings('Utilizzo','Quanto usi la piattaforma in questo mese. Si azzera il 1 gennaio.',body,rel='R3',chips=chip('dk','R3'))
def c19():
    t=table(['Segreto','Ultima rotazione','Prossima',''],[(f'<span class="m">{a}</span>',b,c,btn('Ruota ora','bg','Refresh')) for a,b,c in [('firma webhook','12 nov 2026','12 feb 2027'),('chiave di cifratura dati','1 ott 2026','1 apr 2027')]])
    body=card('Cifratura',kv('Dati a riposo','AES-256 · chiave per organizzazione',False)+kv('In transito','TLS 1.3',False))+t+card('Test di sicurezza',kv('Ultimo penetration test','ottobre 2026 · nessuna criticità alta',False)+btn('Scarica il report','','Download04'))
    return settings('Sicurezza','Cifratura, segreti e test di sicurezza.',body,rel='R3',chips=chip('dk','R3'))
SCREENS=[
 dict(id='C1',name='Dashboard',rel='R1',uses=['page-header','stat','item','data-table','badge','chart (R2)'],desktop=c1,phone=c1p,states={'L':('Caricamento',c1_L,'d'),'E':('Primo accesso',c1_E,'d'),'r2':('Con grafico R2',lambda: c1('R2'),'d')}),
 dict(id='C2',name='Membri e ruoli',rel='R1',uses=['data-table','avatar','native-select','badge','empty'],desktop=c2,phone=c2p,states={'L':('Caricamento',c2_L,'d'),'E':('Vuoto',c2_E,'d')}),
 dict(id='C3',name='Invita un membro',rel='R1',uses=['dialog','token-input','native-select','toast'],desktop=c3,states={'Er':('Errore',lambda: c3('Er'),'d'),'S':('Inviti inviati',lambda: c3('S'),'d')}),
 dict(id='C4',name='Capability dell’organizzazione',rel='R1',uses=['item','badge','button'],desktop=c4,phone=c4p,states={'L':('Caricamento',c4_L,'d')}),
 dict(id='C5',name='Chiavi API',rel='R1',uses=['data-table','badge','dialog','code-block','empty'],desktop=c5,states={'E':('Vuoto',c5_E,'d'),'S':('Chiave creata',c5_S,'d')}),
 dict(id='C6',name='Webhook e consegne',rel='R1',uses=['data-table','badge','alert','empty','dialog','checkbox','code-block'],desktop=c6,states={'L':('Caricamento',c6_L,'d'),'E':('Vuoto',c6_E,'d'),'Er':('Consegne fallite',lambda: c6(True),'d'),'N':('Nuovo endpoint',c6_N,'d'),'S':('Endpoint creato',c6_S,'d')}),
 dict(id='C7',name='Registro attività',rel='R1',uses=['data-table','native-select','agent-attribution','empty'],desktop=c7,states={'E':('Nessun risultato',c7_E,'d')}),
 dict(id='C8',name='Widget: impostazioni e codice',rel='R1',uses=['checkbox','token-input','code-block','alert'],desktop=c8),
 dict(id='C9',name='Impostazioni dell’organizzazione',rel='R1',uses=['field','native-select','button'],desktop=c9,states={'L':('Caricamento',c9_L,'d')}),
 dict(id='C10',name='Profilo e lingua',rel='R1',uses=['avatar','field','switch','card'],desktop=c10,phone=c10p),
 dict(id='C11',name='Ruoli e permessi',rel='R2',uses=['table','checkbox'],desktop=c11),
 dict(id='C12',name='Workspace',rel='R2',uses=['card'],desktop=c12),
 dict(id='C13',name='Dati: backup, export, cancellazione',rel='R2',uses=['card','native-select','button'],desktop=c13),
 dict(id='C14',name='Impostazioni AI e BYOK',rel='R2',uses=['native-select','switch','field'],desktop=c14),
 dict(id='C15',name='Tema del widget',rel='R2',uses=['color-picker','switch'],desktop=c15),
 dict(id='C16',name='SSO',rel='R3',uses=['field','alert','switch'],desktop=c16),
 dict(id='C17',name='Piano e fatturazione',rel='R3',uses=['stat','data-table'],desktop=c17),
 dict(id='C18',name='Utilizzo e limiti',rel='R3',uses=['meter','progress'],desktop=c18),
 dict(id='C19',name='Sicurezza',rel='R3',uses=['card','data-table'],desktop=c19),
]

def c20():
    inst=f'<div class="c" style="padding:18px;display:flex;gap:16px;align-items:center;border-color:#B9B9F9"><span style="width:44px;height:44px;border-radius:10px;background:#E8E9FF;color:#4330E0;display:flex;align-items:center;justify-content:center">{I("Package",22)}</span><div style="flex:1"><div style="display:flex;gap:8px;align-items:center"><b style="font-weight:500">Tende e pergole</b><span class="m" style="font-size:12px">v0.9</span>{chip("ok","installato")}</div><div style="font-size:13px;color:#5B6B7F">8 template di prodotto · 5 tabelle dati · 22 regole tipiche · aggiornamento v1.0 disponibile</div></div>{btn("Vedi le novità")}{btn("Aggiorna a v1.0","bp")}</div>'
    av=''.join(f'<div class="c" style="padding:18px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;gap:8px;align-items:center">{I("Package",18)}<b style="font-weight:500">{n}</b><span class="m" style="font-size:12px;margin-left:auto">{v}</span></div><div style="font-size:13px;color:#5B6B7F">{d}</div>{btn("Installa") if v!="—" else chip("ne","in preparazione")}</div>' for n,v,d in [('Serramenti','v1.2','Finestre, porte-finestre, scorrevoli, persiane. Profili, vetri, abachi.'),('Arredo su misura','—','Armadi, cabine armadio, librerie.')])
    body=inst+alert('in','Il motore resta lo stesso','Un pacchetto installa Moduli, template, tabelle e regole nella tua organizzazione. Dopo li modifichi come tutto il resto: niente codice di settore.')+'<h3 style="font-size:15px;font-weight:500">Disponibili</h3>'+f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">{av}</div>'
    return settings('Pacchetti di settore','Template e dati pronti per il tuo settore merceologico.',body)
SCREENS.append(dict(id='C20',name='Pacchetti di settore',rel='R1',uses=['card','badge','alert'],desktop=c20))

# C40: the agents people let into the organization through the MCP (board B15), and their revocation (F6.3.6).
AG=[('Claude Code','Luca D.',['model:read','model:write'],'18 dic 2026','2 min fa'),('Codex','Marco B.',['configure','quote:read'],'12 dic 2026','ieri'),('Claude Desktop','Sara R.',['model:read'],'3 dic 2026','mai')]
AG_HOW=alert('in','Un agente agisce come la persona che l’ha autorizzato','Con i suoi permessi e solo in questa organizzazione. Ogni chiamata finisce nel registro attività.')
AG_SUB='Gli agenti (Claude Code, Codex…) che le persone hanno autorizzato a usare l’MCP per loro, in questa organizzazione.'
def _scopes(s): return '<div style="display:flex;gap:4px;flex-wrap:wrap">'+''.join(chip('ne',x) for x in s)+'</div>'
def c40(over=''):
    t=table(['Agente','Autorizzato da','Permessi','Dal','Ultimo uso',''],[(f'<b style="font-weight:500">{a}</b>',p,_scopes(s),d,u,btn('Revoca')) for a,p,s,d,u in AG])
    return settings('Agenti collegati',AG_SUB,t+AG_HOW,over=over)
def c40_E(): return settings('Agenti collegati',AG_SUB,empty('Bot','Nessun agente collegato','Quando una persona autorizza un agente a usare l’MCP, lo trovi qui e puoi revocarlo.',boxed=True)+AG_HOW)
def c40_R():
    body='<p style="color:#253B53">I suoi token smettono di funzionare dalla prossima chiamata. L’agente potrà chiedere di nuovo l’accesso, e la persona deciderà di nuovo.</p>'
    return c40(overlay(dialog('Revocare l’accesso di «Codex» per Marco B.?',body,btn('Annulla')+btn('Revoca','bdf'),w=520,icon='Bot',tone='er')))
def c40p(): return page('Agenti collegati',phone_page('Agenti collegati',plist([(a,f'{p} · {u}',btn('Revoca')) for a,p,s,d,u in AG])+AG_HOW),390,844)
SCREENS.append(dict(id='C40',name='Agenti collegati',rel='R1',uses=['data-table','badge','alert-dialog','empty'],desktop=c40,phone=c40p,states={'E':('Vuoto',c40_E,'d'),'R':('Revoca',c40_R,'d')}))
