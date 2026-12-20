// Renders the stills used when WebGL is unavailable (and with ?poster, Save-Data, or while reduced motion waits for the
// scene): public/hero-poster.jpg (desktop, 1600×1000) and public/hero-poster-mobile.jpg (phones, 780×858, the 10:11
// stage at 2×). Each is the real Two Minds scene, fully assembled, with the words hidden (they stay live HTML).
// It also prints where the labels sit on each still, for the POSTER table in src/main.ts (hero region).
// Usage, with a preview server running: CHROME=<path> BASE=http://localhost:4173/ node qa/poster.mjs
// then save as JPEG:
//   python3 -c "from PIL import Image; [Image.open(f'/tmp/{n}.png').convert('RGB').save(f'public/{n}.jpg', quality=84, optimize=True, progressive=True) for n in ('hero-poster','hero-poster-mobile')]"
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:4173/';
const out = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, vp, dpr] of [['hero-poster', { width: 1600, height: 1000 }, 1], ['hero-poster-mobile', { width: 390, height: 844 }, 2]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: dpr, reducedMotion: 'reduce' });
  await p.goto(BASE + 'index.html?tier=high#clean', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.__dg?.ready, null, { timeout: 90000 });
  await p.evaluate(() => { document.body.classList.add('clean'); window.__dg.at(5200, 14.2); });
  await p.waitForTimeout(800);
  const box = await p.$('#box');
  await box.screenshot({ path: `${out}/${name}.png` });
  const t = await p.evaluate(() => window.__dg.tags());
  const k = dpr; const r = a => a && a.map(v => Math.round(v * k));
  console.log(name, JSON.stringify({ w: Math.round(t.W * k), h: Math.round(t.H * k), gap: r(t.gap), node: [Math.round(t.gap[0] * k), Math.round((t.gap[1] + t.lead + 30) * k)], human: r(t.human), machine: r(t.machine), b: r(t.b) }));
  await p.close();
}
await b.close();
