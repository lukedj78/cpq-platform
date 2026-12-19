from common import *
def auth(form, side=True, title='Accesso'):
    right=('<div style="flex:1;margin:12px;border-radius:16px;background:#0B1D33;color:#EDF2F8;display:flex;flex-direction:column;justify-content:space-between;padding:48px;box-sizing:border-box;overflow:hidden;background-image:radial-gradient(#26344A 1px, transparent 1px);background-size:18px 18px">'
           '<div class="m" style="font-size:12px;color:#9AA8BA;letter-spacing:.04em">CONFIGURA · PREZZA · PREVENTIVA</div>'
           '<div style="display:flex;flex-direction:column;gap:14px;align-items:flex-start">'
           f'<div style="background:#111B2B;border:1px solid #26344A;border-radius:12px;padding:16px 18px;width:360px"><div class="m" style="font-size:11px;color:#7389FF">REGOLA · R-07</div><div style="margin-top:6px">Se Larghezza &gt; 4.500 mm, richiede Montante centrale</div></div>'
           f'<div style="background:#111B2B;border:1px solid #26344A;border-radius:12px;padding:16px 18px;width:360px;margin-left:80px;display:flex;justify-content:space-between;align-items:baseline"><span style="color:#9AA8BA">Totale, IVA esclusa</span><span class="m" style="font-size:24px">3.043,60 €</span></div>'
           '</div><div><div style="font-size:30px;font-weight:500;letter-spacing:-0.025em;line-height:1.2;max-width:460px">Il tuo tecnico racconta il prodotto. eve lo trasforma in un configuratore che non sbaglia.</div></div></div>')
    left=(f'<div style="width:{"600px" if side else "100%"};display:flex;flex-direction:column;padding:32px 48px;box-sizing:border-box"><div style="display:flex;align-items:center;gap:10px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">[N]</span><b style="font-weight:600">[Nome prodotto]</b><span style="flex:1"></span><span style="font-size:13px;color:#5B6B7F">Italiano</span></div>'
          f'<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="width:400px;display:flex;flex-direction:column;gap:18px">{form}</div></div>'
          '<div style="font-size:12px;color:#5B6B7F;display:flex;gap:16px"><span>© 2026</span><a href="#" style="color:#5B6B7F">Privacy</a><a href="#" style="color:#5B6B7F">Termini</a><span style="margin-left:auto">Dati ospitati nell’UE</span></div></div>')
    return page(title,f'<div style="width:1440px;height:900px;background:#fff;display:flex">{left}{right if side else ""}</div>',1440,900)
def pauth(form,title='Accesso'):
    return page(title,f'<div style="width:390px;height:844px;background:#fff;display:flex;flex-direction:column;padding:24px 20px;box-sizing:border-box;gap:28px"><div style="display:flex;align-items:center;gap:10px"><span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">[N]</span><b style="font-weight:600">[Nome prodotto]</b></div><div style="display:flex;flex-direction:column;gap:18px">{form}</div></div>',390,844)
def h(t,s=''): return f'<div><h1 style="font-size:28px;font-weight:500;letter-spacing:-0.025em">{t}</h1>{f"<p style=\'color:#4A5A6E;margin-top:6px\'>{s}</p>" if s else ""}</div>'
def full(t,c='bp',icon=None): return btn(t,c,icon,'style="width:100%;height:42px"')
def div(t='oppure'): return f'<div style="display:flex;align-items:center;gap:12px;color:#5B6B7F;font-size:13px"><span style="flex:1;height:1px;background:#E3E8EF"></span>{t}<span style="flex:1;height:1px;background:#E3E8EF"></span></div>'
GOOGLE='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.5z"></path><path fill="#34A853" d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10 10 0 0 0 12 22z"></path><path fill="#FBBC05" d="M6.2 13.6a6 6 0 0 1 0-3.8V7.1H2.7a10 10 0 0 0 0 9.2z"></path><path fill="#EA4335" d="M12 6c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 2.7 7.1l3.5 2.7C7 7.8 9.3 6 12 6z"></path></svg>'
PASSKEY='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="9" cy="8" r="4"></circle><path d="M3 20c0-3.3 2.7-6 6-6 1.2 0 2.3.3 3.2.9"></path><circle cx="18" cy="14" r="2.5"></circle><path d="M18 16.5V21M18 19h1.5"></path></svg>'
def pk(t='Accedi con passkey'): return f'<button class="b" style="width:100%;height:42px">{PASSKEY}{t}</button>'
def signin(err=False):
    e=alert('er','Passkey non riconosciuta','Questo dispositivo non ha una passkey per il tuo account. Ricevi un codice via email.') if err else ''
    return (h('Accedi','Niente password: usa la passkey del dispositivo o un codice via email.')+e+pk()+div('oppure con un codice')
            + field('Email di lavoro','luca@auroratende.it') + full('Inviami il codice')
            + '<p style="font-size:14px;color:#4A5A6E;text-align:center">Non hai un account? <a href="#">Registrati</a></p>')
