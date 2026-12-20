"""P6, P9, P27-P31: industry packs loaded from the console as data (no release).
A pack is a folder or .zip with pack.json plus, per product, <id>.model.json and <id>.prices.json.
Every upload is a draft version; it goes through four groups of checks (format, data coherence,
engine, application) and can be published only with zero errors. Published versions never change."""
from common import *
from area_p import S as PSH

SCREENS = []
def add(**k): SCREENS.append(k)
def PP(title, main, **k): return phone_page(title, main, sub='Console', **k)
def m(t): return f'<span class="m">{t}</span>'

# Catalogue: the two packs that exist today, plus one uploaded draft that fails validation.
PK = [('SR', 'Serramenti', 'serramenti', 'v1', 'Finestra / portafinestra', 'superata', 3, ('ok', 'pubblicato')),
      ('TP', 'Tende e pergole', 'tende-pergole', 'v1', 'Tenda a pergola', 'superata', 1, ('ok', 'pubblicato')),
      ('BI', 'Biciclette', 'biciclette', 'v1', 'Bici da città, e-bike', '3 errori', 0, ('wa', 'bozza'))]
def vchip(v): return chip('ok', 'superata', 'Tick02') if v == 'superata' else chip('er', v, 'AlertCircle')

# ---------------- P6 catalogue ----------------
def p6(state=''):
    if state == 'L':
        return PSH(sk_head(1) + sk_table(3, 7), ['Console', 'Pacchetti di settore'], 'Pacchetti di settore')
    if state == 'E':
        b = empty('Package', 'Nessun pacchetto di settore', 'Un pacchetto è un insieme di dati: modelli di prodotto e listini. Lo carichi da qui, lo controlliamo e lo pubblichi quando è pronto.',
                  btn('Scarica un pacchetto di esempio', '', 'Download04') + btn('Carica pacchetto', 'bp', 'Upload04'), boxed=True)
    else:
        rows = [(person(a, n, m(i)), m(v), p, vchip(c), m(str(t)), chip(*s), f'<button class="b bg bi" aria-label="Apri {n}">{I("ArrowRight01", 16)}</button>') for a, n, i, v, p, c, t, s in PK]
        b = table(['Pacchetto', 'Ultima versione', 'Prodotti', 'Validazione', 'Tenant', 'Stato', ''], rows, right=(4,))
    main = (phead('Pacchetti di settore', 'Modelli di prodotto e listini pronti per un settore. Sono solo dati: li carichi da qui senza un rilascio, il motore non cambia.',
                  btn('Formato del pacchetto', '', 'File01') + btn('Carica pacchetto', 'bp', 'Upload04'))
            + (f'<div style="display:flex;gap:16px">{stat("Pacchetti", "3", "2 pubblicati")}{stat("Prodotti", "4", "nei pacchetti pubblicati: 2")}{stat("Tenant che li usano", "4")}{stat("Bozze da correggere", "1", "Biciclette v1")}</div>' if state == '' else '')
            + b)
    return PSH(main, ['Console', 'Pacchetti di settore'], 'Pacchetti di settore')

def p6p(state=''):
    if state == 'E':
        return PP('Pacchetti di settore', empty('Package', 'Nessun pacchetto', 'Caricalo da qui come dato, senza un rilascio.', pbtn('Carica pacchetto', 'bp', 'Upload04')))
    return PP('Pacchetti di settore', plist([(n, f'{v} · {p} · {t} tenant', chip(*s)) for a, n, i, v, p, c, t, s in PK]), bottom=pbar(('bp', I('Upload04', 16) + 'Carica pacchetto')))

add(id='P6', name='Pacchetti di settore', rel='R1', uses=['stat', 'data-table', 'badge', 'empty', 'skeleton'], desktop=p6, phone=p6p,
    states={'L': ('Caricamento', lambda: p6('L'), 'd'), 'E': ('Vuoto', lambda: p6('E'), 'd'), 'Ep': ('Vuoto · telefono', lambda: p6p('E'), 'phone')})

