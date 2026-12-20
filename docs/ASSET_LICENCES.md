# Asset and licence log

| Asset | Source | Licence | Notes |
|---|---|---|---|
| 3D hero scene (room, port lights, table, holographic network, figures) | Original, made in code (`src/hero/hero3d.js`, ported from the second pass of `creative/prototypes/hero-3d.html`, Dec 20: digital-twin table with trucks, ships, aircraft, cranes, stock columns and three decision points) | MIT (this project) | No supplied reference image is used. Character plates can replace the coded figures (`public/plates/`, `?plates`); none generated yet |
| Hero poster `public/hero-poster.jpg` | Screenshot of the 3D scene rendered by this project | MIT (this project) | Regenerate after any hero change: `node qa/poster.mjs` (command in the file header) |
| Warehouse, sea chart, network and chart graphics | Original SVG drawn in code | MIT (this project) | The sea chart is illustrative, not real geography |
| three.js r170 | npm `three@0.170.0` | MIT | Addons: EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, RoomEnvironment, Reflector, SVGLoader |
| Space Grotesk | npm `@fontsource/space-grotesk@5.1.1` | SIL Open Font License 1.1 | Self-hosted |
| Inter | npm `@fontsource/inter@5.1.1` | SIL Open Font License 1.1 | Self-hosted |
| Vite 6.0.7, TypeScript 5.7.3, Vitest 2.1.8, Playwright 1.49.1 | npm (dev only) | MIT / Apache-2.0 | Not shipped to visitors |
| InventoryBench scores | github.com/TianyiPeng/InventoryBench @ 62b1f11 | MIT (code) | Scores only; H&M-derived demand rows not redistributed |
| Project 04 engine outputs | akashgajjar07-hue/against-the-current @ dd92913 | Owner: Akash Gajjar (README says MIT; no LICENSE file in that repo) | Modelled values only |
| Seven earlier projects | akashgajjar07-hue repositories, pinned commits | MIT (as stated in each repo) | Linked, not copied; not modified |

No stock photography, no third-party illustrations, no AI-generated images are used. If generated character plates are added later, record the tool, prompt file (`creative/Character_plate_prompts.md`), date and usage terms here.


## Third-party art

None is used. The creative work tried a CC0 model (SciFi Helmet, Khronos glTF-Sample-Assets) as the robot's head, rejected it, and did not ship it. Any future character plate or model must be CC0 or CC-BY and recorded here with its source and attribution.
