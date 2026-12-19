const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
const idx=JSON.parse(fs.readFileSync('/home/user/wf/root/project/canvas.json'));
const only=process.argv[2]?new RegExp(process.argv[2]):null; const shots=process.argv[3];
for (const [f,bd] of Object.entries(idx.boards)) { if(only&&!only.test(f)) continue;
  await p.setViewportSize({width:bd.w,height:bd.h});
  await p.goto('file:///home/user/wf/root/project/'+f); await p.waitForTimeout(150);
  const r=await p.evaluate(()=>{const root=document.querySelector('x-dc > div, x-dc > *:not(helmet)'); const el=[...document.querySelector('x-dc').children].find(e=>e.tagName!=='HELMET');
    // find overflowing text elements
    const over=[];document.querySelectorAll('main *, section *').forEach(e=>{if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow==='visible'&&e.children.length===0&&e.clientWidth>0) over.push(e.textContent.slice(0,30))});
    const clip=[...document.querySelectorAll('main, aside, section')].filter(m=>m.scrollHeight>m.clientHeight+4||m.scrollWidth>m.clientWidth+4).map(m=>m.tagName+':'+(m.scrollWidth-m.clientWidth)+'w/'+(m.scrollHeight-m.clientHeight)+'h');
    return {clip,h:el.scrollHeight,w:el.scrollWidth,over:over.slice(0,4)}});
  const flag=(r.h>bd.h+2||r.w>bd.w+2)?'  <<< OVER':'';
  if(flag||r.over.length||r.clip.length) console.log(f,bd.w+'x'+bd.h,'content',r.w+'x'+r.h,flag,JSON.stringify(r.over),r.clip.join(' '));
  if(shots) await p.screenshot({path:'/home/user/wf/shots/'+f.replace('.dc.html','.png'),fullPage:true});
}
await b.close();})();
