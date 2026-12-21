# 03 · Final QA report

> **Historical pre-release report (21 December 2026); statements about pushing, deployment and device to-dos describe that date. Section 8 records the publication release.** Current status: published. Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

Date: 21 December 2026 · Build: release candidate 1.0.0-rc.1 (production build served by `npm run preview`) · Engine: Chromium 131 headless (Playwright 1.49.1) on Linux with software WebGL.

A passing test count is not proof of visual correctness. Every changed view below was also looked at by eye, and the visual references were approved only after that review.

## 1. Results of the final run

| Check | Command | Result |
|---|---|---|
| Type check + production build | `npm run build` | pass |
| Unit, number, wording, integrity tests | `npm test` (after `npm run qa`, so runtime numbers are included) | **78 / 78** |
| Browser QA (layout at 6 widths × 2 pages, console, hero, charts, warehouse, maritime, trust grid, Decision Room, storage, keyboard, reduced motion, axe WCAG A/AA, links, performance) | `npm run qa` | **55 / 55** |
| Exhaustive figure audit | `npm run qa:figures` | **621 / 621** |
| Stress (resize, 15 control groups clicked ×3, text zoom 200%, browser zoom 200%, GitHub Pages sub-path with 8 downloads) | `npm run qa:stress` | **13 / 13** |
| Scroll audit, motion on, down and up | `SHOTS=0 WIDTHS=320,390,768,1024,1280,1440,1920 npm run qa:scroll` | **0 issues at all 7 widths** |
| Visual comparison, 18 views × 3 widths | `npm run qa:visual` | **54 / 54 match** approved references |
| Clean checkout (`npm ci`, test, build from a fresh copy) | see §5 | pass |

Performance (Chromium, 10 Mbit/s profile): largest contentful paint 271 ms, layout shift 0.003, 253 KB JavaScript before the 3D hero chunk loads.

## 2. Root-cause report: defects found in this audit

