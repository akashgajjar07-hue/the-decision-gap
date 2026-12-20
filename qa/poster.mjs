// Renders the stills shown before WebGL starts (and when it can't): hero-poster.jpg (desktop) and
// hero-poster-mobile.jpg (phones, 4:5). Waits for both ATLAS character plates to load.
// Usage, with `npm run preview` running: CHROME=<path> node qa/poster.mjs
// then save as JPEG:
//   python3 -c "from PIL import Image; [Image.open(f'/tmp/{n}.png').convert('RGB').save(f'public/{n}.jpg', quality=82, optimize=True, progressive=True) for n in ('hero-poster','hero-poster-mobile')]"
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = process.env.OUT || '/tmp';
for (const [name, vp, dpr] of [['hero-poster', { width: 1600, height: 1000 }, 1], ['hero-poster-mobile', { width: 390, height: 844 }, 2]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: dpr, reducedMotion: 'reduce' });
  await p.goto('http://localhost:4173/index.html#clean', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => (window).__dg?.ready && (window).__dg.plates?.analyst && (window).__dg.plates?.robot, null, { timeout: 90000 });
  await p.evaluate(() => document.body.classList.add('clean'));
  await p.waitForTimeout(5000);
  await (await p.$('#box')).screenshot({ path: `${out}/${name}.png` });
  await p.close();
}
await b.close();
