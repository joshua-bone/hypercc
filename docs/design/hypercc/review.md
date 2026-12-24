# HyperCC · Game review and art direction

23 December 2026 · [Implementation plan](../../superpowers/plans/2026-12-23-hypercc-presentation.md) · [Live game](https://joshua-bone.github.io/hypercc/) · [Five Corners music study](five-corners.mp3)

**Keep the hyperbolic engine and make Lesson 1 the first playable showcase.** The puzzle is already there. In the opening view, one step in either horizontal direction takes a chip. A player should see the robot plant its foot, the chip flash, and the inventory count drop from 10 to 9 while the disk rolls underneath. That single move tests the art, timing, projection, feedback and HUD together.

![Concept study showing a curved silver labyrinth, a wind-up robot in four poses, a gold chip, a red key and matching lock, a blue portal, water and fire](art-study.png)

This is a style study. The live renderer must supply the actual geometry and legal tile placements. The disk in the illustration is approximate and the four poses need consistent registration before animation. [Study notes and generation prompts](study-notes.md)

## What works today

I reviewed revision [0e82d6e](https://github.com/joshua-bone/hypercc/commit/0e82d6e39bd13a3a56a5c0596d9bb640971ad951). The only change from the local game revision `98953bc` was an update to the repository agreements. The published JavaScript, CSS and BMP matched a clean build byte for byte. The latest [Pages run at review time](https://github.com/joshua-bone/hypercc/actions/runs/25013671686) succeeded.

| Area | Current behavior | What to keep |
| --- | --- | --- |
| Geometry | Five square cells meet at each vertex. Curved edges, local directions and camera rotation shape the view. | The Poincaré disk, screen-relative movement and editor hit testing. |
| Play | A 10 Hz clock, one recovery tick after a normal move, manual stepping, undo, restart and separate editor playtests. | Deterministic ticks. The engine determines whether an action succeeded. |
| Progression | Five generated sizes, repeatable seeds, room graph checks, four key colors, doors, chips, sockets and an exit. | Green keys are reusable. A socket checks chips. An actual exit tile wins, even on an authored level with no socket. |
| Editor | Brush and bucket, region previews, boundaries, camera movement, undo, hint text, JSON import and export, and playtesting. | One visual vocabulary for the canvas, brush previews, palette and orbiting inventory. |
| Content | One checked-in authored level, [Lesson 1](../../../levels/lesson_1.json). It loads via the editor. Home starts in a generated world. | Add direct access to the lesson while keeping generated maps and the editor. |
| Sound | The audio tree contains an instructions file. There is no runtime player, music bank, mixer or sound trigger. | Keep gameplay functional when audio is off, blocked or unavailable. |

The README still describes a small demo. It omits the editor, level format, manual stepping and test suite. The Pages workflow builds the app without running the tests. The 26 existing tests cover the engine, level codec, keyboard, editor, layout and React workflows. The app tests mock the tileset and renderer, so a passing run cannot tell us whether a key is legible on a curved cell.

## Findings that change the order of work

### 1. Spend detail where the player can see it

The [atlas loader](../../../src/grid45/adapters/spriteAtlas.ts) slices one 416 × 512 BMP into 32 × 32 cells, with mask columns for actors. The [renderer](../../../src/grid45/adapters/canvasRenderer.ts) independently assumes a 32-pixel source and one-pixel inset. Terrain and features both use a clipped triangle mesh with smoothing. Actors are separate, unsmoothed images. At desktop size, the center floor spans roughly 210 CSS pixels and the player can reach 96 pixels. Lesson 1's keys stretch and soften while the nearby actor stays blocky.

**Change the rendering rules by layer.** Fit architecture and terrain to the curved cell. Give small pickups a consistent aspect ratio and a projected center. Preserve directional cues on actors. At the rim, simplify materials before sacrificing a key, lock, exit, danger marker or walkable edge. A minimum actor size of 24 pixels can dwarf a distant cell. Use a compact threat mark there, with the existing facing cue where relevant.

The current draw path revisits cells up to eight graph steps away, searches for duplicate IDs with `findIndex`, recalculates projected edges, assigns both canvas dimensions and redraws terrain. Even the smallest texture uses at least eight triangle draws. Two [React effects](../../../src/grid45/ui/Grid45App.tsx) call the same render function on the same dependency changes. A single right step on Medium seed 42 produced two full draws of 10,045 image calls each in the instrumented build.

| Local test at 1440 × 900 | First paired run | Repeat |
| --- | ---: | ---: |
| Existing renderer | 118 ms | 135 ms |
| Skip floor and wall textures below 16 CSS px, retain their fills and every feature | 24 ms | 25 ms |
| Existing untextured fallback for comparison | 14 ms | 18 ms |

These are medians of elapsed time inside resize and draw in headless Chromium on an Apple Silicon Mac, rounded to whole milliseconds. The comparison used an isolated copy of the renderer and the same state throughout. Times exclude presentation to the display. The result supports optimizing the rim first. Measuring sustained frame rate requires a moving scene. The experimental threshold is a starting point. Check contrast at the rim before adopting it. No experiment is part of the game build.

### 2. Give the disk room

At 390 × 844, Home measured a disk radius of **1 CSS pixel** at y ≈ 881. Editor also measured 1 pixel at y ≈ 915. Both centers are below the screen. At 768 × 1024, Home had about a 61-pixel radius. The [layout calculation](../../../src/grid45/ui/sceneLayout.ts) allocates the height of a wide side panel above the disk. The [narrow CSS](../../../src/grid45/ui/grid45.css) turns its contents into a long column. There are no touch movement controls.

Put the board first. Keep remaining chips, active items, restart and sound within reach. Move seed, size, monster settings and debug statistics into a collapsible panel. Keep the inventory orbit and hint arc on desktop. Use a compact strip and directional controls on small screens. Let the editor palette collapse independently. Keep the disk stable as the user opens controls.

### 3. Animate outcomes as well as travel

The existing transition shifts the camera and actors in four frame increments. It runs only between consecutive ticks in the same world. The [session](../../../src/grid45/application/createGrid45Session.ts) publishes one final snapshot for a two-tick directional step. This usually bypasses the transition, and the last outcome may say “cooldown tick” after a pickup. A state diff also loses detail if a button toggles twice in one action.

Use elapsed time for interpolation. Capture successful events at the engine branches that resolve them. Keep each manual step atomic for undo. Drive movement from the underlying ticks and play an effect once for the corresponding event. Respect reduced motion, hide decorative loops while editing, and clear pending effects on restart, undo or map changes.

### 4. Put new content where people will encounter it

The default generation sample exposed floors, walls, chips, colored keys and doors, sockets, exits, ants and pink balls. Home also lets players request tanks and teeth. The editor supports water, fire, boots, bombs, blocks, gliders, toggles and other interactions. Lesson 1 has no monsters or hazards. A showcase for water and fire therefore needs a small second authored scene. Keep the generation rules stable while changing the presentation.

Generation itself is synchronous. A Huge seed 8 generation took about 12.1 seconds in the Node sample. Large seed 9 took about 10.9 seconds. A slow generation can stall the interface regardless of sprite quality. Isolate generation in a worker if the delays reproduce in the browser. Preserve seed results, cancellation and the editor's current draft.

## Art and sound direction

Use early Windows tile-puzzle clarity as the style reference. The proposed hero is a turquoise wind-up maintenance robot with orange boots, a dark faceplate and a brass key. It has a distinct silhouette while the world rotates. A small turn of its winding key can serve as the idle animation. Keep the floor quiet, the walls dark and raised, and the gold chip readable from across the disk. Use one bevel per actual tile. Decorative seams in the concept should never imply extra cells.

| Group | Proposed production treatment |
| --- | --- |
| Actor | Four facings, four walk poses and four swim poses per facing, with planted feet and stable pivots. A separate idle pair per facing, a short exit pose and distinct loss feedback. |
| Pickups and gates | Silver pins on gold chips, four matching key and lock shapes, bright flippers and boots, a visibly empty socket and a blue concentric exit. Use shape and brightness alongside color. |
| Terrain | Quiet silver floor, slate wall, dirt, gravel, pop-up and toggle variants. Four water frames and six fire frames. Keep decorative motion sparse outside the center. |
| Creatures and block | Articulate ant legs, pulse the ball, open and close the teeth, cycle tank tracks, bank the glider, animate the fireball and keep the dirt block solid while sliding. Preserve local heading and bounce indicators. |
| Feedback | Brief pickup glint, door retract, toggle flip, socket clear, splash, bomb burst and win or loss. A disabled-motion setting still shows the correct final tile immediately. |
| Music | [Five Corners](five-corners.mp3) is a 35.6-second sketch with mallet and reed-like leads. Develop a longer exploration loop and a contrasting second track, with short win and loss cues. Check the join by ear across three repeats. |
| Effects | Pickups, unlock, socket, switch, push, splash and explosion. Prioritize meaningful changes over repeating a sound on every tick. Separate music and effect levels. |

Generate fresh original assets. The old BMP is a reference for current behavior. Its folder has no asset-specific provenance record. Keep sources and review notes separate from optimized runtime files. Use new masters for every sprite and sound.

## Verification record and limits

- A clean archive on Node 24.12.0 passed `npm ci`, `npm test` (6 files, 26 tests) and `npm run build`. Local preview and the deployed site both loaded the same Medium seed 42 with 12 chips, one ant and one pink ball.
- I tested Home, space to start, Help pause, restart, Step Mode, undo, the Editor, importing Lesson 1, Playtest, winning and replaying. A temporary driver used camera-relative inputs through the session and then the real browser keyboard. The route took 92 directional actions and 183 ticks, collected 10 chips and seven keys, opened eight doors and cleared the socket. Enter restored tick 0 and 10 chips. I checked completion only. Route optimization was outside the review.
- I generated seeds 1 through 9 and 42 at each size using default actor counts. All 50 returned a passing area graph validation. That check models progression between rooms. Monster avoidance and full gameplay solutions remain unverified for this sample.
- For the timing comparison, use Chromium 160 headless, pixel ratio 1, Medium seed 42 at tick 0, a 1440 × 900 canvas, top inset 106 and left inset 434. Draw once per animation callback. Discard one warm-up per group. Measure 12 draws each of normal, fallback, simplified and normal again. Pool the two normal groups. A separate instrumented run counted 10,317 on-screen `drawImage` calls in one initial draw. Browser, graphics backend and concurrent work affect timings.
- Mobile measurements used browser emulation. Physical phones, Safari, Firefox, audio latency, continuous play with dense monster populations and final loop seams remain release checks. No engine or runtime asset changes are included in this review.
