// Renders boards to docs/wireframes/png at their own size (the pictures board_check.py compares with):
//   node png.js <out dir> '<regex on board file>'      e.g. node png.js ../png '^(D1|G5)-(desktop|phone)\.dc'
// Run after main.py has written /home/user/wf/root/project; needs Playwright's Chromium and network for Google Fonts.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [out, only] = process.argv.slice(2);
  const idx = JSON.parse(fs.readFileSync('/home/user/wf/root/project/canvas.json'));
  const re = new RegExp(only); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [f, bd] of Object.entries(idx.boards)) {
    if (!re.test(f)) continue;
    await p.setViewportSize({ width: bd.w, height: bd.h });
    await p.goto('file:///home/user/wf/root/project/' + f); await p.waitForLoadState('networkidle');
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: `${out}/${f.replace('.dc.html', '.png')}` });
  }
  await b.close();
})();
