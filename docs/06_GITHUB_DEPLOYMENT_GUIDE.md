# 06 · GitHub deployment guide (Akash's Mac)

> **Historical first-publication guide; the repository now exists and deploys on every push to main.** Current status: published. Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

Everything below was checked against this repository: Node 22, npm scripts in `package.json`, the workflow in `.github/workflows/deploy.yml`, and a local branch called `master` (renamed to `main` in step 6). The repository has **no remote configured**; you create one under your own account. Nothing here force-pushes or overwrites anything.

Suggested repository: `akashgajjar07-hue/the-decision-gap` (on 21 Dec 2026 no public repository of that name existed). Published address will be **https://akashgajjar07-hue.github.io/the-decision-gap/**. If you choose another name, replace `the-decision-gap` in steps 5–9.

Push only as **akashgajjar07-hue**, never with any other GitHub account.

## 0. One-time tools

```bash
node -v        # needs v20 or newer (v22 recommended). If missing: install the LTS from https://nodejs.org
npm -v
git --version  # if missing, macOS offers to install the Command Line Tools; accept
python3 --version   # only needed for `npm run data` and the reproducibility checks
```

## 1. Put the project in place

The archive `the-decision-gap-v1.0.0-rc.1.tar.gz` unpacks to a folder called `the-decision-gap` (it includes the full git history).

```bash
mkdir -p ~/Projects
tar -xzf ~/Downloads/the-decision-gap-v1.0.0-rc.1.tar.gz -C ~/Projects
cd ~/Projects/the-decision-gap
```

## 2. Check the repository and working tree

```bash
git status                 # expect: "On branch master" and "nothing to commit, working tree clean"
git log --oneline | head -5
git remote -v              # expect: no output (no remote yet)
```

## 3. Install exactly the locked dependencies

```bash
npm ci
```

## 4. Test, verify the research data, build and preview

```bash
npm test                                   # unit, number, wording and integrity tests (vitest)
(cd data/source && shasum -a 256 -c ../SOURCE_SHA256.txt)   # every approved research file: OK
npm run data && git status --short         # rebuild the evidence file: expect no changes listed
npm run build                              # type check + production build into dist/
npm run preview                            # open http://localhost:4173/ ; press Ctrl+C to stop
```

Optional full browser QA (downloads test browsers once, about 300 MB):

```bash
npx playwright install webkit
npm run preview &                          # leave running in the background
# macOS QA uses installed Google Chrome, headed with its native graphics stack.
npm run qa
npm run qa:figures
npm run qa:stress
SHOTS=0 npm run qa:scroll
npm run qa:visual:capture                  # open qa/out/visual/review.html, review every capture
# Only approve if the comparison is visually correct:
npm run qa:visual:approve
npm run qa:visual
BROWSER=webkit npm run qa                  # Safari's engine (WebKit)
BROWSER=webkit npm run qa:figures
BROWSER=webkit npm run qa:stress
BROWSER=webkit npm run qa:visual:capture   # optional separate WebKit visual review
# After reviewing its captures: BROWSER=webkit npm run qa:visual:approve
kill %1                                    # stop the background preview
```

Visual references are machine-specific: the Chromium set in `qa/visual-baseline/chromium/` was approved on Linux and will differ on a Mac (fonts render differently). On your Mac, capture and review first; approve only after inspection. The local browser-version-specific reference directory is ignored by Git. Use `npm run qa:visual` on future changes; never overwrite the Linux references just to make a Mac test green.

## 5. Create the GitHub repository (in the browser)

1. Sign in to github.com as **akashgajjar07-hue**.
2. Top right **+** → **New repository**.
3. Repository name: `the-decision-gap`. Visibility: **Public** (GitHub Pages on a free account needs a public repository).
4. Do **not** tick "Add a README", ".gitignore" or "license" (the project already has them). Click **Create repository**.

## 6. Connect, commit anything new, and push

```bash
cd ~/Projects/the-decision-gap
git config user.name "Akash Gajjar"
git config user.email "YOUR_GITHUB_NOREPLY_EMAIL"   # GitHub → Settings → Emails shows it (…@users.noreply.github.com)
git branch -M main
git remote add origin https://github.com/akashgajjar07-hue/the-decision-gap.git
git remote -v                     # check the address before pushing
git status                        # if you changed anything, review it:
git add -A                        # stages tracked changes and new files; node_modules, dist and qa/out are ignored
git status                        # confirm only intended files are staged
git commit -m "Describe your change"   # skip if nothing to commit
git push -u origin main
```

Authentication: when asked for a password, paste a **personal access token**, not your GitHub password (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained token → only this repository → Contents: Read and write; or a classic token with `repo` and `workflow` scopes). macOS Keychain remembers it.

## 7. Turn on GitHub Pages

1. Repository → **Settings** → **Pages**.
2. Build and deployment → Source: **GitHub Actions**.
3. Repository → **Actions** tab → **Deploy to GitHub Pages** → **Run workflow** → branch `main` → **Run workflow** (the first run on push may fail before Pages is turned on; this re-runs it).
4. Wait for both jobs (build, deploy) to show a green tick (about 2–3 minutes). The build job runs `npm ci`, `npm test` and `npm run build`; a failing test stops the deployment.

## 8. Verify the published website

```bash
curl -sI https://akashgajjar07-hue.github.io/the-decision-gap/ | head -1               # HTTP/2 200
curl -sI https://akashgajjar07-hue.github.io/the-decision-gap/evidence.html | head -1   # HTTP/2 200
curl -sI https://akashgajjar07-hue.github.io/the-decision-gap/downloads/the-decision-gap-toolkit.xlsx | head -1
```

Then open the address in Safari on the Mac and on the iPhone and work through the manual checklist in 03_FINAL_QA_REPORT.md §6 (hero, warehouse, maritime, Decision Room, downloads). Optional automated check of the live site:

```bash
BASE=https://akashgajjar07-hue.github.io/the-decision-gap/ npm run qa:figures
BASE=https://akashgajjar07-hue.github.io/the-decision-gap/ BROWSER=webkit npm run qa:figures
```

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| `npm ci` fails | `node -v` must be ≥ 20. Delete nothing else; reinstall Node LTS and retry |
| `git push` asks for a password and rejects it | Use a personal access token (step 6) |
| Push rejected: "refusing to allow … workflow" | The token needs the `workflow` scope (classic) or Workflows: Read and write (fine-grained) |
| Push rejected: "fetch first" / non-fast-forward | The GitHub repo was created with a README. Run `git pull --rebase origin main`, then `git push`. Never use `--force` |
| Actions: "Pages not enabled" or deploy job fails | Step 7.2 (Source: GitHub Actions), then Run workflow again |
| Site shows 404 | Wait 2 minutes after the green tick; check the address ends with `/the-decision-gap/` |
| Page loads without styles or scripts | You opened `index.html` from Finder; use `npm run preview` or the Pages address |
| The 3D hero is a still image | Expected when WebGL is unavailable, Low Power Mode/Save-Data is on, or the address has `?poster` |
| Build fails in Actions but works locally | Open the failed job's log; usually a test. Run `npm test` locally, fix, commit, push |

## 10. Rollback

Revert, never rewrite history:

```bash
git log --oneline | head -10          # find the commit that introduced the problem
git revert <commit-sha>               # creates a new commit that undoes it
git push                              # Pages redeploys the previous state automatically
```

To redeploy an earlier good build without code changes: Actions → an earlier successful "Deploy to GitHub Pages" run → **Re-run all jobs**. To take the site offline temporarily: Settings → Pages → Source: **None**... (on some accounts: Unpublish site).