| # | Defect | Root cause | Fix | Guard added |
|---|---|---|---|---|
| 1 | Results card (22.4% vs 64.2%) collapsed to a 46–90 px strip; its contents spilled over later sections | On scroll-in with motion allowed, the card received the class `play`. A leftover global rule from the old warehouse (`.play {width:44px;height:44px;border-radius:50%…}`) applied to it. All earlier QA ran with reduced motion, where the class is never added | Class renamed `rl-play`; 89 unused legacy rules for 37 classes removed | Motion-on scroll audit at 7 widths; visual reference of the card |
| 2 | Warehouse trucks overlapped (Akash's screenshot: on time, stop-counting rule, period 10) | Lane spacing 2.75 units, truck length about 2.7; drawn in creation order | Spacing 3.4; trucks drawn far to near | Visual reference of the warehouse |
| 3 | At 320 px a long evidence label in the summary overflowed | `white-space: nowrap` on the label | Wrapping allowed | Scroll audit at 320 |
| 4 | At 320 px the cost-of-asking arithmetic overflowed | Flex children without `min-width: 0` | Shrinking and wrapping allowed | Stress and scroll audits |
| 5 | At 320 px the hero's two mind labels overlapped | Absolute labels not clamped | Clamped and wrapped | Visual references |
| 6 | At 320 px framework names (Information, Interpretation, Judgement and accountability) were clipped | Number and name side by side in a half-width button | Number above name under 420 px; long words may break | Scroll audit (found in the final run) |
| 7 | At 320 px the two big percentages were 9 px wider than their cards; at 1024 px the break-even range was 13 px too wide | Fixed display sizes | Smaller size on narrow screens; smaller clamp | Scroll audit (found in the final run) |
| 8 | axe: the air-freight icon in the maritime ledger had a label on an element without a role | `aria-label` on a plain `<b>` | `role="img"` added | axe in `npm run qa` (found in the final run) |
| 9 | Wording that misstated results (benchmark gap, "6 trusted but wrong", value before vs after asking, break-even scope, shelf capacity, periods) | Ambiguous phrasing | Corrections G11–G16 | `tests/meaning.test.ts` |

Earlier defect fixed on 20 Dec and re-tested here: the word "undefined" in the hero after using toggles elsewhere (check passes).

Once during the final runs, one view (390-fig4) differed by 1.8% from a reference written seconds earlier; it matched on every later run. Treat a single small difference in that view as noise and re-run before investigating.

## 3. Figure-by-figure audit

See 04_RESEARCH_INTEGRITY_REPORT.md §3 for each figure, the number of states checked and the source file it is compared with (621 checks, all matching).

## 4. Before and after screenshots

`screenshots/audit-dec21/` next to the repository archive (not in the repository): seven pairs, 20 Dec build (before) and this build (after):

1. Results card at 1440 px with motion on (before: collapsed to 90 × 91 px)
2. Warehouse, on time, stop-counting rule, period 10 (before: overlapping trucks)
3. 30-second summary at 1440 px (before: led with score points)
4. Maritime section at 1440 px (before: the earlier 3D sea)
5. Trust illustration (before: "6 trusted but wrong")
6. Framework at 320 px
7. 30-second summary at 320 px

The 20 Dec motion-on scroll captures that show the collapse in context are in `screenshots/audit-dec21/before-scroll/`.

## 5. Clean-checkout and deployment checks

From a fresh clone of the final commit: `npm ci`, `npm test` (61 passed, 1 skipped: the runtime-number test waits for `npm run qa` output), `npm run build` all pass; `npm run data` reproduces the committed evidence file with no difference; the approved research files match their SHA-256 checksums. The stress test serves `dist/` under `/the-decision-gap/` (the GitHub Pages path) and loads every page, asset and download. The workflow file `.github/workflows/deploy.yml` was checked for syntax and steps but has **not run on GitHub** (nothing was pushed).

## 6. Manual testing record

Done here, by eye, on screenshots: every changed view at 1440, 768 and 390 px (visual-reference review); the results card, warehouse, maritime plans (none, N1, S1, S2, accept/refuse branches, hover, keyboard focus, details), trust illustration, framework and summary at 320 px; contact sheets of the full page at 1440 and 390 px, scrolling down.

**To do on Akash's devices before publishing (outstanding):**

| Device | What to check |
|---|---|
| Mac, Safari (current) | Hero starts and responds to pointer; Pause motion; warehouse play and slider; maritime plans and branches; Decision Room full path; downloads open; no layout gaps when scrolling up and down |
| iPhone, Safari | Same, plus portrait and landscape, pinch zoom, the poster when Low Power Mode is on, tap targets |
| Mac with hardware graphics | Hero frame rate feels smooth; fans and battery reasonable; the scene pauses when scrolled away |
| VoiceOver (Mac or iPhone) | Section headings in order; chart tables reachable; Decision Room steps announced; maritime ledger readable |
| Safari Reader / print | Optional |

Automated WebKit (Safari's engine) could not run here because the browser download was blocked. On the Mac: `npx playwright install webkit`, then `BROWSER=webkit npm run qa`, `qa:figures`, `qa:stress`, `qa:scroll`.

## 7. Limitations of this QA

- One engine (Chromium) and software WebGL; no real GPU, no Safari, no iPhone, no Android, no screen reader.
- External links (53) are listed, not opened.
- The hero was retained as approved; its visual polish was not advanced in this audit.
- Visual references are approved for Chromium on Linux only.

## 8. Publication release 1.0.0 (22 December 2026)

Targeted maintenance after an independent audit. Run on macOS with headless Chromium against the local production build.

| Check | Result |
|---|---|
| Unit, number, wording and integrity tests (with runtime figures) | 78 / 78 |
| Figure audit | 621 / 621 |
| Browser QA | 56 / 56 |
| axe on both pages at 320, 390, 768 and 1440 px (reduced motion) | 0 violations |
| Keyboard: the two regions that scroll sideways at 320 and 390 px (benchmark table, command block) | reached by Tab, visible focus, scroll with arrow keys |
| Approved research files (SHA-256) | unchanged |

Not run: the 54-view visual comparison, scroll and stress audits, real devices, Safari, Firefox or a screen reader. The extended summary changes the `brief` view, so the committed Linux visual references for it are now out of date.
