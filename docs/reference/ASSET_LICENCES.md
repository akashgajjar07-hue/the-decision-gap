# Asset and licence log

| Asset | Source | Licence | Notes |
|---|---|---|---|
| 3D hero "The Two Minds" (two particle heads, connections, missing-information node) | Original, made in code (`src/hero/hero3d.js`, `anatomy.js`, `glsl.js`, `build.js`, `build.worker.js`, `story.ts`): procedural signed-distance head, GPU particle shaders, Dec 20 2026 | MIT (this project) | Inspired in mood by a third-party image the owner shared; that image is not used, traced or shipped. The heads are anonymous and symbolic |
| Character plates `analyst_plate.png`, `robot_plate.png` (retired) | Original AI-generated artwork made for this project with OpenAI ChatGPT Image Generation (transparency on), 20 December 2026, from the prompts in `creative/Character_plate_prompts.md` | Generated for Akash Gajjar's project; used under OpenAI's terms for generated output | **Retired from the site on 20 December 2026** when the hero changed to The Two Minds. Removed from the repository at project closure (21 December 2026); a copy is kept outside the repository with the project files. Both characters are fictional |
| Hero posters `public/hero-poster.jpg` (1600 × 1000) and `public/hero-poster-mobile.jpg` (780 × 860) | Stills rendered from this site's own Two Minds scene | As the scene | Shown when WebGL is unavailable, Save-Data is on or `?poster` is used. Regenerate after any hero change: `node qa/poster.mjs` |
| Warehouse, lost-versus-late, maritime, Decision Room and seven-project scenes; all charts | Original isometric SVG drawn in code | MIT (this project) | The maritime scene is illustrative geography, not to scale |
| three.js r170 | npm `three@0.170.0` | MIT | Addons: EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, RoomEnvironment, Reflector, SVGLoader |
| Space Grotesk | npm `@fontsource/space-grotesk@5.1.1` | SIL Open Font License 1.1 | Self-hosted |
| Inter | npm `@fontsource/inter@5.1.1` | SIL Open Font License 1.1 | Self-hosted |
| Vite 6.0.7, TypeScript 5.7.3, Vitest 2.1.8, Playwright 1.49.1 | npm (dev only) | MIT / Apache-2.0 | Not shipped to visitors |
| InventoryBench scores | github.com/TianyiPeng/InventoryBench @ 62b1f11 | MIT (code) | Scores only; H&M-derived demand rows not redistributed |
| Project 04 engine outputs | akashgajjar07-hue/against-the-current @ dd92913 | Owner: Akash Gajjar (README says MIT; no LICENSE file in that repo) | Modelled values only |
| Seven earlier projects | akashgajjar07-hue repositories, pinned commits | MIT (as stated in each repo) | Linked, not copied; not modified |

No stock photography and no third-party illustrations are used. No AI-generated image appears on the site any more; the two retired character plates were removed from the repository at closure.


## Third-party art

None is used. The creative work tried a CC0 model (SciFi Helmet, Khronos glTF-Sample-Assets) as the robot's head, rejected it, and did not ship it. Any future character plate or model must be CC0 or CC-BY and recorded here with its source and attribution.
