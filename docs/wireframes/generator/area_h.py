from common import *
from area_d import drawing
# Website widget, rendered inside the customer's own site. Tenant theme: green #2F6B4F, 8px radius.
G='#2F6B4F'
def gbtn(t, icon=None, full=True, h=44): return f'<button class="b" style="background:{G};border-color:{G};color:#fff;height:{h}px;{"width:100%" if full else ""}">{I(icon,16) if icon else ""}{t}</button>'
def site(widget, w=1440, h=900):
    nav=''.join(f'<span style="font-size:14px;color:#3A3A3A">{t}</span>' for t in ['Pergole','Tende','Realizzazioni','Chi siamo','Contatti'])
    return (f'<div style="width:{w}px;height:{h}px;background:#FBF8F3;overflow:hidden;display:flex;flex-direction:column;font-family:Georgia,serif">'
            f'<header style="height:72px;display:flex;align-items:center;gap:28px;padding:0 64px;border-bottom:1px solid #E8E1D6;background:#fff"><b style="font-size:20px;color:{G};font-family:Georgia,serif">Aurora · Tende e Pergole</b><span style="flex:1"></span>{nav}</header>'
            f'<div style="padding:28px 64px 0;font-family:Georgia,serif"><div style="font-size:13px;color:#7A6F60">Pergole › Pergola bioclimatica</div><h1 style="font-size:30px;font-weight:400;color:#2A2A2A;margin:6px 0 16px">Configura la tua pergola bioclimatica</h1></div>'
            f'<div style="flex:1;min-height:0;padding:0 64px 32px;font-family:Geist,system-ui,sans-serif">{widget}</div></div>')
def wframe(inner): return f'<div role="region" aria-label="Configuratore" style="height:100%;background:#fff;border:1px solid #E3E8EF;border-radius:8px;display:flex;overflow:hidden;position:relative">{inner}</div>'
STEPS=['Misure','Struttura','Copertura','Colore','Accessori']
def wsteps(cur=0): return '<div style="display:flex;gap:6px">'+''.join(f'<span style="flex:1;display:flex;flex-direction:column;gap:6px;font-size:12px;color:{"#0B1D33" if i<=cur else "#5B6B7F"}"><span style="height:4px;border-radius:9999px;background:{G if i<=cur else "#E3E8EF"}"></span>{t}</span>' for i,t in enumerate(STEPS))+'</div>'
def wopt(t,s,on=False,off=False):
    st=f'border-color:{G};box-shadow:0 0 0 3px #DCEBE3;' if on else ('background:#F7F9FB;' if off else '')
    why=f'<a href="#" style="font-size:12px;color:{G}">Perché non disponibile?</a>' if off else ''
    return f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:4px;border-radius:8px;{st}"><b style="font-weight:500;{"color:#8A97A8" if off else ""}">{t}</b><span style="font-size:13px;color:{"#8A97A8" if off else "#5B6B7F"}">{s}</span>{why}</div>'
def code_line(): return f'<div style="display:flex;gap:8px;align-items:center;font-size:12px;color:#5B6B7F">Codice <span class="m" style="color:#0B1D33">CFG-2412-7KQ</span><a href="#" style="color:{G}">copia</a><a href="#" style="color:{G}">condividi</a></div>'
def price_box(public=False):
    p=(f'<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="color:#5B6B7F">Prezzo indicativo, IVA incl.</span><span class="m" style="font-size:26px;font-weight:500">10.262,64 €</span></div><div class="hint" style="margin:0">Il preventivo definitivo arriva dopo il sopralluogo.</div>' if public else
       '<div style="font-size:14px;color:#253B53">Il prezzo lo ricevi nel preventivo, di solito entro 2 giorni lavorativi.</div>')
    return p
