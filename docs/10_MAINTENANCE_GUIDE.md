# 10 · Maintenance guide

## Everyday change loop

```bash
cd ~/Projects/the-decision-gap
npm run dev                 # live editing at http://localhost:5173/
# …edit…
npm test                    # fast: numbers, wording, integrity
npm run build && npm run preview &
npm run qa:all              # browser checks (needs `npx playwright install chromium` once)
kill %1
git add -A && git status && git commit -m "What changed and why"
git push                    # GitHub Actions tests, builds and redeploys
```

## Where things live

| To change | Edit | Then |
|---|---|---|
| Page text and section order | `index.html`, `evidence.html` | `npm test` (wording and number checks) |
| A section's behaviour | `src/sections/<name>.ts` | `npm run qa:figures` |
| Styles | `src/styles/*.css` | `npm run qa:visual` |
| Project cards, studies, glossary | `src/data/content.ts` | `npm test` |
| A research number or its wording | **never** `data/source/`; add a row to `data/claim_corrections.csv` (wording) or `data/correction_additions.csv` (log), then `npm run data` | commit evidence.json too |
| A source citation | `data/source_updates.csv`, then `npm run data` | – |
| Coastline | `scripts/build_coast.mjs`, then `npm run coast` | – |

## Rules that keep the site honest
1. Approved research files in `data/source/` never change; `tests/integrity.test.ts` enforces it.
2. Every number typed into HTML carries `data-check="<claim id>"`.
3. A new misreading you want to prevent goes into `tests/meaning.test.ts`.
4. Illustrations are labelled as illustrations; visitor input is never evidence.
5. Every correction appears in the public correction log.

## Visual references
After an intended visual change: `npm run qa:visual` shows which views differ (`qa/out/visual/`); capture the intended revision with `npm run qa:visual:capture`, review `qa/out/visual/review.html`, then `npm run qa:visual:approve` to accept. Never approve without looking.

## Dependencies
Versions are pinned in `package-lock.json`. To update: `npm outdated`, update one package, `npm test && npm run build && npm run qa:all`, commit. three.js changes can affect the hero; check it by eye on a Mac and an iPhone.

## Rolling back
`git revert <sha>` then `git push` (see 06_GITHUB_DEPLOYMENT_GUIDE.md §10). Never force-push.
