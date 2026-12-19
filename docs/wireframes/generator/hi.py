import re, functools
DIR='/tmp/hi/pkg/package/dist/esm/'
@functools.lru_cache(None)
def raw(name):
    src=open(DIR+name+'Icon.js').read() if not name.endswith('Icon') else open(DIR+name+'.js').read()
    out=[]
    for tag, attrs in re.findall(r'\["(\w+)",\s*\{([^}]*)\}\]', src):
        parts=[]
        for k,v in re.findall(r'(\w+):\s*"([^"]*)"', attrs):
            if k in('key',): continue
            if k=='strokeWidth': continue
            kk=re.sub(r'([A-Z])', lambda m:'-'+m.group(1).lower(), k)
            parts.append(f'{kk}="{v}"')
        out.append(f'<{tag} {" ".join(parts)}></{tag}>')
    return ''.join(out)
def hi(name, size=16, sw=1.5, color=None):
    st = f'flex-shrink: 0{"; color: "+color if color else ""}'
    return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke-width="{sw}" aria-hidden="true" style="{st}">{raw(name).replace("<path ","<path stroke-width=\"%s\" "%sw)}</svg>'
