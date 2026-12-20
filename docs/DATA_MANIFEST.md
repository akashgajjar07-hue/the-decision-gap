# Data manifest

Every file the site reads or offers for download, where it came from, and its checksum.

## Inputs (`data/source/`, copied unchanged unless noted)

| File | Origin | Used for | Note |
|---|---|---|---|
| `approved_numbers.csv` | `evidence/approved_numbers_DRAFT.csv` (research package, 20 Dec 2026) | Every figure the page may show | Draft header line removed and status set to `approved` after Akash's approval; no value changed |
| `claim_register.csv` | Research package | Evidence Room claim register | 38 claims |
| `correction_log.csv` | Research package | Evidence Room corrections | |
| `decision_room_catalog_exp1.csv` | `evidence/decision_room/` | Decision Room and chart 3 | 27 states, two cohorts |
| `exp2_rows.csv` | Round 4 results (rerun byte-identical) | One Phone Call charts, sea scene, Decision Room | The trust grid is rebuilt from here at two decimals |
| `exp2_break_even.csv` | Round 4 results | Chart 6 | 18 settings |
| `exp1_policy_summary.csv`, `exp1_hypotheses.csv`, `exp1_robustness_summary.csv` | Round 4 results | Charts 1–3 | |
| `exp1_secondary_contrasts.csv` | Validation rerun | Chart 2 (J−B) | |
| `independent_hypotheses.csv`, `severe_by_cost_ratio.csv` | Independent re-analysis (validation) | Chart 3 per-ratio differences | |
| `C_source_ledger.csv` | Literature review | Evidence Room sources | 50 sources with access status |

SHA-256 of each input: `data/SOURCE_SHA256.txt`; the same hashes are embedded in `src/data/evidence.json` under `generated_from`.

## Derived

| File | Built by | Note |
|---|---|---|
| `src/data/evidence.json` | `scripts/build_data.py` | Single data file for the site |
| `public/downloads/decision_room_catalog_exp2.csv` | `scripts/build_data.py` | Fixes the research copy, which rounded a true reliability of 0.75 to 0.8 and so duplicated 108 keys |
| `public/downloads/the-decision-gap-toolkit.xlsx` | `scripts/build_workbook.py`, checked by `scripts/check_workbook.py` | Formulas recalculated by LibreOffice and compared with Python |
| `public/downloads/evidence_package.tar.gz` | Research package, unchanged | SHA-256 f1498dcf1634f87e256ea8d2d8de4f7808ef64bea618be7f0d12be1722ca5cb1 |

## Not redistributed

InventoryBench H&M-derived demand rows and Project 02 Kaggle data: only scores are shown.

## Typed copy

Numbers typed into the page text carry a `data-check` attribute; `tests/numbers.test.ts` recomputes each from `evidence.json` and fails on any mismatch. Project figures in `src/data/content.ts` are checked against the claim register where a claim exists (01, 02, 03, 06, 07). Projects 04 and 05 quote their own repositories as checked in the research audit (`work/A_seven_projects.md`).
