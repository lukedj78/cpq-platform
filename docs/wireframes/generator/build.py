import json, os, sys, importlib, datetime
sys.path.insert(0,'/home/user/wf')
from common import *
from soon import fade
ROOT='/home/user/wf/root/project'
AREAS = [('A','Sito pubblico'),('B','Accesso e onboarding'),('C','Organizzazione e amministrazione'),('D','Modellazione prodotto'),('E','Test studio'),('F','eve e conoscenza'),('G','Vendite'),('H','Widget sul sito del cliente'),('I','Sviluppatori'),('J','Integration Studio'),('K','Governance'),('L','Analytics'),('P','Console della piattaforma'),('M','Email'),('Z','Pagine di servizio')]
DW,DH,PW,PH = 1440,900,390,844
STATE_LABEL={'L':'Caricamento','E':'Vuoto','Er':'Errore','S':'Successo'}

def collect(mods):
    screens=[]
    for m in mods:
        mod=importlib.import_module(m)
        screens += mod.SCREENS
    return screens

def write(name, content):
    with open(os.path.join(ROOT,name),'w') as f: f.write(content)

def build(mods, extra_pages=()):
    os.makedirs(ROOT, exist_ok=True)
    screens = collect(mods)
    boards, order, notes, pages = {}, [], {}, []
    # global pages first
    for pid, pname, items in extra_pages:
        pages.append({'id':pid,'name':pname})
        x=0;y=0;rowh=0
        notes[f't{pid}']={'x':0,'y':-300,'text':pname,'kind':'title1','maxW':3000,'page':pid}
        for fname, w, h, title, html_, newrow in items:
            if newrow and x>0: x=0; y+=rowh+200; rowh=0
            write(fname, html_)
            boards[fname]={'x':x,'y':y,'w':w,'h':h,'title':title,'page':pid}
            order.append(fname); x+=w+80; rowh=max(rowh,h)
    by_area={}
    for s in screens: by_area.setdefault(s['id'][0],[]).append(s)
    for code, aname in AREAS:
        if code not in by_area: continue
        pid=f'area{code}'; pages.append({'id':pid,'name':f'{code} · {aname}'})
        y=0
        notes[f't{code}']={'x':0,'y':-300,'text':f'{code} · {aname}','kind':'title1','maxW':4000,'page':pid}
        for s in sorted(by_area[code],key=lambda s:int(s['id'][1:])):
            sid=s['id']; x=0
            items=[(f'{sid}-desktop.dc.html',s.get('dw',DW),s.get('dh',DH),f"{sid} · {s['name']} · {s['rel']} · desktop",s['desktop']())]
            if s.get('phone'): items.append((f'{sid}-phone.dc.html',PW,s.get('ph',PH),f"{sid} · {s['name']} · {s['rel']} · telefono",s['phone']()))
            for key,(label,fn,kind) in s.get('states',{}).items():
                w,h=(PW,PH) if kind=='phone' else ((640,900) if kind=='mail' else (DW,s.get('sdh',DH)))
                items.append((f'{sid}-{key}.dc.html',w,h,f"{sid} · {s['name']} · {label}",fn()))
            rowh=0
            for fname,w,h,title,html_ in items:
                write(fname, fade(fname, html_))
                boards[fname]={'x':x,'y':y,'w':w,'h':h,'title':title,'page':pid}
                order.append(fname); x+=w+80; rowh=max(rowh,h)
            y+=rowh+200
    idx={'v':3,'createdOnFiles':{'v':1,'at':datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')},'title':'CPQ Platform · wireframes',
         'launch':{'view':'canvas','page':pages[0]['id']},'pages':pages,'boards':boards,'order':order,'notes':notes,'designSystems':[]}
    write('canvas.json', json.dumps(idx, ensure_ascii=False, indent=1))
    return screens, idx
