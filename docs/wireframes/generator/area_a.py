from common import *
SCREENS=[]
def add(**k): SCREENS.append(k)
INK='#0B1D33'; MUT='#4A5A6E'; LINE='#E3E8EF'
LOGO='<span class="m" style="width:30px;height:30px;border-radius:7px;background:#0B1D33;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px">CPQ</span><b style="font-weight:600">CPQ Platform</b>'
# Only what the site has today: Sviluppatori (A4, R2) and Prezzi (A5, R3) join the bar with their pages.
NAV=['Prodotto','Settori','Sicurezza']
def topnav(active=''):
    links=''.join(f'<a href="#" style="color:{INK if l==active else MUT};font-size:14px;{"font-weight:500" if l==active else ""}">{l}</a>' for l in NAV)
    return f'<header style="height:68px;display:flex;align-items:center;gap:28px;padding:0 64px;border-bottom:1px solid {LINE};background:#fff">{LOGO}<nav aria-label="Sito" style="display:flex;gap:24px;margin-left:24px">{links}</nav><span style="flex:1"></span><a href="#" style="font-size:14px;color:{INK}">Accedi</a>{btn("Richiedi una demo","bp")}</header>'
def ptopnav(): return f'<header style="height:60px;display:flex;align-items:center;gap:10px;padding:0 16px;border-bottom:1px solid {LINE};background:#fff">{LOGO}<span style="flex:1"></span><button class="b bg bi" aria-label="Menu" style="width:44px;height:44px">{I("Menu01",22)}</button></header>'
def footer(ph=False):
    cols=[('Prodotto',['Motore','eve','Editor','Widget','API e MCP']),('Settori',['Serramenti','Tende e pergole']),('Prova',['Demo del widget','Richiedi una demo']),('Azienda',['Sicurezza','Contatti','Privacy','Termini'])]
    g=''.join(f'<div style="display:flex;flex-direction:column;gap:8px"><span class="ml">{h}</span>'+''.join(f'<a href="#" style="font-size:13px;color:{MUT}">{x}</a>' for x in xs)+'</div>' for h,xs in cols)
    gc='repeat(2,1fr)' if ph else '1.4fr repeat(4,1fr)'
    first='' if ph else f'<div style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;gap:10px;align-items:center">{LOGO}</div><span style="font-size:13px;color:{MUT}">Database in UE · Francoforte</span></div>'
    return f'<footer style="border-top:1px solid {LINE};padding:{"32px 20px" if ph else "48px 64px"};display:grid;grid-template-columns:{gc};gap:28px;background:#FBFCFD">{first}{g}<div style="grid-column:1/-1;display:flex;gap:16px;font-size:12px;color:#8A97A8;border-top:1px solid {LINE};padding-top:16px"><span>© 2026 CPQ Platform</span><span style="flex:1"></span><a href="#" style="color:#8A97A8">Cookie</a><span>Italiano</span></div></footer>'
def site(body, h, active='', over='', w=1440):
    clip = h==900
    inner=f'<div style="width:{w}px;{"height:900px;overflow:hidden" if clip else "min-height:%dpx"%h};background:#fff;display:flex;flex-direction:column;position:relative">{topnav(active)}<main style="flex:1;display:flex;flex-direction:column">{body}</main>{footer()}{over}</div>'
    return page('CPQ Platform',inner,w,h)
def psite(body, h, over=''):
    inner=f'<div style="width:390px;min-height:{h}px;background:#fff;display:flex;flex-direction:column;position:relative">{ptopnav()}<main style="flex:1;display:flex;flex-direction:column">{body}</main>{footer(True)}{over}</div>'
    return page('CPQ Platform',inner,390,h)
def sec(inner, ph=False, bg='#fff', gap=28, pad=None):
    p=pad or ('40px 20px' if ph else '80px 64px')
    return f'<section style="padding:{p};background:{bg};display:flex;flex-direction:column;gap:{gap}px">{inner}</section>'
def h1(t, ph=False): return f'<h1 style="font-size:{34 if ph else 60}px;line-height:1.05;font-weight:500;letter-spacing:-0.03em;max-width:880px">{t}</h1>'
def h2(t, ph=False, eyebrow=''):
    e=f'<span class="ml" style="color:#533AFD">{eyebrow}</span>' if eyebrow else ''
    return f'<div style="display:flex;flex-direction:column;gap:10px">{e}<h2 style="font-size:{26 if ph else 38}px;line-height:1.1;font-weight:500;letter-spacing:-0.02em;max-width:760px">{t}</h2></div>'