def signup(err=False):
    return (h('Crea il tuo account','Ti mandiamo un codice per confermare l’email. Poi crei una passkey.')+field('Nome e cognome','Luca D.')+field('Email di lavoro','luca@auroratende.it',err='Esiste già un account con questa email. Accedi.' if err else None)
            + f'<div style="display:flex;gap:10px;font-size:13px;color:#253B53"><span class="cb on">{I("Tick02",12)}</span><span>Accetto i <a href="#">termini</a> e ho letto l’<a href="#">informativa privacy</a>.</span></div>'
            + full('Continua'))
def forgot(): return otp('Controlla la tua email','Abbiamo mandato un codice di 6 cifre a luca@auroratende.it. Vale 10 minuti.')
def forgot_s(): return otp('Controlla la tua email','Abbiamo mandato un codice a luca@auroratende.it.',err=True)
def passkey_new():
    return (f'<span style="width:48px;height:48px;border-radius:10px;background:#E8E9FF;color:#4330E0;display:flex;align-items:center;justify-content:center">{PASSKEY}</span>'
            + h('Crea una passkey','La prossima volta entri con l’impronta, il volto o il PIN del dispositivo. Nessuna password da ricordare.')
            + full('Crea la passkey') + btn('Più tardi','bg','',"style='width:100%;height:42px'")
            + '<p style="font-size:13px;color:#5B6B7F">Puoi aggiungere altre passkey dal profilo, una per ogni dispositivo.</p>')
def invite(err=False):
    if err: return f'<span style="width:48px;height:48px;border-radius:10px;background:#FDE8EA;color:#B81F33;display:flex;align-items:center;justify-content:center">{I("Clock01",24)}</span>'+h('Questo invito è scaduto','Gli inviti valgono 7 giorni. Chiedi a Giulia Neri di mandartene uno nuovo.')+full('Chiedi un nuovo invito')
    return (f'<div class="c" style="padding:14px;display:flex;gap:12px;align-items:center">{avatar("GN","#E3F5EB","#1A7F4B",36)}<div style="font-size:14px"><b style="font-weight:500">Giulia Neri</b> ti ha invitato in <b style="font-weight:500">Aurora Tende e Pergole</b> come {chip("pr","Modellatore")}</div></div>'
            + h('Unisciti al team')+field('Email','marco@auroratende.it',hint='L’invito è legato a questa email. Ti mandiamo un codice per confermarla.')+field('Nome e cognome','Marco Bianchi')+full('Accetta e ricevi il codice'))
def otp(title,sub,err=False):
    boxes='<div style="display:flex;gap:8px">'+''.join(f'<div class="in m" style="width:52px;height:56px;justify-content:center;font-size:22px;{"border-color:#C8253A" if err else ("border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF" if i==4 else "")}">{d}</div>' for i,d in enumerate(['4','8','1','9','','']))+'</div>'
    e=f'<div class="hint" style="color:#B81F33">Codice non valido. Ti restano 3 tentativi.</div>' if err else ''
    return h(title,sub)+f'<div>{boxes}{e}</div>'+full('Verifica')+'<p style="font-size:14px;color:#4A5A6E">Non hai ricevuto il codice? <a href="#">Invia di nuovo</a></p>'
