# Boards V1-V2: the made-up demo site Valbrina Serramenti (standalone HTML, rendered to docs/wireframes/png with Playwright).
G='#1F4E6B'  # Valbrina blu petrolio
BG='#F6F4F0'
CSS=f'''<style>*{{box-sizing:border-box;margin:0}}body{{font-family:Geist,Inter,system-ui,sans-serif;color:#0B1D33}}
.serif{{font-family:Georgia,serif}} .b{{height:44px;padding:0 18px;border:1px solid #D5DCE5;border-radius:8px;background:#fff;font:inherit;font-size:14px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:8px}}
.p{{background:{G};border-color:{G};color:#fff}} .c{{border:1px solid #E3E8EF;border-radius:8px;background:#fff}}
.in{{height:40px;border:1px solid #D5DCE5;border-radius:8px;display:flex;align-items:center;padding:0 12px;font-size:14px}}
.m{{font-family:"Geist Mono",ui-monospace,monospace}} label{{font-size:14px;font-weight:500;display:block;margin-bottom:6px}} .hint{{font-size:12px;color:#5B6B7F;margin-top:6px}}
.kv{{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #EEF1F5;font-size:14px}} .kv span:first-child{{color:#5B6B7F}}
.tag{{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#7A6F60}}</style>'''
def doc(body,w,h): return f'<!doctype html><html lang="it"><head><meta charset="utf-8">{CSS}</head><body style="width:{w}px;height:{h}px;overflow:hidden">{body}</body></html>'
NAV=['Finestre','Porte','Scorrevoli','Realizzazioni','Chi siamo','Contatti']
def header(w):
    if w<500: return f'<header style="height:56px;display:flex;align-items:center;padding:0 16px;background:#fff;border-bottom:1px solid #E5E0D8"><b class="serif" style="font-size:18px;font-weight:400;color:{G};flex:1">Valbrina Serramenti</b><span style="font-size:22px">☰</span></header>'
    nav=''.join(f'<span style="font-size:14px;color:#3A3A3A">{t}</span>' for t in NAV)
    return f'<header style="height:72px;display:flex;align-items:center;gap:28px;padding:0 64px;background:#fff;border-bottom:1px solid #E5E0D8"><b class="serif" style="font-size:21px;font-weight:400;color:{G}">Valbrina Serramenti</b><span style="flex:1"></span>{nav}<span class="b p" style="height:38px">Richiedi un sopralluogo</span></header>'
def window_svg(w,h,label=True):
    return f'''<svg width="{w}" height="{h}" viewBox="0 0 300 220"><rect x="70" y="20" width="160" height="170" fill="#F3F7FA" stroke="#0B1D33" stroke-width="3"/><line x1="150" y1="20" x2="150" y2="190" stroke="#0B1D33" stroke-width="2"/>
<rect x="78" y="28" width="66" height="154" fill="none" stroke="#5B6B7F"/><rect x="156" y="28" width="66" height="154" fill="none" stroke="#5B6B7F"/><polyline points="78,28 144,105 78,182" fill="none" stroke="#9AA7B6" stroke-dasharray="4 3"/>
{'<line x1="70" y1="205" x2="230" y2="205" stroke="#6B5CFF"/><text x="150" y="217" font-size="9" fill="#6B5CFF" text-anchor="middle" font-family="monospace">1.200 mm</text><line x1="245" y1="20" x2="245" y2="190" stroke="#6B5CFF"/><text x="250" y="108" font-size="9" fill="#6B5CFF" font-family="monospace">1.400 mm</text>' if label else ''}</svg>'''
PRODS=[('Finestra a battente','Una o due ante, PVC, alluminio o legno','Configura e chiedi il preventivo'),('Portafinestra','Fino a 2.800 mm di altezza','Configura e chiedi il preventivo'),('Scorrevole alzante','Grandi luci verso il giardino','Presto online')]
def card(t,s,cta,i,phone=False):
    off=cta.startswith('Presto')
    return f'<div class="c" style="overflow:hidden;display:flex;flex-direction:column"><div style="height:{150 if phone else 200}px;background:#EAF0F4;display:flex;align-items:center;justify-content:center">{window_svg(200,150,False)}</div><div style="padding:16px 18px;display:flex;flex-direction:column;gap:6px"><b style="font-weight:500;font-size:16px">{t}</b><span style="font-size:13px;color:#5B6B7F">{s}</span><span class="b {"" if off else "p"}" style="margin-top:8px;{"color:#8A97A8" if off else ""}">{cta}</span></div></div>'
def v1(w,h):
    ph=w<500
    hero=(f'<section style="padding:{"24px 16px" if ph else "56px 64px 40px"};display:flex;flex-direction:column;gap:14px;max-width:{w}px"><span class="tag">Dal 1987 in Valle Brina</span><h1 class="serif" style="font-weight:400;font-size:{"28px" if ph else "46px"};line-height:1.15;max-width:760px">Finestre su misura, configurate da te in due minuti</h1>'
          f'<p style="font-size:{"15px" if ph else "18px"};color:#4A5A6E;max-width:640px">Scegli tipologia, materiale e misure. Ti diciamo subito cosa si può fare e ricevi il preventivo da un nostro consulente.</p></section>')
    grid=f'<section style="padding:{"0 16px" if ph else "0 64px"};display:grid;grid-template-columns:{"1fr" if ph else "repeat(3,1fr)"};gap:{"12px" if ph else "24px"}">'+''.join(card(*p,i,ph) for i,p in enumerate(PRODS[:2] if ph else PRODS))+'</section>'
    foot='' if ph else f'<footer style="margin-top:48px;padding:24px 64px;border-top:1px solid #E5E0D8;font-size:12px;color:#7A6F60;display:flex;gap:24px"><span>Valbrina Serramenti · sito dimostrativo, azienda inventata</span><span style="flex:1"></span><span>Privacy</span><span>Cookie</span></footer>'
    return doc(f'<div style="background:{BG};height:100%">{header(w)}{hero}{grid}{foot}</div>',w,h)
