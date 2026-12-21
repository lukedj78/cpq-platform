"""P16-P26 and Z13: platform administration (users, platform roles, application settings, impersonation).
Better Auth admin plugin underneath: global role, ban, sessions, impersonation; same access control as the org roles."""
from common import *
from area_p import S as PSH, pside
from common import topbar
def PSHH(main, crumbs, active, over='', h=900):
    inner=f'<div style="width:1440px;height:{h}px;display:flex;background:#0A1220;overflow:hidden">{pside(active)}<div style="flex:1;min-width:0;margin:8px 8px 8px 0;background:#fff;border-radius:14px;display:flex;flex-direction:column;overflow:hidden">{topbar(crumbs)}<main style="flex:1;min-height:0;overflow:hidden;padding:32px 40px;box-sizing:border-box;display:flex;flex-direction:column;gap:24px">{main}</main></div></div>'
    if over: inner=f'<div style="position:relative;width:1440px;height:{h}px">{inner}{over}</div>'
    return page(' / '.join(crumbs),inner,1440,h)
SH={'Accesso e sicurezza':1020,'AI ed eve':1000,'Nuovi tenant':1000,'Manutenzione':1100}
import area_c

SCREENS = []
def add(**k): SCREENS.append(k)
def PP(title, main, **k): return phone_page(title, main, sub='Console', **k)

# ---------------- P16 users ----------------
U = [('MB', 'Marco Bianchi', 'marco@auroratende.it', 'Aurora Tende e Pergole', '—', ('ok', 'attivo'), 'passkey · 2', '5 minuti fa'),
     ('GN', 'Giulia Neri', 'giulia@auroratende.it', 'Aurora Tende e Pergole', '—', ('ok', 'attivo'), 'codice email', '10 minuti fa'),
     ('AF', 'Anna Ferri', 'anna@serramentiferri.it', 'Serramenti Ferri +1', '—', ('ok', 'attivo'), 'passkey · 1', '2 ore fa'),
     ('LD', 'Luca D.', 'luca@[dominio]', '—', 'Platform owner', ('ok', 'attivo'), 'passkey · 2', '3 ore fa'),
     ('AO', 'anna.ops', 'anna.ops@[dominio]', '—', 'Supporto', ('ok', 'attivo'), 'passkey · 1', 'ieri'),
     ('PR', 'Paolo Ricci', 'paolo@arredoricci.it', 'Arredo Ricci', '—', ('er', 'bloccato'), 'codice email', '6 giorni fa'),
     ('SB', 'Sara Bassi', 'sara@vetreriabassi.it', 'Vetreria Bassi', '—', ('ok', 'attivo'), 'passkey · 1', '6 giorni fa'),
     ('LR', 'Luigi Rossi', 'luigi@auroratende.it', 'Aurora Tende e Pergole', '—', ('ok', 'attivo'), 'codice email', '6 giorni fa'),
     ('EG', 'Elena Galli', 'elena@serramentiferri.it', 'Serramenti Ferri', '—', ('ok', 'attivo'), 'codice email', '6 giorni fa')]

def urows(rows):
    return [(person(a, n, e), o, chip('pr', r) if r != '—' else '<span style="color:#5B6B7F">—</span>', chip(*s), x, u,
             f'<button class="b bg bi" aria-label="Altre azioni">{I("MoreHorizontal",16)}</button>') for a, n, e, o, r, s, x, u in rows]

def p16(state=''):
    top = (f'<div style="display:flex;gap:16px">{stat("Utenti","19","in 5 tenant")}{stat("Operatori","2","con un ruolo sulla piattaforma")}'
           f'{stat("Sessioni attive","27")}{stat("Bloccati","1")}</div>')
    flt = (f'<div style="display:flex;gap:10px"><div class="in" style="width:320px;color:#5B6B7F">{I("Search01",15)}{"paolo.verdi@" if state=="E" else "Cerca per nome o email"}</div>'
           f'<div class="seg"><span class="on">Tutti 19</span><span>Operatori 2</span><span>Bloccati 1</span></div>{select_inline("Tenant: tutti")}</div>')
    if state == 'L':
        body = sk_cards(4, 100) + sk_table(7, 6)
        return PSH(sk_head(1) + body, ['Console', 'Utenti'], 'Utenti')
    if state == 'E':
        b = empty('Search01', 'Nessun utente con «paolo.verdi@»', 'Controlla l’indirizzo o cerca in tutti i tenant. Per far entrare una persona nuova la inviti dal suo tenant.', btn('Azzera la ricerca'), boxed=True)
    else:
        # The list runs on past the fold: the table keeps its height and the page cuts it.
        b = '<div style="flex-shrink: 0">' + table(['Utente', 'Tenant', 'Ruolo piattaforma', 'Stato', 'Accesso', 'Ultimo accesso', ''], urows(U)) + '</div>'
    main = (phead('Utenti', 'Tutte le persone che possono entrare, in ogni tenant. Da qui blocchi un account, chiudi le sue sessioni o entri come lui per supporto.',
                  btn('Esporta', '', 'Download04'))
            + top + flt + b)
    return PSH(main, ['Console', 'Utenti'], 'Utenti')