def lead(t, ph=False): return f'<p style="font-size:{16 if ph else 19}px;line-height:1.5;color:{MUT};max-width:680px">{t}</p>'
def grid(items, cols, ph=False, gap=20): return f'<div style="display:grid;grid-template-columns:repeat({1 if ph else cols},minmax(0,1fr));gap:{gap}px">{"".join(items)}</div>'
def feat(icon, t, d): return f'<div class="c" style="padding:22px;display:flex;flex-direction:column;gap:10px">{I(icon,22)}<b style="font-weight:500;font-size:16px">{t}</b><span style="font-size:14px;color:{MUT};line-height:1.5">{d}</span></div>'
CODE=lambda t: f'<div class="c m" style="background:#0B1D33;color:#EDF2F8;font-size:12.5px;line-height:1.75;padding:16px 18px;overflow:hidden">{t}</div>'
def mock(kind='config', h=340):
    if kind=='config':
        b=(f'<div style="display:flex;gap:14px;height:100%"><div style="flex:1;display:flex;flex-direction:column;gap:10px">'+field('Larghezza','4000',mono=True)+field('Profondità','3500',mono=True)+'<div style="display:flex;gap:8px">'+chip('ok','autoportante')+chip('ne','a incasso · fino a 3.000 mm')+'</div></div>'
           f'<div class="c" style="width:42%;padding:14px;display:flex;flex-direction:column;gap:8px"><span class="ml">Riepilogo</span>'+kv('Base PB-300','6.180,00')+kv('Montante centrale','420,00')+kv('Lamelle orientabili','1.260,00')+kv('RAL 7016','552,00')+kv('Totale, IVA esclusa','8.412,00')+'<span class="chip ok" style="font-size:11px;align-self:flex-start">prezzi di esempio</span></div></div>')
    elif kind=='summary':  # phone: the price alone, the two columns do not fit
        b=f'<div style="display:flex;flex-direction:column;gap:8px"><span class="ml">Riepilogo</span>'+kv('Base PB-300','6.180,00')+kv('Montante centrale','420,00')+kv('Lamelle orientabili','1.260,00')+kv('RAL 7016','552,00')+kv('Totale, IVA esclusa','8.412,00')+'<span class="chip ok" style="font-size:11px;align-self:flex-start">prezzi di esempio</span></div>'
    elif kind=='eve':
        b=eve_msg('A incasso non si va oltre i 3.000 mm di larghezza.','me')+eve_msg('Ti propongo un vincolo. Il motore lo accetta: lo metto nella bozza?')+f'<div class="c" style="padding:12px;border-color:#CFC9F5;background:#F6F4FE;font-size:13px">Proposta · a incasso → larghezza ≤ 3.000 <span class="m" style="color:#5B6B7F">· bozza</span></div>'
    elif kind=='editor':
        nodes=''.join(f'<div class="c" style="position:absolute;left:{x}px;top:{y}px;padding:8px 10px;font-size:12px"><span class="ml">{k}</span><br><b style="font-weight:500">{t}</b></div>' for x,y,k,t in [(20,20,'Attributo','Larghezza'),(220,60,'Vincolo','Larghezza a incasso'),(20,110,'Attributo','Installazione')])
        b=f'<div style="position:relative;height:100%;background:#F8FAFD;background-image:radial-gradient(#D5DCE6 1px,transparent 1px);background-size:14px 14px;border-radius:8px">{nodes}</div>'
    elif kind=='widget':
        b=f'<div style="display:flex;flex-direction:column;gap:10px"><b style="font-family:Georgia,serif;font-size:18px">Il tuo marchio</b>'+field('Larghezza (mm)','4000',mono=True)+'<div style="display:flex;gap:8px">'+chip('ne','Antracite')+chip('ne','Bianco')+chip('ok','LED')+'</div><button class="b" style="background:#2F6B4F;color:#fff;border-color:#2F6B4F;width:100%">Richiedi il preventivo</button></div>'
    else:
        b=CODE('POST /api/v1/configurations/validate<br>{ "product": "pb_300",<br>&nbsp;&nbsp;"selections": { "larghezza": 4000 } }<br><br>{ "status": "valid",<br>&nbsp;&nbsp;"price": { "net": "841200" } }')
    return f'<div class="c" style="height:{h}px;padding:16px;box-shadow:0 12px 32px rgba(11,29,51,.08);overflow:hidden;box-sizing:border-box">{b}</div>'
def cta(ph=False):
    return sec(f'<div class="c" style="padding:{"28px 20px" if ph else "48px"};background:#0B1D33;color:#fff;display:flex;{"flex-direction:column" if ph else "align-items:center"};gap:20px"><div style="flex:1;display:flex;flex-direction:column;gap:8px"><h2 style="font-size:{24 if ph else 32}px;font-weight:500;letter-spacing:-0.02em">Porta il tuo prodotto. Il configuratore lo costruiamo insieme.</h2><span style="color:#B7C3D3">Una demo di 30 minuti con il tuo prodotto, non con un esempio.</span></div>{btn("Richiedi una demo","bp")}</div>',ph)
# ---------- A1 home ----------
def home(ph=False):
    hero=sec(f'<span class="chip ai" style="align-self:flex-start">{I("SparklesIcon",12)}eve propone, il motore controlla</span>'+h1('Configuratori di prodotto che non sbagliano un prezzo.',ph)+lead('Un motore deterministico decide cosa è valido e quanto costa. eve, l’AI, ti propone le modifiche al modello. Tu approvi, pubblichi, e il configuratore va sul tuo sito, nel gestionale e nelle mani dei venditori.',ph)+f'<div style="display:flex;gap:10px;flex-wrap:wrap">{btn("Richiedi una demo","bp")}{btn("Prova il widget dal vivo","","PlayCircle")}</div>'+('' if ph else f'<div style="display:grid;grid-template-columns:1.3fr 1fr;gap:20px;margin-top:16px">{mock("config",320)}{mock("eve",320)}</div>'),ph,pad='40px 20px' if ph else '72px 64px 56px')
    logos=sec(f'<span class="ml" style="text-align:center">Pensato per chi vende prodotti su misura</span><div style="display:flex;justify-content:center;gap:{20 if ph else 56}px;flex-wrap:wrap;color:#8A97A8;font-size:15px;font-weight:500">'+''.join(f'<span>{x}</span>' for x in ['Serramenti','Tende','Pergole','Porte','Arredo','Impianti'])+'</div>',ph,bg='#FBFCFD',pad='28px 20px' if ph else '32px 64px',gap=14)
    pillars=sec(h2('Il motore decide. eve propone. Tu approvi.',ph,'Come funziona')+grid([feat('CpuIcon','Motore deterministico','Stesse scelte e stessa versione, stesso risultato. Ogni preventivo conserva la versione del modello con cui è stato fatto.'),feat('SparklesIcon','eve costruisce con te','Le descrivi una modifica a parole. eve la propone, il motore la controlla e tu decidi se metterla nella bozza.'),feat('SecurityCheck','Niente va online da solo','I casi di prova devono passare e una persona deve approvare, prima di ogni pubblicazione. eve non pubblica mai.')],3,ph),ph)
    steps=[('1','Parti da un pacchetto','Serramenti, tende e pergole, o un modello vuoto.'),('2','Adattalo al tuo prodotto','Nell’editor visuale, o chiedendo a eve.'),('3','Rivedi e prova','Casi di prova, simulazioni, differenze fra versioni.'),('4','Pubblica ovunque','Sito, gestionale, venditori, agenti AI.')]
    how=sec(h2('Dal modello al configuratore, in quattro passi',ph)+grid([f'<div style="display:flex;flex-direction:column;gap:8px;border-top:2px solid #533AFD;padding-top:14px"><span class="m" style="color:#533AFD">{n}</span><b style="font-weight:500">{t}</b><span style="font-size:14px;color:{MUT}">{d}</span></div>' for n,t,d in steps],4,ph),ph,bg='#FBFCFD')
    where=sec(h2('Un configuratore, tutti i canali',ph)+grid([f'<div style="display:flex;flex-direction:column;gap:12px"><b style="font-weight:500">{t}</b>{mock(k,220)}</div>' for t,k in [('Sul tuo sito, con il tuo marchio','widget'),('Nel gestionale, via API e SDK','api'),('Nell’editor visuale, per i modellatori','editor')]],3,ph),ph)
    packs=sec(h2('Un nucleo agnostico, pacchetti per settore',ph,'Settori')+lead('Il motore non sa nulla di finestre o pergole. I pacchetti di settore aggiungono modelli, regole e prezzi di esempio, pronti da adattare.',ph)+grid([feat('Door','Serramenti','Finestre e portefinestre: tipologie, materiali, vetri, zanzariera, colori RAL.'),feat('Sun03','Tende e pergole','Tende a bracci e a cappottina, pergole con telo e bioclimatiche, LED, colori RAL.'),feat('Add01','Il tuo settore','Parti da un modello vuoto, o chiedici un pacchetto per il tuo mercato.')],3,ph),ph,bg='#FBFCFD')
    return hero+logos+pillars+how+where+packs+cta(ph)
