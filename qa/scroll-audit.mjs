// Scroll the whole rendered page with motion ON (as most visitors see it), down and back up,
// take a viewport screenshot every ~85% of a screen, and flag layout anomalies:
//  - a block whose rendered width collapses far below its parent's
//  - content that spills out of its section into the next one
//  - text wider than its own box
// Usage: CHROME=<path> BASE=http://localhost:4173/ OUT=/tmp/x node qa/scroll-audit.mjs
import { launch, NAME } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:4173/', OUT = process.env.OUT || 'qa/out/scroll';
const WIDTHS = (process.env.WIDTHS || '1440,390').split(',').map(Number);
const shots = process.env.SHOTS !== '0';
mkdirSync(OUT, { recursive: true });
const b = await launch(NAME === 'chromium' ? { args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] } : {}); console.log('browser:', NAME);
const report = {};
for (const w of WIDTHS) {
  const p = await b.newPage({ viewport: { width: w, height: w < 800 ? 844 : 900 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE + 'index.html', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const H = await p.evaluate(() => document.documentElement.scrollHeight), step = Math.round((w < 800 ? 844 : 900) * 0.85);
  let n = 0;
  for (let y = 0; y < H; y += step) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(700); if (shots) await p.screenshot({ path: `${OUT}/${w}-down-${String(n++).padStart(2, '0')}.png` }); }
  for (let y = H; y >= 0; y -= step * 2) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(250); }
  await p.waitForTimeout(800);
  const issues = await p.evaluate(() => {
    const out = [];
    const name = e => (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
    for (const e of document.querySelectorAll('main *')) {
      if (e.closest('svg') || e.closest('#top')) continue;
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'absolute' || cs.position === 'fixed') continue;
      const r = e.getBoundingClientRect(), pr = e.parentElement.getBoundingClientRect();
      if (cs.display === 'block' || cs.display === 'grid' || cs.display === 'flex') {
        if (pr.width > 300 && r.width < pr.width * 0.2 && e.textContent.trim().length > 60 && getComputedStyle(e.parentElement).display === 'block') out.push(['collapsed', name(e), Math.round(r.width) + ' of ' + Math.round(pr.width)]);
      }
      if (e.matches('section.chapter > .wrap > *, section > .wrap > *')) {
        const sec = e.closest('section').getBoundingClientRect();
        if (r.bottom > sec.bottom + 2) out.push(['spills out of section', name(e), Math.round(r.bottom - sec.bottom) + ' px']);
      }
      if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && cs.overflowX === 'visible' && e.clientWidth > 0 && cs.display !== 'inline') out.push(['text wider than box', name(e), e.textContent.trim().slice(0, 30)]);
    }
    return out.slice(0, 60);
  });
  report[w] = { issues, errors: errs, height: H };
  await p.close();
}
writeFileSync(OUT + '/report.json', JSON.stringify(report, null, 1));
for (const [w, r] of Object.entries(report)) { console.log(`@${w}: ${r.issues.length} issues, ${r.errors.length} errors, page ${r.height}px`); r.issues.slice(0, 25).forEach(i => console.log('  ', i.join(' | '))); r.errors.slice(0, 5).forEach(e => console.log('  ERR', e)); }
await b.close();
