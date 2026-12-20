# Browser QA

All scripts drive a local preview, so build and start it first:

```bash
npm run build
npm run preview            # serves dist/ at http://localhost:4173
```

Then, in a second terminal:

| Command | What it does |
|---|---|
| `npm run qa` | The full check (52 checks): layout at 320, 390, 768, 1024, 1440 and 1920 px on both pages, console errors, the WebGL hero and its controls, chart values and interactions, Decision Room flow, keyboard (tab stops, focus ring, no trap), reduced motion, axe WCAG A/AA, internal links and downloads, performance on a 10 Mbit/s profile, print to PDF. Writes `qa/out/qa-report.json` and screenshots. |
| `node qa/sections.mjs` | One screenshot per section at 1440 and 390 px, for reviewing by eye. Use these rather than the full-page screenshots, which Chromium repeats past about 16,000 px. |
| `node qa/hero-shots.mjs` | The live 3D hero, with the character plates loaded, at 1440×900, 1280×720, 1024×768, 768×1024 and 390×844. |
| `node qa/poster.mjs` | Renders the hero stills used before WebGL starts, for desktop and phones, once both character plates have loaded. The file header has the command that saves them as `public/hero-poster.jpg` and `public/hero-poster-mobile.jpg`. |

Playwright 1.49 is pinned. On a normal machine `npx playwright install chromium` provides the browser. Where that download is blocked, any Chromium 131 works: set `CHROME=/path/to/chrome` before the command.

WebGL in headless Chromium uses software rendering (SwiftShader), so these scripts prove the scene works, not how fast it runs on a real graphics card.

Not covered here: Safari or WebKit, a real iPhone or Android phone, frame rate on a real GPU, screen readers, and whether external links are live.