def h1(state='', public=False, over=''):
    left=(f'<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:18px;min-width:0">{wsteps(1)}'
          f'<h2 style="font-size:20px;font-weight:500">Come la installi?</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">{wopt("Autoportante","In giardino o sul prato",on=True)}{wopt("Addossata","Fissata alla facciata di casa")}{wopt("A incasso","Tra due muri",off=True)}</div>'
          f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Larghezza","4.000 mm",hint="Da 2.000 a 6.000 mm",mono=True)}{field("Profondità","3.500 mm",hint="Da 2.000 a 4.500 mm",mono=True)}</div>'
          f'<div style="display:flex;gap:8px;margin-top:auto"><button class="b" style="height:44px">Indietro</button><span style="flex:1"></span>{gbtn("Avanti",full=False)}</div></div>')
    if state=='Er':
        left=left.replace(wsteps(1),wsteps(1)+alert('er','Non riusciamo a calcolare la tua pergola','Riprova tra poco: le scelte fatte restano salvate.',f'<button class="b">Riprova</button>'))
    right=(f'<div style="width:420px;flex-shrink:0;border-left:1px solid #E3E8EF;padding:20px 24px;display:flex;flex-direction:column;gap:14px;background:#FCFDFE">'
           f'<div style="border:1px solid #E3E8EF;border-radius:8px;padding:6px;background:#fff">{drawing(370,230)}</div>'
           f'{kv("Misure","4.000 × 3.500 mm")}{kv("Installazione","Autoportante",False)}{price_box(public)}<div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">{gbtn("Acquista" if public else "Richiedi il preventivo")}{code_line()}</div></div>')
    return page('Widget',site(wframe(left+right+over)),1440,900)
def h1_L():
    inner=f'<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:18px" aria-busy="true">{sk("100%",24)}{sk("40%",22)}<div style="display:flex;gap:10px">{sk("33%",80)}{sk("33%",80)}{sk("33%",80)}</div><div style="display:flex;gap:14px">{sk("50%",56)}{sk("50%",56)}</div></div><div style="width:420px;border-left:1px solid #E3E8EF;padding:20px 24px;display:flex;flex-direction:column;gap:12px">{sk("100%",230,8)}{sk("100%",14)}{sk("100%",14)}{sk("100%",44)}</div>'
    return page('Widget',site(wframe(inner)),1440,900)
def phsite(inner, bottom=''):
    return (f'<div style="width:390px;height:844px;background:#FBF8F3;display:flex;flex-direction:column;overflow:hidden;position:relative;font-family:Geist,system-ui,sans-serif">'
            f'<header style="height:56px;flex-shrink:0;display:flex;align-items:center;padding:0 16px;background:#fff;border-bottom:1px solid #E8E1D6"><b style="font-family:Georgia,serif;color:{G};font-size:17px;font-weight:400;flex:1">Aurora · Tende e Pergole</b>{I("Menu01",22)}</header>'
            f'<div style="flex:1;min-height:0;padding:14px 16px;display:flex;flex-direction:column;gap:12px;overflow:hidden;background:#fff">{inner}</div>{bottom}</div>')
def wbar(label='Avanti', price=''):
    p=f'<div style="flex:1"><div class="m" style="font-size:17px">{price}</div><div style="font-size:11px;color:#5B6B7F">indicativo, IVA incl.</div></div>' if price else '<div style="flex:1;font-size:12px;color:#5B6B7F">Passo 2 di 5</div>'
    return f'<div style="flex-shrink:0;display:flex;gap:12px;align-items:center;padding:12px 16px 28px;background:#fff;border-top:1px solid #E3E8EF">{p}{gbtn(label,full=False,h=46)}</div>'
def h1p(public=False, over=''):
    inner=wsteps(1)+'<h2 style="font-size:18px;font-weight:500">Come la installi?</h2>'+wopt('Autoportante','In giardino',on=True)+wopt('Addossata','Alla facciata')+wopt('A incasso','Tra due muri',off=True)+f'<div style="border:1px solid #E3E8EF;border-radius:8px;padding:4px">{drawing(350,150)}</div>'+code_line()+over
    return page('Widget',phsite(inner,wbar('Avanti','10.262,64 €' if public else '')),390,844)
def h1p_L(): return page('Widget',phsite(sk('100%',20)+sk('60%',20)+sk('100%',70)+sk('100%',70)+sk('100%',70)+sk('100%',150,8)),390,844)
# H2 request form
def form(err=False):
    f=(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Nome e cognome","Luca Marini")}{field("Email","l.marini@" if err else "l.marini@esempio.it",err="Controlla l’email: manca il dominio." if err else None)}{field("Telefono","333 000 1122",mono=True)}{field("CAP del luogo di installazione","24121",mono=True)}</div>'
       f'<div><label>Note per il consulente</label><div class="in" style="height:80px;align-items:flex-start;padding-top:8px">Per il dehors del bar, vorrei montaggio a marzo.</div></div>'
       f'<label style="display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:13px;color:{"#B81F33" if err else "#253B53"}"><span class="cb{"" if err else " on"}" style="{"border-color:#C8253A" if err else f"background:{G};border-color:{G}"}">{"" if err else I("Tick02",12)}</span>Ho letto l’informativa privacy e accetto di essere ricontattato da Aurora Tende e Pergole.</label>')
    if err: f=alert('er','Mancano 2 informazioni','Controlla l’email e accetta l’informativa per inviare la richiesta.')+f
    return f