add(id='A1',name='Home',rel='R1',uses=['site-nav','hero','feature-card','footer'],dh=3413,ph=4538,desktop=lambda: site(home(),3413),phone=lambda: psite(home(True),4538))
# ---------- A2 demo / A10 contact ----------
def demoform(ph=False, err=False, kind='demo'):
    f=(field('Nome e cognome','Marta Ferri')+field('Email di lavoro','marta@' if err else 'marta.ferri@auroratende.it',err='Inserisci un indirizzo email completo.' if err else None)+field('Azienda','Aurora Tende e Pergole'))
    f+= (select('Settore','Tende e pergole')+select('Quanti prodotti configurabili?','tra 10 e 50')) if kind=='demo' else select('Di cosa vuoi parlare?','Commerciale')
    f+=f'<label class="lb">Messaggio</label><div class="in" style="height:96px;align-items:flex-start;padding-top:10px;color:#5B6B7F">Vendiamo pergole su misura, oggi i preventivi li fa l’ufficio tecnico a mano…</div>'
    f+=f'<label style="display:flex;gap:8px;font-size:13px;color:{MUT};align-items:flex-start"><span class="cb on" style="flex-shrink:0;margin-top:2px"></span>Ho letto l’informativa privacy. Useremo i tuoi dati solo per risponderti.</label>'
    top=alert('er','Invio non riuscito','Controlla il campo evidenziato e riprova.') if err else ''
    return f'<div class="c" style="padding:{"20px" if ph else "28px"};display:flex;flex-direction:column;gap:14px">{top}{f}{btn("Invia la richiesta" if kind=="demo" else "Invia","bp")}</div>'
def demo(ph=False, state=''):
    if state=='S':
        body=sec(f'<div style="max-width:560px;display:flex;flex-direction:column;gap:16px;margin:{"0" if ph else "60px auto"}">{I("CheckmarkCircle02",36)}'+h2('Grazie. Ti scriviamo entro un giorno lavorativo.',ph)+lead('Quando ti scriviamo puoi rispondere con un listino: prepariamo la demo con il tuo prodotto.',ph)+f'<div style="display:flex;gap:10px;flex-wrap:wrap">{btn("Prova il widget dal vivo","bp")}{btn("Torna alla home")}</div></div>',ph)
        return body
    left=f'<div style="display:flex;flex-direction:column;gap:18px">'+h2('Vedi il tuo prodotto configurato, in 30 minuti',ph,'Richiedi una demo')+lead('Ci porti un listino, ti mostriamo come diventa un modello e come il motore lo configura e lo prezza. Niente slide.',ph)+''.join(f'<div style="display:flex;gap:10px;font-size:15px">{I("Tick02",18)}{t}</div>' for t in ['Una persona del team prodotto, non un commerciale','Il tuo prodotto, non un esempio','Usiamo i tuoi dati solo per risponderti'])+'</div>'
    return sec(f'<div style="display:grid;grid-template-columns:{"1fr" if ph else "1fr 520px"};gap:{24 if ph else 64}px;align-items:start">{left}{demoform(ph,state=="Er")}</div>',ph)
add(id='A2',name='Richiedi una demo',rel='R1',uses=['form','field','checkbox','alert'],dh=1202,ph=1582,desktop=lambda: site(demo(),1202),phone=lambda: psite(demo(True),1582),states={'Er':('Errore nel modulo',lambda: page('Demo',f'<div style="width:1440px;height:900px;overflow:hidden">{site(demo(False,"Er"),1300).split("<body>")[-1] if False else ""}</div>',1440,900) if False else site(demo(False,'Er'),900),'d'),'S':('Richiesta inviata',lambda: site(demo(False,'S'),900),'d')})
def contact(ph=False, state=''):
    if state=='S': return demo(ph,'S').replace('Grazie. Ti scriviamo entro un giorno lavorativo.','Messaggio ricevuto. Ti rispondiamo entro un giorno lavorativo.')
    info=''.join(f'<div class="c" style="padding:18px;display:flex;gap:12px">{I(i,20)}<div style="display:flex;flex-direction:column;gap:4px"><b style="font-weight:500">{t}</b><span style="font-size:14px;color:{MUT}">{d}</span></div></div>' for i,t,d in [('Mail01','Commerciale','Demo e offerte'),('CustomerSupport','Supporto','Per chi usa già l’app'),('SecurityCheck','Sicurezza e privacy','Segnalazioni e richieste sui dati')])
    left=f'<div style="display:flex;flex-direction:column;gap:14px">'+h2('Parliamone',ph,'Contatti')+lead('Scrivici: risponde una persona.',ph)+info+'</div>'
    return sec(f'<div style="display:grid;grid-template-columns:{"1fr" if ph else "1fr 520px"};gap:{24 if ph else 64}px;align-items:start">{left}{demoform(ph,state=="Er","contact")}</div>',ph)
# ---------- A3 legal ----------
def legal(ph=False):
    # The words are the page's own (apps/web/messages/it.json): the board draws what is published.
    import json, os, re
    L=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../apps/web/messages/it.json')))['Legal']
    D=L['privacy']; secs=list(D['sections'].values())
    clean=lambda t: re.sub(r'</?\w+>','',t)
    body=''.join(f'<div style="display:flex;flex-direction:column;gap:10px"><h2 style="font-size:{18 if ph else 20}px;font-weight:500;line-height:1.5">{i+1}. {x["title"]}</h2>'+''.join(f'<p style="font-size:15px;line-height:1.7;color:{MUT}">{clean(t)}</p>' for t in x['text'].split('\n'))+'</div>' for i,x in enumerate(secs))
    hdr=f'<div style="display:flex;flex-direction:column;gap:10px"><div class="seg" style="align-self:flex-start;height:28px"><span class="on">Privacy</span><span>Termini</span><span>Cookie</span></div><h1 style="font-size:{26 if ph else 38}px;line-height:1.1;font-weight:500;letter-spacing:-0.02em">{D["title"]}</h1><span style="font-size:13px;color:#5B6B7F">{L["status"]}</span></div>'+alert('wa',L['draftTitle'],L['draftText'])
    if ph: return sec(hdr+select('Vai alla sezione',f'1. {secs[0]["title"]}')+body,ph)
    nav=f'<nav aria-label="Indice" style="width:240px;flex-shrink:0;display:flex;flex-direction:column;gap:8px"><span class="ml">In questa pagina</span>'+''.join(f'<a href="#" style="font-size:13px;color:{INK if i==0 else MUT}">{i+1}. {x["title"]}</a>' for i,x in enumerate(secs))+'</nav>'
    return sec(f'<div style="display:flex;gap:64px">{nav}<div style="flex:1;max-width:760px;display:flex;flex-direction:column;gap:28px">{hdr}{body}</div></div>',ph)
