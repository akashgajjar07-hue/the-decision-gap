// Browser QA for The Decision Gap. Serve dist/ first (npm run preview), then: npm run qa
// Uses Playwright with any Chromium; set CHROME=/path/to/chrome if Playwright's own browser is not installed.
import { launch as launchBrowser, NAME } from './browser.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.BASE || 'http://localhost:4173/';
const OUT = new URL('./out/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const ev = JSON.parse(readFileSync(new URL('../src/data/evidence.json', import.meta.url)));
const browser = await launchBrowser(NAME === 'chromium' ? { args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
console.log('browser:', NAME);
const report = { started: new Date().toISOString(), checks: [] };
const check = (name, ok, detail = '') => { report.checks.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  · ' + detail : ''}`); };

async function page(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
  p.on('pageerror', e => p.errors.push(String(e)));
  p.on('requestfailed', r => p.errors.push('request failed: ' + r.url()));
  return p;
}
const scrollAll = p => p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } scrollTo(0, 0); });

async function keyboardQA() {
  const p = await page({ reducedMotion: 'reduce' });
  await p.goto(BASE + '?poster', { waitUntil: 'networkidle' });
  const seen = new Set(); const noRing = [];
  for (let i = 0; i < 140; i++) {
    await p.keyboard.press('Tab');
    // Let the native focus event and style/layout settle before reading paint.
    const info = await p.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const a = document.activeElement;
      if (!a || a === document.body) return null;
      const cs = getComputedStyle(a);
      const visibleOutline = cs.outlineStyle !== 'none' && cs.outlineStyle !== 'hidden' && parseFloat(cs.outlineWidth) >= 2;
      let ring = visibleOutline || cs.boxShadow !== 'none';
      if (a instanceof SVGGElement) {
        // Inspect a genuinely painted focus outline, not an incidental chart stroke.
        ring = [...a.querySelectorAll('.dg-svg-focus-ring')].some(n => {
          const c = getComputedStyle(n), b = n.getBoundingClientRect();
          return ['rgb(109,227,249)', 'rgb(35,71,196)'].includes(c.stroke.replace(/\s/g, '')) &&
            parseFloat(c.strokeWidth) >= 2 && c.visibility === 'visible' &&
            parseFloat(c.strokeOpacity) > 0 && b.width > 0 && b.height > 0;
        });
      }
      return { ring, id: a.id || a.getAttribute('class') || a.tagName,
        text: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 50),
        outline: cs.outline, shadow: cs.boxShadow, tag: a.tagName,
        marker: a.getAttribute('data-dg-focus'), svgRings: a.querySelectorAll('.dg-svg-focus-ring').length };
    });
    if (!info) continue;
    seen.add(info.text);
    if (!info.ring) noRing.push(info);
  }
  check('keyboard: 140 tab stops reached without a trap', seen.size > 40, `${seen.size} distinct stops`);
  check('keyboard: every stop shows a focus ring', noRing.length === 0, noRing.length ? JSON.stringify(noRing) : '');
  await p.keyboard.press('Shift+Tab');
  await p.context().close();
}

if (process.env.QA_KEYBOARD_ONLY === '1') {
  await keyboardQA();
  await browser.close();
  writeFileSync(OUT + 'keyboard-report-' + NAME + '.json', JSON.stringify(report, null, 2));
  process.exit(report.checks.every(c => c.ok) ? 0 : 1);
}

