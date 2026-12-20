# 06 · Implementation and QA handover

Project 08 — The Decision Gap. Owner: Akash Gajjar. Built Dec 20, 2026 as a private preview. Nothing has been published or pushed, and none of the seven earlier projects or the personal site was changed.

## 1. What was built

| Part | Where | Notes |
|---|---|---|
| Story page | `index.html` | Hero, 30-second findings, 01 The order that never came, 02 One phone call, 03 Six questions (framework and Known / Assumed / Unknown), 04 Seven investigations, 05 Decision Room, 06 Human and machine, 07 Evidence |
| Evidence Room | `evidence.html` | Daylight page: methods, benchmark table, 38-claim register with filters, 24 corrections (7 from the final review), 50 searchable sources, glossary, downloads, credits |
| 3D hero | `src/hero/hero3d.js` | The creative work's hero with the ATLAS character plates loaded by default (`public/plates/`; `?coded` shows the old coded figures). Site edits are marked `site:` in the file. A still poster shows first and whenever WebGL is off, Save-Data is on or `?poster` is in the address |
| Charts | `src/lib/charts.ts` | Six hand-built SVG chart types with tooltips, keyboard focus and a table view under each |
| Data | `scripts/build_data.py` → `src/data/evidence.json`, `public/downloads/` | Every number comes from the approved files in `data/source/`; hashes in `data/SOURCE_SHA256.txt` |
| Excel toolkit | `public/downloads/the-decision-gap-toolkit.xlsx` | Eight sheets, formulas live; 23 key cells match Python after LibreOffice recalculation |
| Documents | `docs/` | Data manifest, asset licences, glossary, learning guide, interview prep (3-minute script and Q&A), recruiter one-pager, LinkedIn text, this handover |

Stack: Vite 6.0.7, TypeScript 5.7.3, three.js 0.170.0, self-hosted Inter and Space Grotesk. No framework, no chart library, no tracking, no cookies. The Decision Room stores nothing.

## 2. How to run it

```bash
npm ci
npm run data       # rebuild evidence.json and the CSV downloads from data/source/ and data/claim_corrections.csv
python3 scripts/build_workbook.py && python3 scripts/check_workbook.py --write   # Excel toolkit, checked with LibreOffice
npm test           # 49 number and meaning checks
npm run build      # type check, then build to dist/
npm run preview    # http://localhost:4173
npm run qa         # 55 browser checks (see qa/README.md)
```

## 3. Decisions made during the build

- **One source of truth for numbers.** Typed numbers on the page carry a `data-check` id. `tests/numbers.test.ts` fails if any of them drifts from the approved register.
- **A data bug was found and fixed.** The Experiment 2 Decision Room catalogue rounded true reliability to one decimal, so 0.75 became 0.8 and 108 rows shared a key. The catalogue is rebuilt from the Round 4 rows with two decimals. Logged in the Evidence Room corrections.
- **The teaching model is labelled.** The warehouse animation uses a simplified model (demand 60 a period, target 220, two-period lead time) and says so. Experiment numbers sit beside it, never inside it.
- **Hidden Cushion stays deferred.** Its data could not be obtained and checked, so it appears only as "Blocked" in the claim register.
- **Human research is kept apart.** Chapter 06 quotes published studies of real people with their own evidence labels, and states that neither experiment involved a human participant.
- **AI assistance is disclosed** in the footer and the Evidence Room credits: Akash directed the work and approved each stage; AI tools did much of the research, code, writing and testing under his direction.

## 4. QA results (headless Chromium 131, Dec 20)

After final closure: 55 of 55 browser checks pass (including both character plates loading), and 49 of 49 number and meaning checks pass.

| Area | Result |
|---|---|
| Layout | No sideways scrolling on either page at 320, 390, 768, 1024, 1440 or 1920 px |
| Console | No errors on either page at any width, or in the 3D hero |
| 3D hero | WebGL starts and replaces the poster; Pause motion stops it; a table decision point switches the lens; the open-order panel opens with focus inside, "It is lost" gives the 200-unit top-up, Escape closes it and returns focus |
| Charts and interactions | Chart labels match the data; cost-setting toggle, warehouse (late plus write-off shows the duplicate 300), ship-line ledger (N1 AED 5,080, 95% interval 5,015 to 5,144), heatmap with a call cost (−AED 3,940), Decision Room end to end, project network |
| Keyboard | 128 distinct tab stops, no trap, a visible focus ring on every stop |
| Reduced motion | No looping animation; the hero opens still on day 9 |
| Accessibility | axe-core 4.10.2: no WCAG A or AA violations on either page |
| Links and downloads | Every internal link, anchor and download resolves. All seven project repositories exist and their current HEAD equals the pinned commit (checked with `git ls-remote`). The live GitHub Pages sites and the research DOIs could not be reached from this environment, so they are unverified |
| Performance | Largest paint 212 ms and layout shift 0.002 on a 10 Mbit/s profile; 212 KB of JavaScript before the 3D chunk, which loads after first paint (160 KB compressed) |
| Print | The Evidence Room prints to PDF |

