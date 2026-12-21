// Shared browser choice for every QA script.
//   BROWSER=chromium (default) or BROWSER=webkit (Safari's engine; run `npx playwright install webkit` once).
//   CHROME=<path> points Chromium at a local build when Playwright's own download is not available.
import { chromium, webkit } from 'playwright';
export const NAME = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
export function launch(opts = {}) {
  if (NAME === 'webkit') return webkit.launch({ headless: opts.headless ?? true });
  return chromium.launch({ executablePath: process.env.CHROME || undefined, ...opts });
}