def onboarding():
    steps='<div style="display:flex;gap:8px;align-items:center;font-size:13px">'+''.join(f'<span style="display:flex;align-items:center;gap:6px;color:{"#0B1D33" if i==0 else "#5B6B7F"}"><span class="m" style="width:22px;height:22px;border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;{"background:#533AFD;color:#fff" if i==0 else "border:1px solid #C9D2DE"}">{i+1}</span>{t}</span>{"<span style=\'flex:1;height:1px;background:#E3E8EF\'></span>" if i<2 else ""}' for i,t in enumerate(['Organizzazione','Team','Primo prodotto']))+'</div>'
    return (steps+h('Crea la tua organizzazione','È lo spazio separato in cui vivono i tuoi prodotti, listini e preventivi.')+field('Nome dell’azienda','Aurora Tende e Pergole')
            + field('Indirizzo','aurora-tende',mono=True,hint='app.[dominio]/<b>aurora-tende</b> · lo puoi cambiare dopo')
            + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">{select("Paese","Italia")}{select("Valuta","EUR · €")}</div>'
            + f'<div class="c" style="padding:12px 14px;display:flex;gap:10px;align-items:center;font-size:13px;background:#F8FAFD">{I("Globe02",16)}<span style="flex:1">I dati restano nell’Unione europea</span>{chip("ne","UE")}</div>'+full('Continua',icon=None))
def sso(): return h('Accedi con SSO','Usa l’account della tua azienda.')+field('Email di lavoro','luca@auroratende.it')+full('Continua con SSO')+'<a href="#" style="font-size:14px;text-align:center">Accedi con passkey o codice</a>'
def plans():
    cards=''.join(f'<div class="c" style="flex:1;padding:24px;display:flex;flex-direction:column;gap:12px;{"border-color:#533AFD;box-shadow:0 0 0 3px #E8E9FF" if hl else ""}"><div style="display:flex;gap:8px;align-items:center"><b style="font-weight:500;font-size:17px">{n}</b>{chip("pr","consigliato") if hl else ""}</div><div class="m" style="font-size:28px;font-weight:500">{p}<span style="font-size:13px;color:#5B6B7F"> /mese</span></div><div style="font-size:13px;color:#4A5A6E">{d}</div>'+''.join(f'<div style="display:flex;gap:8px;font-size:13px">{I("Tick02",15,color="#1A7F4B")}{x}</div>' for x in f)+f'<span style="flex:1"></span>{btn("Scegli "+n,"bp" if hl else "",None,'style="width:100%"')}</div>' for n,p,d,f,hl in [
        ('Starter','[PREZZO]','Per iniziare con un prodotto.',['3 prodotti','eve con 50 documenti','Widget sul sito'],False),('Professional','[PREZZO]','Per chi vende ogni giorno.',['Prodotti illimitati','API e SDK','Revisioni e versioni'],True),('Enterprise','Su misura','Per gruppi e reti di rivenditori.',['SSO e ruoli avanzati','Ambiente dedicato','Supporto con SLA'],False)])
    return page('Scegli un piano',f'<div style="width:1440px;height:900px;background:#fff;padding:56px 120px;box-sizing:border-box;display:flex;flex-direction:column;gap:32px">{h("Scegli il piano","Puoi cambiarlo quando vuoi. Il motore non si paga a token: paghi per prodotti e chiamate.")}<div style="display:flex;gap:20px;flex:1">{cards}</div></div>',1440,900)
mk=lambda f,**k:(lambda: auth(f(**k)))
mp=lambda f,**k:(lambda: pauth(f(**k)))
SCREENS=[
 dict(id='B1',name='Accedi',rel='R1',uses=['button','field','separator','alert'],desktop=mk(signin),phone=mp(signin),states={'Er':('Passkey non riconosciuta',mk(signin,err=True),'d')}),
 dict(id='B2',name='Registrati',rel='R1',uses=['field','checkbox','button'],desktop=mk(signup),phone=mp(signup),states={'Er':('Email già in uso',mk(signup,err=True),'d')}),
 dict(id='B3',name='Codice via email (OTP)',rel='R1',uses=['input-otp','button'],desktop=mk(forgot),phone=mp(forgot),states={'Er':('Codice errato',mk(forgot_s),'d')}),
 dict(id='B4',name='Accetta l’invito',rel='R1',uses=['card','avatar','field'],desktop=mk(invite),phone=mp(invite),states={'Er':('Invito scaduto',mk(invite,err=True),'d')}),
 dict(id='B5',name='Crea l’organizzazione',rel='R1',uses=['stepper','field','native-select'],desktop=mk(onboarding),phone=mp(onboarding)),
 dict(id='B6',name='Accesso con SSO aziendale',rel='R3',uses=['field','button'],desktop=mk(sso),phone=mp(sso)),
 dict(id='B7',name='Scegli un piano',rel='R3',uses=['card','badge','button'],desktop=plans),
 dict(id='B8',name='Crea una passkey',rel='R1',uses=['button'],desktop=mk(passkey_new),phone=mp(passkey_new)),
]