def select_inline(v): return f'<div class="in" style="width:200px"><span style="flex:1">{v}</span>{I("ArrowDown01",15)}</div>'

def p16p(state=''):
    if state == 'E':
        return PP('Utenti', psearch('paolo.verdi@') + empty('Search01', 'Nessun utente', 'Controlla l’indirizzo o cerca in tutti i tenant.', pbtn('Azzera la ricerca')))
    # The list runs on past the fold: nothing shrinks, the page cuts it.
    return PP('Utenti', '<div style="flex-shrink: 0; display: flex; flex-direction: column; gap: 14px">'
              + psearch('Cerca per nome o email') + ptabs(['Tutti 19', 'Operatori 2', 'Bloccati 1'], 'Tutti 19')
              + plist([(n, f'{e}', chip(*s)) for a, n, e, o, r, s, x, u in U]) + '</div>')

add(id='P16', name='Utenti della piattaforma', rel='R1', uses=['stat', 'data-table', 'segmented-control', 'native-select', 'empty', 'skeleton'],
    desktop=p16, phone=p16p,
    states={'L': ('Caricamento', lambda: p16('L'), 'd'), 'E': ('Nessun risultato', lambda: p16('E'), 'd'), 'Ep': ('Nessun risultato · telefono', lambda: p16p('E'), 'phone')})

# ---------------- P17 user detail ----------------
# Where a session is: the address it last came from (no geolocation), and when, as the console writes it.
SESS = [('Computer', 'Chrome · macOS', '203.0.113.24', '5 minuti fa', ''), ('SmartPhone01', 'Safari · iPhone', '198.51.100.7', 'ieri', ''), ('Computer', 'Edge · Windows', '203.0.113.81', '3 giorni fa', '')]
ORGS = [('AT', 'Aurora Tende e Pergole', 'Modellatore', 'dal 3 set 2026')]
def p17(state='', over=''):
    banned = state == 'ban'
    acts = (btn('Accedi come Marco', '', 'UserSwitch') + btn('Chiudi tutte le sessioni', '', 'Logout01')
            + (btn('Sblocca', 'bp', 'LockKey') if banned else btn('Blocca', 'bdo', 'UserRemove01')))
    chips = chip('er', 'bloccato') if banned else chip('ok', 'attivo')
    head = phead('Marco Bianchi', '', acts, chips=chips, eyebrow='Utente · marco@auroratende.it')
    ban = alert('er', 'Bloccato finché qualcuno non lo sblocca', 'Motivo: «Accessi sospetti da paesi diversi in un’ora». Le sue sessioni sono state chiuse. I suoi dati nel tenant restano intatti.') if banned else ''
    sess = '<div>' + ''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7"><span style="width:32px;height:32px;border-radius:8px;background:#EEF2F7;display:flex;align-items:center;justify-content:center">{I(i,17)}</span><div style="flex:1;line-height:1.3"><div style="font-weight:500;font-size:13px">{d}</div><div style="font-size:12px;color:#5B6B7F">{l} · {w}</div></div>{btn("Chiudi","bg") if not banned else ""}</div>' for i, d, l, w, _ in SESS) + '</div>'  # one list: no gap between its rows
    if banned: sess = '<p style="font-size:13px;color:#5B6B7F">Nessuna sessione attiva. Le 3 sessioni sono state chiuse con il blocco.</p>'
    orgs = ''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7">{person(a,n,d)}<span style="margin-left:auto">{chip("ne",r)}</span>{btn("Apri il tenant","bg","ArrowRight01")}</div>' for a, n, r, d in ORGS)
    left = (card('Tenant e ruoli', orgs + '<p style="font-size:12px;color:#5B6B7F">Il ruolo nel tenant lo decide il suo owner.</p>')
            + card('Ruolo sulla piattaforma', select('Ruolo', 'Nessuno · utente di un tenant', 'Dai un ruolo solo a chi lavora per la piattaforma. Chi ha un ruolo vede la console.')))
    right = (card('Accesso', kv('Passkey', 'MacBook · iPhone', False) + kv('Codice via email', 'sempre disponibile', False) + kv('Primo accesso', '3 set 2026', False))
             + card(f'Sessioni attive · {0 if banned else 3}', sess))
    main = head + ban + tabs(['Panoramica', 'Registro'], 'Panoramica') + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div style="display:flex;flex-direction:column;gap:20px">{left}</div><div style="display:flex;flex-direction:column;gap:20px">{right}</div></div>'
    return PSH(main, ['Console', 'Utenti', 'Marco Bianchi'], 'Utenti', over)

def pc(title, inner): return card(title, inner, pad=16)  # the kit's board card on a phone: 16px round it