# ---------------- P9 pack detail ----------------
PROD = [('finestra', 'Finestra / portafinestra', '16', '5', '15', '8', '1', '3')]
VERS = [('v1', 'inclusa nella piattaforma', 'superata', '3 tenant')]
def p9(state=''):
    draft = state == 'draft'
    rows = [(f'<div style="line-height:1.3"><div style="font-weight:500">{l}</div><div class="m" style="font-size:12px;color:#5B6B7F">{i}</div></div>', m(a), m(f), m(c), m(r), m(mo), m(pl)) for i, l, a, f, c, r, mo, pl in PROD]
    if draft:
        rows.append(('<div style="line-height:1.3"><div style="font-weight:500">Portoncino d’ingresso</div><div class="m" style="font-size:12px;color:#5B6B7F">portoncino</div></div>', m('11'), m('2'), m('9'), m('4'), m('0'), m('1')))
    cont = table(['Prodotto', 'Attributi', 'Formule', 'Vincoli', 'Regole', 'Moduli', 'Listini'], rows, right=(1, 2, 3, 4, 5, 6))
    vrows = ([('v2', 'caricata oggi alle 10:42 · luca', vchip('superata'), chip('wa', 'bozza'))] if draft else []) + [(v, d, vchip(c), chip('ok', 'pubblicata') if not draft else chip('ok', 'pubblicata · 3 tenant')) for v, d, c, t in VERS]
    vers = card('Versioni', ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #EEF2F7"><b class="m" style="font-weight:500;width:28px">{v}</b><span style="flex:1;font-size:12px;color:#5B6B7F">{d}</span>{c}{s}</div>' for v, d, c, s in vrows))
    acts = (btn('Report di validazione', '', 'FileValidation') + btn('Pubblica v2', 'bp')) if draft else (btn('Scarica v1', '', 'Download04') + btn('Carica una nuova versione', 'bp', 'Upload04'))
    chips = chip('wa', 'v2 bozza') + chip('ok', 'v1 pubblicata') if draft else chip('ok', 'v1 pubblicata')
    main = (phead('Serramenti', '', acts, chips=chips, eyebrow='Pacchetto di settore · serramenti')
            + tabs(['Contenuto', 'Versioni', 'Tenant', 'Registro'], 'Contenuto')
            + f'<div style="display:grid;grid-template-columns:1.6fr 1fr;gap:20px;align-items:start">{cont}{vers}</div>'
            + alert('in', 'I tenant ricevono una copia', 'Chi crea un prodotto da questo pacchetto ne ottiene una bozza sua. Una nuova versione vale per i prodotti creati dopo; quelli esistenti non cambiano.'))
    return PSH(main, ['Console', 'Pacchetti', 'Serramenti'], 'Pacchetti di settore')

def p9p(state=''):
    draft = state == 'draft'
    items = [(l, f'{a} attributi · {c} vincoli · {r} regole · {pl} listini', '') for i, l, a, f, c, r, mo, pl in PROD]
    if draft: items.append(('Portoncino d’ingresso', '11 attributi · 9 vincoli · 4 regole · 1 listino', chip('ok', 'nuovo')))
    return PP('Serramenti', ptabs(['Contenuto', 'Versioni', 'Tenant'], 'Contenuto') + plist(items),
              bottom=pbar(('bp', 'Pubblica v2')) if draft else pbar(('bp', I('Upload04', 16) + 'Nuova versione')))

add(id='P9', name='Scheda del pacchetto', rel='R1', uses=['tabs', 'data-table', 'card', 'badge', 'alert'], desktop=p9, phone=p9p,
    states={'draft': ('Con una bozza da pubblicare', lambda: p9('draft'), 'd'), 'draftp': ('Con una bozza · telefono', lambda: p9p('draft'), 'phone')})

# ---------------- P27 upload ----------------
def drop(sel=False):
    if sel:
        inner = (f'<div style="display:flex;align-items:center;gap:12px;width:100%"><span style="width:36px;height:36px;border-radius:8px;background:#EEF2F7;display:flex;align-items:center;justify-content:center">{I("FileZip", 18)}</span>'
                 f'<div style="flex:1;line-height:1.3;text-align:left"><div style="font-weight:500">biciclette-v1.zip</div><div style="font-size:12px;color:#5B6B7F">184 KB · pack.json e 4 file di prodotto</div></div><button class="b bg bi" aria-label="Rimuovi">{I("Cancel01", 16)}</button></div>')
        return f'<div style="border:1px solid #E3E8EF;border-radius:10px;padding:12px 14px">{inner}</div>'
    return (f'<div style="border:1px dashed #C9D2DE;border-radius:12px;padding:28px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center">'
            f'<span style="width:40px;height:40px;border-radius:10px;background:#EEF2F7;display:flex;align-items:center;justify-content:center">{I("CloudUpload", 20)}</span>'
            f'<div style="font-weight:500">Trascina qui il file .zip o la cartella del pacchetto</div><div style="font-size:13px;color:#5B6B7F">Solo file JSON: pack.json e, per ogni prodotto, il modello e i listini. Fino a 5 MB.</div>{btn("Scegli il file")}</div>')

def upload_body(state=''):
    if state == 'run':
        steps = [('Tick02', 'File letti', 'pack.json e 4 file'), ('Tick02', 'Formato', '6 controlli'), ('Loading03', 'Coerenza dei dati', 'in corso'), ('Clock01', 'Motore', ''), ('Clock01', 'Applicazione', '')]
        rows = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #EEF2F7">{I(i, 16)}<span style="flex:1;font-size:14px">{t}</span><span style="font-size:12px;color:#5B6B7F">{d}</span></div>' for i, t, d in steps)
        return drop(True) + f'<div>{rows}</div><p style="font-size:13px;color:#5B6B7F">Dura circa un minuto: il motore prova 500 configurazioni per prodotto. Puoi chiudere, il report resta nella scheda del pacchetto.</p>'
    err = alert('er', 'Il file non è un pacchetto', 'Manca pack.json nella radice dello .zip. Controlla il formato del pacchetto e ricaricalo.') if state == 'Er' else ''
    return (err + drop(state != '') + select('Pacchetto', 'Nuovo pacchetto · biciclette', 'Lo leggiamo da pack.json. Se il pacchetto esiste già, diventa la sua prossima versione.')
            + '<p style="font-size:13px;color:#5B6B7F">La versione caricata resta una bozza finché non la pubblichi. Nessun tenant la vede prima.</p>')

def p27(state=''):
    acts = btn('Chiudi') if state == 'run' else btn('Annulla') + btn('Carica e controlla', 'bp', 'Upload04')
    title = 'Controllo di Biciclette v1' if state == 'run' else 'Carica un pacchetto di settore'
    return PSH(_p6main(), ['Console', 'Pacchetti di settore'], 'Pacchetti di settore', overlay(dialog(title, upload_body(state), acts, w=560, icon='PackageAdd')))

def _p6main():
    rows = [(person(a, n, m(i)), m(v), p, vchip(c), m(str(t)), chip(*s), '') for a, n, i, v, p, c, t, s in PK]
    return phead('Pacchetti di settore', 'Modelli di prodotto e listini pronti per un settore.', btn('Carica pacchetto', 'bp', 'Upload04')) + table(['Pacchetto', 'Ultima versione', 'Prodotti', 'Validazione', 'Tenant', 'Stato', ''], rows, right=(4,))

def p27p(state=''):
    acts = pbtn('Chiudi') if state == 'run' else pbtn('Carica e controlla', 'bp', 'Upload04')
    body = upload_body(state).replace('padding:28px', 'padding:18px')
    return PP('Pacchetti di settore', plist([(n, f'{v} · {t} tenant', chip(*s)) for a, n, i, v, p, c, t, s in PK]), over=drawer('Carica un pacchetto' if state != 'run' else 'Controllo di Biciclette v1', body, acts))

add(id='P27', name='Carica un pacchetto di settore', rel='R1', uses=['dialog', 'drawer', 'dropzone (file input)', 'native-select', 'alert'], desktop=lambda: p27('sel'), phone=lambda: p27p('sel'),
    states={'empty': ('Prima di scegliere il file', lambda: p27(''), 'd'), 'run': ('Controllo in corso', lambda: p27('run'), 'd'), 'Er': ('Errore: non è un pacchetto', lambda: p27('Er'), 'd'),
            'runp': ('Controllo in corso · telefono', lambda: p27p('run'), 'phone')})

# ---------------- P28 validation report ----------------
# Biciclette v1: two products (bici_citta, ebike). Three errors, two warnings, the rest passes.
GROUPS = [
    ('Formato', 'Il pacchetto si legge e rispetta lo schema dei modelli e dei listini.', 7, 0, 0, []),
    ('Coerenza dei dati', 'Ogni riferimento esiste, ogni valore sta nel suo dominio, i listini coprono le opzioni.', 2, 2, 1, [
        ('er', 'ebike.model.json', 'rules[3].when', 'Il modello usa qualcosa che non esiste (rule R-04).', 'unknown option "750wh" of attribute "batteria" (options: 400wh, 500wh, 625wh)'),
        ('er', 'ebike.prices.json', 'lists[0].items[7]', 'Una formula del listino «ebike_2027» (regola r8) non si calcola.', 'unknown attribute "telaio_taglia".'),
        ('wa', 'bici_citta.prices.json', 'lists[0]', 'Nessun listino pubblico è valido oggi (2026-12-20): nel preventivo non c’è un prezzo.', 'Aggiungi un listino valido da oggi, oppure allunga la validità di quello attuale.')]),
    ('Motore', 'Il motore compila ogni modello, lo valuta e trova sempre una configurazione completa.', 4, 1, 1, [
        ('er', 'ebike.model.json', 'constraints[5]', 'Il cliente può arrivare a un vicolo cieco: una scelta senza valori ammessi.', 'Trovato in 41 percorsi su 500. Esempio: telaio = cargo, motore = centrale.'),
        ('wa', 'bici_citta.model.json', 'rules[6]', 'La regola R-07 non scatta mai: la sua condizione è sempre esclusa dai vincoli.', '')]),
    ('Applicazione', 'Lo stesso giro di un tenant: bozza dal pacchetto, configurazione, preventivo.', 4, 0, 0, []),
]
def issue(k, f, p, msg, hint):
    ic = 'AlertCircle' if k == 'er' else 'Alert02'
    col = '#B81F33' if k == 'er' else '#8F5200'
    h = f'<div style="font-size:12px;color:#5B6B7F">{hint}</div>' if hint else ''
    return (f'<div style="display:flex;gap:10px;padding:10px 0;border-top:1px solid #EEF2F7"><span style="color:{col};padding-top:2px">{I(ic, 16)}</span>'
            f'<div style="flex:1;line-height:1.4"><div style="font-size:14px">{msg}</div>{h}</div><span class="m" style="font-size:12px;color:#4A5A6E;text-align:right;white-space:nowrap">{f}<br>{p}</span></div>')
def group(name, desc, ok, er, wa, issues, done=False):
    tot = ok + er + wa
    if done: ok, er, issues = ok + er, 0, [x for x in issues if x[0] == 'wa']
    head_chip = chip('er', f'{er} {"errore" if er == 1 else "errori"}') if er else (chip('wa', f'{wa} {"avviso" if wa == 1 else "avvisi"}') if wa else chip('ok', f'{ok} su {tot}', 'Tick02'))
    if er and wa: head_chip += chip('wa', f'{wa} {"avviso" if wa == 1 else "avvisi"}')
    return (f'<section class="c" style="padding:16px 20px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;align-items:center;gap:10px"><h2 style="font-size:15px;font-weight:500;flex:1">{name}</h2>{head_chip}</div>'
            f'<p style="font-size:13px;color:#5B6B7F">{desc} {m(f"{ok}/{tot}")} superati.</p>{"".join(issue(*x) for x in issues)}</section>')

def p28(state=''):
    ok = state in ('S', 'Smain')
    if ok:
        top = alert('ok', 'Nessun errore: Biciclette v2 si può pubblicare', 'Due esecuzioni del motore hanno dato lo stesso risultato, controllo per controllo. I 2 avvisi vanno confermati alla pubblicazione.', btn('Pubblica v2', 'bp'))
        stats = f'<div style="display:flex;gap:16px">{stat("Errori", "0")}{stat("Avvisi", "2", "da confermare")}{stat("Controlli superati", "20 su 22")}{stat("Percorsi del motore", "1.000", "500 per prodotto · 0 vicoli ciechi")}</div>'
    else:
        top = alert('er', '3 errori: questa versione non si può pubblicare', 'Correggi i file indicati e carica di nuovo il pacchetto. Gli avvisi non bloccano, ma vanno confermati alla pubblicazione.', btn('Carica la correzione', '', 'Upload04'))
        stats = f'<div style="display:flex;gap:16px">{stat("Errori", "3", "bloccano la pubblicazione")}{stat("Avvisi", "2")}{stat("Controlli superati", "17 su 22")}{stat("Percorsi del motore", "1.000", "500 per prodotto · 41 vicoli ciechi")}</div>'
    grid = ''.join(group(*g, done=ok) for g in GROUPS)
    main = (phead('Report di validazione', '', btn('Scarica il report', '', 'Download04'), chips=chip('ok', 'v2 · superata con 2 avvisi') if ok else chip('er', 'v1 · non superata'),
                  eyebrow=f'Biciclette · {"v2" if ok else "v1"} · motore d24fdb9bfcf3 · {"oggi 11:05" if ok else "oggi 10:42"}')
            + top + stats + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start">{grid}</div>')
    return main if state == 'Smain' else _tall(main, ['Console', 'Pacchetti', 'Biciclette', 'Validazione'])

def _tall(main, crumbs, h=1100):
    from area_padmin import PSHH
    return PSHH(main, crumbs, 'Pacchetti di settore', h=h)

def p28p(state='', over=None):
    ok = state == 'S'
    head = alert('ok', 'Nessun errore, 2 avvisi', 'Si può pubblicare.') if ok else alert('er', '3 errori, 2 avvisi', 'Non si può pubblicare finché non correggi.')
    def right(g):
        er = 0 if ok else g[3]
        if er: return chip('er', f'{er} {"errore" if er == 1 else "errori"}')
        if g[4]: return chip('wa', f'{g[4]} avviso')
        return chip('ok', 'ok', 'Tick02')
    items = [(g[0], f'{g[2] + (g[3] if ok else 0)} su {g[2] + g[3] + g[4]} superati', right(g)) for g in GROUPS]
    first = '' if ok else ''.join(pcard(g[0], ''.join(issue(*x) for x in g[5]).replace('white-space:nowrap', 'white-space:normal')) for g in GROUPS if g[5])
    bottom = pbar(('bp', 'Pubblica v2')) if ok else pbar(('', I('Upload04', 16) + 'Carica la correzione'))
    h = 844 if ok else PH28
    if over is not None:
        return page('Validazione', f'<div style="position:relative;width:390px;height:{h}px;overflow:hidden">' + phone_shell(head + plist(items) + first, 'Validazione', sub='Console', back=True, bottom=bottom, h=h) + over + '</div>', 390, h)
    return page('Validazione', phone_shell(head + plist(items) + first, 'Validazione', sub='Console', back=True, bottom=bottom, h=h), 390, h)
PH28 = 1440

add(id='P28', name='Report di validazione del pacchetto', rel='R1', uses=['alert', 'stat', 'card', 'badge'], desktop=p28, dh=1100, phone=p28p, ph=PH28,
    states={'S': ('Superata', lambda: p28('S'), 'd'), 'Sp': ('Superata · telefono', lambda: p28p('S'), 'phone')}, sdh=1100)

# ---------------- P29 publish ----------------
# Opened from the report of a version that passes (P28, "Superata"): the warnings are confirmed with one tick.
WARN = 'Nessun listino pubblico è valido oggi (2026-12-20): nel preventivo non c’è un prezzo. La regola R-07 non scatta mai: la sua condizione è sempre esclusa dai vincoli.'
def confirm_box():
    return (f'<div class="c" style="padding:12px 14px;display:flex;gap:10px;align-items:flex-start"><span class="cb on" role="checkbox" aria-checked="true" aria-label="Confermo gli avvisi" style="width:16px;height:16px;border-radius:4px;background:#533AFD;flex-shrink:0;margin-top:2px"></span>'
            f'<div style="font-size:14px">Ho letto i 2 avvisi e li confermo<div style="font-size:12px;color:#5B6B7F">{WARN}</div></div></div>')
def publish_body(warn=True):
    return (kv('Prodotti', '2: bici da città, e-bike', False) + kv('Controlli', '22: 20 superati, 2 avvisi', False) + kv('Visibile a', 'tutti i tenant, dalla scelta del pacchetto', False) + (confirm_box() if warn else '')
            + '<p style="font-size:13px;color:#5B6B7F">Una versione pubblicata non si modifica più: per cambiarla carichi la v3. I prodotti che i tenant hanno già creato restano come sono.</p>')
def p29():
    from area_padmin import PSHH
    return PSHH(p28('Smain'), ['Console', 'Pacchetti', 'Biciclette', 'Validazione'], 'Pacchetti di settore', h=900,
               over=overlay(f'<div role="alertdialog" aria-modal="true" aria-label="Pubblicare Biciclette v2?" class="c" style="width:520px;padding:24px;display:flex;flex-direction:column;gap:14px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)">'
                            f'<span style="width:40px;height:40px;border-radius:10px;background:#EEF2F7;color:#253B53;display:flex;align-items:center;justify-content:center">{I("Package", 20)}</span>'
                            f'<h2 style="font-size:18px;font-weight:500">Pubblicare Biciclette v2?</h2>{publish_body()}<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Annulla")}{btn("Pubblica v2", "bp")}</div></div>'))
def p29p():
    d = (f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;align-items:center;justify-content:center;padding:20px;z-index:5">'
         f'<div role="alertdialog" aria-modal="true" aria-label="Pubblicare Biciclette v2?" class="c" style="width:100%;padding:20px;display:flex;flex-direction:column;gap:12px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)">'
         f'<span style="width:40px;height:40px;border-radius:10px;background:#EEF2F7;color:#253B53;display:flex;align-items:center;justify-content:center">{I("Package", 20)}</span>'
         f'<h2 style="font-size:18px;font-weight:500">Pubblicare Biciclette v2?</h2><p style="color:#4A5A6E">Si controlla di nuovo con il motore attuale. Dopo non si modifica più; i prodotti già creati dai tenant restano come sono.</p>'
         f'{confirm_box()}<div style="display:flex;flex-direction:column;gap:8px">{pbtn("Pubblica v2", "bp")}{pbtn("Annulla")}</div></div></div>')
    return p28p('S', over=d)
add(id='P29', name='Pubblica una versione del pacchetto', rel='R1', uses=['alert-dialog', 'checkbox', 'description-list'], desktop=p29, phone=p29p)

# ---------------- P30 withdraw ----------------
# Opened from a published version's row on the pack's page (P9): Biciclette v2, published today, no tenant yet.
BPROD = [('bici_citta', 'Bici da città', '12', '3', '8', '7', '0', '1'), ('ebike', 'e-bike', '14', '4', '9', '5', '0', '1')]
def _p9bici():
    rows = [(f'<div style="line-height:1.3"><div style="font-weight:500">{l}</div><div class="m" style="font-size:12px;color:#5B6B7F">{i}</div></div>', m(a), m(f), m(c), m(r), m(mo), m(pl)) for i, l, a, f, c, r, mo, pl in BPROD]
    cont = table(['Prodotto', 'Attributi', 'Formule', 'Vincoli', 'Regole', 'Moduli', 'Listini'], rows, right=(1, 2, 3, 4, 5, 6))
    vrows = [('v2', 'pubblicata il 20 dic · Luca D.', vchip('superata'), chip('ok', 'pubblicata') + btn('Ritira', 'bg bs')),
             ('v1', 'caricata 20 dic · Luca D.', vchip('3 errori'), chip('wa', 'bozza'))]
    vers = card('Versioni', '<div>' + ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #EEF2F7"><b class="m" style="font-weight:500;width:28px">{v}</b><span style="flex:1;font-size:12px;color:#5B6B7F">{d}</span>{c}{st}</div>' for v, d, c, st in vrows) + '</div>')
    return (phead('Biciclette', '', btn('Scarica v2', '', 'Download04') + btn('Carica una nuova versione', 'bp', 'Upload04'), chips=chip('ok', 'v2 pubblicata'), eyebrow='Pacchetto di settore · biciclette')
            + tabs(['Contenuto', 'Versioni', 'Tenant', 'Registro'], 'Contenuto')
            + f'<div style="display:grid;grid-template-columns:1.6fr 1fr;gap:20px;align-items:start">{cont}{vers}</div>'
            + alert('in', 'I tenant ricevono una copia', 'Chi crea un prodotto da questo pacchetto ne ottiene una bozza sua. Una nuova versione vale per i prodotti creati dopo; quelli esistenti non cambiano.'))
WTEXT = 'Nessun nuovo tenant potrà sceglierlo. Nessun tenant lo usa ancora.'
def p30():
    body = f'<p style="color:#4A5A6E">{WTEXT}</p>' + select('Motivo', 'Sostituita da una versione corretta')
    return PSH(_p9bici(), ['Console', 'Pacchetti', 'Biciclette'], 'Pacchetti di settore',
               over=overlay(f'<div role="alertdialog" aria-modal="true" aria-label="Ritirare Biciclette v2?" class="c" style="width:520px;padding:24px;display:flex;flex-direction:column;gap:14px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)">'
                            f'<span style="width:40px;height:40px;border-radius:10px;background:#FDE8EA;color:#B81F33;display:flex;align-items:center;justify-content:center">{I("Archive02", 20)}</span>'
                            f'<h2 style="font-size:18px;font-weight:500">Ritirare Biciclette v2?</h2>{body}<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Annulla")}{btn("Ritira v2", "bdf")}</div></div>'))
def p30p():
    items = [(l, f'{a} attributi · {c} vincoli · {r} regole · {pl} listino', '') for i, l, a, f, c, r, mo, pl in BPROD]
    d = (f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;align-items:center;justify-content:center;padding:20px;z-index:5">'
         f'<div role="alertdialog" aria-modal="true" aria-label="Ritirare Biciclette v2?" class="c" style="width:100%;padding:20px;display:flex;flex-direction:column;gap:12px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)">'
         f'<span style="width:40px;height:40px;border-radius:10px;background:#FDE8EA;color:#B81F33;display:flex;align-items:center;justify-content:center">{I("Archive02", 20)}</span>'
         f'<h2 style="font-size:18px;font-weight:500">Ritirare Biciclette v2?</h2><p style="color:#4A5A6E">{WTEXT}</p>{select("Motivo", "Sostituita da una versione corretta")}'
         f'<div style="display:flex;flex-direction:column;gap:8px">{pbtn("Ritira v2", "bdf")}{pbtn("Annulla")}</div></div></div>')
    vers = card('', '<div style="margin-top:-16px">' + ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:{pad};border-bottom:{bd}"><b class="m" style="font-weight:500;width:28px">{v}</b><span style="flex:1;font-size:12px;color:#5B6B7F">{dd}</span>{st}</div>' for v, dd, pad, bd, st in [
        ('v2', 'pubblicata il 20 dic · Luca D.', '11px 0', '1px solid #EEF2F7', chip('ok', 'pubblicata') + btn('Ritira', 'bg bs')), ('v1', 'caricata 20 dic · Luca D.', '11px 0', 'none', chip('wa', 'bozza'))]) + '</div>', pad=24)
    return PP('Biciclette', ptabs(['Contenuto', 'Versioni', 'Tenant'], 'Versioni') + vers, bottom=pbar(('bp', I('Upload04', 16) + 'Nuova versione')), over=d)
add(id='P30', name='Ritira una versione del pacchetto', rel='R1', uses=['alert-dialog', 'native-select', 'item'], desktop=p30, phone=p30p)

# ---------------- P31 who can use a pack ----------------
# The pack's Tenant tab (P9). A published pack is for every tenant unless the platform limits it to
# chosen tenants. A tenant left out keeps the products it already made and stops seeing the pack
# for a new product and its new versions.
TEN = [('AR', 'Arredo Ricci', 'non lo usa', True),
       ('AT', 'Aurora Tende e Pergole', 'usa v1', True),
       ('SF', 'Serramenti Ferri', 'non lo usa', False),
       ('TF', 'Tende Ferri', 'non lo usa', False),
       ('VB', 'Vetreria Bassi', 'non lo usa', False)]
def _rad(on): return (f'<span style="width:18px;height:18px;border-radius:9999px;flex:none;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;'
                     + ('background:#5B3DF5"><span style="width:6px;height:6px;border-radius:9999px;background:#fff"></span></span>' if on else 'border:1px solid #C9D2DE"></span>'))
def _chk(on): return f'<span class="cb {"on" if on else ""}" style="width:18px;height:18px;border-radius:4px">{I("Tick02", 14) if on else ""}</span>'
def _choice(on, t, d):
    return (f'<div style="display:flex;gap:12px;align-items:flex-start;padding:{"18px 16px 18px" if on else "17px 16px"};{"margin:-2px -1px 0" if on else ""};border:{"2px solid #5B3DF5" if on else "1px solid #DDE3EB"};border-radius:10px">'
            f'<span style="margin-top:{"-4px" if on else "-1px"}">{_rad(on)}</span><div style="line-height:16px"><div style="font-weight:500;font-size:13px">{t}</div><div style="font-size:12px;color:#5B6B7F;margin-top:-1px">{d}</div></div></div>')
AUD = [('all', 'Tutti i tenant', 'Anche quelli creati dopo.'), ('some', 'Solo i tenant scelti', 'Gli altri non lo vedono quando creano un prodotto.')]
def _who(sel, phone=False):
    opts = '<div style="display:flex;flex-direction:column;gap:12px;margin-top:2px">' + ''.join(_choice(sel == k, t, d) for k, t, d in AUD) + '</div>'
    if sel == 'all':
        rest = f'<div style="font-size:13px;color:#5B6B7F">Oggi lo vedono tutti i 5 tenant.</div>'
    else:
        rows = ''.join(f'<div style="display:flex;gap:10px;align-items:flex-start;padding:9px 0 8.75px;border-top:1px solid #E3E8EF"><span style="margin-top:-1px">{_chk(on)}</span><span style="margin-top:-1px">{avatar(a)}</span><div style="line-height:1.3"><div style="font-weight:500;font-size:13px;line-height:16px">{n}</div><div style="font-size:12px;color:#5B6B7F">{s}</div></div></div>' for a, n, s, on in TEN)
        rest = (f'<div class="in" style="color:#5B6B7F;margin-top:-2px">{I("Search01", 15)}Cerca tenant</div><div>{rows}</div>')
    return opts + rest
def p31(sel='some'):
    head = phead('Tende e pergole', '', btn('Scarica v1', '', 'Download04') + btn('Carica una nuova versione', 'bp', 'Upload04'),
                 chips=chip('ok', 'v1 pubblicata') + (chip('ne', 'riservato · 2 tenant') if sel == 'some' else ''), eyebrow='Pacchetto di settore · tende-pergole')
    left = card('Chi può usarlo', f'<div style="display:flex;flex-direction:column;gap:12px">{_who(sel)}</div>'
                + f'<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;border-top:1px solid #E3E8EF;padding-top:22px">{btn("Annulla")}{btn("Salva", "bp")}</div>')
    uses = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:12px 0 12px;border-bottom:1px solid #EEF2F7">{avatar(a)}<div style="flex:1;line-height:1.3"><div style="font-weight:500">{n}</div><div style="font-size:12px;color:#5B6B7F;margin-top:5px">{s}</div></div>{chip("ok", "v1")}</div>' for a, n, s, on in TEN[1:2])
    right = card('Tenant che lo usano', uses) + alert('in', 'I prodotti già creati restano', 'Se togli il pacchetto a un tenant, i suoi prodotti non cambiano. Non lo vede più per un nuovo prodotto e non riceve le nuove versioni.')
    main = (head + tabs(['Contenuto', 'Versioni', 'Tenant', 'Registro'], 'Tenant')
            + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start">{left}<div style="display:flex;flex-direction:column;gap:20px">{right}</div></div>')
    return PSH(main, ['Console', 'Pacchetti', 'Tende e pergole'], 'Pacchetti di settore')
def p31p(sel='some'):
    body = card('Chi può usarlo', f'<div style="display:flex;flex-direction:column;gap:12px">{_who(sel, True)}</div>')
    return PP('Tende e pergole', ptabs(['Contenuto', 'Versioni', 'Tenant'], 'Tenant') + body, bottom=pbar(('bp', 'Salva')))
add(id='P31', name='Chi può usare il pacchetto', rel='R1', uses=['tabs', 'radio-group', 'checkbox', 'item', 'card', 'alert'], desktop=p31, phone=p31p,
    states={'all': ('Per tutti i tenant', lambda: p31('all'), 'd')})
