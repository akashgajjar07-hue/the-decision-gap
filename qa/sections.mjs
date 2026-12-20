// Section-by-section screenshots for visual review (full-page captures above ~16k px repeat in Chromium).
// Usage: CHROME=<path> node qa/sections.mjs  (with `npm run preview` running)
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const out = process.env.OUT || 'qa/out';
for (const w of [1440, 390]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
  for (const [page, ids] of [['index.html?poster', ['brief','order','call','framework','projects','room','together','evidence']], ['evidence.html', ['methods','claims','corrections','sources','glossary','downloads','credits']]]) {
    await p.goto('http://localhost:4173/' + page, { waitUntil: 'networkidle' });
    await p.addStyleTag({ content: '.bar,.skip{visibility:hidden!important}' });
    for (const id of ids) {
      const loc = p.locator('#' + id);
      if (!(await loc.count())) { console.log('missing', id); continue; }
      await loc.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
      await loc.screenshot({ path: `${out}/sec-${w}-${id}.png` });
    }
  }
  await p.close();
}
await b.close();
