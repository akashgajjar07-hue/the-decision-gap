// Shared browser choice for every QA script.
// Linux: pinned Playwright Chromium (or CHROME=/path/to/chrome). macOS: installed Chrome,
// headed, with the native graphics stack rather than Linux-specific SwiftShader flags.
// WebKit always uses the pinned Playwright engine; real Safari still needs a device check.
import { chromium, webkit } from 'playwright';
export const NAME = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
export function launch(opts = {}) {
  if (NAME === 'webkit') return webkit.launch({ ...opts, headless: opts.headless ?? true });
  if (process.platform === 'darwin') {
    const { args = [], executablePath, ...other } = opts;
    const nativeArgs = args.filter(arg => !/^--(?:use-gl|use-angle|enable-unsafe-swiftshader|ignore-gpu-blocklist|no-sandbox)(?:=|$)/.test(arg));
    return chromium.launch({
      ...other, args: nativeArgs, headless: false,
      ...(process.env.CHROME || executablePath ? { executablePath: process.env.CHROME || executablePath } : { channel: 'chrome' }),
    });
  }
  return chromium.launch({ executablePath: process.env.CHROME || undefined, ...opts });
}