def h2(err=False):
    left=f'<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:16px"><h2 style="font-size:20px;font-weight:500">Dove ti mandiamo il preventivo?</h2>{form(err)}<div style="display:flex;gap:8px;margin-top:auto"><button class="b" style="height:44px">Torna alla configurazione</button><span style="flex:1"></span>{gbtn("Invia la richiesta",full=False)}</div></div>'
    right=f'<div style="width:420px;border-left:1px solid #E3E8EF;padding:20px 24px;display:flex;flex-direction:column;gap:10px;background:#FCFDFE"><div class="ml">La tua pergola</div><div style="border:1px solid #E3E8EF;border-radius:8px;padding:6px;background:#fff">{drawing(370,200)}</div>{kv("Misure","4.000 × 3.500 mm")}{kv("Installazione","Autoportante",False)}{kv("Colore","RAL 7016")}{kv("Accessori","LED perimetrali",False)}{code_line()}</div>'
    return page('Richiesta',site(wframe(left+right)),1440,900)
def h2p(err=False):
    inner='<h2 style="font-size:18px;font-weight:500">Dove ti mandiamo il preventivo?</h2>'+field('Nome e cognome','Luca Marini')+field('Email','l.marini@' if err else 'l.marini@esempio.it',err='Manca il dominio.' if err else None)+field('Telefono','333 000 1122',mono=True)+field('CAP','24121',mono=True)+'<label style="display:flex;gap:10px;font-weight:400;font-size:13px"><span class="cb on" style="background:'+G+';border-color:'+G+'">'+I('Tick02',12)+'</span>Accetto l’informativa privacy.</label>'
    return page('Richiesta',phsite(inner,wbar('Invia la richiesta')),390,844)
# H3 sent
def sent_body(): return (f'<span style="width:56px;height:56px;border-radius:9999px;background:#DCEBE3;color:{G};display:flex;align-items:center;justify-content:center">{I("CheckmarkCircle02",28)}</span><h2 style="font-size:22px;font-weight:500">Richiesta inviata</h2>'
    f'<p style="color:#4A5A6E;max-width:440px;text-align:center">Un consulente di Aurora Tende e Pergole ti ricontatta entro 2 giorni lavorativi. Ti abbiamo mandato un’email di conferma a l.marini@esempio.it.</p>'
    f'<div class="c" style="padding:14px 18px;display:flex;gap:12px;align-items:center"><span style="font-size:13px;color:#5B6B7F">Il tuo codice</span><b class="m" style="font-weight:500;font-size:18px">CFG-2412-7KQ</b><button class="b">{I("Copy01",15)}Copia</button></div><div style="font-size:13px;color:#5B6B7F">Con il codice riapri la configurazione o la mostri in negozio.</div>')