STEPS=['Tipologia','Materiale','Misure','Vetro e colori','Zanzariera']
def steps(cur): return '<div style="display:flex;gap:6px">'+''.join(f'<span style="flex:1;display:flex;flex-direction:column;gap:6px;font-size:12px;color:{"#0B1D33" if i<=cur else "#5B6B7F"}"><span style="height:4px;border-radius:9px;background:{G if i<=cur else "#E3E8EF"}"></span>{t}</span>' for i,t in enumerate(STEPS))+'</div>'
def opt(t,s,on=False,off=False):
    st=f'border-color:{G};box-shadow:0 0 0 3px #D9E6EE;' if on else ('background:#F7F9FB;' if off else '')
    why=f'<span style="font-size:12px;color:{G};text-decoration:underline">Perché non disponibile?</span>' if off else ''
    return f'<div class="c" style="padding:14px;display:flex;flex-direction:column;gap:4px;{st}"><b style="font-weight:500;{"color:#8A97A8" if off else ""}">{t}</b><span style="font-size:13px;color:{"#8A97A8" if off else "#5B6B7F"}">{s}</span>{why}</div>'
PRICE=f'<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="color:#5B6B7F;font-size:14px">Prezzo indicativo, IVA incl.</span><span class="m" style="font-size:26px;font-weight:500">1.284,10 €</span></div><div class="hint" style="margin:0">Il preventivo definitivo arriva dopo il sopralluogo.</div>'
CODE=f'<div style="display:flex;gap:8px;font-size:12px;color:#5B6B7F">Codice <span class="m" style="color:#0B1D33">CFG-0042</span><span style="color:{G}">copia</span></div>'
def v2(w,h):
    if w<500:
        inner=steps(1)+'<h2 style="font-size:18px;font-weight:500">Di che materiale?</h2>'+opt('PVC','Isola bene, poca manutenzione',on=True)+opt('Alluminio','Profili sottili')+opt('Legno','Caldo, da trattare')+opt('Legno-alluminio','Solo con profilo da 90 mm',off=True)+f'<div class="c" style="padding:4px;display:flex;justify-content:center">{window_svg(300,150)}</div>'+CODE
        bar=f'<div style="display:flex;gap:12px;align-items:center;padding:12px 16px 28px;background:#fff;border-top:1px solid #E3E8EF"><div style="flex:1"><div class="m" style="font-size:17px">1.284,10 €</div><div style="font-size:11px;color:#5B6B7F">indicativo, IVA incl.</div></div><span class="b p">Avanti</span></div>'
        return doc(f'<div style="height:100%;display:flex;flex-direction:column;background:#fff">{header(w)}<div style="padding:12px 16px 0;font-size:12px;color:#7A6F60">Finestre › Finestra a battente</div><div style="flex:1;min-height:0;overflow:hidden;padding:12px 16px;display:flex;flex-direction:column;gap:10px">{inner}</div>{bar}</div>',w,h)
    left=(f'<div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;gap:18px">{steps(1)}<h2 style="font-size:20px;font-weight:500">Di che materiale?</h2>'
          f'<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">{opt("PVC","Isola bene, poca manutenzione",on=True)}{opt("Alluminio","Profili sottili, molti colori")}{opt("Legno","Caldo, da trattare ogni qualche anno")}{opt("Legno-alluminio","Legno dentro, alluminio fuori",off=True)}</div>'
          f'<div><label>Profilo</label><div class="in">PVC 70 mm · 5 camere <span style="flex:1"></span>⌄</div></div>'
          f'<div style="display:flex;gap:8px;margin-top:auto"><span class="b">Indietro</span><span style="flex:1"></span><span class="b p">Avanti</span></div></div>')
    right=(f'<div style="width:420px;border-left:1px solid #E3E8EF;padding:20px 24px;display:flex;flex-direction:column;gap:12px;background:#FCFDFE"><div class="c" style="padding:6px;display:flex;justify-content:center">{window_svg(360,240)}</div>'
           f'<div class="kv"><span>Tipologia</span><span>Due ante</span></div><div class="kv"><span>Misure</span><span class="m">1.200 × 1.400 mm</span></div><div class="kv"><span>Materiale</span><span>PVC</span></div>{PRICE}<div style="margin-top:auto;display:flex;flex-direction:column;gap:8px"><span class="b p" style="width:100%">Richiedi il preventivo</span>{CODE}</div></div>')
    widget=f'<div style="height:100%;background:#fff;border:1px solid #E3E8EF;border-radius:8px;display:flex;overflow:hidden">{left}{right}</div>'
    return doc(f'<div style="background:{BG};height:100%;display:flex;flex-direction:column">{header(w)}<div style="padding:24px 64px 14px"><div style="font-size:13px;color:#7A6F60">Finestre › Finestra a battente</div><h1 class="serif" style="font-size:30px;font-weight:400;margin-top:6px">Configura la tua finestra</h1></div><div style="flex:1;min-height:0;padding:0 64px 32px">{widget}</div></div>',w,h)
for n,f in [('V1',v1),('V2',v2)]:
    open(f'{n}-desktop.html','w').write(f(1440,900)); open(f'{n}-phone.html','w').write(f(390,844))
