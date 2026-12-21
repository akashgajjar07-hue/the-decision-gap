# Browser QA

All scripts drive a local preview, so build and start it first:

```bash
npm run build
npm run preview            # serves dist/ at http://localhost:4173
```

Then, in a second terminal (once: `npx playwright install chromium webkit`):

| Command | What it does |
|---|---|
| `npm run qa` | 56 checks on Chromium / 52 on WebKit: layout at 320, 390, 768, 1024, 1440 and 1920 px on both pages, console errors, the WebGL hero and its controls, chart values and interactions, Decision Room flow, keyboard (tab stops, focus ring, no trap), reduced motion, axe WCAG A/AA, internal links and downloads; on Chromium also performance on a 10 Mbit/s profile and print to PDF. Writes `qa/out/qa-report-<browser>.json` and `qa/out/runtime-checks.json` (run `npm test` afterwards to compare those numbers with the evidence). |
| `QA_KEYBOARD_ONLY=1 npm run qa` | Runs only the two keyboard traversal/focus checks; emits a detailed per-element diagnostic if focus paint fails. |
| `npm run qa:figures` | Exhaustive figure audit, 621 checks: every warehouse state, lost-versus-late stage, carrier value, reliability state, break-even setting, Decision Room branch, project card and maritime plan. Run `npm test` first (it writes the expected warehouse values). |
| `npm run qa:stress` | Resizing, repeated clicks, text zoom 200%, browser zoom 200%, and the site served under a GitHub Pages sub-path. |
| `npm run qa:scroll` | Scrolls the whole page down and up with motion on, at several widths, and flags anything collapsed, overlapping or overflowing. `SHOTS=0` skips screenshots; `WIDTHS=1440,390` chooses widths. |
| `npm run qa:visual` | Compares 18 views at 1440, 768 and 390 px with the approved references in `qa/visual-baseline/<browser>/` (0.5% pixel threshold; diffs in `qa/out/visual/`). |
| `npm run qa:visual:capture` | Generates all 54 current screenshots and a side-by-side HTML review in `qa/out/visual/review.html`. |
| `npm run qa:visual:approve` | Approves exactly the reviewed captures after verifying the current rendering still matches. |
| `node qa/sections.mjs` | One screenshot per section at 1440 and 390 px, for review by eye. |
| `node qa/hero-shots.mjs` | The live Two Minds hero at several sizes, with interaction checks. |
| `node qa/poster.mjs` | Renders the still images used before or instead of WebGL (instructions in the file header). |

Choose the engine with `BROWSER=chromium` (default) or `BROWSER=webkit` (for `qa`, `qa:figures`, `qa:stress`, `qa:scroll` and `qa:visual`). Playwright 1.49.1 is pinned. Where its browser download is blocked, any Chromium 131 works: set `CHROME=/path/to/chrome`. To test a published copy, set `BASE=https://…/`.

Visual references are specific to the machine and engine: the committed Chromium set was approved on Linux. On a Mac, use the installed Chrome (headed; native GPU), capture, review all 54 images, and only then approve the local references. The browser-version-specific local baseline is ignored by Git and cannot overwrite the original Linux reference. Missing references fail comparison rather than being silently generated.

WebGL in headless browsers uses software rendering, so these scripts prove the scene works, not how fast it runs on a real graphics card.

Not covered here: real Safari on a Mac or iPhone, an Android phone, frame rate on a real GPU, screen readers (VoiceOver, NVDA), and whether external links are live.