// 1. widths: overflow, console, screenshots
for (const url of ['', 'evidence.html']) {
  for (const w of [320, 390, 768, 1024, 1440, 1920]) {
    const p = await page({ viewport: { width: w, height: w < 800 ? 844 : 900 }, reducedMotion: 'reduce' });
    await p.goto(BASE + url + (url ? '' : '?poster'), { waitUntil: 'networkidle' });
    await scrollAll(p); await p.waitForTimeout(300);
    const over = await p.evaluate(() => { const W = document.documentElement.clientWidth; if (document.documentElement.scrollWidth <= W) return []; return [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.tbl-wrap,.room-steps,pre,svg'); }).slice(0, 5).map(e => e.tagName + '.' + (e.getAttribute('class') || '')); });
    check(`${url || 'index'} @${w}: no horizontal overflow`, over.length === 0, over.join(', '));
    check(`${url || 'index'} @${w}: no console errors`, p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.screenshot({ path: `${OUT}${url ? 'evidence' : 'index'}-${w}.png`, fullPage: true });
    await p.context().close();
  }
}

// 2. 3D hero in a real WebGL context
{
  const p = await page();
  await p.goto(BASE, { waitUntil: 'networkidle' });
  // A real renderer can take longer than five seconds to initialize, especially after a cold start.
  await p.waitForFunction(() => document.querySelector('.hero')?.classList.contains('gl-on') && !!window.__dg?.ready, null, { timeout: 30000 }).catch(() => {});
  const on = await p.evaluate(() => document.querySelector('.hero')?.classList.contains('gl-on') && !!window.__dg?.ready);
  check('hero: WebGL scene starts and replaces the poster', !!on);
  if (!on) { await browser.close(); writeFileSync(OUT + 'qa-report-' + NAME + '.json', JSON.stringify(report, null, 2)); throw new Error('WebGL did not initialize; inspect browser graphics support before publishing.'); }
  // labels follow 3D points while the scene moves, so pause motion first (as a reader would to click a moving label)
  await p.click('#pause'); await p.waitForTimeout(300);
  check('hero: "Pause motion" stops the scene', await p.evaluate(() => document.querySelector('#pause').getAttribute('aria-pressed') === 'true'));
  await p.click('#tGap'); await p.waitForTimeout(500);
  const open = await p.evaluate(() => !document.querySelector('#panel').hidden && document.activeElement.closest('#panel') !== null);
  check('hero: investigating the open order opens the answers with focus inside', open);
  await p.click('#panel [data-s="lost"]'); await p.waitForTimeout(200);
  const lost = await p.textContent('#out');
  check('hero: "Confirmed lost" gives a 200-unit order to reach 220', /200/.test(lost) && /220/.test(lost), lost.trim().slice(0, 90));
  await p.click('#panel [data-s="arrived"]'); await p.waitForTimeout(200);
  const arr = await p.textContent('#out');
  check('hero: "Confirmed arriving" shows 420 against 220 if reordered', /420/.test(arr) && /220/.test(arr), arr.trim().slice(0, 90));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  check('hero: Escape closes the answers and returns focus', await p.evaluate(() => document.querySelector('#panel').hidden && document.activeElement?.id === 'tGap'));
  await p.click('#invBtn');
  await p.click('#panel [data-s="unknown"]');
  await p.keyboard.press('Escape');
  check('hero: Escape also returns focus to the readout trigger', await p.evaluate(() => document.querySelector('#panel').hidden && document.activeElement?.id === 'invBtn'));
  // the old hero bound its lens handler to every .seg button on the page and printed "undefined"
  for (const sel of ['#fig3Seg button', '#wh .seg button', '#seaPlan button', '#callCharts .seg button']) { const b = p.locator(sel).first(); if (await b.count()) { await b.scrollIntoViewIfNeeded(); await b.click(); } }
  check('hero: no "undefined" text after using toggles elsewhere', await p.evaluate(() => !/undefined/.test(document.querySelector('#top').innerText) && !/\bundefined\b/.test(document.querySelector('main').innerText)));
  await p.click('.read-more'); await p.waitForTimeout(100);
  check('chart notes: "More about this chart" opens the full note', await p.evaluate(() => { const b = document.querySelector('.read-more'); return b.getAttribute('aria-expanded') === 'true' && document.getElementById(b.getAttribute('aria-controls')).classList.contains('open'); }));
  check('hero: no console errors', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
  await p.screenshot({ path: OUT + 'hero-gl-1440.png' });
  await p.context().close();
}

// 3. interactions and data after animation
{
  const p = await page({ reducedMotion: 'reduce' });
  await p.goto(BASE + '?poster', { waitUntil: 'networkidle' });
  // chart 1 labels equal data
  const labels = await p.$$eval('#chart1 text', ts => ts.map(t => t.textContent));
  const want = ev.exp1.c1.policies.map(x => x.score.toFixed(3));
  check('chart 1: every policy score is labelled exactly', want.every(v => labels.includes(v)), want.join(' '));
  // chart 3 toggle
  await p.click('#fig3Seg [data-v="C1"]');
  const c1 = await p.$$eval('#chart3 text', ts => ts.map(t => t.textContent).join(' '));
  check('chart 3: lost-orders view shows the per-ratio gains', c1.includes('+0.110') && c1.includes('+0.408'), '');
  await p.click('#fig3Seg [data-v="C2"]');
  const c2 = await p.$$eval('#chart3 text', ts => ts.map(t => t.textContent).join(' '));
  check('chart 3: severe-delay view shows harm at 1:1 and gain at 19:1', c2.includes('−0.185') && c2.includes('+0.097'));
  // warehouse
  await p.click('#wh [data-k="truth"] [data-v="late"]'); await p.click('#wh [data-k="rule"] [data-v="writeoff"]');
  await p.$eval('#whT', el => { el.value = '7'; el.dispatchEvent(new Event('input')); });
  const led = await p.textContent('#whLedger');
  check('warehouse: late + write-off shows duplicate stock at period 7', /duplicate stock/.test(led) && /300/.test(led), led.replace(/\s+/g, ' ').slice(0, 120));
  // sea
  await p.click('#seaPlan [data-v="VSL-N1"]');
  const sea = await p.textContent('#seaApp');
  check('sea: asking N1 at 30% shows AED 5,080', sea.includes('AED 5,080'), sea.replace(/\s+/g, ' ').slice(0, 100));
  // heatmap pick + cost
  await p.fill('#callCost', '1000');
  const cell = await p.textContent('#cellRead');
  check('trust grid: 90% believed / 60% true, call AED 1,000 → −AED 3,940', cell.includes('−AED 3,940'), cell.slice(0, 90));
  // Decision Room full path
  await p.click('#roomApp .room-opt[data-v="keep"]'); await p.click('#rNext');
  await p.click('#rNext').catch(() => {});
  await p.click('#roomApp .rc-h[data-c="sup"]');
  await p.click('#roomApp .rc-seg[data-key="world"] [data-v="C2"]');
  await p.click('#rNext'); await p.click('#roomApp .room-opt[data-v="keep"]'); await p.click('#rNext');
  const room = await p.textContent('#roomStage');
  check('Decision Room: full path reaches "What changed" with catalog values', room.includes('0.507') && room.includes('0.515'), room.replace(/\s+/g, ' ').slice(0, 120));
  const stored = await p.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length);
  check('Decision Room: nothing stored (localStorage, sessionStorage, cookies)', stored === 0);
  // every number rendered at runtime with a data-check key: saved for tests/numbers.test.ts to compare with the evidence
  await p.goto(BASE + '?poster', { waitUntil: 'networkidle' });
  const spans = await p.$$eval('[data-check]', els => els.map(e => [e.getAttribute('data-check'), e.textContent.trim()]));
  writeFileSync(OUT + 'runtime-checks.json', JSON.stringify(spans, null, 1));
  check('numbers: runtime data-check spans captured for the number test', spans.length >= 10, `${spans.length} spans`);
  // seven projects
  await p.click('#netMap .pnode[data-p="06"]');
  check('network: selecting 06 shows Before It Spoils with its commit', (await p.textContent('#netCard')).includes('b9dc47b'));
  check('interactions: no console errors', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
  await p.context().close();
}

// 4. keyboard: visible focus and traversal
await keyboardQA();

// 5. reduced motion: no infinite animations running
{
  const p = await page({ reducedMotion: 'reduce' });
  await p.goto(BASE, { waitUntil: 'networkidle' }); await scrollAll(p); await p.waitForTimeout(1500);
  const loops = await p.evaluate(() => document.getAnimations().filter(a => a.effect?.getTiming().iterations === Infinity && a.playState === 'running').length);
  check('reduced motion: no looping CSS animation runs', loops === 0, `${loops} running`);
  await p.context().close();
}

// 6. accessibility (axe-core, WCAG 2 A/AA)
for (const url of ['?poster', 'evidence.html']) {
  const p = await page({ reducedMotion: 'reduce' });
  await p.goto(BASE + url, { waitUntil: 'networkidle' }); await scrollAll(p);
  await p.addScriptTag({ content: AXE });
  const res = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'], resultTypes: ['violations'] })).violations.map(v => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')}`));
  check(`axe ${url}: no WCAG A/AA violations`, res.length === 0, res.join(' || '));
  writeFileSync(`${OUT}axe-${url.replace(/\W/g, '') || 'index'}.json`, JSON.stringify(res, null, 1));
  await p.context().close();
}

// 7. links and downloads
{
  const p = await page();
  const results = [];
  for (const url of ['', 'evidence.html']) {
    await p.goto(BASE + url + (url ? '' : '?poster'), { waitUntil: 'networkidle' });
    const hrefs = await p.$$eval('a[href]', as => as.map(a => a.getAttribute('href')));
    for (const h of [...new Set(hrefs)]) {
      if (h.startsWith('#')) { const ok = await p.$(h) !== null; results.push([url, h, ok ? 'ok' : 'missing anchor']); continue; }
      if (/^https?:/.test(h)) { results.push([url, h, 'external']); continue; }
      const r = await p.request.get(new URL(h.split('#')[0], BASE + url).href);
      results.push([url, h, r.ok() ? 'ok' : 'HTTP ' + r.status()]);
    }
  }
  const bad = results.filter(r => r[2] !== 'ok' && r[2] !== 'external');
  check('links: every internal link, anchor and download resolves', bad.length === 0, bad.map(b => b.join(' ')).join(' | '));
  writeFileSync(OUT + 'links.json', JSON.stringify(results, null, 1));
  check('links: external links listed for manual check', true, `${results.filter(r => r[2] === 'external').length} external`);
  await p.context().close();
}

// 8. performance (software rendering; indicative only; Chromium only: uses the DevTools protocol)
if (NAME === 'chromium') {
  const p = await page({ viewport: { width: 1440, height: 900 } });
  const client = await p.context().newCDPSession(p);
  await client.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10 * 1024 * 1024 / 8, uploadThroughput: 2 * 1024 * 1024 / 8 });
  await p.addInitScript(() => { window.__lcp = 0; window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await p.goto(BASE, { waitUntil: 'networkidle' }); await p.waitForTimeout(3000);
  const m = await p.evaluate(() => ({ lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3), js: performance.getEntriesByType('resource').filter(r => r.name.endsWith('.js')).reduce((s, r) => s + r.transferSize, 0) }));
  check('performance: LCP under 2.5 s on a 10 Mbit/s profile', m.lcp < 2500, `LCP ${m.lcp} ms`);
  check('performance: CLS under 0.1', m.cls < 0.1, `CLS ${m.cls}`);
  check('performance: JavaScript transferred', true, `${Math.round(m.js / 1024)} KB (3D chunk loads after first paint)`);
  report.performance = m;
  await p.context().close();
}

// 9. print (PDF output is a Chromium-only Playwright feature)
if (NAME === 'chromium') {
  const p = await page();
  await p.goto(BASE + 'evidence.html', { waitUntil: 'networkidle' });
  await p.emulateMedia({ media: 'print' });
  await p.pdf({ path: OUT + 'evidence-print.pdf', format: 'A4' }).then(() => check('print: Evidence Room prints to PDF', true)).catch(e => check('print: Evidence Room prints to PDF', false, String(e)));
  await p.context().close();
}

report.finished = new Date().toISOString();
report.passed = report.checks.filter(c => c.ok).length; report.failed = report.checks.filter(c => !c.ok).length;
report.browser = NAME;
writeFileSync(OUT + `qa-report-${NAME}.json`, JSON.stringify(report, null, 1));
console.log(`\n${report.passed} passed, ${report.failed} failed`);
await browser.close();
process.exit(report.failed ? 1 : 0);
