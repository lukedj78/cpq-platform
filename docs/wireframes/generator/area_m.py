from common import *
# React Email + Tailwind templates, sent with Resend
def mail(subject, preheader, body, to='luca@auroratende.it', dev=False, w=640, h=900, sender='[Nome prodotto] <no-reply@[dominio]>'):
    devbar=(f'<div class="m" style="background:#FFF3DC;color:#8F5200;font-size:11px;padding:8px 14px;border-bottom:1px solid #F5D9A8">DEV · inviata all’indirizzo di sviluppo · destinatario originale: {to}</div>' if dev else '')
    head=(f'<div style="padding:16px 20px;border-bottom:1px solid #E3E8EF;background:#fff;display:flex;flex-direction:column;gap:4px"><div style="font-size:16px;font-weight:500">{subject}</div>'
          f'<div style="font-size:12px;color:#5B6B7F">Da {sender.replace("<","&lt;").replace(">","&gt;")} · a {"[indirizzo di sviluppo]" if dev else to}</div></div>')
    card_=(f'<div style="width:{min(560,w-40)}px;margin:24px auto;background:#fff;border:1px solid #E3E8EF;border-radius:12px;overflow:hidden">'
           f'<div style="padding:20px 28px;border-bottom:1px solid #EEF2F7;display:flex;align-items:center;gap:10px"><span class="m" style="width:26px;height:26px;border-radius:6px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px">[N]</span><b style="font-weight:600">[Nome prodotto]</b></div>'
           f'<div style="padding:28px;display:flex;flex-direction:column;gap:16px;font-size:15px;line-height:1.6;color:#253B53">{body}</div>'
           f'<div style="padding:18px 28px;background:#F8FAFD;border-top:1px solid #EEF2F7;font-size:12px;color:#5B6B7F;line-height:1.6">Aurora Tende e Pergole usa [Nome prodotto]. Ricevi questa email perché fai parte dell’organizzazione. <a href="#" style="color:#5B6B7F;text-decoration:underline">Preferenze email</a></div></div>')
    pre=f'<div style="display:none">{preheader}</div>'
    return page(subject,f'<div style="width:{w}px;height:{h}px;background:#EEF1F5;overflow:hidden;font-family:Geist,system-ui,sans-serif">{devbar}{head}{pre}{card_}</div>',w,h)
H=lambda t: f'<h1 style="font-size:22px;font-weight:600;color:#0B1D33;letter-spacing:-0.02em;line-height:1.3">{t}</h1>'
P=lambda t: f'<p>{t}</p>'
BTN=lambda t: f'<a href="#" style="display:inline-block;align-self:flex-start;background:#533AFD;color:#fff;padding:12px 20px;border-radius:8px;font-weight:500;font-size:15px">{t}</a>'
SMALL=lambda t: f'<p style="font-size:13px;color:#5B6B7F">{t}</p>'
def box(rows): return '<div style="border:1px solid #E3E8EF;border-radius:8px;padding:4px 16px">'+''.join(f'<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #EEF2F7;font-size:14px"><span style="color:#5B6B7F">{a}</span><span class="m">{b}</span></div>' for a,b in rows)+'</div>'
def m1(dev=False):
    code='<div class="m" style="font-size:36px;font-weight:500;letter-spacing:.3em;color:#0B1D33;background:#F8FAFD;border:1px solid #E3E8EF;border-radius:10px;padding:18px;text-align:center">481 927</div>'
    return mail('481 927 è il tuo codice di accesso','Vale 10 minuti.',H('Il tuo codice di accesso')+P('Inseriscilo nella pagina di accesso. Vale 10 minuti e si può usare una volta sola.')+code+SMALL('Non hai chiesto tu di accedere? Ignora questa email: senza il codice nessuno entra nel tuo account.'),dev=dev)
