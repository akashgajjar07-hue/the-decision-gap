# 05 · Design and interaction guide

## Visual identity

- **Cinematic ground, daylight analysis.** Story and illustration sit on deep night tones (`--night #04070F`, `--midnight`, `--deep`); results, comparisons and calculators sit on porcelain analytical cards (`.surface-light`: `--porcelain`, ink text `--ink`, `--ink-2`) so numbers are read on a bright, high-contrast surface.
- **Type.** Space Grotesk for headlines and big numbers; Inter for text. Chart and illustration text is at least 12 px at 390 px wide.
- **One semantic colour system, everywhere:**

| Meaning | Colour | Always paired with |
|---|---|---|
| Known, confirmed, physical | cyan/teal (`--cyan`, `--teal-ink`) | solid fill |
| Expected, assumed, counted but not here | dashed or translucent outline | dash pattern |
| Uncertain, unknown, overdue | amber (`--amber`, `--amber-ink`) | "?" mark or label |
| Loss, harm, shortage, excess | coral (`--coral`, `--coral-ink`) | hatching, ✕, or a label |
| Action, a new order, a decision | cobalt (`--cobalt`, `--cobalt-ink`) | outline/arrow |

Colour is never the only signal: shapes, patterns, labels and icons repeat every meaning.

## Illustration logic

| Illustration | What it must show | Source of truth |
|---|---|---|
| Two Minds hero | Two anonymous heads (symbolic, not a claim about how people or machines think); the amber open-order node between them; investigate → packets through both minds; lost → node scatters and a 200-unit order forms; arriving → node turns cyan and a reorder shows +200 excess | `src/hero/story.ts` (illustrative 20 + 200 = 220) |
| Warehouse | Solid cartons = closing stock; dashed cartons = counted as on order; amber = overdue; struck-out tray = removed from the plan's count (not destroyed, not written off in the accounts); lost truck goes dark, late truck docks in period 7; period summary separates during-period flows from the end-of-period decision | `simulate()` in `warehouse-model.ts`; 20 units per carton |
| Lost vs late | Lost: replacement restores availability. Late: original and replacement both arrive; excess stock | same model |
| Results pictograms | 100 figures per policy; each = 1% of demand; served solid teal, missed coral outline | `exp1.c1.policies[].fill` |
| Maritime observatory | Real coastline (Natural Earth); fictional importer, ships and positions; confirmed route solid cyan, refusable diversion dashed amber with "?", waiting = anchorage ring; ask → two branches (accepts / refuses) with probabilities; expected cost averages both | `exp2.information`, `exp2.base`; ship-to-container mapping from the evidence package log |
| Decision Room | Three scenes; "Hypothetical" tags on visitor choices; "Simulation result" tags on outcomes, with sample size and source | `catalog_exp1`, `exp2` |
| Seven projects | One isometric miniature per industry; links mean "shares a decision question" | `content.ts` PROJECTS |

## Animation

- **Hero:** ~5 s opening assembly; ambient breathing, brain-activity waves, signals along fibres and edges; cursor repulsion (human) and attraction (machine) with local illumination; click/tap pulse rings; investigate packets; state responses. Pauses off-screen and in hidden tabs; adaptive quality steps down (pixel ratio → bloom → particle count) when frame time exceeds 27 ms; **Pause motion** button; reduced motion shows a composed still that still responds to the answers.
- **Sections:** short transitions only (trucks and cartons between periods, pictogram fill once); no looping animation; every motion is skipped under `prefers-reduced-motion`.
- Nothing is scroll-jacked; touch never captures scrolling.

## Charts

- Every chart names its comparator in words on each row; shows 95% intervals (simulation noise for experiment two, bootstrap over demand paths for experiment one); gives units, sample size, source file and evidence label; has a table view; and a plain takeaway.
- Diverging charts put zero in the middle; the small effects in the score-change chart are shown in a 3.3× zoom panel with the same unit, stated on the chart.
- Verdict badges (Harms / Unclear / Helps) are computed from the interval, never set by hand.

## Interaction rules

- Segmented controls: buttons with `aria-pressed`, a ring and ✓ on the active option, arrow-key navigation, 44 px targets.
- Every illustration has `role="img"` and a text alternative that updates with its state; changing values are announced in `aria-live` regions.
- Evidence labels used site-wide: Published, Reproduced, Confirmatory synthetic, Exploratory, Illustrative, Blocked (legend in the Evidence section).
