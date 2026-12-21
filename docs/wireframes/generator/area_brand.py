"""C34-C36: the organization's own brand (white label). Brand = data (tokens, files, domain), never code in the engine."""
from common import *
from area_c import settings, setnav, phead2, shell
def settings_h(active, sub, body, h, rel='R2', actions='', chips=''):
    main=phead('Impostazioni','')+f'<div style="display:flex;gap:40px;min-height:0;flex:1">{setnav(active,rel)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:20px">{phead2(active,sub,actions,chips)}{body}</div></div>'
    # The app's shell as it is today (R1's sidebar and top bar), around the R2 settings (board update with PR 547).
    return page('Impostazioni / '+active, shell(main, 'Impostazioni', ['Impostazioni',active], 'R1', h=h), 1440, h)

SCREENS = []
def add(**k): SCREENS.append(k)
G = '#2F6B4F'  # Aurora's green
def sw(c): return f'<span style="width:18px;height:18px;border-radius:4px;background:{c};border:1px solid rgba(11,29,51,.12);flex-shrink:0"></span>'
def color(lbl, c, hint='', err=None):
    bd = 'border-color:#C8253A;' if err else ''
    h = f'<div class="hint" style="color:#B81F33">{err}</div>' if err else (f'<div class="hint">{hint}</div>' if hint else '')
    return f'<div><label>{lbl}</label><div class="in" style="{bd}">{sw(c)}<span class="m" style="flex:1">{c}</span>{I("ArrowDown01",15)}</div>{h}</div>'
def logo(lbl, txt, dark=False):
    bg = '#0B1D33' if dark else '#F8FAFD'
    fg = '#fff' if dark else G
    return (f'<div style="display:flex;gap:12px;align-items:center"><div data-picture-slot="contain" style="width:96px;height:48px;border-radius:8px;border:1px solid #E3E8EF;background:{bg};display:flex;align-items:center;justify-content:center;font-weight:600;color:{fg};font-size:13px">AURORA</div>'
            f'<div style="flex:1"><b style="font-weight:500;font-size:13px">{lbl}</b><div style="font-size:12px;color:#5B6B7F">{txt}</div></div>{btn("Sostituisci","","Upload04")}</div>')
def preview(c=G):
    nav = ''.join(f'<div style="height:22px;border-radius:5px;padding:0 8px;display:flex;align-items:center;font-size:10px;{"background:"+c+";color:#fff" if i==1 else "color:#253B53"}">{t}</div>' for i, t in enumerate(['Dashboard', 'Prodotti', 'Preventivi', 'Clienti']))
    app = (f'<div style="display:flex;height:190px;border:1px solid #E3E8EF;border-radius:10px;overflow:hidden;background:#F5F7FA"><div style="width:110px;padding:10px 8px;display:flex;flex-direction:column;gap:4px"><div style="font-weight:600;font-size:11px;color:{c};padding:2px 6px 8px">AURORA</div>{nav}</div>'
           f'<div style="flex:1;background:#fff;margin:6px 6px 6px 0;border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:8px"><div style="font-size:13px;font-weight:500">Prodotti</div><div class="sk" style="height:8px;width:70%"></div><div class="sk" style="height:8px;width:55%"></div><div style="margin-top:auto;align-self:flex-end;height:24px;padding:0 10px;border-radius:6px;background:{c};color:#fff;font-size:10px;display:flex;align-items:center">Nuovo preventivo</div></div></div>')
    mail = (f'<div style="border:1px solid #E3E8EF;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;background:#fff"><div style="font-weight:600;font-size:11px;color:{c}">AURORA</div><div style="font-size:13px;font-weight:500">Il tuo preventivo PR-2026-0410</div><div class="sk" style="height:8px;width:85%"></div>'
            f'<div style="align-self:flex-start;height:24px;padding:0 10px;border-radius:6px;background:{c};color:#fff;font-size:10px;display:flex;align-items:center">Apri il preventivo</div><div style="font-size:10px;color:#5B6B7F">Aurora Tende e Pergole</div></div>')
    return card('Anteprima', '<div class="seg" style="align-self:flex-start"><span class="on">App</span><span>Email</span><span>Preventivo PDF</span><span>Widget</span></div>' + app + '<div class="ml">Email al cliente</div>' + mail, extra='width:330px;flex-shrink:0')

