# 09 · Project closure checklist

> **Historical pre-release checklist (21 December 2026); its publishing steps have since been completed. Unticked device checks were not re-recorded.** Current status: published. Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

✓ = done and verified here · ☐ = Akash's step · ⚠ = outstanding, cannot be done from here

## Research and content
- ✓ Approved research files unchanged (checksums pass; integrity test)
- ✓ Every website number traced to the approved files (7 static + 16 runtime spans; 621 figure checks)
- ✓ Corrections G10–G16 applied and shown in the public correction log
- ✓ Kesavan, Kushwaha & Steele (2026) added with access level "abstract and bibliographic record only"
- ✓ No claim of human participants or of AI systems being run; visitor input never presented as evidence
- ✓ Title "Project 08 — The Decision Gap"; tagline "What would change the answer?"; the internal working title is not used anywhere
- ✓ Credits: directed by Akash Gajjar; AI assistance disclosed; no other person's name in the project

## Website
- ✓ Collapsed results card fixed (root cause found)
- ✓ Warehouse truck overlap fixed
- ✓ Maritime Decision Observatory with accept/refuse branches and conditional vs expected cost
- ✓ 30-second summary leads with 22.4% → 64.2%
- ✓ Narrow-screen (320 px) overflows fixed
- ⚠ Hero ("The Two Minds") kept as approved on 20 Dec; further visual polish not done in this audit

## Testing
- ✓ Chromium: 78 tests, 55 browser checks, 621 figures, 13 stress, scroll audit at 7 widths, 54 visual views
- ✓ GitHub Pages sub-path served and checked locally
- ☐ WebKit automation on the Mac (`BROWSER=webkit …`, see 06 §4)
- ⚠ Real Safari on Mac, iPhone Safari, hardware graphics, VoiceOver (03 §6)
- ☐ Akash's visual approval of the private preview

## Repository and release
- ✓ Source, build scripts, data, tests, lockfile, `.gitignore`, `LICENSE` (MIT + third-party), README, docs 01–10
- ✓ Temporary and retired files removed; no secrets or personal details (scanned)
- ✓ Clean checkout installs, tests and builds
- ✓ GitHub Pages workflow prepared (not yet run on GitHub)
- ✓ Release archive with full git history prepared
- ☐ Create the public repository `the-decision-gap` under akashgajjar07-hue (06 §5)
- ☐ Push and enable Pages (06 §6–7)
- ☐ Verify the live address (06 §8)

## After publishing (optional)
- ☐ Add Project 08 to the personal website and LinkedIn (texts in `docs/reference/`), each with Akash's approval
- ☐ Tag the release: `git tag v1.0.0 && git push origin v1.0.0`