def h3(): return page('Inviata',site(wframe(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center">{sent_body()}</div>')),1440,900)
def h3p(): return page('Inviata',phsite(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center">{sent_body()}</div>'),390,844)
# H4/H5 checkout (R2)
def h4(err=False):
    pay=(f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:10px"><div class="ml">Pagamento</div><div style="display:flex;gap:10px"><div class="c" style="flex:1;padding:12px;border-color:{G};box-shadow:0 0 0 3px #DCEBE3"><b style="font-weight:500">Acconto 30 %</b><div class="m" style="font-size:13px">3.078,79 €</div></div><div class="c" style="flex:1;padding:12px"><b style="font-weight:500">Intero</b><div class="m" style="font-size:13px">10.262,64 €</div></div></div>'
         f'<div style="height:120px;border:1px dashed #C9D2DE;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;color:#5B6B7F">Modulo di pagamento del provider (campi carta ospitati dal provider)</div></div>')
    if err: pay=alert('er','Pagamento non riuscito','La banca ha rifiutato l’operazione. Non ti è stato addebitato nulla. Prova un altro metodo.')+pay
    left=f'<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:14px"><h2 style="font-size:20px;font-weight:500">Conferma e paga l’acconto</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Nome e cognome","Luca Marini")}{field("Indirizzo di installazione","Via Tasso 8, Bergamo")}</div>{pay}<div style="display:flex;gap:8px;margin-top:auto"><button class="b" style="height:44px">Indietro</button><span style="flex:1"></span>{gbtn("Paga 3.078,79 €",full=False,icon="SquareLock02")}</div></div>'
    right=f'<div style="width:420px;border-left:1px solid #E3E8EF;padding:20px 24px;display:flex;flex-direction:column;gap:10px;background:#FCFDFE"><div class="ml">Riepilogo</div>{kv("Pergola PB-300 · 4.000 × 3.500","8.412,00 €")}{kv("IVA 22 %","1.850,64 €")}{kv("Totale","10.262,64 €")}{kv("Consegna stimata","3 settimane",False)}<div class="hint" style="margin:0">Prezzo calcolato dal configuratore di Aurora. Il sopralluogo può confermare o correggere le misure.</div></div>'
    return page('Checkout',site(wframe(left+right)),1440,900)
def h4p(err=False):
    inner='<h2 style="font-size:18px;font-weight:500">Conferma e paga l’acconto</h2>'+(alert('er','Pagamento non riuscito','Nessun addebito. Prova un altro metodo.') if err else '')+kv('Totale','10.262,64 €')+kv('Acconto 30 %','3.078,79 €')+'<div style="height:140px;border:1px dashed #C9D2DE;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;color:#5B6B7F;text-align:center;padding:10px">Modulo di pagamento del provider</div>'
    return page('Checkout',phsite(inner,wbar('Paga 3.078,79 €')),390,844)
def ok5(): return (f'<span style="width:56px;height:56px;border-radius:9999px;background:#DCEBE3;color:{G};display:flex;align-items:center;justify-content:center">{I("PackageDelivered",28)}</span><h2 style="font-size:22px;font-weight:500">Ordine confermato</h2><p style="color:#4A5A6E;max-width:440px;text-align:center">Ordine <span class="m">OR-2026-0091</span>. Acconto di 3.078,79 € ricevuto. Ti chiamiamo per fissare il sopralluogo.</p>'+kv('Consegna stimata','fine gennaio',False))
def h5(): return page('Ordine',site(wframe(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">{ok5()}</div>')),1440,900)
def h5p(): return page('Ordine',phsite(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center">{ok5()}</div>'),390,844)
# H6 why unavailable (drawer on phone, popover on desktop)
WHY=f'<p style="font-size:14px;color:#253B53">«A incasso» funziona fino a 3.000 mm di profondità. Tu hai scelto 3.500 mm.</p><div class="c" style="padding:12px;display:flex;justify-content:space-between;align-items:center"><span style="font-size:14px">Porta la profondità a 3.000 mm</span><button class="b">Applica</button></div><div style="font-size:12px;color:#5B6B7F">Calcolato dal configuratore di Aurora, sempre uguale per le stesse scelte.</div>'
def h6():
    pop=f'<div role="dialog" aria-label="Perché non disponibile" class="c" style="position:absolute;left:300px;top:250px;width:380px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 24px rgba(11,29,51,.14)"><b style="font-weight:500">Perché «A incasso» non è disponibile</b>{WHY}</div>'
    return h1(over=pop)
def h6p(): return page('Widget',phsite(wsteps(1)+wopt('Autoportante','In giardino',on=True)+wopt('A incasso','Tra due muri',off=True)+drawer('Perché non è disponibile',WHY)),390,844)
# H7 resume from code
def h7(err=False):
    body=field('Codice configurazione','CFG-2412-7XX' if err else 'CFG-2412-7KQ',mono=True,err='Non troviamo questo codice. Controlla le lettere.' if err else None,hint='' if err else 'Lo trovi nell’email di conferma.')
    if not err: body+=f'<div class="c" style="padding:12px;display:flex;gap:10px;align-items:center">{I("CheckmarkCircle02",18,color=G)}<span style="flex:1;font-size:14px">Pergola PB-300 · 4.000 × 3.500 · RAL 7016</span></div>'
    return h1(over=overlay(f'<div role="dialog" aria-modal="true" class="c" style="width:480px;padding:22px;display:flex;flex-direction:column;gap:14px;border-radius:12px"><h2 style="font-size:18px;font-weight:500">Riprendi una configurazione</h2>{body}<div style="display:flex;justify-content:flex-end;gap:8px"><button class="b" style="height:40px">Annulla</button>{gbtn("Riprendi",full=False,h=40)}</div></div>'))
def h7p(err=False): return page('Widget',phsite(wsteps(0)+drawer('Riprendi una configurazione',field('Codice','CFG-2412-7KQ',mono=True,hint='Lo trovi nell’email di conferma.'),gbtn('Riprendi',h=46))),390,844)
# H8 unavailable
def h8(kind='dom'):
    t,x=(('Configuratore non disponibile su questo sito','Questo indirizzo non è tra i domini autorizzati da Aurora Tende e Pergole. Se sei il proprietario del sito, aggiungilo nelle impostazioni del widget.') if kind=='dom' else ('Questo prodotto non è più disponibile','Aurora Tende e Pergole lo ha ritirato dal configuratore. Contattali per un’alternativa.'))
    return page('Widget',site(wframe(f'<div style="flex:1;display:flex">{empty("Globe02" if kind=="dom" else "Package",t,x,"" if kind=="dom" else gbtn("Contatta Aurora",full=False))}</div>')),1440,900)
def h8p(): return page('Widget',phsite(empty('Package','Prodotto non disponibile','Aurora lo ha ritirato dal configuratore.',gbtn('Contatta Aurora',full=False))),390,844)
# H9 share
def share_body(ok=False):
    return (f'<div class="c m" style="padding:10px 12px;display:flex;gap:8px;align-items:center;font-size:13px;background:#F8FAFD"><span style="flex:1">auroratende.it/configura?c=CFG-2412-7KQ</span><button class="b">{I("Copy01",15)}Copia</button></div>'
            + ('<div role="status" style="font-size:13px;color:#1A7F4B">Link copiato.</div>' if ok else '')
            + f'<div style="display:flex;gap:8px"><button class="b">{I("Mail01",15)}Email</button><button class="b">{I("WhatsappIcon" if False else "Message01",15)}Messaggio</button><button class="b">{I("QrCode",15)}QR</button></div>')
def h9(ok=False): return h1(over=overlay(f'<div role="dialog" aria-modal="true" class="c" style="width:480px;padding:22px;display:flex;flex-direction:column;gap:14px;border-radius:12px"><h2 style="font-size:18px;font-weight:500">Condividi la tua pergola</h2>{share_body(ok)}</div>'))
def h9p(): return page('Widget',phsite(wsteps(1)+drawer('Condividi la tua pergola',share_body())),390,844)
SCREENS=[
 dict(id='H1',name='Widget: configuratore',rel='R1 (+R2)',uses=['radio-card','field','stepper','tema del tenant'],desktop=h1,phone=h1p,states={'L':('Caricamento',h1_L,'d'),'Lp':('Caricamento · telefono',h1p_L,'phone'),'Er':('Errore',lambda: h1('Er'),'d'),'r2':('Prezzo al pubblico R2',lambda: h1(public=True),'d'),'r2p':('Prezzo R2 · telefono',lambda: h1p(True),'phone')}),
 dict(id='H2',name='Widget: richiesta di preventivo',rel='R1',uses=['field','checkbox','alert'],desktop=h2,phone=h2p,states={'Er':('Errore',lambda: h2(True),'d'),'Erp':('Errore · telefono',lambda: h2p(True),'phone')}),
 dict(id='H3',name='Widget: richiesta inviata',rel='R1',uses=['empty','button'],desktop=h3,phone=h3p),
 dict(id='H4',name='Widget: checkout',rel='R2',uses=['radio-card','alert'],desktop=h4,phone=h4p,states={'Er':('Pagamento rifiutato',lambda: h4(True),'d'),'Erp':('Rifiutato · telefono',lambda: h4p(True),'phone')}),
 dict(id='H5',name='Widget: ordine confermato',rel='R2',uses=['empty'],desktop=h5,phone=h5p),
 dict(id='H6',name='Widget: perché non disponibile',rel='R1',uses=['popover','drawer (telefono)'],desktop=h6,phone=h6p),
 dict(id='H7',name='Widget: riprendi da codice',rel='R1',uses=['dialog','drawer (telefono)','field'],desktop=h7,phone=h7p,states={'Er':('Codice non trovato',lambda: h7(True),'d')}),
 dict(id='H8',name='Widget non disponibile',rel='R1',uses=['empty'],desktop=h8,phone=h8p,states={'prod':('Prodotto ritirato',lambda: h8('prod'),'d')}),
 dict(id='H9',name='Widget: condividi',rel='R1',uses=['dialog','drawer (telefono)'],desktop=h9,phone=h9p,states={'S':('Link copiato',lambda: h9(True),'d')}),
]
