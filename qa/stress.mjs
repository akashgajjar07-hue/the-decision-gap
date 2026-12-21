// Robustness checks that a component-by-component test misses:
//  1. live resizing 1440 -> 390 -> 1024 -> 320 -> 1440 with motion on: no overflow, no errors, mounts not duplicated
//  2. repeated interactions (every toggle clicked many times): the number of rendered figures stays constant
//  3. text zoom: root font size 200% at 1280 px wide (WCAG 1.4.4 reflow stand-in for browser zoom)
//  4. GitHub Pages: the production build served from a sub-path (/the-decision-gap/) loads every asset
// Usage: node qa/stress.mjs   (with `npm run preview` on 4173 and `npm run build` done)
import { launch, NAME } from './browser.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const BASE = process.env.BASE || 'http://localhost:4173/';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  · ' + d : ''}`); if (!ok) fails++; };
const b = await launch();
const count = p => p.evaluate(() => ['#wh', '#resultsLead', '#lostLate', '#seaApp', '#callCharts', '#roomApp', '#netMap'].map(s => document.querySelectorAll(s + ' svg').length));
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// 1. resize
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE + 'index.html', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const before = await count(p);
  for (const w of [390, 1024, 320, 768, 1440]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(700);
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 900) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } });
    check(`resize to ${w}: no horizontal overflow`, (await overflow(p)) <= 0, `${await overflow(p)} px`);
  }
  const after = await count(p);
  check('resize: figures re-rendered in place, not duplicated', JSON.stringify(before) === JSON.stringify(after), `${before} vs ${after}`);
  check('resize: no console errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await p.close();
}
// 2. repeated interactions
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE + 'index.html?poster', { waitUntil: 'networkidle' });
  const groups = await p.$$eval('main .seg[role="group"], main [role="tablist"]', gs => gs.map((g, i) => { g.dataset.qa = String(i); return i; }));
  // content can legitimately differ by state, so compare the page after round 2 and after round 3 (same final state):
  // anything that accumulates (duplicated listeners or re-rendered figures appended rather than replaced) shows up
  let before = null, after = null;
  for (let round = 0; round < 3; round++) {
    for (const i of groups) {
      const btns = await p.$$(`[data-qa="${i}"] button, [data-qa="${i}"] [role="tab"]`);
      for (const bt of btns) { if (await bt.isVisible() && await bt.isEnabled()) await bt.click({ timeout: 2000 }).catch(() => {}); }
    }
    if (round === 1) before = await count(p); if (round === 2) after = await count(p);
  }
  check(`repeated clicks on ${groups.length} control groups x3: nothing accumulates`, JSON.stringify(before) === JSON.stringify(after), `${before} vs ${after}`);
  check('repeated clicks: no undefined or NaN anywhere on the page', !(await p.evaluate(() => /\bundefined\b|\bNaN\b/.test(document.querySelector('main').innerText))));
  check('repeated clicks: no errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await p.close();
}
// 3. text zoom 200%
{
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await p.goto(BASE + 'index.html?poster', { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: 'html{font-size:200%!important}' }); await p.waitForTimeout(500);
  check('text zoom 200%: no horizontal overflow at 1280 px', (await overflow(p)) <= 0, `${await overflow(p)} px`);
  const p2 = await b.newPage({ viewport: { width: 640, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 2 });
  await p2.goto(BASE + 'index.html?poster', { waitUntil: 'networkidle' });
  check('browser zoom 200% (1280 px window = 640 CSS px): no horizontal overflow', (await overflow(p2)) <= 0, `${await overflow(p2)} px`);
  await p.close(); await p2.close();
}
// 4. GitHub Pages sub-path
{
  const root = new URL('../dist/', import.meta.url).pathname, SUB = '/the-decision-gap/';
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.csv': 'text/csv', '.xlsx': 'application/octet-stream', '.json': 'application/json' };
  const srv = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (!url.startsWith(SUB)) { res.writeHead(404); return res.end(); }
    let f = normalize(join(root, url.slice(SUB.length) || 'index.html')); if (f.endsWith('/')) f += 'index.html';
    try { const d = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(d); } catch { res.writeHead(404); res.end(); }
  }).listen(4199);
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const failed = []; p.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); }); p.on('requestfailed', r => failed.push('failed ' + r.url()));
  for (const page of ['', 'index.html', 'evidence.html']) { await p.goto('http://localhost:4199' + SUB + page, { waitUntil: 'networkidle' }); await p.waitForTimeout(800); }
  const links = await p.$$eval('a[href$=".csv"], a[href$=".xlsx"], a[href$=".gz"]', as => as.map(a => a.href));
  for (const l of links) { const r = await p.request.get(l); if (!r.ok()) failed.push(r.status() + ' ' + l); }
  check(`GitHub Pages sub-path ${SUB}: every page, asset and download loads`, failed.length === 0, failed.slice(0, 4).join(' | ') || `${links.length} downloads checked`);
  await p.close(); srv.close();
}
await b.close();
console.log(`\nbrowser ${NAME}: ${fails ? fails + ' failed' : 'all passed'}`);
process.exit(fails ? 1 : 0);