def p17p(state='', over=''):
    banned = state == 'ban'
    body = ((alert('er', 'Bloccato finché qualcuno non lo sblocca', 'Motivo: «Accessi sospetti da paesi diversi in un’ora». Le sue sessioni sono state chiuse. I suoi dati nel tenant restano intatti.') if banned else '')
            + pc('Tenant e ruoli', kv('Aurora Tende e Pergole', 'Modellatore', False))
            + pc('Ruolo sulla piattaforma', select('Ruolo', 'Nessuno · utente di un tenant', 'Dai un ruolo solo a chi lavora per la piattaforma. Chi ha un ruolo vede la console.'))
            + pc(f'Sessioni attive · {0 if banned else 3}', '<p style="font-size:13px;color:#5B6B7F">Nessuna sessione attiva. Le 3 sessioni sono state chiuse con il blocco.</p>' if banned else ''.join(kv(d, w, False) for i, d, l, w, _ in SESS)))
    bottom = pbar(('', 'Accedi come Marco', 'UserSwitch'), ('bp', 'Sblocca', 'LockKey') if banned else ('bdo', 'Blocca', 'UserRemove01'))
    return phone_page('Marco Bianchi', body, sub='Utente · attivo' if not banned else 'Utente · bloccato', bottom=bottom, over=over)

add(id='P17', name='Scheda utente', rel='R1', uses=['tabs', 'card', 'native-select', 'badge', 'alert'],
    desktop=p17, phone=p17p,
    states={'ban': ('Utente bloccato', lambda: p17('ban'), 'd'), 'banp': ('Utente bloccato · telefono', lambda: p17p('ban'), 'phone')})

# ---------------- P18 block user ----------------
def ban_body(p=False, intro=True):
    return ((f'<p style="color:#5B6B7F;font-size:14px">Non potrà più entrare in nessun tenant e le sue 3 sessioni si chiudono subito. Il suo lavoro resta nel tenant.</p>' if intro else '')
            + f'<div><label>Per quanto</label><div class="in" style="padding:0 14px 0 17px"><span style="flex: 1">Finché non lo sblocco</span>{I("ArrowDown01",15)}</div></div>' + f'<div><label>Motivo</label><div class="in" style="height:64px;align-items:flex-start;padding:14px 16px 0;font-size:14px">Accessi sospetti da paesi diversi in un’ora</div><div class="hint">Lo legge solo chi gestisce la piattaforma, nel registro.</div></div>')
def ban_dlg():
    return overlay(f'<div role="alertdialog" aria-modal="true" aria-label="Bloccare Marco Bianchi?" class="c" style="width:520px;padding:24px;display:flex;flex-direction:column;gap:14px;border-radius:14px;box-shadow:0 24px 48px rgba(11,29,51,.18)"><span style="width:40px;height:40px;border-radius:10px;background:#FDE8EA;color:#B81F33;display:flex;align-items:center;justify-content:center">{I("UserRemove01",20)}</span><h2 style="font-size:18px;font-weight:500">Bloccare Marco Bianchi?</h2>{ban_body()}<div style="display:flex;justify-content:flex-end;gap:8px">{btn("Annulla")}{btn("Blocca e chiudi le sessioni","bdf")}</div></div>')
add(id='P18', name='Blocca utente', rel='R1', uses=['alert-dialog', 'native-select', 'textarea'],
    desktop=lambda: p17(over=ban_dlg()),
    phone=lambda: p17p(over=palert('Bloccare Marco Bianchi?', 'Non potrà più entrare in nessun tenant e le sue 3 sessioni si chiudono subito. Il suo lavoro resta nel tenant.', pbtn('Blocca e chiudi le sessioni', 'bdf') + pbtn('Annulla'), tone='er', icon='UserRemove01', body=ban_body(True, intro=False), title_size=18, text_color='#5B6B7F')))

# ---------------- P19 impersonate ----------------
def imp_body(err=False, phone=False):
    """The fields as the kit draws them: on a phone, 44px controls at 14px, one a row."""
    ctl = ('height:44px;font-size:14px;padding:0 11px 0 16px' if phone else 'padding:0 14px 0 17px') + ';border-color:#E3E8EF'
    sel = lambda l, v: f'<div><label>{l}</label><div class="in" style="{ctl}"><span style="flex: 1">{v}</span>{I("ArrowDown01",15)}</div></div>'
    ta = 'border-color:#E3E8EF;height:68px;align-items:flex-start;padding:12px 16px 0;font-size:14px;line-height:1.5' if phone else 'border-color:#E3E8EF;height:64px;align-items:flex-start;padding:13px 16px 0;font-size:14px'
    a = alert('wa', 'Aurora Tende e Pergole vedrà questo accesso', 'Compare nel registro attività del tenant con il motivo che scrivi.')
    return (a
            + f'<div style="display:grid;grid-template-columns:{"1fr" if phone else "1fr 1fr"};gap:12px">{sel("Durata","30 minuti")}{sel("Permessi","Solo lettura")}</div>'
            + f'<div><label>Motivo</label><div class="in" style="{ta};{"border-color:#C8253A;color:#5B6B7F" if err else ""}">{"Scrivi perché entri" if err else "Ticket #491: Marco non vede la bozza #14 di PB-300"}</div>{"<div class=hint style=color:#B81F33>Serve un motivo: finisce nel registro del cliente.</div>" if err else "<div class=hint>Con un ticket aperto, scrivi il suo numero.</div>"}</div>')
