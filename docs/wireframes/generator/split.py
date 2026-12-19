import json,os,shutil,re,hashlib,sys
SRC='root/project'
U1='https://claude.ai/artifact/3ZNyWJqvY45c72S78VSdCU'; U2='https://claude.ai/artifact/NV1hTGZeM8XNJNStpFQsWq'
P1={'index','ds','areaA','areaB','areaC','areaD','areaE'}
idx=json.load(open(f'{SRC}/canvas.json'))
def part(n):
    keep=(lambda p: p in P1) if n==1 else (lambda p: p not in P1 or p=='index')
    out=f'root{n}/project'; shutil.rmtree(f'root{n}',ignore_errors=True); os.makedirs(out)
    b={k:v for k,v in idx['boards'].items() if keep(v.get('page','index'))}
    pages=[p for p in idx['pages'] if keep(p['id'])]
    notes={k:v for k,v in idx['notes'].items() if keep(v.get('page','index'))}
    other_ids=set()
    for k,v in idx['boards'].items():
        if k not in b: other_ids.add(k)
    for k in b:
        s=open(f'{SRC}/{k}').read()
        if k=='Main.dc.html':
            other=U2 if n==1 else U1
            s=re.sub(r'href="([A-Z]\d+-desktop\.dc\.html)"',lambda m: m.group(0) if m.group(1) in b else f'href="{other}" target="_blank"',s)
            label='Parte 1: indice, design system, aree A–E' if n==1 else 'Parte 2: aree F–Z'
            s=s.replace('Le righe grigie sono ancora da disegnare.',f'{label}. Le aree dell’altra parte aprono l’altro canvas.')
        open(f'{out}/{k}','w').write(s)
    j=dict(idx); j.update(boards=b,order=[o for o in idx['order'] if o in b],pages=pages,notes=notes,title='CPQ Platform · wireframe'+(' 1 (indice, A–E)' if n==1 else ' 2 (F–Z)'))
    j['launch']={'view':'canvas','page':'index'}
    json.dump(j,open(f'{out}/canvas.json','w'),ensure_ascii=False,indent=1)
    return set(b)
a=part(1); c=part(2); print(len(a),len(c))