add(id='A3',name='Privacy e termini',rel='R1',uses=['segmented-control','toc'],dh=2455,ph=3394,desktop=lambda: site(legal(),2455),phone=lambda: psite(legal(True),3394))
# ---------- docs layout ----------
DOCNAV=[('Inizia',['Introduzione','Concetti: modello, motore, eve','Chiavi API']),('API',['Configurazioni','Preventivi','Modelli','Eventi e webhook','Errori']),('SDK',['TypeScript','Motore su npm','Esempi']),('MCP',['Collega un client','Strumenti','Skill per agenti'])]
def docs(content, active, ph=False, right=''):
    top=f'<div style="height:56px;display:flex;align-items:center;gap:14px;padding:0 {16 if ph else 32}px;border-bottom:1px solid {LINE}"><span class="m" style="font-size:13px;color:#533AFD">docs</span>'+('' if ph else f'<div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}<span style="flex:1">Cerca nella documentazione</span><span class="kbd">⌘K</span></div>')+f'<span style="flex:1"></span><span class="chip ne m">API v1</span>{"" if ph else btn("Dashboard","","ArrowRight01")}</div>'
    if ph:
        return top+f'<div style="padding:12px 16px;border-bottom:1px solid {LINE};display:flex;gap:10px">{psearch("Cerca nella documentazione")}</div><div style="padding:20px 16px;display:flex;flex-direction:column;gap:18px">{content}</div>'
    nav=f'<nav aria-label="Documentazione" style="width:260px;flex-shrink:0;padding:24px 20px 24px 32px;border-right:1px solid {LINE};display:flex;flex-direction:column;gap:18px">'+''.join(f'<div style="display:flex;flex-direction:column;gap:6px"><span class="ml">{g}</span>'+''.join(f'<a href="#" style="font-size:13.5px;padding:3px 8px;border-radius:6px;{"background:#F0EDFF;color:#4330E0;font-weight:500" if x==active else "color:"+MUT}">{x}</a>' for x in xs)+'</div>' for g,xs in DOCNAV)+'</nav>'
    r=f'<aside style="width:{460 if right else 0}px;flex-shrink:0;{"padding:32px 32px 32px 0;" if right else ""}display:flex;flex-direction:column;gap:14px">{right}</aside>' if right else ''
    return top+f'<div style="display:flex;flex:1"><div style="display:flex;flex:1">{nav}<div style="flex:1;min-width:0;padding:32px 48px;display:flex;flex-direction:column;gap:20px">{content}</div>{r}</div></div>'
def docpage(content, active, h, ph=False, right=''):
    if ph: return psite(docs(content,active,True),h)
    return site(docs(content,active,False,right),h,'Sviluppatori')
def A4(ph=False):
    cards=[('ApiIcon' if False else 'Key01','API REST','Configura, valida e prezza prodotti; crea preventivi e ordini.'),('Package','SDK TypeScript','Client tipizzato con spiegazioni dei vincoli incluse.'),('CpuIcon','Motore su npm','Lo stesso motore, nel tuo processo, senza rete. Stessa firma, stesso risultato.'),('PlugSocket','MCP e skill','Collega Claude o i tuoi agenti: configurano e spiegano, ma non pubblicano.')]
    c=f'<h1 style="font-size:{28 if ph else 36}px;font-weight:500;letter-spacing:-0.02em">Documentazione</h1>'+lead('Tutto quello che serve per portare i configuratori nel tuo gestionale, nel tuo sito o nei tuoi agenti.',ph)+grid([feat(*x) for x in cards],2,ph,16)+f'<h2 style="font-size:20px;font-weight:500">Primi passi</h2>'+CODE('npm i @[nome-prodotto]/sdk<br><br>const cpq = new Client({ apiKey: process.env.CPQ_KEY })<br>const s = await cpq.configure("PB-300", { larghezza: 4000 })<br>console.log(s.valid, s.price.total)')
    return c
add(id='A4',name='Documentazione per sviluppatori',rel='R2',uses=['docs-layout','feature-card','code-block'],dh=1240,ph=1740,desktop=lambda: docpage(A4(),'Introduzione',1240),phone=lambda: docpage(A4(True),'Introduzione',1740,True))
# ---------- A5 pricing ----------
PLANS=[('Starter','190 €','al mese','1 organizzazione · 3 utenti · 5 prodotti',['Motore e editor','Widget sul sito','eve: 50 documenti/mese'],False),('Pro','490 €','al mese','10 utenti · prodotti illimitati',['Tutto di Starter','API e SDK','Pacchetti di settore','eve: 300 documenti/mese','Approvazioni sconti'],True),('Enterprise','Su misura','','SSO, ambienti dedicati, SLA',['Tutto di Pro','SSO e SCIM','Ambiente dedicato in UE','Connettori ERP','Report di conformità'],False)]
def pricing(ph=False):
    cards=''.join(f'<div class="c" style="padding:26px;display:flex;flex-direction:column;gap:14px;{"border:1.5px solid #533AFD;box-shadow:0 12px 32px rgba(83,58,253,.12)" if hi else ""}"><div style="display:flex;align-items:center;gap:8px"><b style="font-weight:500;font-size:18px">{n}</b>{chip("pr","Più scelto") if hi else ""}</div><div><span class="m" style="font-size:34px;font-weight:500;letter-spacing:-0.02em">{p}</span> <span style="color:{MUT};font-size:14px">{u}</span></div><span style="font-size:14px;color:{MUT}">{d}</span>{btn("Parla con noi" if n=="Enterprise" else "Richiedi una demo","bp" if hi else "")}<div style="display:flex;flex-direction:column;gap:8px;border-top:1px solid {LINE};padding-top:14px">'+''.join(f'<div style="display:flex;gap:8px;font-size:14px">{I("Tick02",16)}{x}</div>' for x in xs)+'</div></div>' for n,p,u,d,xs,hi in PLANS)
    head=h2('Prezzi semplici. Il motore non si paga a configurazione.',ph,'Prezzi')+f'<div class="seg" style="align-self:flex-start"><span class="on">Mensile</span><span>Annuale · −15 %</span></div>'
    rows=[('Prodotti configurabili','5','illimitati','illimitati'),('Utenti','3','10','su misura'),('Chiamate API al mese','—','100.000','su misura'),('Documenti letti da eve','50','300','su misura'),('Ambienti (test, produzione)','1','2','dedicati'),('Residenza dati UE','✓','✓','✓ dedicata'),('SSO e SCIM','—','—','✓')]
    t='' if ph else table(['','Starter','Pro','Enterprise'],[(f'<span>{a}</span>',f'<span class="m">{b}</span>',f'<span class="m">{c}</span>',f'<span class="m">{d}</span>') for a,b,c,d in rows])
    faq=''.join(f'<div style="border-bottom:1px solid {LINE};padding:16px 0;display:flex;align-items:center;gap:10px"><b style="font-weight:500;flex:1">{q}</b>{I("Add01",16)}</div>' for q in ['Cosa succede se supero i documenti di eve?','Posso cambiare piano quando voglio?','I miei dati servono ad addestrare l’AI?','Avete prezzi per software house?'])
    return sec(head+f'<div style="display:grid;grid-template-columns:{"1fr" if ph else "repeat(3,1fr)"};gap:20px;align-items:start">{cards}</div>',ph)+('' if ph else sec(h2('Confronta i piani')+t))+sec(h2('Domande frequenti',ph)+f'<div>{faq}</div>',ph,bg='#FBFCFD')
