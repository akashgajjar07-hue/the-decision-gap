# 04 · Research integrity report

> **Written before publication (21 December 2026).** Current status: published. Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

Date: 21 December 2026 · Release candidate 1.0.0-rc.1

This report says where every number on the website comes from, how it was checked, what was corrected after Akash approved the research, and what the website must not be read as claiming.

## 1. What was and was not done

- **Done:** synthetic experiments in Python (Experiment 1: inventory ordering with unreliable delivery, 1,000 demand paths built from 40 demand-pattern variants, 50 periods per problem; Experiment 2: a ship-line decision model with five containers and 100 futures); a re-analysis of the published InventoryBench benchmark files; an outside check on 96 real store series from Project 02.
- **Not done:** no human participants; **no AI system was run or tested** (the Gemini 3 Flash figure is the benchmark authors' stored result, re-scored); no real company data; no live operations. Experiment 3 was **blocked** (its Zenodo files could not be obtained) and is shown as blocked.
- Visitor interactions on the website (Decision Room choices, sliders, the "cost of asking" box) are **not evidence** and are never stored.

## 2. Single source of truth

```
data/source/*.csv   (approved by Akash, 20 Dec 2026; SHA-256 in data/SOURCE_SHA256.txt; never edited)
  + data/claim_corrections.csv     wording corrections, values unchanged (10 rows)
  + data/source_updates.csv        source-ledger citation/access updates (6 rows: D3, D4)
  + data/correction_additions.csv  correction-log entries G10–G16
        │  scripts/build_data.py (Python standard library only)
        ▼
src/data/evidence.json  →  every page, chart and the Evidence Room (38 claims, 50 sources, 31 corrections)
public/downloads/       →  CSV copies, the Excel toolkit, the full evidence package
```

`tests/integrity.test.ts` fails if any approved file changes. During this audit two source files were briefly edited by mistake (line endings); both were restored byte-for-byte and the edits moved into the overlay files above. The checksums pass.

## 3. How each number is checked

| Layer | Mechanism | Count |
|---|---|---|
| Numbers typed into the HTML | `data-check="<claim id>"` spans compared with evidence.json by `tests/numbers.test.ts` | 7 static figures in index.html |
| Numbers the browser computes | captured by `qa/run-qa.mjs` into `qa/out/runtime-checks.json`, compared by the same test | 16 runtime figures |
| Every interactive state | `qa/figures.mjs` compares each rendered state with the research files or with the teaching model's independent re-implementation | 621 checks |
| Wording that would misstate a claim | `tests/meaning.test.ts` bans known misreadings across pages, sections and docs | 16 tests |

### Figure-by-figure audit (21 Dec 2026, Chromium, production build)

| Figure | States checked | Source it is compared with | Result |
|---|---|---|---|
| Warehouse (teaching model) | 66 combinations: 3 deliveries (on time, late, lost) × 2 rules (keep counting, stop counting) × 11 periods; 396 checks of the scene, ledger, live text and period summary, incl. Akash’s screenshot state (on time, stop-counting rule, period 10) | `src/sections/warehouse-model.ts` re-implemented independently in `tests/figures-expected.test.ts` → `qa/out/expected-warehouse.json` | 396/396 |
| Lost-versus-late counterexample | 6 stages | `exp1_robustness_summary.csv` (E1-12, E1-14) | 6/6 |
| Carrier information value | 42 combinations (2 cases × 7 refusal rates × 3 ship lines) | `exp2_rows.csv` | 42/42 |
| Reliability grid | all 756 believed × true × setting states, plus 23 rendered-label checks | `exp2_rows.csv` | 23/23 (covering 756 cells) |
| Break-even | 18 settings + 2 range labels | `exp2_break_even.csv`; also reproduced by linear interpolation of the believed-100% row (the method the research used) | 20/20 |
| Decision Room | 115 branches across the three dilemmas | `decision_room_catalog_exp1.csv` and the catalog in the evidence package | 115/115 |
| Project cards | 7 cards, 14 checks (title, problem and limits text; live-site and GitHub links open in a new tab) | `src/data/content.ts` project register → `qa/out/expected-projects.json` | 14/14 |
| Maritime observatory | 4 plans (none, ask N1, S1, S2) | `exp2_rows.csv` E2-01, E2-02 | 4/4 |
| Console | errors during the whole audit | – | 0 |

Total **621 of 621** match. No figure interpolates where the research did not; the break-even values are the research's own interpolated values, not new ones.

### Arithmetic spot checks

- 64.2 − 22.4 = **41.8 percentage points**; 64.2 / 22.4 = 2.87 ("nearly tripled").
- Score 0.192 → 0.466, gain **+0.274** (95% interval 0.267 to 0.281).
- Case B, 30% refusal: expected cost without asking AED 84,985; value of a true answer from N1 AED 5,080; expected cost with a true answer 84,985 − 5,080 = **AED 79,905**.
- Over-trust: believing 90% when 60% → **−AED 2,940** (extra expected cost).
- Break-even across 18 settings: **51% to 96%**.
- Benchmark: formula 0.4447 (authors), Gemini 3 Flash hybrid 0.5380 (authors' stored orders), same formula inside the authors' submission script 0.5208 → most of the published gap is how lost orders are counted (our re-analysis).

## 4. Corrections after approval (all shown in the Evidence Room correction log)

| Id | What changed | Why |
|---|---|---|
| G10 | Kesavan, Kushwaha & Steele confirmed as Management Science 72(1):119–127, Jan 2026; access level recorded | Audit request; RePEc/IDEAS record |
| G11 | Benchmark gap described with the authors' own scores; our part labelled re-analysis | Ambiguous "accounting choice alone" claim |
| G12 | "6 trusted but wrong" → "6 fewer right than expected" in an illustrative 20-answer representation | The dots never identified wrong answers |
| G13 | "Model value / Result" → value before vs net after the cost of asking | Gross and net were mixed |
| G14 | Break-even scoped to an answer acted on as certain, per ship line and setting | A believed-90% example sat beside a believed-100% threshold |
| G15 | Shelf "capacity" label removed; teaching model's 11 periods vs the experiment's 50 stated | The model has no capacity limit; periods not comparable |
| G16 | 30-second summary leads with 22.4% → 64.2% demand served | Audit request; plainer than score points |

Earlier corrections (Atlas review, 20 Dec) are rows A1–A8, B–E and G1–G9 in the same log.

## 5. Evidence classes used on the site

| Label | Meaning |
|---|---|
| Confirmatory synthetic | Pre-specified hypothesis tested in a simulation |
| Exploratory | Analysis chosen after seeing data; not a confirmed result |
| Published | A result reported by other authors; we quote it |
| Re-analysis | Our own scoring of published files |
| Illustration | Drawn to explain an idea (the 20-answer dots, the warehouse teaching model, the map positions); not a result |
| Blocked | Planned but could not run (Experiment 3) |

## 6. External sources: access level

| Source | Access | Use on site |
|---|---|---|
| Kesavan & Kushwaha 2020, Management Science 66(11) | Abstract only | Merchant overrides of the tool's output reduced profitability 5.77% (helped growth-stage, hurt mature and decline-stage products) |
| Kesavan, Kushwaha & Steele 2026, Management Science 72(1), DOI 10.1287/mnsc.2024.06321 | **Abstract and bibliographic record only** (RePEc/IDEAS read 21 Dec 2026; publisher page and Crossref refused automated access) | Adjusting forecast inputs raised profitability +4.92% vs fully automated at a spare-parts retail chain; varies by margin, lifecycle, supplier size |
| InventoryBench (Peng et al.) | Full repository at commit 62b1f11 | Re-analysis |
| Other ledger sources | As recorded in `source_ledger.csv` (download) | – |

## 7. Known limits a reader must keep

- Results are from simulations and one benchmark; they show how a rule behaves under stated assumptions, not what a real company would gain.
- Experiment 2 is one model of one decision with invented costs (AED); its values are illustrative of the method.
- The unreliable-delivery benchmark problems share one delivery sequence; redrawing it moves the formula's score widely (0.108 to 0.323).
- The frozen evidence package labels its registers "DRAFT" because it was frozen before approval; the approved values are identical.
- The warehouse teaching model is a simplified explainer, not the experiment.
