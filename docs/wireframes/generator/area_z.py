from common import *
def svc(code, title, text, icon, actions, extra=''):
    return (f'<div style="width:1440px;height:900px;background:#fff;display:flex;flex-direction:column">'
            f'<header style="height:64px;display:flex;align-items:center;gap:10px;padding:0 40px;border-bottom:1px solid #E3E8EF"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">[N]</span><b style="font-weight:600">[Nome prodotto]</b><span style="flex:1"></span><a href="#" style="font-size:14px;color:#253B53">Stato del servizio</a><a href="#" style="font-size:14px;color:#253B53">Assistenza</a></header>'
            f'<main style="flex:1;display:grid;grid-template-columns:1.1fr 1fr;gap:64px;align-items:center;padding:0 120px">'
            f'<div style="display:flex;flex-direction:column;gap:18px"><div class="ml">{code}</div><h1 style="font-size:52px;font-weight:500;letter-spacing:-0.035em;line-height:1.05">{title}</h1><p style="font-size:17px;color:#4A5A6E;max-width:520px">{text}</p>{extra}<div style="display:flex;gap:10px;margin-top:6px">{actions}</div></div>'
            f'<div style="height:440px;border-radius:16px;background:#F8FAFD;border:1px solid #E3E8EF;display:flex;align-items:center;justify-content:center;background-image:radial-gradient(#D5DCE6 1px, transparent 1px);background-size:16px 16px"><div class="c" style="width:260px;padding:20px;display:flex;flex-direction:column;gap:10px;box-shadow:0 12px 32px rgba(11,29,51,.10)"><span style="color:#533AFD">{I(icon,28)}</span><div class="m" style="font-size:40px;font-weight:500;letter-spacing:-0.03em">{code.split(" ")[-1] if code[-3:].isdigit() else "—"}</div><div class="m" style="font-size:12px;color:#5B6B7F">req 7f3a91c · 19 dic 2026 20:14</div></div></div></main>'
            f'<footer style="height:56px;display:flex;align-items:center;gap:20px;padding:0 40px;border-top:1px solid #E3E8EF;font-size:13px;color:#5B6B7F"><span>© 2026 [Nome prodotto]</span><span style="flex:1"></span><a href="#" style="color:#5B6B7F">Privacy</a><a href="#" style="color:#5B6B7F">Termini</a><span>Italiano</span></footer></div>')
def svcp(code,title,text,icon,actions):
    return page(title,f'<div style="width:390px;height:844px;background:#fff;display:flex;flex-direction:column;padding:28px 20px;box-sizing:border-box;gap:16px"><div style="display:flex;align-items:center;gap:10px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">[N]</span><b style="font-weight:600">[Nome prodotto]</b></div><div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px"><span style="color:#533AFD">{I(icon,32)}</span><div class="ml">{code}</div><h1 style="font-size:32px;font-weight:500;letter-spacing:-0.03em;line-height:1.1">{title}</h1><p style="color:#4A5A6E">{text}</p></div><div style="display:flex;flex-direction:column;gap:8px">{actions}</div></div>',390,844)
B=lambda t,c='': btn(t,c,None,"style='height:46px'")
DEF=[('Z1','Pagina non trovata','R1','Errore 404','Questa pagina non esiste','Forse il link è vecchio o c’è un errore di battitura. Il tuo lavoro è dove l’hai lasciato.','FileNotFound',btn('Vai alla home','bp')+btn('Cerca','', 'Search01'),
      '<div style="display:flex;flex-direction:column;border-top:1px solid #E3E8EF;max-width:460px">'+''.join(f'<a href="#" style="display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid #E3E8EF;color:#0B1D33">{t}{I("ArrowRight01",16)}</a>' for t in ['Prodotti','Preventivi','Impostazioni'])+'</div>'),
     ('Z2','Errore del server','R1','Errore 500','Qualcosa si è rotto da parte nostra','Abbiamo registrato l’errore e lo stiamo guardando. Nessun dato è andato perso: riprova tra poco.','Alert02',btn('Riprova','bp','Refresh')+btn('Copia il codice','', 'Copy01'),''),
     ('Z5','Manutenzione','R1','Manutenzione programmata','Torniamo alle 22:00','Stiamo aggiornando la piattaforma. Il widget sul tuo sito continua a raccogliere richieste di preventivo.','Wrench01',btn('Stato del servizio','bp')+btn('Ricevi un avviso',''),''),
     ('Z6','Connessione assente','R1','Sei offline','Nessuna connessione','Le modifiche alla bozza restano su questo dispositivo e si salvano appena torni online.','WifiDisconnected01',btn('Riprova','bp','Refresh'),''),
     ('Z7','Link scaduto','R1','Errore 410','Questo link è scaduto','Gli inviti valgono 7 giorni e i codici di accesso 10 minuti. Chiedine uno nuovo.','Clock01',btn('Chiedi un nuovo link','bp'),''),
     ('Z8','Troppe richieste','R1','Errore 429','Rallenta un attimo','Troppe richieste in poco tempo da questo account o chiave API. Riprova tra 30 secondi.','Clock01',btn('Riprova','bp','Refresh'),'')]
SCREENS=[]
for sid,name,rel,code,title,text,icon,acts,extra in DEF:
    SCREENS.append(dict(id=sid,name=name,rel=rel,uses=['page-header','button','card'],
        desktop=(lambda code=code,title=title,text=text,icon=icon,acts=acts,extra=extra: page(title,svc(code,title,text,icon,acts,extra),1440,900)),
        phone=(lambda code=code,title=title,text=text,icon=icon: svcp(code,title,text,icon,B('Vai alla home','bp')))))
