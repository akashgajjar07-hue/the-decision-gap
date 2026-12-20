# Asset and licence log

| Asset | Source | Licence | Notes |
|---|---|---|---|
| 3D hero scene (room, port lights, table, holographic network) | Original, made in code (`src/hero/hero3d.js`, ported from the second pass of `creative/prototypes/hero-3d.html`, Dec 20: digital-twin table with trucks, ships, aircraft, cranes, stock columns and three decision points) | MIT (this project) | No supplied reference image is used. The coded stand-in figures stay in the code and show with `?coded` |
| Character plates `public/plates/analyst_plate.png`, `public/plates/robot_plate.png` | Original AI-generated artwork made for this project with OpenAI ChatGPT Image Generation (transparency on), 20 December 2026, from the prompts in `creative/Character_plate_prompts.md` | Generated for Akash Gajjar's project; used under OpenAI's terms for generated output | Both characters are fictional; the analyst is not a portrait of Akash. Resized, re-anchored, alpha-cleaned and faded by `scripts/assets/normalise_plates.py` (2048 × 2048 RGBA). Two other images from the same day were not used: a robot with a human face and an analyst looking up |
| Hero posters `public/hero-poster.jpg` (1600 × 1000) and `public/hero-poster-mobile.jpg` (780 × 975) | Stills of this site's 3D hero, including the two character plates | As the scene and plates | Regenerate after any hero change: `node qa/poster.mjs` (command in the file header) |
| Warehouse, sea chart, network and chart graphics | Original SVG drawn in code | MIT (this project) | The sea chart is illustrative, not real geography |
| three.js r170 | npm `three@0.170.0` | MIT | Addons: EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, RoomEnvironment, Reflector, SVGLoader |
| Space Grotesk | npm `@fontsource/space-grotesk@5.1.1` | SIL Open Font License 1.1 | Self-hosted |
| Inter | npm `@fontsource/inter@5.1.1` | SIL Open Font License 1.1 | Self-hosted |
| Vite 6.0.7, TypeScript 5.7.3, Vitest 2.1.8, Playwright 1.49.1 | npm (dev only) | MIT / Apache-2.0 | Not shipped to visitors |
| InventoryBench scores | github.com/TianyiPeng/InventoryBench @ 62b1f11 | MIT (code) | Scores only; H&M-derived demand rows not redistributed |
| Project 04 engine outputs | akashgajjar07-hue/against-the-current @ dd92913 | Owner: Akash Gajjar (README says MIT; no LICENSE file in that repo) | Modelled values only |
| Seven earlier projects | akashgajjar07-hue repositories, pinned commits | MIT (as stated in each repo) | Linked, not copied; not modified |

No stock photography and no third-party illustrations are used. The only AI-generated images are the two character plates above.


## Third-party art

None is used. The creative work tried a CC0 model (SciFi Helmet, Khronos glTF-Sample-Assets) as the robot's head, rejected it, and did not ship it. Any future character plate or model must be CC0 or CC-BY and recorded here with its source and attribution.