def imp_dlg(err=False):
    d = dialog('Accedere come Marco Bianchi?', imp_body(err), btn('Annulla') + btn('Accedi per 30 minuti', 'bp', 'User'), w=560, icon='User')
    # The kit's close button: a 12px cross on the title's line.
    return overlay(d.replace(f'<button class="b bg bi" aria-label="Chiudi">{I("Cancel01",16)}</button>', f'<button class="b bg bi" aria-label="Chiudi" style="margin:4px -2px 0 0">{I("Cancel01",12)}</button>', 1))
def imp_sheet():
    """The same dialog docked as a sheet on a phone: the grip, the picture beside the title, one 46px button across."""
    t = 'Accedere come Marco Bianchi?'
    head = (f'<div style="display:flex;gap:14px;align-items:center;padding-right:40px;margin:5px 0 0"><span style="width:40px;height:40px;flex:none;border-radius:10px;background:#EEF2F7;color:#253B53;display:flex;align-items:center;justify-content:center">{I("User",20)}</span>'
            f'<h2 style="font-size:18px;font-weight:500;line-height:1.5">{t}</h2></div>')
    x = f'<button class="b bg bi" aria-label="Chiudi" style="position:absolute;top:19px;right:15px">{I("Cancel01",12)}</button>'
    return (f'<div style="position:absolute;inset:0;background:rgba(11,29,51,.38);display:flex;flex-direction:column;justify-content:flex-end;z-index:5">'
            f'<div role="dialog" aria-modal="true" aria-label="{t}" style="position:relative;background:#fff;border-radius:16px 16px 0 0;padding:8px 16px 28px;display:flex;flex-direction:column;gap:16px">'
            f'<span style="align-self:center;width:40px;height:4px;border-radius:9999px;background:#E3E8EF;margin:4px 0 -5px"></span>{head}{x}{imp_body(phone=True)}'
            f'{pbtn("Accedi per 30 minuti", "bp", "User")}</div></div>')
add(id='P19', name='Accedi come utente', rel='R1', uses=['dialog', 'alert', 'native-select', 'textarea', 'drawer (telefono)'],
    desktop=lambda: p17(over=imp_dlg()),
    phone=lambda: p17p(over=imp_sheet()),
    states={'Er': ('Motivo mancante', lambda: p17(over=imp_dlg(True)), 'd')})

# ---------------- P20 platform roles ----------------
PROLES = ['Platform owner', 'Amministratore', 'Supporto', 'Sola lettura']
PPERMS = [('Tenant', 'vedere i tenant e le loro schede'), ('Capability e limiti', 'cambiare per un tenant'), ('Utenti', 'vedere gli utenti di ogni tenant'),
          ('Accesso come utente', 'impersonificazione a tempo'), ('Pacchetti di settore', 'creare e pubblicare'), ('Valutazione AI', 'eseguire le valutazioni'),
          ('Impostazioni della piattaforma', 'cambiare la configurazione'), ('Operatori e ruoli', 'invitare, dare ruoli'), ('Registro della piattaforma', 'leggerlo')]
PM = [[1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 0, 1], [1, 0, 1, 1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 0, 0, 0, 0, 1]]
def cb(on, lock=False):
    st = ('opacity:.55;' if lock else '') + 'width:18px;height:18px'
    return f'<span class="cb {"on" if on else ""}" role="checkbox" aria-checked="{"true" if on else "false"}" style="{st}">{I("Tick02",12) if on else ""}</span>'
def p20(err=False):
    rows = [(f'<div style="line-height:1.5"><div style="font-weight:500">{p}</div><div style="font-size:12px;color:#5B6B7F">{d}</div></div>', *[cb(PM[r][i]) for r in range(len(PROLES))]) for i, (p, d) in enumerate(PPERMS)]
    head = ['Permesso'] + [f'{r}<div style="font-weight:400;text-transform:none;color:#5B6B7F">{n}</div>' for r, n in zip(PROLES, ['1 persona', '0 persone', '1 persona', '0 persone'])]
    er = alert('er', 'Serve almeno un Platform owner', 'luca è l’unico: prima di cambiargli ruolo, dai Platform owner a un altro operatore.') if err else ''
    main = (phead('Ruoli e permessi della piattaforma', 'Cosa può fare ogni operatore nella console. Stesso controllo dei permessi dei tenant, verificato sul server per ogni azione.')
            + er + table(head, rows, right=())
            + f'<p style="font-size:13px;color:#5B6B7F">I ruoli sono fissati nel codice e cambiano con un rilascio. Il ruolo di una persona si dà dalla sua scheda. I ruoli nei tenant (owner, modellatore, venditore) si gestiscono dentro ogni tenant.</p>')
    return PSH(main, ['Console', 'Ruoli e permessi'], 'Ruoli e permessi')
add(id='P20', name='Ruoli e permessi della piattaforma', rel='R1', uses=['data-table', 'checkbox', 'alert'],
    desktop=p20, phone=lambda: PP('Ruoli e permessi', plist([(r, d, '') for r, d in [('Platform owner', 'tutti i permessi · 1 persona'), ('Amministratore', 'tutto tranne operatori e ruoli · 0 persone'), ('Supporto', 'tenant, utenti, accesso come utente, registro · 1 persona'), ('Sola lettura', 'tenant, utenti, registro · 0 persone')]]), back=False),
    states={'Er': ('Ultimo Platform owner', lambda: p20(True), 'd')})