# Z5 as the app renders it (board P26 drives it): the platform's name and status page, the expected end in its zone.
def z5():
    head = ('<header style="height:64px;display:flex;align-items:center;gap:10px;padding:0 40px;border-bottom:1px solid #E3E8EF"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">CPQ</span><b style="font-weight:600">[Nome prodotto]</b><span style="flex:1"></span>'
            '<a href="#" style="font-size:14px;color:#533AFD">Stato del servizio</a><a href="#" style="font-size:14px;color:#533AFD;margin-left:10px">Assistenza</a></header>')
    left = ('<div style="display:flex;flex-direction:column;gap:18px"><div class="ml" style="letter-spacing:.1em;font-size:12px;font-weight:400">Manutenzione programmata</div><h1 style="font-size:36px;font-weight:500;letter-spacing:-0.02em;line-height:1.5">Torniamo alle 22:00</h1>'
            '<p style="font-size:16px;color:#5B6B7F;max-width:520px">Stiamo aggiornando la piattaforma. Il widget sul tuo sito continua a raccogliere richieste di preventivo.</p><div style="display:flex;gap:10px;margin-top:6px">' + btn('Stato del servizio', 'bp') + '</div></div>')
    right = ('<div style="height:440px;border-radius:16px;background:#EEF2F7;display:flex;align-items:center;justify-content:center;background-image:radial-gradient(#E3E8EF 1px, transparent 1px);background-size:18px 18px">'
             '<div class="c" style="width:260px;box-sizing:border-box;padding:20px;display:flex;flex-direction:column;gap:10px;box-shadow:0 12px 32px rgba(11,29,51,.10)"><span style="color:#533AFD;display:flex">' + I('Wrench01', 16) + '</span><div class="m" style="font-size:36px;font-weight:500;line-height:1.2">22:00</div><div class="m" style="font-size:12px;color:#5B6B7F">Europe/Rome</div></div></div>')
    return page('Torniamo alle 22:00', '<div style="width:1440px;height:900px;background:#fff;display:flex;flex-direction:column">' + head
                + '<main style="flex:1;display:grid;grid-template-columns:1.1fr 1fr;gap:64px;align-items:center;padding:0 120px">' + left + right + '</main>'
                + '<footer style="height:56px;display:flex;align-items:center;padding:0 40px;border-top:1px solid #E3E8EF;font-size:12px;color:#5B6B7F"><span>© 2026 [Nome prodotto]</span></footer></div>', 1440, 900)
def z5p():
    return page('Torniamo alle 22:00', '<div style="width:390px;height:844px;background:#fff;display:flex;flex-direction:column;padding:28px 20px;box-sizing:border-box">'
                '<div style="display:flex;align-items:center;gap:10px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">CPQ</span><b style="font-weight:600">[Nome prodotto]</b></div>'
                '<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px"><span style="color:#533AFD;display:flex">' + I('Wrench01', 16) + '</span><div class="ml" style="letter-spacing:.1em;font-size:12px;font-weight:400">Manutenzione programmata</div>'
                '<h1 style="font-size:36px;font-weight:500;letter-spacing:-0.02em;line-height:1.5">Torniamo alle 22:00</h1><p style="font-size:16px;color:#5B6B7F">Stiamo aggiornando la piattaforma. Il widget sul tuo sito continua a raccogliere richieste di preventivo.</p></div>'
                + btn('Stato del servizio', 'bp') + '</div>', 390, 844)
for _s in SCREENS:
    if _s['id'] == 'Z5':
        _s.update(desktop=z5, phone=z5p)
# in-app: no permission, capability off, plan limit
def inapp(title,text,icon,acts,rel='R1',chipx=''):
    return page(title,shell(empty(icon,title,text,acts),'Home',['Impostazioni'] ,rel),1440,900)
SCREENS.append(dict(id='Z3',name='Permesso mancante / Capability non attiva',rel='R1',uses=['empty','button'],
    desktop=lambda: inapp('Non hai accesso a questa pagina','Il tuo ruolo è «Venditore». Per modificare i modelli serve il ruolo «Modellatore»: chiedilo a un owner della tua organizzazione.','Lock',btn('Torna indietro')+btn('Chiedi accesso','bp')),
    phone=lambda: page('Accesso',phone_shell(empty('Lock','Non hai accesso','Serve il ruolo «Modellatore». Chiedilo a un owner.',btn('Chiedi accesso','bp')),'Accesso negato'),390,844),
    states={'cap':('Capability non attiva',lambda: inapp('Le API non sono attive per la tua organizzazione','Le API fanno parte delle Capability della piattaforma. Un owner può attivarle dalle impostazioni.','PlugSocket',btn('Vai alle Capability','bp')),'d')}))
SCREENS.append(dict(id='Z4',name='Limite del piano raggiunto',rel='R3',uses=['empty','meter'],
    desktop=lambda: inapp('Hai raggiunto il limite del piano Pro','Questo mese avete fatto 10.000 chiamate API su 10.000. Le configurazioni nell’app continuano a funzionare; le API ripartono il 1 gennaio.','Analytics01',btn('Vedi l’utilizzo')+btn('Passa a Enterprise','bp'),rel='R3')))
SCREENS.sort(key=lambda s:int(s['id'][1:]))