add(id='A5',name='Prezzi e piani',rel='R3',uses=['pricing-card','segmented-control','data-table','accordion'],dh=2180,ph=2300,desktop=lambda: site(pricing(),2180,'Prezzi'),phone=lambda: psite(pricing(True),2300))
# ---------- A6 product tour ----------
def product(ph=False):
    parts=[('CpuIcon','Motore','Il cuore deterministico','Attributi, vincoli, regole e prezzi diventano un modello con le sue versioni. Il motore controlla ogni combinazione e dice perché un valore non è disponibile.','config'),('SparklesIcon','eve','L’AI che costruisce con te','Le chiedi una modifica a parole. eve la propone, il motore dice se regge, e va nella bozza solo con il tuo sì.','eve'),('FlowConnection','Editor','Low-code, a nodi','Il modello si vede e si modifica come un grafo. Si lavora in bozza, e i casi di prova dicono se si rompe qualcosa.','editor'),('Globe02','Widget','Sul sito del cliente','Una riga di codice, il tuo marchio, il prezzo indicativo se lo vuoi. Le richieste arrivano già configurate.','widget'),('Key01','API, SDK e MCP','Ovunque serva','Lo stesso motore nel gestionale e negli agenti AI, con chiavi e permessi per ogni organizzazione.','api')]
    hero=sec(h1('Un configuratore, cinque pezzi che lavorano insieme.',ph)+lead('Il motore decide, eve propone, tu approvi. Il resto è come lo porti ai tuoi clienti.',ph),ph,pad='40px 20px' if ph else '72px 64px 24px')
    out=hero
    for i,(ic,k,t,d,m) in enumerate(parts):
        txt=f'<div style="display:flex;flex-direction:column;gap:14px;justify-content:center"><span class="chip ne" style="align-self:flex-start">{I(ic,12)}{k}</span>'+h2(t,ph)+lead(d,ph)+'</div>'
        img=mock('summary',300) if ph and m=='config' else mock(m,260 if ph else 320)
        a,b=(txt,img) if (i%2==0 or ph) else (img,txt)
        out+=sec(f'<div style="display:grid;grid-template-columns:{"1fr" if ph else "1fr 1fr"};gap:{20 if ph else 56}px;align-items:center">{a}{b}</div>',ph,bg='#FBFCFD' if i%2 else '#fff')
    return out+cta(ph)
add(id='A6',name='Tour del prodotto',rel='R1',uses=['hero','feature-split','footer'],dh=3397,ph=3728,desktop=lambda: site(product(),3397,'Prodotto'),phone=lambda: psite(product(True),3728))
# ---------- A7 industry ----------
def industry(ph=False):
    hero=sec(f'<span class="chip ne" style="align-self:flex-start">{I("Sun03",12)}Pacchetto Tende e pergole</span>'+h1('Tende e pergole su misura, senza combinazioni impossibili.',ph)+lead('Il pacchetto porta modelli di partenza, limiti di misura, colori RAL e vista 3D. Lo adatti ai tuoi prodotti e ai tuoi prezzi.',ph)+f'<div style="display:flex;gap:10px;flex-wrap:wrap">{btn("Richiedi una demo","bp")}{btn("Prova il widget dal vivo","","PlayCircle")}</div>',ph)
    inc=sec(h2('Cosa c’è nel pacchetto',ph)+grid([feat('Package','Modelli di partenza','Tende a bracci e a cappottina, pergole con telo, pergole bioclimatiche.'),feat('RulerIcon' if False else 'Ruler','Limiti e regole','Misure ammesse e montante centrale obbligatorio oltre una certa larghezza.'),feat('Table01','Colori e accessori','Colori RAL con il campione, illuminazione LED, chiusure laterali.'),feat('Package','Disegno e 3D','Pianta e prospetto in scala, e il prodotto in 3D mentre lo configuri.')],2 if not ph else 1,ph),ph,bg='#FBFCFD')
    ex=sec(h2('Come lo vede il tuo cliente',ph)+f'<div style="display:grid;grid-template-columns:{"1fr" if ph else "1.3fr 1fr"};gap:20px">{mock("summary" if ph else "config",300)}{mock("widget",300)}</div>',ph)
    prices=sec(h2('I prezzi sono i tuoi',ph)+lead('Quelli del pacchetto sono di esempio. Li sostituisci con i tuoi: per misura, per opzione, a scaglioni e per cliente, con le date di validità.',ph),ph,bg='#FBFCFD')
    return hero+inc+ex+prices+cta(ph)