# ---------------- P21-P26 application settings ----------------
SNAV = [('Settings02', 'Generale'), ('LockPassword', 'Accesso e sicurezza'), ('Mail01', 'Email'), ('SparklesIcon', 'AI ed eve'), ('Building03', 'Nuovi tenant'), ('Wrench01', 'Manutenzione')]
def snav(active):
    return ('<nav aria-label="Impostazioni della piattaforma" style="width:220px;flex-shrink:0;display:flex;flex-direction:column;gap:2px">'
            + ''.join(f'<a href="#" class="nav{" on" if t==active else ""}">{I(i,17)}<span>{t}</span></a>' for i, t in SNAV) + '</nav>')
def idle(b):
    """A button that waits for a change: Annulla and Salva before anything is edited."""
    return b.replace('<button ', '<button disabled style="opacity:.4" ', 1)
def pset(active, sub, body, actions='', over='', note=True, foot_top=4):
    h=SH.get(active,900)
    foot = f'<div style="display:flex;align-items:center;gap:12px;padding-top:{foot_top}px"><span style="font-size:12px;color:#5B6B7F;flex:1">Ultima modifica: Luca D., 18 dic, 16:20. Ogni modifica finisce nel registro della piattaforma.</span>{idle(btn("Annulla"))}{idle(btn("Salva","bp"))}</div>' if note else ''
    main = (phead('Impostazioni', '', btn('Cronologia', '', 'Clock01'))
            + f'<div style="display:flex;gap:40px;min-height:0;flex:1">{snav(active)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:18px;max-width:880px">{area_c.phead2(active,sub,actions)}{body}{foot}</div></div>')
    return PSHH(main, ['Console', 'Impostazioni', active], 'Impostazioni', over, h)
def psetp(active, body, bottom=None):
    return phone_page(active, body, sub='Impostazioni', bottom=bottom if bottom is not None else pbar(('bp', 'Salva')))
def env_row(name, var, state):
    return f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7"><span style="flex:1;font-size:13px">{name}</span><span class="m" style="font-size:12px;color:#5B6B7F">{var}</span>{state}</div>'
def g2(*xs): return f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">{"".join(xs)}</div>'

def p21(state=''):
    if state == 'L': return pset('Generale', 'Nome, indirizzo e lingua della piattaforma.', sk_form(6), note=False)
    ok = alert('ok', 'Impostazioni salvate', 'Valgono da subito per tutti i tenant. La modifica è nel registro.') if state == 'S' else ''
    sel = lambda l, v, h='': f'<div><label>{l}</label><div class="in" style="padding:0 14px 0 17px"><span style="flex: 1">{v}</span>{I("ArrowDown01",15)}</div>{f"<div class=hint>{h}</div>" if h else ""}</div>'
    ro = '<div><label>Indirizzo dell’app</label><div class="in m" style="background:#EEF2F7;border-color:#EEF2F7;font-family:var(--mono,ui-monospace),monospace">https://app.[dominio]</div><div class="hint">Lo imposta il deploy. Qui è in sola lettura.</div></div>'
    body = (ok + g2(field('Nome del prodotto', '[Nome prodotto]', hint='Compare nelle email, nel titolo delle pagine e nel widget.'), ro,
                    sel('Lingua predefinita', 'Italiano', 'Per chi non ha ancora scelto. Lingue: italiano, inglese.'), sel('Fuso orario', 'Europe/Rome'),
                    field('Email del supporto', 'supporto@[dominio]', hint='Nella pagina di errore e in fondo alle email.'), field('Pagina di stato pubblica', 'https://status.[dominio]'))
            + f'<div style="display:flex;gap:16px;align-items:center"><div style="width:32px;height:32px;border-radius:6px;border:1px solid #E3E8EF;background:#EEF2F7;display:flex;align-items:center;justify-content:center;color:#253B53">{I("Image01",16)}</div><div style="flex:1"><b style="font-weight:500">Logo della piattaforma</b><div style="font-size:14px;color:#5B6B7F">Nelle email e nelle pagine di accesso. Ogni tenant mette il suo sui preventivi. SVG o PNG.</div></div>{btn("Carica","","Upload04")}</div>')
    return pset('Generale', 'Nome, indirizzo e lingua della piattaforma.', body)
def p21p(): return psetp('Generale', field('Nome del prodotto', '[Nome prodotto]') + select('Lingua predefinita', 'Italiano') + select('Fuso orario', 'Europe/Rome') + field('Email del supporto', 'supporto@[dominio]'))
add(id='P21', name='Impostazioni: generale', rel='R1', uses=['field', 'native-select', 'alert', 'skeleton'],
    desktop=p21, phone=lambda: phone_page('Impostazioni', plist([(t, '', I('ArrowRight01', 16)) for i, t in SNAV]), sub='Console', back=False),
    states={'L': ('Caricamento', lambda: p21('L'), 'd'), 'S': ('Salvato', lambda: p21('S'), 'd'), 'gp': ('Generale · telefono', p21p, 'phone')})

