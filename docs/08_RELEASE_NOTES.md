# 08 · Release notes

## 1.0.0 — 22 December 2026 (published)

Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

- 30-second summary extended with problem, approach, planner implications and limits; author and repository links on both pages.
- Social preview metadata uses absolute addresses.
- Evidence Room scrolling tables can be reached and scrolled by keyboard.
- Stated that intervals are conditional on the demand patterns used, and that the protocol was recorded internally, not externally preregistered. No experimental number changed.
- Publication statements in the documentation updated; private preparation notes removed from the current tree (they remain in Git history).

## 1.0.0-rc.1 — 21 December 2026 (release candidate, private preview; not published)

### Fixed
- **Collapsed results card (22.4% vs 64.2%).** With motion allowed, the card received the class `play`, which a leftover rule from the old warehouse styled as a 44-pixel round button. The card shrank to 46–90 px and its contents spilled into the next sections. The class is now `rl-play`, and 89 unused legacy rules were removed. A motion-on scroll audit was added so this kind of fault is caught.
- **Warehouse trucks overlapped** (period 10, on time, stop-counting rule: three trucks). Trucks are now spaced 3.4 units apart (longer than a truck) and drawn far-to-near.
- **Narrow screens (320 px):** a long evidence label, the cost-of-asking arithmetic and the hero's two mind labels no longer overflow.
- **Accessibility:** the air-freight icon in the maritime ledger now has an image role for its label.

### Changed
- **Maritime Decision Observatory** replaces the earlier 3D sea: real coastline (Natural Earth 1:10m), confirmed vs uncertain routes, vessels, container ledger K1–K5 with fixed K6/K7, air freight, and accept/refuse branches when a ship line is asked. Asking is never shown as guaranteeing acceptance; conditional and expected costs are distinguished.
- **30-second summary** now leads with mean demand served 22.4% → 64.2% (+41.8 percentage points).
- **Science wording** (G10–G16 in the correction log): benchmark gap, 20-answer illustration, value before vs after the cost of asking, break-even scope, shelf capacity and teaching periods.
- **Published research:** Kesavan, Kushwaha & Steele (Management Science, 2026) added from its abstract, with the access level stated.

### Added
- Exhaustive figure audit (`npm run qa:figures`, 621 checks), stress test (`qa:stress`), scroll audit (`qa:scroll`), visual comparison with approved references (`qa:visual`), WebKit option (`BROWSER=webkit`).
- Research integrity test (approved files unchanged), GitHub Pages workflow, MIT licence with third-party notes, handover documents 01–10.

### Removed
- Retired illustration plates, temporary agent files and obsolete planning documents (plates archived outside the repository).

### Known limitations
See 03_FINAL_QA_REPORT.md §7: real Safari (Mac and iPhone), hardware-accelerated graphics, screen readers and automated WebKit were not tested here; the hero was kept as approved, with further polish listed as outstanding.

## Earlier
- 20 Dec 2026 — visual storytelling redesign and "The Two Minds" hero (preview only).
- 20 Dec 2026 — first full build after research approval.
