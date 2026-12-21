// Visual regression against manually approved reference screenshots.
// Each figure is captured in a fixed state (reduced motion, poster hero, fonts loaded) at three widths and
// compared pixel by pixel with qa/visual-baseline/<browser>/<width>-<id>.png.
//   Capture: CAPTURE=1 node qa/visual.mjs; inspect qa/out/visual/review.html
//   Approve reviewed captures: APPROVE_CAPTURE=1 node qa/visual.mjs
//   Compare:                                       node qa/visual.mjs
// A capture that differs from its reference in more than 0.5% of pixels fails; a diff image is saved in qa/out/visual/.
// References are browser- and font-renderer-specific: approve a separate set on each machine/browser you test with.
import { launch, NAME } from './browser.mjs';
import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = process.env.BASE || 'http://localhost:4173/';
const OUT = fileURLToPath(new URL('./out/visual/', import.meta.url));
const IDS = ['brief', 'wh', 'resultsLead', 'fig1', 'fig2', 'lostLate', 'fig3', 'seaApp', 'ccValue', 'fig4', 'ccTrust', 'fig5', 'ccBreak', 'fig6', 'roomApp', 'fw', 'net', 'evidence'];
const WIDTHS = [1440, 768, 390], LIMIT = 0.005;
const b = await launch();
const profile = `${process.platform}-${process.arch}-${NAME}-${b.version()}`.replace(/[^a-zA-Z0-9._-]/g, '_');
// Keep the original, reviewed Linux baseline unchanged. Local/browser-version profiles
// live in an ignored directory, and missing references do not silently approve themselves.
const useLocal = process.platform !== 'linux' || NAME !== 'chromium' || !!process.env.VISUAL_LOCAL;
const REF = fileURLToPath(new URL(useLocal ? `./visual-baseline-local/${profile}/` : `./visual-baseline/${NAME}/`, import.meta.url));
const capture = process.env.CAPTURE === '1';
const approve = process.env.APPROVE_CAPTURE === '1';
if (process.env.UPDATE) {
  await b.close();
  throw new Error('Use CAPTURE=1 first, inspect the review, then APPROVE_CAPTURE=1 to approve those exact captures.');
}
mkdirSync(REF, { recursive: true }); mkdirSync(OUT, { recursive: true });
const cmp = await b.newPage();
let fails = 0, made = 0, same = 0;
const seen = [], approved = [];
const manifest = join(OUT, 'capture-profile.json');
if (capture) rmSync(manifest, { force: true });
if (approve && (!existsSync(manifest) || JSON.parse(readFileSync(manifest, 'utf8')).profile !== profile || JSON.parse(readFileSync(manifest, 'utf8')).count !== WIDTHS.length * IDS.length)) {
  await b.close(); throw new Error('Capture and review screenshots for this browser/profile first.');
}
const diff = async (a, c) => cmp.evaluate(async ([a, c]) => {
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + src; });
  const [ia, ic] = await Promise.all([load(a), load(c)]);
  if (ia.width !== ic.width || ia.height !== ic.height) return { ratio: 1, size: `${ia.width}x${ia.height} vs ${ic.width}x${ic.height}` };
  const cv = document.createElement('canvas'); cv.width = ia.width; cv.height = ia.height; const x = cv.getContext('2d');
  x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, cv.width, cv.height).data;
  x.drawImage(ic, 0, 0); const dc = x.getImageData(0, 0, cv.width, cv.height).data;
  const out = x.createImageData(cv.width, cv.height); let n = 0;
  for (let i = 0; i < da.length; i += 4) {
    const d = Math.abs(da[i] - dc[i]) + Math.abs(da[i + 1] - dc[i + 1]) + Math.abs(da[i + 2] - dc[i + 2]);
    if (d > 48) { n++; out.data[i] = 255; out.data[i + 3] = 255; } else { out.data[i] = out.data[i + 1] = out.data[i + 2] = dc[i] * .3; out.data[i + 3] = 255; }
  }
  x.putImageData(out, 0, 0);
  return { ratio: n / (da.length / 4), png: cv.toDataURL('image/png').split(',')[1] };
}, [a, c]);
for (const w of WIDTHS) {
  const p = await b.newPage({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  await p.goto(BASE + 'index.html?poster', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: '.bar,.skip{visibility:hidden!important} *{caret-color:transparent!important}' });
  for (const id of IDS) {
    const loc = p.locator('#' + id); if (!(await loc.count())) { console.log('missing', id); fails++; continue; }
    await loc.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
    const shot = (await loc.screenshot({ animations: 'disabled' })).toString('base64');
    const ref = join(REF, `${w}-${id}.png`);
    const current = join(OUT, `${w}-${id}-now.png`);
    seen.push([w, id]);
    if (capture) { writeFileSync(current, Buffer.from(shot, 'base64')); continue; }
    if (approve) {
      if (!existsSync(current)) throw new Error('Missing reviewed capture: ' + current);
      // Compare a fresh image to the reviewed one before storing the reviewed image.
      const reviewed = readFileSync(current);
      const r = await diff(reviewed.toString('base64'), shot);
      if (r.ratio > LIMIT) { console.log('FAIL: capture has changed since review', w, id); fails++; continue; }
      approved.push([ref, reviewed]); continue;
    }
    if (!existsSync(ref)) { console.log('MISSING approved reference:', w, id); writeFileSync(current, Buffer.from(shot, 'base64')); fails++; continue; }
    const r = await diff(readFileSync(ref).toString('base64'), shot);
    if (r.ratio > LIMIT) { fails++; console.log(`FAIL ${w}-${id}: ${(r.ratio * 100).toFixed(2)}% of pixels differ ${r.size || ''}`); if (r.png) writeFileSync(`${OUT}${w}-${id}-diff.png`, Buffer.from(r.png, 'base64')); writeFileSync(`${OUT}${w}-${id}-now.png`, Buffer.from(shot, 'base64')); }
    else same++;
  }
  await p.close();
}
await b.close();
if (capture) {
  if (fails || seen.length !== WIDTHS.length * IDS.length) throw new Error('Incomplete visual capture');
  writeFileSync(manifest, JSON.stringify({ profile, count: seen.length }));
  // Relative local links. The original Linux images remain accessible for comparison.
  const pairs = seen.map(([w, id]) => `<section><h2>${w}px · ${id}</h2><div><figure><figcaption>Original Linux reference</figcaption><img loading="lazy" src="../../visual-baseline/chromium/${w}-${id}.png"></figure><figure><figcaption>Current capture</figcaption><img loading="lazy" src="${w}-${id}-now.png"></figure></div></section>`).join('');
  writeFileSync(join(OUT, 'review.html'), `<!doctype html><meta charset="utf-8"><title>Decision Gap visual review</title><style>body{background:#111827;color:#eee;font:16px system-ui;margin:24px}h2{margin-top:40px}section>div{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}img{width:100%;height:auto;border:1px solid #58677e}figcaption{padding:8px}p{max-width:75ch}</style><h1>Review all 54 visual captures</h1><p>Compare each current image against the original Linux reference. Small font and line-wrap differences are expected. Reject clipped or overlapping content, missing data, illegible marks, and broken layouts. Click an image to inspect it at full resolution.</p>${pairs}<script>document.querySelectorAll('img').forEach(i=>i.onclick=()=>window.open(i.src,'_blank'))</script>`);
  console.log('Review:', join(OUT, 'review.html'));
} else {
  if (approve && !fails && approved.length === WIDTHS.length * IDS.length) {
    for (const [ref, reviewed] of approved) writeFileSync(ref, reviewed);
    made = approved.length;
  }
  console.log(`browser ${NAME} (${profile}): ${same} match, ${fails} differ/missing, ${made} references written`);
}
process.exit(fails ? 1 : 0);