def sel22(l, v, h=''):
    return f'<div><label>{l}</label><div class="in" style="padding:0 14px 0 16px"><span style="flex: 1">{v}</span>{I("ArrowDown01",15)}</div>{f"<div class=hint>{h}</div>" if h else ""}</div>'
def tog22(l, on, d='', pad='14px 0 16px'):
    return toggle(l, on, d).replace('padding: 10px 0', f'padding: {pad}', 1).replace('<div style="font-size: 12px;', '<div style="margin-top: 4px; font-size: 12px;', 1)
def p22():
    body = (card('Chi può entrare', f'<div class="seg" style="align-self:flex-start;margin-top:1px"><span>Chiunque</span><span class="on">Solo su invito</span><span>Domini autorizzati</span></div><p style="font-size:12px;color:#5B6B7F">Solo su invito: un nuovo account nasce solo da un invito di un tenant. Il codice via email non crea account sconosciuti.</p>')
            + card('Accesso', g2(sel22('Durata della sessione', '7 giorni', 'Dopo, si conferma con passkey o codice.'), sel22('Tentativi del codice', '5, poi un codice nuovo'), sel22('Validità del codice', '10 minuti'), sel22('Validità degli inviti', '7 giorni'))
                   + tog22('Passkey obbligatoria per gli operatori', True, 'Chi ha un ruolo sulla piattaforma e ha registrato una passkey entra solo con quella, non con il codice.'))
            + card('Accesso come utente', g2(sel22('Durata massima', '60 minuti', 'Il tempo più lungo che un operatore può scegliere entrando in un account.').replace('<div class=hint>', '<div class=hint style="line-height:17px">'), '')))
    return pset('Accesso e sicurezza', 'Come si entra nella piattaforma e per quanto tempo.', body, foot_top=2)
def p22p():
    sp = lambda l, v: sel22(l, v).replace('class="in" style="', 'class="in" style="border-color:#E3E8EF;color:#0B1D33;', 1).replace(I("ArrowDown01",15), I("ArrowDown01",13))
    seg = '<div class="seg" style="display:flex"><span style="flex:1;display:flex;align-items:center;justify-content:center;text-align:center;line-height:19px">Chiunque</span><span class="on" style="flex:1;display:flex;align-items:center;justify-content:center;text-align:center;line-height:19px">Solo su invito</span><span style="flex:1;display:flex;align-items:center;justify-content:center;text-align:center;line-height:19px">Domini autorizzati</span></div>'
    foot = f'<div style="display:flex;flex-direction:column;gap:12px"><p style="font-size:12px;color:#5B6B7F">Ultima modifica: Luca D., 18 dic, 16:20. Ogni modifica finisce nel registro della piattaforma.</p>{idle(btn("Salva","bp"))}</div>'
    return psetp('Accesso e sicurezza', '<div style="display:flex;flex-direction:column;gap:18px">' + card('Chi può entrare', seg, pad=16) + card('Accesso', '<div style="display:flex;flex-direction:column;gap:16px">' + sp('Durata della sessione', '7 giorni') + sp('Tentativi del codice', '5, poi un codice nuovo') + '</div>' + tog22('Passkey obbligatoria per gli operatori', True, pad='15px 0 16px').replace('font-size: 14px; font-weight: 500', 'font-size: 14px; font-weight: 400', 1), pad=16)
                 + card('Accesso come utente', sp('Durata massima', '60 minuti'), pad=16) + foot + '</div>', bottom='')
add(dh=1020, id='P22', name='Impostazioni: accesso e sicurezza', rel='R1', uses=['card', 'segmented-control', 'native-select', 'switch'],
    desktop=p22, phone=p22p)

def env_row23(name, var, state, phone=False):
    v = '' if phone and var.isupper() else f'<span class="m" style="font-size:12px;color:#5B6B7F">{var}</span>'
    return f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7"><span style="flex:1;font-size:13px">{name}</span>{v}{state}</div>'
def keys23(phone=False):
    return card('Servizio di invio', '<div>' + env_row23('Resend', 'RESEND_API_KEY', chip('wa', 'chiave non impostata'), phone) + env_row23('Dominio di invio', 'resend.dev', '', phone) + env_row23('Reindirizzamento di sviluppo', 'EMAIL_DEV_REDIRECT_TO', chip('er', 'manca: le email non partono'), phone) + '</div>'
                + '<p style="font-size:12px;color:#5B6B7F">Le chiavi stanno nelle variabili d’ambiente del deploy: la console non le mostra e non le salva.</p>', pad=16 if phone else 20)
def p23(err=False):
    er = alert('er', 'L’email di prova non è partita', 'EMAIL_DEV_REDIRECT_TO is not set: outside production every email must be redirected') if err else ''
    body = er + g2(field('Nome del mittente', '[Nome prodotto]'), field('Indirizzo del mittente', 'no-reply@[dominio]', mono=True, hint='Sul dominio di invio: resend.dev.'), field('Rispondi a', 'supporto@[dominio]', mono=True), sel22('Lingua delle email', 'Quella di chi riceve')) + keys23()
    return pset('Email', 'Chi firma le email della piattaforma e da dove partono.', body, actions=btn('Invia un’email di prova', '', 'Sent'))
