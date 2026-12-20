# Project 08 — The Decision Gap

**What would change the answer?**

Project 08 of *The Intelligent Chain*, an independent supply chain portfolio by Akash Gajjar.
Two new simulated experiments, seven earlier investigations and a practical six-question checklist ask one question:
before buying a smarter model, which part of a supply chain decision is actually failing — the facts, how they are read, the method, or the goal?

> Status: private preview. Not yet published.

## The two experiments in one paragraph each

**The Order That Never Came.** A standard order-up-to formula counts every open purchase order as stock on its way. When an order is lost, the formula keeps waiting and the shelf runs empty. In 3,000 simulated problems with unreliable delivery, writing an order off once it was more than one period overdue raised the benchmark score from 0.192 to 0.466 (+0.274, 95% interval 0.267 to 0.281) and demand met from 22% to 64%. In a separate set of 1,200 problems where late orders do arrive (3 to 8 periods overdue), the same rule lowered the score by 0.185 where profit equalled holding cost and raised it by 0.097 where profit was 19 times holding cost. Overdue is not the same as lost: the cut-off only works when it matches how the supplier behaves.

**One Phone Call.** Using the planning engine from Project 04 (a fictional importer during a Hormuz disruption), one true answer from ship line N1 lowered modelled expected cost by AED 5,080 (5,015 to 5,144) in Case B at a 30% refusal rate, before the cost of asking. Believing a 60%-reliable answer as if it were 90% reliable cost AED 2,940 instead. The reliability at which a believed answer stops paying ranged from 51% to 96% across 18 tested settings: there is no universal threshold.

All numbers are simulated. Evidence labels (published, reproduced, confirmatory synthetic, exploratory, illustrative, blocked) are shown beside every figure on the site.

## What is in this repository

| Path | What |
|---|---|
| `index.html`, `evidence.html` | The story page and the daylight Evidence Room |
| `src/` | TypeScript: charts (`lib/charts.ts`), chapters (`sections/`), content (`data/content.ts`), 3D hero (`hero/hero3d.js`, lazy-loaded) |
| `data/source/` | The approved evidence CSVs, copied unchanged from the research package (checksums in `data/SOURCE_SHA256.txt`) |
| `scripts/build_data.py` | Builds `src/data/evidence.json` and the downloadable CSVs from `data/source/`. No figure on the site is typed by hand without a test |
| `scripts/build_workbook.py`, `scripts/check_workbook.py` | Builds the Excel toolkit and checks every formula against Python after a LibreOffice recalculation |
| `tests/` | Vitest: every number in the page text is checked against the evidence file; catalog integrity; teaching-model invariants |
| `qa/` | Playwright browser QA: screenshots at six widths, keyboard, reduced motion, console, links, downloads, contrast |
| `docs/` | Data manifest, asset licence log, learning guide, recruiter summary, interview script and Q&A, LinkedIn text, implementation and QA handover |
| `public/downloads/` | Toolkit, registers, scenario catalogs, source ledger, full evidence package |

## Build, run and test

Requirements: Node 22, Python 3.11+ with `openpyxl`; LibreOffice only for the workbook check.

```bash
npm ci                     # pinned dependencies (package-lock.json)
npm run data               # rebuild src/data/evidence.json and the corrected registers from data/source/ + data/claim_corrections.csv
npm test                   # number and meaning checks (vitest)
npm run build              # type-check and build to dist/
npm run preview            # serve dist/ on http://localhost:4173
python3 -I scripts/build_workbook.py && python3 -I scripts/check_workbook.py --write
npm run qa                 # browser QA (needs a Chromium; see qa/README.md)
```

The build uses relative paths, so `dist/` works under any GitHub Pages path.

## Stack and why

- **Vite + TypeScript, no framework.** The page is mostly static text with a handful of interactive islands; a framework would add weight without benefit.
- **Hand-built SVG charts.** Six charts with direct labels, true units, intervals, a hover/focus tooltip on every mark and a table view. Palette validated for colour-vision deficiency.
- **three.js r170, lazy-loaded, for the hero only.** A poster image shows first and stays for browsers without WebGL, with Save-Data, or with `?poster`. Reduced motion opens a still scene.
- **Self-hosted fonts** (Space Grotesk, Inter; SIL OFL) via Fontsource: no third-party requests.

## Evidence and reproducibility

The research evidence (protocol, restored Round 4 source, validation scripts, checksums, rerun logs, literature ledger) is in `public/downloads/evidence_package.tar.gz`; see `RUN.md` inside it. The two experiments' outputs reran byte-for-byte identical, a separate C program matched 147,600 results, and an independent re-analysis agreed with all seven pre-stated hypotheses.

The seven earlier projects are linked at pinned commits and were not modified.

## Credits

Akash Gajjar directed the project, chose its questions and approved each stage. AI tools (ChatGPT and Claude) carried out much of the research, simulation code, re-analysis, writing, website code and testing under his direction. Scenes, the Two Minds hero and charts are original and made in code. The earlier AI-generated hero characters (OpenAI ChatGPT Image Generation, 20 December 2026) are retired and kept in `assets_archive/` only.

Licence: MIT for the site code. Third-party licences in `docs/ASSET_LICENCES.md`.
