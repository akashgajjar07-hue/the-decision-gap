// Hero screenshots with real WebGL (SwiftShader in headless Chromium). Usage: CHROME=<path> node qa/hero-shots.mjs
import { chromium } from 'playwright';
const out = process.env.OUT || 'qa/out';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
for (const [w, h] of [[1440, 900], [1280, 720], [1024, 768], [768, 1024], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => errs.push(`${w}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errs.push(`${w}: ${m.text()}`); });
  await p.goto('http://localhost:4173/index.html', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => (window).__dg?.ready && (window).__dg.plates?.analyst && (window).__dg.plates?.robot, null, { timeout: 90000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: `${out}/hero-${w}x${h}.png`, fullPage: w < 800 });
  await p.close();
}
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();