def p23p():
    foot = f'<div style="display:flex;flex-direction:column;gap:12px"><p style="font-size:12px;color:#5B6B7F">Ultima modifica: Luca D., 18 dic, 16:20. Ogni modifica finisce nel registro della piattaforma.</p>{idle(btn("Salva","bp"))}</div>'
    return psetp('Email', '<div style="display:flex;flex-direction:column;gap:18px"><div style="display:flex;flex-direction:column;gap:16px">' + field('Nome del mittente', '[Nome prodotto]') + field('Indirizzo del mittente', 'no-reply@[dominio]', mono=True, hint='Sul dominio di invio: resend.dev.') + field('Rispondi a', 'supporto@[dominio]', mono=True) + sel22('Lingua delle email', 'Quella di chi riceve') + '</div>' + keys23(True) + foot + '</div>', bottom='')
add(id='P23', name='Impostazioni: email', rel='R1', uses=['field', 'card', 'badge', 'alert'],
    desktop=p23, phone=p23p,
    states={'Er': ('Prova non partita', lambda: p23(True), 'd')})

def p24():
    body = (alert('ai', 'eve propone, il motore decide', 'Queste impostazioni cambiano solo eve. I prezzi, i vincoli e i preventivi li calcola il motore, sempre uguali a parità di modello.')
            + card('Modello', g2(select('Fornitore', 'AI Gateway · UE'), select('Versione di eve', 'eve 2026.12 · valutata il 20 dic', 'Una versione nuova passa prima dalla valutazione AI.')) + env_row('Chiave del gateway', 'AI_GATEWAY_API_KEY', chip('ok', 'collegata')))
            + card('Dati', toggle('Nessun addestramento sui dati dei clienti', True, 'Richiesto al fornitore per contratto. Non si può spegnere.') + toggle('I tenant possono usare la propria chiave', False, 'BYOK, dalla release R2.'))
            + card('Budget', g2(select('Budget mensile predefinito per tenant', '200 €'), select('Al raggiungimento', 'eve si ferma, l’app continua'))))
    return pset('AI ed eve', 'Il modello che usa eve e quanto può spendere.', body)
add(dh=1000, id='P24', name='Impostazioni: AI ed eve', rel='R1', uses=['alert', 'card', 'native-select', 'switch', 'badge'],
    desktop=p24, phone=lambda: psetp('AI ed eve', alert('ai', 'eve propone, il motore decide', 'Qui cambi solo eve.') + select('Versione di eve', 'eve 2026.12') + toggle('Nessun addestramento sui dati', True) + select('Budget per tenant', '200 €')))

def p25():
    caps = ''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #EEF2F7"><b class="m" style="font-weight:500;width:110px">{c}</b><span style="flex:1;font-size:13px;color:#5B6B7F">{d}</span><span class="sw{" on" if on else ""}" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{c}"></span></div>' for c, on, d in [('CPQ', True, 'configuratore e preventivi'), ('eve', True, '50 documenti al mese'), ('Widget', True, '1 dominio'), ('API', False, 'dal piano Professional'), ('SDK', False, 'richiede API'), ('MCP', False, 'su richiesta'), ('White label', False, 'marchio, colori e dominio propri · da Professional')])
    body = (g2(select('Piano iniziale', 'Starter'), select('Periodo di prova', '30 giorni'), select('Regione dei dati', 'UE · Francoforte', 'Unica regione disponibile.'), select('Pacchetto di settore proposto', 'Nessuno: si sceglie alla creazione', 'I settori arrivano solo dai pacchetti, mai dal motore.'))
            + card('Capability alla creazione', caps + '<p style="font-size:12px;color:#5B6B7F">Valgono per i tenant nuovi. Quelli esistenti si cambiano dalla loro scheda.</p>'))
    return pset('Nuovi tenant', 'Con cosa parte un tenant appena creato.', body)
add(dh=1000, id='P25', name='Impostazioni: nuovi tenant', rel='R1', uses=['native-select', 'card', 'switch'],
    desktop=p25, phone=lambda: psetp('Nuovi tenant', select('Piano iniziale', 'Starter') + select('Periodo di prova', '30 giorni') + select('Pacchetto proposto', 'Nessuno') + pcard('Capability', kv('CPQ · eve · Widget', 'attive', False) + kv('API · SDK · MCP', 'spente', False))))

def dt26(l, v, ph=False):
    col = '#0B1D33'
    cal = '<span style="width:10px;height:11px;border:1.5px solid #3A4656;border-top-width:3px;border-radius:2px;box-sizing:border-box;margin-right:2px"></span>'
    return f'<div><label>{l}</label><div class="in" style="padding:0 14px 0 11px"><span style="flex: 1;color:{col}">{(v or "mm/dd/yyyy, --:-- --").replace("/", '<span style="margin:0 1px">/</span>')}</span>{cal}</div></div>'