add(id='A7',name='Pagina di settore',rel='R1',uses=['hero','feature-card','footer'],dh=2534,ph=3061,desktop=lambda: site(industry(),2534,'Settori'),phone=lambda: psite(industry(True),3061))
# ---------- A8 live widget ----------
def wdemo(ph=False, loading=False):
    # The widget itself, live in the page: a picture of today's, on the made-up company Valbrina (Luca, 24 December
    # 2026). Taken from the A8 captures: crop it again when the widget changes.
    import base64, os
    here=os.path.dirname(os.path.abspath(__file__))
    pic=base64.b64encode(open(os.path.join(here,f'assets/widget-live-{"phone" if ph else "desktop"}.png'),'rb').read()).decode()
    w=(f'<div class="c" style="padding:20px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box;height:844px">'+sk('50%',20)+sk('100%',300)+sk_form(3)+sk('100%',44,8)+'</div>') if loading else f'<div class="c" style="height:844px;display:flex;justify-content:center;overflow:hidden;background:#fff"><img alt="" src="data:image/png;base64,{pic}" style="display:block;width:{348 if ph else 390}px;height:844px"></div>'
    side=f'<div style="display:flex;flex-direction:column;gap:14px">'+h2('Questo è il widget vero, non un video',ph,'Demo dal vivo')+lead('Cambia le misure: il motore ricalcola prezzo e scelte a ogni modifica. Allarga la finestra a due ante oltre i 2.000 mm e guarda cosa succede.',ph)+f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:8px"><span class="ml">Il codice da incollare</span><span class="m" style="font-size:12px;color:{MUT};line-height:1.7">&lt;script src="…/widget.js" data-org="valbrina"<br>&nbsp;&nbsp;data-product="finestra" data-lang="it" async&gt;&lt;/script&gt;</span></div><span style="font-size:13px;color:#5B6B7F">Valbrina Serramenti è un’azienda inventata, con prezzi di esempio.</span>{btn("Mettilo sul tuo sito","bp")}</div>'
    return sec(f'<div style="display:grid;grid-template-columns:{"1fr" if ph else "1fr 520px"};gap:{24 if ph else 64}px;align-items:start">{side}{w}</div>',ph)
add(id='A8',name='Demo del widget dal vivo',rel='R1',uses=['widget','field','skeleton'],dh=1389,ph=1869,desktop=lambda: site(wdemo(),1389,'Prodotto'),phone=lambda: psite(wdemo(True),1869),states={'L':('Widget in caricamento',lambda: site(wdemo(False,True),900,'Prodotto'),'d')})
# ---------- A9 trust ----------
def trust(ph=False):
    hero=sec(h2('Dove stanno i dati, e un’AI che non decide da sola',ph,'Sicurezza')+lead('Come funziona oggi, eccezioni comprese.',ph),ph,pad='40px 20px 8px' if ph else '72px 64px 16px')
    f=grid([feat('Location01','Dati in UE','Database e server dell’app a Francoforte. eve è l’eccezione: finché è in prova, quello che le scrivi può essere elaborato anche fuori dall’UE.'),feat('LockKey','Cifratura','In transito e a riposo. Le chiavi AI delle organizzazioni hanno una cifratura in più.'),feat('LeftToRightListBullet','Tutto nel registro','Modifiche, approvazioni e accessi del supporto, con autore, ora e canale.'),feat('SparklesIcon','AI sotto controllo','eve propone e non pubblica mai. Il motore controlla ogni proposta, una persona decide.'),feat('FingerPrintScan','Senza password','Accesso con passkey o codice via email.'),feat('UserLock01','Supporto a tempo','Il nostro team entra nel tuo spazio solo con un motivo, per un tempo limitato, e lo vedi nel registro.')],3,ph,16)
    sub='' if ph else table(['Fornitore','Cosa fa','Dove'],[('Vercel','Hosting dell’applicazione','UE (Francoforte)'),('Neon','Database','UE (Francoforte)'),('Resend','Email dell’app','Stati Uniti'),('Vercel AI Gateway e fornitori dei modelli','eve, dove è attiva','Anche fuori dall’UE')])
    docsrow=f'<div style="display:flex;gap:10px;flex-wrap:wrap">{btn("Leggi l’informativa privacy","","File01")}{btn("Scrivici sulla sicurezza","","Mail01")}</div>'
    return hero+sec(f+docsrow,ph,pad='16px 20px 40px' if ph else '16px 64px 56px')+('' if ph else sec(h2('Fornitori che trattano i dati')+sub,ph,bg='#FBFCFD'))
add(id='A9',name='Sicurezza e fiducia',rel='R1',uses=['feature-card','data-table'],dh=1562,ph=1869,desktop=lambda: site(trust(),1562,'Sicurezza'),phone=lambda: psite(trust(True),1869))
add(id='A10',name='Contatti',rel='R1',uses=['form','field','alert'],dh=1126,ph=1576,desktop=lambda: site(contact(),1126),phone=lambda: psite(contact(True),1576),states={'Er':('Errore nel modulo',lambda: site(contact(False,'Er'),900),'d'),'S':('Messaggio inviato',lambda: site(contact(False,'S'),900),'d')})
# ---------- A11 cookies ----------
def cookiebar(ph=False):
    acts=f'<div style="display:flex;gap:8px">{btn("Ho capito","bp")}{btn("Quali sono","bg")}</div>' if not ph else f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{pbtn("Quali sono")}{pbtn("Ho capito","bp")}</div>'
    st='position:fixed;left:24px;bottom:24px;width:520px' if not ph else 'position:absolute;left:0;right:0;bottom:0;border-radius:16px 16px 0 0'
    return f'<div role="region" aria-label="Cookie" class="c" style="{st};padding:20px;display:flex;flex-direction:column;gap:12px;box-shadow:0 16px 40px rgba(11,29,51,.18);z-index:5"><b style="font-weight:500">Cookie</b><span style="font-size:14px;color:{MUT}">Usiamo solo cookie tecnici, per l’accesso e la lingua. Nessuna statistica e nessuna pubblicità, quindi non c’è niente da accettare.</span>{acts}</div>'
def prefs(): return kv('Accesso','sessione e sicurezza',False)+kv('Lingua','la lingua scelta',False)+kv('Barra laterale','aperta o chiusa, nell’app',False)
def A11d(): return page('Cookie',f'<div style="position:relative;width:1440px;height:900px;overflow:hidden">{site(home(),900).split("<body>")[1].split("</body>")[0] if "<body>" in site(home(),900) else ""}{cookiebar().replace("position:fixed","position:absolute")}</div>',1440,900)
def frame_d(content_html, over):
    return page('Cookie',f'<div style="position:relative;width:1440px;height:900px;overflow:hidden"><div style="width:1440px;background:#fff">{topnav()}{home()}</div>{over}</div>',1440,900)
def frame_p(over): return page('Cookie',f'<div style="position:relative;width:390px;height:844px;overflow:hidden"><div style="width:390px;background:#fff">{ptopnav()}{home(True)}</div>{over}</div>',390,844)
add(id='A11',name='Consenso ai cookie',rel='R1',uses=['banner','dialog','switch','drawer (telefono)'],desktop=lambda: frame_d('',cookiebar().replace('position:fixed','position:absolute')),phone=lambda: frame_p(cookiebar(True)),
    states={'P':('Personalizza',lambda: frame_d('',overlay(dialog('Cookie che usiamo',prefs(),btn('Informativa sui cookie')+btn('Chiudi','bp'),w=520,icon='Settings02'))),'d'),
            'Pp':('Personalizza · telefono (drawer)',lambda: frame_p(drawer('Cookie che usiamo',prefs(),pbtn('Chiudi','bp'))),'phone')})
