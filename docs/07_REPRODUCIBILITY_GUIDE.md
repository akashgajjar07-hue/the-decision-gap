# 07 · Reproducibility guide

Three levels, from minutes to an hour.

## Level 1 — verify the website's numbers against the approved research (2 minutes)

```bash
cd ~/Projects/the-decision-gap
(cd data/source && shasum -a 256 -c ../SOURCE_SHA256.txt)   # approved research files unchanged: all OK
npm run data                     # rebuild src/data/evidence.json and public/downloads/ from data/source + overlays
git status --short               # expect no changes: the committed evidence file is exactly what the sources produce
npm test                         # every number typed in the page, the meaning checks and the integrity checks
```

What `npm run data` applies on top of the untouched source files (all listed in the Evidence Room's correction log):
- `data/claim_corrections.csv` — wording corrections (values never change);
- `data/source_updates.csv` — citation and access-level updates to the source ledger;
- `data/correction_additions.csv` — correction-log entries added after approval (G10–G16).

## Level 2 — verify every interactive state in the browser (10 minutes)

```bash
npx playwright install chromium          # once
npm run build && npm run preview &
npm test                                 # writes qa/out/expected-warehouse.json from the teaching model
npm run qa:figures                       # 621 checks: 66 warehouse states, 6 lost/late stages, 42 carrier values,
                                         # 756 reliability states, 18 break-even settings, 115 Decision Room branches,
                                         # 7 project cards, 4 maritime plans
npm run qa                               # runtime numbers → qa/out/runtime-checks.json
npm test                                 # now also compares the 16 runtime numbers with the evidence
kill %1
```

## Level 3 — rebuild the experiments from scratch (about 6 minutes on 3 cores; Linux recommended)

The full evidence package is `public/downloads/evidence_package.tar.gz` (also downloadable from the Evidence Room). Its `RUN.md` is the authoritative recipe; the commands are:

```bash
mkdir -p ~/dg-rerun && cd ~/dg-rerun
tar -xzf ~/Projects/the-decision-gap/public/downloads/evidence_package.tar.gz
cd evidence_package
git clone https://github.com/TianyiPeng/InventoryBench && git -C InventoryBench checkout 62b1f1162f19a41d428d47c6cd4ca431f098f6f3
mkdir repos && cd repos
for r in forecast-vs-instinct:223c906 against-the-current:dd92913 before-it-spoils:b9dc47b the-case-for-flight:d11e97c grounded-no-more:b64d163; do
  git clone https://github.com/akashgajjar07-hue/${r%%:*} && git -C ${r%%:*} checkout ${r##*:}; done
cd ..
python3 -m venv v && . v/bin/activate
pip install numpy==2.5.3 scipy==1.18.1 pandas==3.0.5 pyarrow==26.0.1 duckdb==2.0.1 pyyaml
bash round4_source/run_all.sh repos InventoryBench out
S=round4_source/scripts; V=validation_scripts
python -I $V/independent_checks.py out out
python -I $V/integrity_checks.py $S out
python -I $V/targeted_corrections.py $S out out
python -I $V/sabreagent_reconciliation.py out/benchmark_scores.csv out/sabreagent_reconciliation.csv
python -I $V/decision_room_catalog.py out out
```

Then compare `out/` with `rerun_outputs/rerun_manifest.csv` (SHA-256 per file). On a Mac, `sha256sum` is `shasum -a 256`. The documented rerun on Linux (Python 3.13) was byte-identical to Round 4.

**Not rebuilt by the package:** Project 03 per-history results (stored copy used, as in `run_all.sh`); four Round 4 files assembled by hand (`verified_numbers.csv/.json`, `verification_note.json`, `exp1_by_cost_ratio.csv`). **Blocked:** Experiment 3 (Zenodo files could not be obtained). **Never redistributed:** InventoryBench H&M demand rows and Project 02 Kaggle data (scores only).

Note: the package's `registers/approved_numbers.csv` is labelled DRAFT because it was frozen before Akash's approval; the approved copy is `data/source/approved_numbers.csv` (same values) plus the overlays above.

## Excel toolkit

```bash
python3 -m pip install openpyxl
python3 scripts/build_workbook.py          # rebuilds public/downloads/the-decision-gap-toolkit.xlsx
python3 scripts/check_workbook.py          # needs LibreOffice: recalculates and checks every formula against Python
```

## The maritime coastline

```bash
npm run coast      # regenerates src/sections/maritime-coast.ts from Natural Earth 1:10m (world-atlas 2.0.2)
```