def c34(state=''):
    if state == 'off':
        b = empty('PaintBoard', 'Il marchio personalizzato non è nel tuo piano', 'Con White label app, email, preventivi e widget usano il tuo logo, i tuoi colori e il tuo dominio, senza il nome della piattaforma. Lo attiva chi gestisce la piattaforma.', btn('Chiedi l’attivazione', 'bp'), boxed=True)
        return settings_h('Marchio', 'Come appare la piattaforma ai tuoi colleghi e ai tuoi clienti.', b, 1400, rel='R2', chips=chip('pr', 'R2'))
    err = state == 'Er'
    c = '#9BC4AE' if err else G
    form = ('<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:16px">'
            + card('Logo', logo('Sfondo chiaro', 'SVG o PNG, largo almeno 240 px.') + logo('Sfondo scuro', 'Per email e menu scuri.', True)
                   + f'<div style="display:flex;gap:12px;align-items:center"><div data-picture-slot="contain" style="width:32px;height:32px;border-radius:7px;background:{G};color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600">A</div><div style="flex:1"><b style="font-weight:500;font-size:13px">Icona</b><div style="font-size:12px;color:#5B6B7F">Nella scheda del browser e sul telefono. Quadrata, 512 px.</div></div>{btn("Sostituisci","","Upload04")}</div>')
            + card('Colori e stile', f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{color("Colore principale", c, "Bottoni, link e voce attiva del menu.", err="Contrasto 1,9:1 con il testo bianco. Serve almeno 4,5:1: scegli un verde più scuro." if err else None)}{color("Colore di accento", "#C98A2E", "Badge e grafici.")}{select("Carattere", "Geist · predefinito", "Oppure un carattere Google Fonts.")}{select("Angoli", "Arrotondati · 8 px")}</div>')
            + card('Dove si usa', toggle('App dei membri', True, 'Menu, bottoni e pagina di accesso.') + toggle('Email e preventivi PDF', True, 'Anche il mittente: «Aurora Tende e Pergole».') + toggle('Widget sul sito', True, 'Il tema del widget parte da qui.') + toggle('Nascondi «con [Nome prodotto]»', True, 'Nelle email, nel PDF e nel widget.'))
            + '</div>')
    alert_ = alert('in', 'Il marchio è solo aspetto', 'Logo, colori e dominio non cambiano modelli, prezzi o regole. Il motore calcola sempre allo stesso modo.')
    body = alert_ + f'<div style="display:flex;gap:20px;align-items:flex-start">{form}{preview(c)}</div>'
    return settings_h('Marchio', 'Come appare la piattaforma ai tuoi colleghi e ai tuoi clienti.', body, 1400, rel='R2', chips=chip('ne', 'White label'), actions=btn('Ripristina') + btn('Salva e pubblica', 'bp'))
def c34p(state=''):
    if state == 'off':
        return phone_page('Marchio', empty('PaintBoard', 'Non è nel tuo piano', 'Con White label usi il tuo logo, i tuoi colori e il tuo dominio.', pbtn('Chiedi l’attivazione', 'bp')), sub='Impostazioni')
    return phone_page('Marchio', pcard('Logo', logo('Chiaro', 'SVG o PNG')) + color('Colore principale', G) + color('Colore di accento', '#C98A2E') + select('Carattere', 'Geist') + toggle('Nascondi «con [Nome prodotto]»', True) + btn('Anteprima', '', 'View', 'style="height:46px"'), sub='Impostazioni', bottom=pbar(('bp', 'Salva e pubblica')))
add(dh=1400, sdh=1400, id='C38', name='Marchio dell’organizzazione (white label)', rel='R2', uses=['card', 'color-picker', 'native-select', 'switch', 'segmented-control', 'empty'],
    desktop=c34, phone=c34p,
    states={'Er': ('Contrasto insufficiente', lambda: c34('Er'), 'd'), 'off': ('Capability non attiva', lambda: c34('off'), 'd'), 'offp': ('Capability non attiva · telefono', lambda: c34p('off'), 'phone')})

# C35 custom domain
REC = [('CNAME', 'preventivi', 'tenants.[dominio]'), ('TXT', '_cpq-verify.preventivi', 'cpq-verify=8f3a91c2e7')]
def c35(state='wait'):
    st = {'wait': chip('wa', 'in verifica'), 'ok': chip('ok', 'attivo'), 'Er': chip('er', 'record non trovato')}[state]
    msg = {'wait': alert('in', 'Aggiungi questi due record DNS dal tuo provider', 'Controlliamo ogni 10 minuti per 72 ore. Il certificato HTTPS si crea da solo dopo la verifica.'),
           'ok': alert('ok', 'preventivi.auroratende.it è attivo', 'Link dei preventivi, widget e pagina di accesso usano il tuo dominio. Certificato HTTPS valido fino al 20 mar 2027.'),
           'Er': alert('er', 'Il record TXT non c’è ancora', 'Ultimo controllo 10:40: il DNS risponde solo con il CNAME. Alcuni provider impiegano fino a 24 ore.', btn('Controlla adesso'))}[state]
    rows = [(f'<span class="m">{t}</span>', f'<span class="m">{n}</span>', f'<span class="m">{v}</span>', (chip('ok', 'trovato') if state == 'ok' or (state == 'Er' and t == 'CNAME') else chip('wa', 'in attesa') if state == 'wait' else chip('er', 'manca')), f'<button class="b bg bi" aria-label="Copia">{I("Copy01",15)}</button>') for t, n, v in REC]
    body = (field('Dominio', 'preventivi.auroratende.it', mono=True, hint='Un sottodominio tuo. Il dominio della piattaforma continua a funzionare.')
            + f'<div style="display:flex;align-items:center;gap:10px"><b style="font-weight:500">Stato</b>{st}</div>' + msg
            + table(['Tipo', 'Nome', 'Valore', 'Stato', ''], rows))
    return settings('Dominio', 'Il tuo indirizzo per i link dei preventivi, il widget e l’accesso.', body, rel='R2', chips=chip('pr', 'R2') + chip('ne', 'White label'), actions=btn('Rimuovi il dominio', 'bd') if state == 'ok' else btn('Controlla adesso', '', 'Refresh'))
def c35p(state='wait'):
    return phone_page('Dominio', field('Dominio', 'preventivi.auroratende.it', mono=True) + alert('in' if state == 'wait' else 'ok', 'Aggiungi due record DNS' if state == 'wait' else 'Dominio attivo', 'Controlliamo ogni 10 minuti.' if state == 'wait' else 'HTTPS valido fino al 20 mar 2027.')
                      + plist([(f'{t} · {n}', v, I('Copy01', 16)) for t, n, v in REC]), sub='Impostazioni', bottom=pbar(('', 'Controlla adesso')))
add(id='C39', name='Dominio personalizzato', rel='R2', uses=['field', 'data-table', 'badge', 'alert'],
    desktop=c35, phone=c35p,
    states={'S': ('Dominio attivo', lambda: c35('ok'), 'd'), 'Er': ('Record non trovato', lambda: c35('Er'), 'd')})