def p26(on=False, ph=False):
    st = alert('wa', 'Manutenzione in corso', 'I tenant vedono la pagina di manutenzione. Tu e gli operatori continuate a entrare.') if on else ''
    pad = 16 if ph else 20
    grid = (lambda *xs: '<div style="display:flex;flex-direction:column;gap:16px">' + ''.join(xs) + '</div>') if ph else g2
    note = lambda t: f'<p style="font-size:12px;color:#5B6B7F">{t}</p>'
    body = (st + card('Modalità', tog22('Manutenzione', on, 'Nessuno entra nell’app, tranne gli operatori. Il widget continua a raccogliere richieste.', pad='14px 0 17px' if ph else '14px 0 16px') + grid(dt26('Fine prevista', '', ph)) + ('' if ph else ''), pad=pad)
            + card('Avviso per tutti', field('Messaggio', 'Domenica 22 dicembre dalle 22:00 alle 23:00 la piattaforma non è disponibile.').replace(' color: #0B1D33"', ' color: #0B1D33; white-space: nowrap; overflow: hidden' + ('; margin-top: -1px; margin-bottom: 1px' if ph else '') + '"', 1) + grid(dt26('Da', '12/20/2030, 09:00 AM', ph).replace('<div><label>', '<div style="margin-top:-1px;margin-bottom:1px"><label>', 1 if ph else 0), dt26('A', '12/22/2030, 11:00 PM', ph)) + note('Compare come banner in alto nell’app di ogni tenant.'), pad=pad)
            + card('Finestra programmata', grid(dt26('Inizio', '12/22/2030, 10:00 PM', ph), sel22('Durata', '1 ora')) + note('Nella finestra la manutenzione si accende e si spegne da sola.'), pad=pad))
    if ph:
        # On a phone the kit's field labels are in the ink (#0B1D33), not the boards' secondary one.
        body = body.replace('<label>', '<label style="color:#0B1D33;margin-top:-1px;margin-bottom:7px">').replace('font-size: 14px; font-weight: 500">Manutenzione', 'font-size: 13px; line-height: 21px; font-weight: 500">Manutenzione', 1)
        return psetp('Manutenzione', '<div style="display:flex;flex-direction:column;gap:18px">' + body + '</div>', bottom='')
    return pset('Manutenzione', 'Fermare la piattaforma o avvisare i tenant.', body, foot_top=2)
add(dh=1100, sdh=1100, id='P26', name='Impostazioni: manutenzione', rel='R1', uses=['card', 'switch', 'field', 'native-select', 'alert'],
    desktop=p26, phone=lambda: p26(ph=True),
    states={'on': ('Manutenzione in corso', lambda: p26(True), 'd')})

# ---------------- Z13 impersonation banner in the app ----------------
def imp_banner(p=False):
    if p:
        return f'<div role="status" style="flex-shrink:0;height:48px;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:8px 13px;background:#0B1D33;color:#fff;font-size:12px">{I("User",15)}<span style="flex:1">Sei Marco Bianchi · sola lettura · 24 min</span><button class="b" style="height:32px;background:transparent;color:#fff;border-color:#4A5A6E">Termina</button></div>'
    return (f'<div role="status" style="position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;justify-content:center;gap:12px;background:#0B1D33;color:#fff;font-size:13px;z-index:3">{I("User",16)}'
            f'<span>Stai usando l’account di <b style="font-weight:500">Marco Bianchi</b> (Aurora Tende e Pergole) per il ticket #491 · sola lettura · restano <span class="m">24 min</span></span>'
            f'<button class="b" style="height:26px;padding:0 10px;font-size:12px;background:transparent;color:#fff;border-color:#4A5A6E">Termina e torna alla console</button></div>')
def _d1_main(phone=False):
    """Board D1's page as Marco sees it: the same catalogue, in his tenant."""
    import area_d
    cap = {}
    name = 'PS' if phone else 'S'
    orig = getattr(area_d, name)
    setattr(area_d, name, lambda main, *a, **k: cap.update(main=main, a=a, k=k) or '')
    try:
        (area_d.d1p if phone else area_d.d1)()
    finally:
        setattr(area_d, name, orig)
    return cap
def _readonly(html):
    """Marco's catalogue in read-only support access: no buttons that create, his tenant's five members, his avatar."""
    from common import btn
    for b in (btn('Descrivi un prodotto a eve','ba','SparklesIcon'), btn('Nuovo prodotto','bp','Add01')):
        html = html.replace(b, '')
    return html.replace('Piano Pro · 4 membri', '5 membri').replace('>LD</button>', '>MB</button>')
def z13():
    c = _d1_main()
    inner = _readonly(shell(c['main'], 'Prodotti', c['a'][0], h=860))
    return page('Accesso come utente', f'<div style="position:relative;width:1440px;height:900px;background:#0B1D33">{imp_banner()}<div style="position:absolute;top:40px;left:0">{inner}</div></div>', 1440, 900)
def z13p():
    c = _d1_main(True)
    return page('Accesso come utente', f'<div style="width:390px;height:844px;display:flex;flex-direction:column;overflow:hidden">{imp_banner(True)}<div style="flex:1;min-height:0;overflow:hidden">{phone_shell(c["main"], c["a"][0], h=796, **{k: v for k, v in c["k"].items() if k != "bottom"})}</div></div>', 390, 844)
add(id='Z13', name='Banner di accesso come utente', rel='R1', uses=['banner', 'button'], desktop=z13, phone=z13p)
