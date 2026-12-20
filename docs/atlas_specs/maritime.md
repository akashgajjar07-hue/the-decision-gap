# ATLAS spec: One Phone Call, maritime backdrop (optional)

The functional scene in `#seaApp` is coded SVG (ships, terminals, routes, plan states, labels) and stays coded, because it must change with the plan state and stay accurate. A generated image would add only atmosphere around it. Produce it only if the owner wants more photographic depth than the SVG gives.

## Asset 1: dusk container-terminal band (sits behind the top edge of the scene card)

- Subject: a modern container terminal at blue-hour dusk seen across calm water. Three or four ship-to-shore gantry cranes, booms raised or level, with stacked containers in the yard behind them. One large container ship moored at the quay, its deck stacked with containers. Warm white floodlights on the cranes and quay; faint reflections on the water.
- Composition: a wide, low band. Terminal and cranes in the right two-thirds; open water and sky in the left third (labels sit there). Horizon at about 55% of the height. No ship in the left 30%.
- Camera: eye level about 15 m above the water, 35 mm equivalent, slight three-quarter angle onto the quay, no tilt. Sharp throughout, gentle haze in the distance.
- Size: 2880 × 720 px (2× for a 1440 × 360 slot), plus a 1560 × 780 px crop for phones with the terminal centred.
- Transparency: none. Fade the bottom 20% to solid #0A1430 so it blends into the scene card.
- Palette: sky #13254F to #0A1430; water #15357A to #0B1F4D; crane steel #DCE3EE / #A9B6CC; floodlights #F5F7FA with a faint warm halo. Container colours muted: #5B6A88, #6C5E74, #53707B, #77839B. Small accents only.
- Must be visible: cranes recognisable as ship-to-shore gantries; stacked containers; a single moored container ship; calm water.
- Must not appear: text, signage, logos, company names or liveries; flags; real port landmarks or a recognisable real skyline; people; amber, orange, red or coral lights or containers (amber means "uncertain" and coral means "harm" on this site); smoke, storms, fire or damage; neon or cyberpunk glow; aircraft.

## Asset 2 (optional): container-ship hero object

- Subject: one container ship, three-quarter view from the starboard bow, slightly above, on a transparent background, with stacked containers and a white bridge at the stern.
- Size: 1200 × 520 px PNG with alpha, soft contact shadow only.
- Same palette and the same "must not appear" list as Asset 1. No hull markings or names.

## How it would be used

Asset 1 as a CSS background on `.sea-stage` above the SVG (`background-image`, `background-position: top center`), with the SVG on top. The illustration, labels, colours and "Illustrative geography, not to scale" tag stay as they are. Record the source, tool and date in `docs/ASSET_LICENCES.md` before use.
