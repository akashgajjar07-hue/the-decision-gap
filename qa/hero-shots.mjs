// The Two Minds hero: screenshots and interaction checks with real WebGL (SwiftShader in headless Chromium).
// Usage, with a preview server running: CHROME=<path> BASE=http://localhost:4173/ OUT=qa/out node qa/hero-shots.mjs
// Shots: four widths (paused still, investigated lost / arriving / unknown), six frames of the opening, ?poster.
// Checks: pointer, click pulse, node investigate and every answer, keyboard path, touch, reduced motion,
// offscreen pause, the poster fallback and the console.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:4173/';
const out = process.env.OUT || 'qa/out'; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = []; const errs = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  · ' + detail : ''}`); };
async function open(vp, opts = {}, q = '') {
  const ctx = await b.newContext({ viewport: vp, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(`${vp.width}${q}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errs.push(`${vp.width}${q}: ${m.text()}`); });
  await p.goto(BASE + 'index.html' + q, { waitUntil: 'networkidle' });
  return p;
}
const ready = p => p.waitForFunction(() => window.__dg?.ready, null, { timeout: 90000 });
const still = p => p.evaluate(() => { window.__dg.lockQuality = true; window.__dg.at(5200, 14.2); });
const choose = async (p, s, tap = false) => {
  if (await p.isVisible('#invBtn')) await (tap ? p.tap('#invBtn') : p.click('#invBtn'));
  await (tap ? p.tap(`#panel [data-s="${s}"]`) : p.click(`#panel [data-s="${s}"]`));
};

// 1. widths: still frame and each answer
for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
  const mob = w < 800;
  const p = await open({ width: w, height: h }, mob ? { deviceScaleFactor: 2, hasTouch: true, isMobile: true } : {});
  await ready(p); await still(p); await p.waitForTimeout(300);
  let scrollYOf = 0;
  const shot = async n => mob ? p.screenshot({ path: `${out}/hero-${w}-${n}.png`, fullPage: true, clip: await p.locator('#top').boundingBox().then(r => ({ x: 0, y: r.y + scrollYOf, width: w, height: r.height })) }) : p.screenshot({ path: `${out}/hero-${w}-${n}.png` });
  await shot('paused');
  for (const s of ['lost', 'arrived', 'unknown']) { await choose(p, s, mob); await still(p); await p.waitForTimeout(250); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(100); scrollYOf = 0; await shot(s); }
  const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check(`@${w}: no horizontal overflow`, !over);
  await p.context().close();
}

// 2. the opening, frame by frame (1440)
{
  const p = await open({ width: 1440, height: 900 });
  await ready(p);
  for (const ms of [250, 900, 1700, 2600, 3600, 5200]) {
    await p.evaluate(ms => { window.__dg.lockQuality = true; window.__dg.at(ms, ms / 1000); }, ms);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}/hero-opening-${String(ms).padStart(4, '0')}.png` });
  }
  await p.context().close();
}

// 3. interaction in a live scene (a small window and the low tier, so CPU-rendered frames come quickly enough)
{
  const p = await open({ width: 960, height: 640 }, {}, '?tier=low');
  await ready(p);
  const f0 = await p.evaluate(() => window.__dg.frames); await p.waitForTimeout(2000);
  check('opening runs (frames advance)', (await p.evaluate(() => window.__dg.frames)) > f0 + 5);
  await p.mouse.move(640, 300); await p.mouse.click(640, 300); // the first click finishes the opening
  await p.waitForFunction(() => window.__dg.assembled, null, { timeout: 20000 });
  for (let i = 0; i < 8; i++) { await p.mouse.move(560 + i * 15, 280 + i * 6); await p.waitForTimeout(80); }
  check('cursor: particles respond near the pointer', (await p.evaluate(() => window.__dg.mouse)) > 0.3);
  await p.mouse.click(780, 300); await p.waitForTimeout(100);
  check('click: an expanding pulse starts', (await p.evaluate(() => window.__dg.pulses)) >= 1);
  await p.dispatchEvent('#box', 'pointerleave'); await p.waitForTimeout(4500);
  check('pointer leaves: the scene settles back', (await p.evaluate(() => window.__dg.mouse)) < 0.1);
  await p.click('#tGap'); await p.waitForTimeout(200);
  check('node: investigating opens the answers with focus inside', await p.evaluate(() => !document.querySelector('#panel').hidden && !!document.activeElement.closest('#panel')));
  check('node: the investigation packet is sent', await p.evaluate(() => window.__dg.invAt > 0));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/hero-investigating.png` });
  await p.click('#panel [data-s="lost"]');
  check('lost: order 200, plan stops counting the 200', await p.evaluate(() => /order 200/.test(document.querySelector('#readEq').textContent) && /stops counting the 200/.test(document.querySelector('#out').textContent) && document.querySelector('#top').dataset.state === 'lost'));
  await p.click('#panel [data-s="arrived"]');
  check('arriving: still order 0; 420 against 220 = 200 excess', await p.evaluate(() => { const t = document.querySelector('#readEq').textContent + document.querySelector('#out').textContent; return /order 0/.test(t) && /420/.test(t) && /200 units of excess/.test(t); }));
  await p.click('#panel [data-s="unknown"]');
  check('unknown: back to the starting answer', await p.evaluate(() => /order 0/.test(document.querySelector('#readEq').textContent) && document.querySelector('#top').dataset.state === 'unknown'));
  check('illustrative label is visible', await p.isVisible('#heroRead .illus-tag'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  check('Escape closes the answers and returns focus to the node', await p.evaluate(() => document.querySelector('#panel').hidden && document.activeElement?.id === 'tGap'));
  // keyboard path from the node: Enter opens, arrows choose
  await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  await p.keyboard.press('ArrowLeft');
  check('keyboard: Enter on the node, then arrow keys choose an answer', await p.evaluate(() => document.querySelector('#top').dataset.state === 'arrived' && document.activeElement?.dataset.s === 'arrived'));
  await p.click('#pause'); await p.waitForTimeout(600);
  const fA = await p.evaluate(() => window.__dg.frames); await p.waitForTimeout(1000);
  check('pause motion stops rendering', (await p.evaluate(() => window.__dg.frames)) === fA && await p.evaluate(() => document.querySelector('#pause').getAttribute('aria-pressed') === 'true'));
  await p.click('#pause');
  await p.evaluate(() => scrollTo({ top: 2600, behavior: 'instant' })); await p.waitForTimeout(900);
  const fB = await p.evaluate(() => window.__dg.frames); await p.waitForTimeout(1000);
  check('offscreen: rendering pauses', (await p.evaluate(() => window.__dg.frames)) === fB);
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(400);
  const fC = await p.evaluate(() => window.__dg.frames); await p.waitForTimeout(1000);
  check('back on screen: rendering resumes', (await p.evaluate(() => window.__dg.frames)) > fC);
  const fps = await p.evaluate(async () => { const t = []; let l = performance.now(); for (let i = 0; i < 60; i++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); t.push(n - l); l = n; } t.sort((a, b) => a - b); return { median: +t[30].toFixed(1), p90: +t[54].toFixed(1) }; });
  console.log('frame time in headless SwiftShader (ms):', JSON.stringify(fps), 'tier', await p.evaluate(() => window.__dg.tier), 'build ms', await p.evaluate(() => window.__dg.build), 'quality level', await p.evaluate(() => window.__dg.level));
  await p.context().close();
}

// 4. touch: a tap pulses and lights, then fades by itself; tapping the node investigates
{
  const p = await open({ width: 390, height: 844 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, '?tier=low');
  await ready(p);
  await p.locator('#gl').scrollIntoViewIfNeeded();
  await p.evaluate(() => window.dispatchEvent(new Event('touchstart')));
  await p.waitForFunction(() => window.__dg.assembled, null, { timeout: 20000 });
  const box = await p.locator('#gl').boundingBox();
  await p.touchscreen.tap(box.x + box.width * 0.2, box.y + box.height * 0.5); await p.waitForTimeout(150);
  check('touch: a tap sends a pulse and lights the network', (await p.evaluate(() => window.__dg.pulses)) >= 1 && (await p.evaluate(() => window.__dg.mouse)) > 0.1);
  await p.waitForTimeout(6000);
  check('touch: the light fades back by itself', (await p.evaluate(() => window.__dg.mouse)) < 0.1);
  await p.tap('#tGap'); await p.waitForTimeout(200);
  check('touch: tapping the node opens the answers', await p.evaluate(() => !document.querySelector('#panel').hidden));
  await p.context().close();
}

// 5. reduced motion: a composed still, information still works
{
  const p = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' });
  await ready(p);
  const f0 = await p.evaluate(() => window.__dg.frames); await p.waitForTimeout(1000);
  check('reduced motion: assembled still frame, no animation loop', await p.evaluate(() => window.__dg.assembled && window.__dg.paused) && (await p.evaluate(() => window.__dg.frames)) === f0);
  await p.click('#invBtn'); await p.click('#panel [data-s="lost"]');
  check('reduced motion: answers still change the scene and the text', await p.evaluate(() => document.querySelector('#top').dataset.state === 'lost' && /order 200/.test(document.querySelector('#readEq').textContent)));
  await p.screenshot({ path: `${out}/hero-reduced-lost.png` });
  await p.context().close();
}

// 6. ?poster (and no WebGL): the still image, labels pinned to it, the interaction intact
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await open({ width: w, height: h }, w < 800 ? { deviceScaleFactor: 2 } : {}, '?poster');
  await p.waitForTimeout(500);
  check(`?poster @${w}: poster shows, no canvas, labels visible`, await p.evaluate(() => document.querySelector('#box').classList.contains('no-gl') && getComputedStyle(document.querySelector('.poster')).opacity === '1' && !window.__dg && getComputedStyle(document.querySelector('#tGap')).opacity === '1'));
  await p.click('#tGap'); await p.click('#panel [data-s="arrived"]');
  check(`?poster @${w}: the open-order answers still work`, await p.evaluate(() => /420/.test(document.querySelector('#out').textContent)));
  if (w < 800) { const r = await p.locator('#top').boundingBox(); const sy = await p.evaluate(() => scrollY); await p.screenshot({ path: `${out}/hero-poster-${w}.png`, fullPage: true, clip: { x: 0, y: r.y + sy, width: w, height: r.height } }); } else await p.screenshot({ path: `${out}/hero-poster-${w}.png` });
  await p.context().close();
}

// 7. other sections' toggles no longer touch the hero (the old "undefined" bug)
{
  const p = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' }, '?poster');
  const btns = await p.$$('main section:not(#top) .seg button');
  for (const x of btns.slice(0, 8)) { try { await x.click({ timeout: 1500 }); } catch {} }
  check(`toggles elsewhere (${Math.min(8, btns.length)} clicked) leave the hero text intact (no "undefined")`, await p.evaluate(() => !/undefined/.test(document.querySelector('#top').textContent)));
  await p.context().close();
}

check('no console errors', errs.length === 0, errs.slice(0, 4).join(' | '));
console.log(`${results.filter(r => r.ok).length}/${results.length} passed`);
await b.close();