# ---------- A12 changelog ----------
CL=[('18 dic 2026','Nuovo','Spiegazioni dei vincoli nel widget','Il cliente finale vede perché un’opzione non è disponibile, con la regola che la blocca.'),('4 dic 2026','Migliorato','eve legge le tabelle Excel con celle unite','Meno correzioni a mano sui listini dei fornitori.'),('20 nov 2026','API','POST /v1/orders','Converti un preventivo accettato in ordine, con la stessa firma del motore.'),('6 nov 2026','Corretto','Arrotondamenti IVA nei PDF','Ora coincidono al centesimo con il totale dell’API.')]
def changelog(ph=False, e=False):
    filt=f'<div class="seg" style="align-self:flex-start"><span class="on">Tutto</span><span>Nuovo</span><span>API</span><span>Corretto</span></div>'
    items=empty('Notebook01','Nessuna novità con questo filtro','Prova «Tutto».',boxed=True) if e else ''.join(f'<article style="display:grid;grid-template-columns:{"1fr" if ph else "180px 1fr"};gap:{8 if ph else 32}px;padding:24px 0;border-top:1px solid {LINE}"><div style="display:flex;flex-direction:column;gap:6px"><span class="m" style="font-size:13px;color:{MUT}">{d}</span>{chip({"Nuovo":"pr","Migliorato":"ok","API":"ne","Corretto":"wa"}[k],k)}</div><div style="display:flex;flex-direction:column;gap:8px"><h3 style="font-size:20px;font-weight:500">{t}</h3><p style="color:{MUT};font-size:15px;line-height:1.6">{x}</p>{"" if ph else sk("100%",160,10)}</div></article>' for d,k,t,x in CL)
    return sec(h2('Changelog',ph,'Novità')+filt+f'<div style="max-width:980px">{items}</div>'+f'<div style="display:flex;gap:10px">{btn("Iscriviti via email","","Mail01")}{btn("RSS","bg","Rss")}</div>',ph)
add(id='A12',name='Changelog',rel='R2',uses=['segmented-control','badge','empty'],dh=1880,ph=1560,desktop=lambda: site(changelog(),1880),phone=lambda: psite(changelog(True),1560),states={'E':('Nessun risultato',lambda: site(changelog(False,True),900),'d')})
# ---------- A13 API reference ----------
def A13(ph=False):
    params=table(['Campo','Tipo','Descrizione'],[('<span class="m">model</span>','<span class="m">string</span>','Codice del modello pubblicato, es. PB-300'),('<span class="m">values</span>','<span class="m">object</span>','Valori dei parametri; i mancanti prendono il default'),('<span class="m">version</span>','<span class="m">string?</span>','Versione da usare; senza, l’ultima pubblicata')])
    errs=table(['Codice','Quando'],[('<span class="m">400 invalid_configuration</span>','Un vincolo è violato: la risposta dice quale e perché'),('<span class="m">404 model_not_found</span>','Il modello non esiste o non è pubblicato'),('<span class="m">429 rate_limited</span>','Oltre 60 richieste al minuto per chiave')])
    c=f'<div style="display:flex;gap:10px;align-items:center">{chip("ok","POST")}<span class="m" style="font-size:15px">/v1/configurations</span></div><h1 style="font-size:{26 if ph else 32}px;font-weight:500;letter-spacing:-0.02em">Crea una configurazione</h1>'+lead('Valida i valori con il motore e restituisce prezzo, opzioni disponibili e spiegazioni. Deterministica: stesso input e stessa versione, stessa risposta.',ph)+'<h2 style="font-size:18px;font-weight:500">Corpo della richiesta</h2>'+params+'<h2 style="font-size:18px;font-weight:500">Errori</h2>'+errs
    code=f'<div class="seg" style="align-self:flex-start"><span class="on">curl</span><span>TypeScript</span><span>Python</span></div>'+CODE('curl https://api.[dominio]/v1/configurations \\<br>&nbsp;&nbsp;-H "Authorization: Bearer $CPQ_KEY" \\<br>&nbsp;&nbsp;-d \'{ "model": "PB-300",<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"values": { "larghezza": 4000 } }\'')+'<span class="ml">Risposta · 200</span>'+CODE('{ "valid": true,<br>&nbsp;&nbsp;"price": { "total": "8412.00", "currency": "EUR" },<br>&nbsp;&nbsp;"engine": { "version": "v4", "hash": "a91f3c2" },<br>&nbsp;&nbsp;"unavailable": [ { "value": "a_incasso",<br>&nbsp;&nbsp;&nbsp;&nbsp;"because": "C-12" } ] }')
    if ph: return c+code
    return c, code
def A13d(): c,code=A13(); return docpage(c,'Configurazioni',1240,right=code)
add(id='A13',name='Riferimento API',rel='R2',uses=['docs-layout','data-table','code-block','segmented-control'],dh=1240,ph=1960,desktop=A13d,phone=lambda: docpage(A13(True),'Configurazioni',1960,True))
def A14(ph=False):
    return (f'<h1 style="font-size:{26 if ph else 32}px;font-weight:500;letter-spacing:-0.02em">Il motore su npm</h1>'+lead('Lo stesso motore che gira sui nostri server, nel tuo processo. Utile offline, nei test e quando la latenza conta. Il modello pubblicato si scarica firmato.',ph)
        +alert('in','Stessa firma, stesso risultato','Un prezzo calcolato in locale coincide al centesimo con quello dell’API, se la versione e la firma del modello sono le stesse.')
        +'<h2 style="font-size:18px;font-weight:500">1. Installa</h2>'+CODE('npm i @[nome-prodotto]/engine')+'<h2 style="font-size:18px;font-weight:500">2. Scarica il modello</h2>'+CODE('npx [nome-prodotto] pull PB-300@v4 --out models/')
        +'<h2 style="font-size:18px;font-weight:500">3. Valuta</h2>'+CODE('import { evaluate } from "@[nome-prodotto]/engine"<br>import model from "./models/PB-300.v4.json"<br><br>const r = evaluate(model, { larghezza: 4000, profondita: 3500 })<br>r.price.total &nbsp;// "8412.00"<br>r.hash &nbsp;// "a91f3c2"')
        +f'<div style="display:flex;justify-content:space-between;border-top:1px solid {LINE};padding-top:16px">{btn("← SDK TypeScript","bg")}{btn("Esempi →","bg")}</div>')
