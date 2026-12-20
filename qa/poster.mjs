// Renders the still poster used before WebGL starts (and when it can't).
// Usage, with `npm run preview` running: CHROME=<path> node qa/poster.mjs
// then: python3 -c "from PIL import Image; Image.open('/tmp/poster.png').convert('RGB').resize((1600,1000)).save('public/hero-poster.jpg', quality=82, optimize=True, progressive=True)"
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
await p.goto('http://localhost:4173/index.html#clean', { waitUntil: 'networkidle' });
await p.waitForFunction(() => (window).__dg && (window).__dg.ready, null, { timeout: 60000 });
await p.evaluate(() => document.body.classList.add('clean'));
await p.waitForTimeout(6000);
await (await p.$('#box')).screenshot({ path: process.env.OUT || '/tmp/poster.png' });
await b.close();