Every section was also reviewed by eye at 1440 and 390 px, and the hero at 1440×900, 1280×720, 1024×768 and 390×844. Fixes from that review: words overlapping the scene on phones, warehouse labels crossing each other, project names missing from the network, framework panel focus ring, and the corrections and sources tables now read as cards on phones.

## 5. Not tested, and known limits

- **Safari, WebKit and real iPhones** could not be run here. Test on Akash's Mac in Safari and on a phone before publishing.
- **Real graphics cards.** All WebGL ran in software, so frame rate is unmeasured. The hero caps pixel ratio at 1.75, drops the mirror floor on narrow screens and stops rendering off screen.
- **Screen readers** were not tested. The structure, labels, live regions and table views are in place, but a VoiceOver pass on the Mac is still needed.
- **External links** were not fetched from this environment.
- **Character plates:** ATLAS returned 1254 px images, so the robot is upscaled about 1.5× and the analyst about 1.18× to the 2048 px plate. This is not visible at hero size; a native 2048 px regeneration would be sharper on very large screens.
- **Framing:** on phones (4:5 scene) both characters are in frame, with the edges of their shoulders cut. On wide desktop screens the robot's far shoulder touches the right edge.

## 6. Final review changes (Akash and Atlas, Dec 20)

Applied as one pass on the same build. Values did not change; wording, one boundary and the structure did.

| Item | What changed |
|---|---|
| A1 Cut-off knowledge | Every "no new data" or "only a different reading" line is gone. The site now says the cut-off works because it matches what is known about the supplier |
| A2 Threshold | "More than one period overdue" everywhere: labels, text, Decision Room (its order is now two periods overdue), the workbook (threshold 1) and the warehouse simulation, which used to write off at one period overdue. Tests now check the boundary: one period overdue is still counted, two is written off |
| A3 Score | 1 is an idealised reference (all demand sold, no holding cost), not necessarily reachable; losses floored at 0; unfloored scores in tables, tooltips and the severe-delay note (−0.054 without the floor) |
| A4 Weighted rule | +0.004 is the average over the eight robustness scenarios; severe delay alone is about +0.039 (descriptive, from `exp1_robustness_summary.csv`) |
| A5 Value of information | Qualified wherever it appears: it holds only with a correct model, good use of the answer, the option to ignore it and no hidden costs |
| A6 Same weight | Replaced with a statement about the demonstrated ordering rule |
| A7 Paths and variants | 1,000 demand paths = 40 demand-pattern variants × 25 draws; wording fixed in the site, register and documents |
| A8 Recommendations | Every recommendation to write off names the supplier's record and who owns the call |
| B Copy | Each chapter now opens with its business question and ends with a takeaway. Chart notes show the meaning and the limits first; the rest sits behind "More about this chart" |
| Brief fixes | Hero line, "Enter the Decision Room" and "Explore the research", "Intelligence is not judgement.", a labelled Replay, a closing scene with "Sometimes they require a better question", chapter order Experiments → Decision Room → Framework → Seven projects → Human and machine |
| C Framing | Both figures now sit inside the frame on desktop and phone; the phone scene is shorter, with less empty floor |

The corrected claim register, approved numbers and correction log are built from the research originals plus `data/claim_corrections.csv`, so every change is listed with its reason and the originals stay untouched.

## 7. Final closure (Dec 20 evening)

- The ATLAS character plates are the default hero art (`public/plates/`, 2048 × 2048, SHA-256 matching the creative handoff). Framing, breathing motion, the amber ring fix and the hidden lens panel behind the open order follow `creative/handoff/hero-plates/INTEGRATE.md`.
- New posters were rendered from this site's own hero with both plates loaded: `hero-poster.jpg` for desktop and `hero-poster-mobile.jpg` (4:5) for phones. The closing scene uses the same still.
- Credits now name the artwork's origin: original AI-generated art, OpenAI ChatGPT Image Generation, 20 December 2026; both characters are fictional.
- Research files, claim register, Excel toolkit, source code and evidence documents are unchanged by this pass.

## 8. Before publishing (needs Akash)

1. Look through the preview and approve it, or send changes.
2. Create a new repository under his own GitHub account and push from his Mac. Every commit in the local history credits AI assistance.
3. Turn on GitHub Pages (GitHub Actions source), then check the live site in Safari and on a phone.
4. Add the live link to the personal site and LinkedIn only when he chooses to.
