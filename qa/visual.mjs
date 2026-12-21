// Visual regression against manually approved reference screenshots.
// Each figure is captured in a fixed state (reduced motion, poster hero, fonts loaded) at three widths and
// compared pixel by pixel with qa/visual-baseline/<browser>/<width>-<id>.png.
//   Approve new references after looking at them:  UPDATE=1 node qa/visual.mjs
//   Compare:                                       node qa/visual.mjs
// A capture that differs from its reference in more than 0.5% of pixels fails; a diff image is saved in qa/out/visual/.
// References are browser- and font-renderer-specific: approve a separate set on each machine/browser you test with.
import { launch, NAME } from './browser.mjs';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:4173/';
const REF = new URL(`./visual-baseline/${NAME}/`, import.meta.url).pathname, OUT = new URL('./out/visual/', import.meta.url).pathname;
mkdirSync(REF, { recursive: true }); mkdirSync(OUT, { recursive: true });
const IDS = ['brief', 'wh', 'resultsLead', 'fig1', 'fig2', 'lostLate', 'fig3', 'seaApp', 'ccValue', 'fig4', 'ccTrust', 'fig5', 'ccBreak', 'fig6', 'roomApp', 'fw', 'net', 'evidence'];
const WIDTHS = [1440, 768, 390], LIMIT = 0.005;
const b = await launch();
const cmp = await b.newPage();
let fails = 0, made = 0, same = 0;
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
    const ref = `${REF}${w}-${id}.png`;
    if (process.env.UPDATE || !existsSync(ref)) { writeFileSync(ref, Buffer.from(shot, 'base64')); made++; continue; }
    const r = await diff(readFileSync(ref).toString('base64'), shot);
    if (r.ratio > LIMIT) { fails++; console.log(`FAIL ${w}-${id}: ${(r.ratio * 100).toFixed(2)}% of pixels differ ${r.size || ''}`); if (r.png) writeFileSync(`${OUT}${w}-${id}-diff.png`, Buffer.from(r.png, 'base64')); writeFileSync(`${OUT}${w}-${id}-now.png`, Buffer.from(shot, 'base64')); }
    else same++;
  }
  await p.close();
}
await b.close();
console.log(`browser ${NAME}: ${same} match, ${fails} differ, ${made} references written`);
process.exit(fails ? 1 : 0);