add(id='A14',name='Guide SDK e motore su npm',rel='R2',uses=['docs-layout','code-block','alert'],dh=1360,ph=1600,desktop=lambda: docpage(A14(),'Motore su npm',1360),phone=lambda: docpage(A14(True),'Motore su npm',1600,True))
def A15(ph=False):
    tools=table(['Strumento','Cosa fa'],[('<span class="m">configure</span>','Configura un prodotto pubblicato'),('<span class="m">explain</span>','Spiega perché un valore non è disponibile'),('<span class="m">quotes.create</span>','Crea un preventivo'),('<span class="m">model.propose</span>','Propone modifiche: solo in bozza'),('<span class="m">knowledge.search</span>','Cerca nelle fonti, con citazioni')])
    return (f'<h1 style="font-size:{26 if ph else 32}px;font-weight:500;letter-spacing:-0.02em">MCP e skill per agenti</h1>'+lead('Collega Claude o il tuo agente: configura, spiega e prepara preventivi con gli stessi permessi dell’utente. Pubblicare resta un’azione di una persona.',ph)
        +'<h2 style="font-size:18px;font-weight:500">Collega un client</h2>'+CODE('{ "mcpServers": { "cpq": {<br>&nbsp;&nbsp;"url": "https://mcp.[dominio]/&lt;organizzazione&gt;",<br>&nbsp;&nbsp;"auth": "oauth" } } }')
        +'<h2 style="font-size:18px;font-weight:500">Strumenti</h2>'+tools
        +'<h2 style="font-size:18px;font-weight:500">Skill pronta</h2>'+lead('Una skill che insegna all’agente quando usare explain invece di indovinare, e come citare la regola.',ph)+btn('Scarica la skill','','Download04'))
add(id='A15',name='Guida MCP e skill per agenti',rel='R2',uses=['docs-layout','code-block','data-table'],dh=1360,ph=1620,desktop=lambda: docpage(A15(),'Collega un client',1360),phone=lambda: docpage(A15(True),'Collega un client',1620,True))
# ---------- A16 status ----------
COMP=[('Applicazione web','ok'),('API','ok'),('Motore','ok'),('Widget','ok'),('eve (AI)','ok'),('Email','ok')]
def upbar(bad=False, ph=False):
    n=45 if ph else 90
    return '<div style="display:flex;gap:2px;height:28px">'+''.join(f'<span style="flex:1;border-radius:2px;background:{"#E8A13A" if (i in (31,) ) else ("#C8253A" if bad and i==n-1 else "#3BA776")}"></span>' for i in range(n))+'</div>'
def status(ph=False, inc=False):
    head=f'<header style="height:64px;display:flex;align-items:center;gap:10px;padding:0 {20 if ph else 64}px;border-bottom:1px solid {LINE}">{LOGO}<span style="color:#8A97A8">Stato</span><span style="flex:1"></span>{btn("Iscriviti","","Notification01")}</header>'
    banner=alert('er','eve risponde lentamente','Dalle 14:20 la lettura dei documenti impiega fino a 2 minuti. Motore, API e widget funzionano normalmente. Prossimo aggiornamento alle 15:00.') if inc else alert('ok','Tutto funziona','Ultimo controllo 30 secondi fa.')
    rows=''.join(f'<div style="display:flex;flex-direction:column;gap:8px;padding:16px 0;border-bottom:1px solid {LINE}"><div style="display:flex;align-items:center;gap:8px"><b style="font-weight:500;flex:1">{n}</b><span class="m" style="font-size:12px;color:{MUT}">99,98 %</span>{chip("wa","degradato") if (inc and n.startswith("eve")) else chip("ok","operativo")}</div>{upbar(inc and n.startswith("eve"),ph)}</div>' for n,k in COMP)
    past=''.join(f'<div style="padding:12px 0;border-bottom:1px solid {LINE};display:flex;flex-direction:column;gap:4px"><b style="font-weight:500">{t}</b><span style="font-size:13px;color:{MUT}">{d}</span></div>' for t,d in [('Ritardo nelle email OTP','12 nov · 18 minuti · risolto'),('Manutenzione database','2 nov · programmata · 10 minuti')])
    body=f'<div style="max-width:880px;margin:0 auto;width:100%;padding:{"24px 20px" if ph else "48px 0"};display:flex;flex-direction:column;gap:24px;box-sizing:border-box">{banner}<div class="c" style="padding:4px 20px">{rows}</div><h2 style="font-size:18px;font-weight:500">Incidenti passati</h2><div>{past}</div><span style="font-size:13px;color:#8A97A8">Regione: UE · Francoforte · orari in CET</span></div>'
    w=390 if ph else 1440; h=1500 if ph else 1300
    if inc: h=900
    return page('Stato',f'<div style="width:{w}px;{"height:900px;overflow:hidden" if inc else "min-height:%dpx"%h};background:#fff">{head}{body}</div>',w,h)
add(id='A16',name='Stato del servizio',rel='R2',uses=['status-bar','alert','badge'],dh=1300,ph=1500,desktop=status,phone=lambda: status(True),states={'Er':('Incidente in corso',lambda: status(False,True),'d')})
# ---------- A17 SDK platform ----------
def sdkp(ph=False):
    hero=sec(f'<span class="chip dk" style="align-self:flex-start">Per software house</span>'+h1('Il motore di configurazione dentro il tuo software.',ph)+lead('Hai un gestionale per serramentisti o un e-commerce B2B? Integra motore, editor ed eve con il tuo marchio. Paghi per cliente attivo, non per chiamata.',ph)+f'<div style="display:flex;gap:10px;flex-wrap:wrap">{btn("Parla con noi","bp")}{btn("Leggi la documentazione")}</div>',ph)
    f=sec(h2('Cosa ottieni',ph)+grid([feat('CpuIcon','Motore incorporato','Su npm o via API, multi-tenant: ogni tuo cliente ha i suoi modelli.'),feat('PaintBoard','Editor con il tuo marchio','L’editor a nodi e il widget con i tuoi colori e il tuo dominio.'),feat('SparklesIcon','eve per i tuoi clienti','Lettura listini e proposte, con limiti di spesa per cliente.'),feat('Invoice01','Fatturazione per cliente','Report di consumo per rifatturare: nessuna sorpresa.')],2,ph),ph,bg='#FBFCFD')
    arch=sec(h2('Come si incastra',ph)+CODE('Il tuo software ── SDK ──▶ [Nome prodotto] API ──▶ Motore (deterministico)<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;└─▶ eve (proposte, mai pubblica)'),ph)
    return hero+f+arch+cta(ph)
add(id='A17',name='Per software house: SDK Platform',rel='R3',uses=['hero','feature-card','code-block'],dh=2040,ph=2380,desktop=lambda: site(sdkp(),2040),phone=lambda: psite(sdkp(True),2380))
