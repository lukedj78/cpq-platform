import json,os,hashlib,sys
R='root/project'; H='published_hashes.json'
old=json.load(open(H))
cur={x:hashlib.sha256(open(f'{R}/{x}','rb').read()).hexdigest() for x in os.listdir(R)}
if sys.argv[1:]==['commit']:
    json.dump(cur,open(H,'w')); print('saved',len(cur)); sys.exit()
send=sorted(x for x in cur if old.get(x)!=cur[x]); rm=sorted(x for x in old if x not in cur)
print(len(send),'to send;',len(rm),'to remove', ['project/'+x for x in rm])
print(json.dumps([{'as':'project/'+x,'path':f'/home/user/wf/{R}/{x}'} for x in send]))