def m2(): return mail('Giulia Neri ti ha invitato in Aurora Tende e Pergole','Entra come Modellatore.',H('Unisciti ad Aurora Tende e Pergole')+P('<b style="font-weight:500">Giulia Neri</b> ti ha invitato come <b style="font-weight:500">Modellatore</b>: potrai costruire e modificare i prodotti nel configuratore.')+BTN('Accetta l’invito')+SMALL('L’invito vale 7 giorni ed è legato a marco@auroratende.it.'),to='marco@auroratende.it')
def m3(): return mail('Preventivo PR-2026-0412 · Pergola bioclimatica','Totale 8.420,00 € IVA esclusa, valido 30 giorni.',H('Il tuo preventivo')+P('Gentile Rossi Serramenti, ecco il preventivo per la pergola bioclimatica che abbiamo configurato insieme.')+box([('Preventivo','PR-2026-0412'),('Posizioni','2'),('Totale, IVA esclusa','8.420,00 €'),('Valido fino al','18 gen 2027')])+BTN('Vedi e accetta il preventivo')+SMALL('In allegato il PDF con il disegno tecnico. Configurazione v4 · a91f3c2.'),to='acquisti@rossiserramenti.it',sender='Sara Russo · Aurora Tende e Pergole')
def m4(): return mail('Nuova richiesta dal sito: Pergola PB-300','Da Marta Galli, Bergamo.',H('Nuova richiesta di preventivo')+P('Una persona ha configurato una pergola sul sito e chiede un preventivo.')+box([('Cliente','Marta Galli · Bergamo'),('Prodotto','PB-300 · 4.000 × 3.500'),('Codice configurazione','CFG-7K2Q-9X'),('Stima indicativa','3.043,60 €')])+BTN('Apri la richiesta'),to='sara@auroratende.it')
def m5(): return mail('Da approvare: PB-300 bozza #14 → v5','3 modifiche, 42 test su 42 passati.',H('Una revisione aspetta te')+P('<b style="font-weight:500">Luca D.</b> ha inviato in revisione la bozza #14 della Pergola bioclimatica PB-300.')+box([('Modifiche','3'),('Test','42/42'),('Configurazioni da rivedere','3')])+BTN('Apri la revisione'),to='giulia@auroratende.it')
def m6(): return mail('PB-300 v5 è pubblicata','Venditori, widget e API usano ora la v5.',H('v5 pubblicata')+P('Giulia Neri ha approvato la revisione. Da adesso venditori, widget, API e SDK usano la v5.')+box([('Versione','v5 · 5e02b7d'),('Approvata da','Giulia Neri')])+BTN('Vedi la versione'))
def m7(): return mail('Webhook in errore: erp.auroratende.it','4 consegne non riuscite da ieri.',H('Il tuo gestionale non risponde')+P('Da ieri alle 18:20 l’endpoint non accetta le consegne. Riproviamo per 24 ore, poi lo mettiamo in pausa.')+box([('Endpoint','erp.auroratende.it/hooks/cpq'),('Ultimo errore','500 · 20:14'),('In coda','4 eventi')])+BTN('Vedi le consegne'))
def m8(): return mail('Abbiamo ricevuto la tua richiesta','Ti ricontattiamo entro 2 giorni lavorativi.',H('Grazie, Marta')+P('Aurora Tende e Pergole ha ricevuto la tua richiesta per una pergola bioclimatica. Un consulente ti ricontatta entro 2 giorni lavorativi.')+box([('La tua configurazione','CFG-7K2Q-9X'),('Prodotto','PB-300 · 4.000 × 3.500')])+BTN('Riapri la configurazione')+SMALL('Con il codice puoi riprendere la configurazione quando vuoi.'),to='marta.galli@example.com',sender='Aurora Tende e Pergole')
def m9(): return mail('eve ha finito di leggere il listino 2027','12 proposte e 2 domande per PA-200.',H('La bozza di PA-200 è pronta da rivedere')+P('eve ha letto <b style="font-weight:500">listino_2027.pdf</b> e <b style="font-weight:500">scheda_PA200.pdf</b>. Ha preparato 12 proposte, ognuna con la sua fonte, e ha 2 domande per te.')+box([('Proposte','12'),('Domande aperte','2'),('Documenti letti','2')])+BTN('Rivedi le proposte')+SMALL('Niente entra nel modello finché non lo accetti.'))
def m10(): return mail('Benvenuto: Aurora Tende e Pergole è pronta','Entra e racconta a eve il tuo primo prodotto.',H('La tua organizzazione è pronta')+P('Abbiamo creato <b style="font-weight:500">Aurora Tende e Pergole</b> con il pacchetto <b style="font-weight:500">Tende e pergole</b>. Sei l’owner: puoi invitare il team e iniziare dal primo prodotto.')+BTN('Entra')+SMALL('Dati ospitati nell’Unione europea.'))
def ph(fn): return lambda: fn().replace('width:640px;height:900px','width:390px;height:844px').replace('"width": 640, "height": 900','"width": 390, "height": 844').replace('width:560px;margin:24px auto','width:358px;margin:16px auto')
SCREENS=[
 dict(id='M1',name='Codice di accesso (OTP)',rel='R1',uses=['React Email','Tailwind'],desktop=m1,phone=ph(m1),states={'dev':('Redirect di sviluppo',lambda: m1(True),'mail')}),
 dict(id='M2',name='Invito al team',rel='R1',uses=['React Email'],desktop=m2),
 dict(id='M3',name='Preventivo al cliente',rel='R1',uses=['React Email'],desktop=m3,phone=ph(m3)),
 dict(id='M4',name='Nuova richiesta dal sito',rel='R1',uses=['React Email'],desktop=m4),
 dict(id='M5',name='Revisione da approvare',rel='R1',uses=['React Email'],desktop=m5),
 dict(id='M6',name='Versione pubblicata',rel='R1',uses=['React Email'],desktop=m6),
 dict(id='M7',name='Webhook in errore',rel='R1',uses=['React Email'],desktop=m7),
 dict(id='M8',name='Conferma al cliente del sito',rel='R1',uses=['React Email'],desktop=m8,phone=ph(m8)),
 dict(id='M9',name='Bozza di eve pronta',rel='R1',uses=['React Email'],desktop=m9),
 dict(id='M10',name='Benvenuto nel nuovo tenant',rel='R1',uses=['React Email'],desktop=m10),
]
for s in SCREENS: s['dw'],s['dh']=640,900
