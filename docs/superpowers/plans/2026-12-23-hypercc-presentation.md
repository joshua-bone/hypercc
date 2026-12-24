# HyperCC animated artwork and music implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** — Give HyperCC its own animated tile set and soundtrack while keeping the hyperbolic puzzle, seeded worlds and editor intact.

**Architecture** — Keep React, the Canvas 2D disk and the 10 Hz engine. Give rendering one clock for presentation, a typed atlas and a stream of accepted game events. Animation and audio consume these events independently.

**Tech stack** — TypeScript, React 18, Vite, Vitest, Playwright, Canvas 2D, Web Audio, PNG and compressed audio. Use Node 24 as in Pages CI.

**Spec** — [Review, art direction and measurements](../../design/hypercc/review.md) · [Concept](../../design/hypercc/art-study.png) · [Music study](../../design/hypercc/five-corners.mp3)

## Global constraints

- Preserve the {4,5} disk, camera-relative controls, game rules, seeded generation and `hypercc-level` version 2. Keep generated Home and the editor available throughout.
- The game owns time. Directional Step Mode advances up to two ticks, Space one tick, and Z undoes a whole step. Terminal states can end a step early.
- Generate original artwork using imagegen and original instrumental music and effects using Sound. Maintain a record of source, prompt, edits and intended use. Keep private working files out of public and deployed assets.
- Build URLs from `import.meta.env.BASE_URL` or Vite imports. Confirm direct loads under `/hypercc/`. A failed asset or rejected audio start must leave a usable game.
- Land each numbered checkpoint independently. Run `npm test` and `npm run build` before each commit and push. After the browser suite exists, also run `npm run test:browser`. Verify both checks and the deployed site when updating main.

## Review focus

1. A tiny distant tile can still represent the only way out. Retain the exit, threat and gate cues when simplifying the rim.
2. At phone width, settings can push the whole board out of sight. Test a fresh load, the editor and transitions between modes.
3. Step Mode can hide the pickup tick behind a recovery tick. Two toggles may return a switch to its original state.
4. A curved path can invert an actor or introduce a seam. Check each facing and the player returning across an edge.
5. A song can start twice or resume after mute when the user switches tabs during decoding. Test late completion and cleanup.

---

## Delivery sequence

| Checkpoint | What someone can evaluate |
| --- | --- |
| 1–2 | A repeatable baseline, faster disk and usable narrow layout |
| 3–4 | A playable Lesson 1 with the original robot, animated pickups, doors and exit |
| 5 | Music and effects in that same build, with independent controls |
| 6 | Complete animated coverage, a hazard showcase and editor parity |
| 7 | Release evidence, reliable loading and a documented fallback |

**First creative decision after checkpoint 4.** Compare one move and one full room in Lesson 1 at normal speed and in Step Mode. Check the turquoise robot against silver floor, the visibility of both chip pickups and key shapes, and the feel of the moving disk. Adjust the shared design here before drawing the entire set.

## 1 · Make the current behavior reproducible

**Files** — `package.json`, `package-lock.json`, `vitest.config.ts`, `playwright.config.ts`, `e2e/lesson.spec.ts`, `e2e/disk.spec.ts`, `src/grid45/application/createGrid45Session.test.ts`, `.github/workflows/deploy-pages.yml`.

**Interface** — Exercise `Grid45Session.step(intent: MoveIntent, ticks: number)`, `undo()`, `restart()` and `getSnapshot(): GameState` with a fake clock. Use the existing file input for the first end-to-end test.

- [ ] Add Playwright as a dev dependency, a `test:browser` script using `playwright test`, and a preview server at `/hypercc/`. Keep `e2e/` out of Vitest discovery. Run `npx playwright install chromium` for the initial browser.
- [ ] Add a session test for Lesson 1. Moving east from the start must set tick 2, leave nine chips and end on cell 1. Undo must restore tick 0, cell 0 and ten chips. Assert no interval starts in manual mode.
- [ ] Add a browser test through Editor → File → Load JSON → Step → Playtest. Verify both adjacent pickups independently using undo, then verify a full win and restart. Obtain a deterministic input fixture by repeatedly routing to the nearest accessible outstanding key or chip, then the exit, translating each edge with `resolveCameraRelativeExits`. Keep solutions out of the live bundle. The reviewed run finished at tick 183 after 92 moves.
- [ ] Use Medium seed 42, default monster counts and 1440 × 900 for a second baseline. Record draw count, time, first and last movement frames and the disk bounds. Capture 390 × 844 and 768 × 1024 separately. Keep generated reports outside source control.
- [ ] Run `npm test -- createGrid45Session` and the browser suite. Require the real atlas request to succeed, ten chips to return on replay and the engine tests to pass. Put `npm test` before the existing Pages build. Commit the baseline as a testing change.

## 2 · Make room for animation

**Files** — `src/grid45/adapters/canvasRenderer.ts`, `src/grid45/adapters/canvasRenderer.test.ts`, `src/grid45/ui/{Grid45App.tsx,sceneLayout.ts,sceneLayout.test.ts,grid45.css}`, `e2e/disk.spec.ts`.

**Interface** — Add `terrainDetail(kind: CellKind, maxEdgePx: number): 'fill' | 'texture'` using the larger projected bounding-box dimension in CSS pixels. Keep hit testing and world position independent of detail.

- [ ] Add failing tests for floor and wall at 15.9 and 16 pixels, hazardous terrain at 12 pixels, one draw for an unchanged snapshot and no canvas dimension writes on a same-size repaint. Run `npm test -- canvasRenderer` to confirm the missing behavior.
- [ ] Assign the backing dimensions only on resize or device scale change. Reset the transform and drawing state explicitly. Consolidate duplicate React draws. Replace the repeated ID search with a set that retains the first matching cell, including preview IDs. Reuse world-space edge samples by immutable geometry identity.
- [ ] Below 16 pixels use distinct material fills for floor and wall. Always retain features, actors, the edge between passable and blocked terrain, and editor overlays. Keep projection and picking identical. Reuse the static layer on an unchanged view. Invalidate it for camera, viewport, artwork, world, terrain and toggle changes.
- [ ] Add failing viewport tests for Home and Editor. Collapse settings and brushes into separate drawers, retain an inventory strip and expose four touch directions. On pointer up, cancel, blur or loss of capture, clear held input. Keep text editing and native controls isolated from gameplay keys.
- [ ] Verify the entire disk is onscreen with drawers closed and at least 300 CSS pixels in diameter at 390 × 844. Test the desktop hint and inventory arcs after Home → Editor → Home. Compare the same scene timing to [the baseline](../../design/hypercc/review.md). Aim for a median below 33 ms on that setup with every objective still readable. Treat this as a proposed performance budget.
- [ ] Run `npm test -- canvasRenderer sceneLayout` and `npm run test:browser -- disk`. Commit the renderer and responsive fixes in separate tested changes. Consider WebGL only if profiling still shows sustained projection or draw stalls after these changes.

## 3 · Separate game events from frame timing

**Files** — `src/grid45/domain/{engine.ts,engine.test.ts,gameEvents.ts}`, `src/grid45/application/{createGrid45Session.ts,createGrid45Session.test.ts}`, `src/grid45/ui/{scenePlayback.ts,scenePlayback.test.ts,Grid45App.tsx,Grid45App.test.tsx}`.

**Interfaces** — Add `advanceWithEvents(state: GameState, intent: MoveIntent): TickResult`, where `TickResult` holds `state: GameState` and `events: readonly GameEvent[]`. Keep `advanceGame` as a state-only wrapper. Add `subscribeTicks(listener: (ticks: readonly TickResult[]) => void): () => void` with no initial replay, alongside the snapshot subscription.

- [ ] Test event order for chip then recovery, two button presses in one tick, blocked movement, a block filling water, a bomb removing an actor, a reusable green key, a real exit and fatal contact. Run `npm test -- engine createGrid45Session` and verify missing events fail.
- [ ] Emit typed move, pickup, door, socket, switch, terrain, push, splash, blast, death and win events at the successful rule branches. Include tick, cell, source actor and relevant kind or color. Preserve the exact old state transitions including early returns. The event stream should remain identical at different display refresh rates.
- [ ] Publish ordered tick results once per action, with a single undo entry for a multi-tick step. Emit no forward events on initial subscription, restart, undo or replacement. Clear active presentation work on those operations, editor changes and unmount.
- [ ] Replace the four-frame counter with `progressAt(nowMs: number, startedMs: number, durationMs: number): number`. Clamp to 0–1. Use a target travel time of 100 ms, anchored to the accepted move. Keep recovery independent. End a late transition at the correct position without queuing stale movement. Let a manual step animate its accepted movement once and settle.
- [ ] Test progress 0, 0.5 and 1 at 0, 50 and 100 ms regardless of frame count. Verify zero extra ticks during animation, instant placement under reduced motion, and cancellation on undo. Run `npm test -- engine createGrid45Session scenePlayback Grid45App` and replay Lesson 1. Commit when replay state and timing still match.

## 4 · Build the first playable art pass

**Files** — `src/grid45/adapters/{spriteAtlas.ts,spriteAtlas.test.ts,canvasRenderer.ts}`, `src/grid45/ui/{Grid45App.tsx,Grid45App.test.tsx}`, `src/grid45/application/createGrid45Session.ts`, `public/artwork/tilesets/hyper/`, `levels/lesson_1.json` (read only), `e2e/lesson.spec.ts`.

**Interfaces** — Add `SpriteFrame` with `image: HTMLCanvasElement`, `insetPx: number` and normalized `pivotX`, `pivotY`. Use `frameFor(clip: SpriteClip, elapsedMs: number, reducedMotion: boolean): SpriteFrame` where a clip contains an array of frames, frame duration and a loop flag. Add `loadWorld(world: MazeWorld): void` to the session to reset to a fresh cloned level without changing the editor draft.

- [ ] Test a sheet with 64-pixel frames and two-pixel padding outside each frame, transparent corners, missing frames and atlas load failure. Verify the mesh reads the actual frame dimensions. A 32-pixel legacy frame should still sample correctly while the new set is incomplete. Run `npm test -- spriteAtlas` to expose missing support.
- [ ] Generate original, transparent orthographic sprites with the built-in image tool. Use the [study](../../design/hypercc/art-study.png) to lock the palette, silhouette and proportions. Generate clean front, back and side masters, then explicit foot-contact and passing poses. Check each pose on a common baseline at 24, 48 and 96 pixels before packing lossless PNGs. Keep diffuse shadows separate. Inspect the animation for drift, mirrored details and edge halos.
- [ ] Implement a versioned sheet manifest with frame rectangles, pivots, durations and a static representative frame per clip. Validate bounds, duplicate IDs, positive durations and coverage. Decode once and cache frame canvases. Eliminate the renderer's hard-coded 32-pixel source. Use cached stills for inventory, palette and hover thumbnails.
- [ ] Draw the new floor, wall, robot, chip, socket, exit and all key and door pairs. Match red to triangle, blue to circle, yellow to square and green to diamond. Use the mesh for floor, wall and door. Draw keys and chips inside their cell with uniform scaling. Check the miniature silhouette in the orbit as well as the projected board.
- [ ] Offer Lesson 1 directly from Home by importing the existing file as raw text and using `loadMazeWorldFromJson`. Keep the generator and editor. Generate must still create a seeded maze after loading a lesson. Restart must reload the active level. Keep a development-only comparison switch while the remaining art is being made.
- [ ] Verify `npm test -- spriteAtlas Grid45App` and `npm run test:browser -- lesson`. Check left and right pickups, key use, a blocked door, the cleared socket, win and restart at both pixel ratios 1 and 2. Compare first, middle and last motion frames. Commit the playable pass when floor joins stay closed, the foot anchor stays steady and the orbit reads 10 → 9 exactly once.

## 5 · Add music and audible feedback

**Files** — `src/grid45/application/ports.ts`, `src/grid45/adapters/{gameAudio.ts,gameAudio.test.ts}`, `src/grid45/ui/{Grid45App.tsx,Grid45App.test.tsx,grid45.css}`, `public/audio/{music,sfx}/`, `e2e/audio.spec.ts`.

**Interface** — Define `AudioPort` with `unlock(): Promise<void>`, `setScene(scene: 'play' | 'playtest' | 'editor' | 'paused' | 'won' | 'lost'): void`, `setLevels(music: number, effects: number): void`, `playEvents(events: readonly GameEvent[]): void` and `dispose(): void`. Levels are 0–1. Use one audio context, two gain buses and at most one active music loop.

- [ ] Write failing tests for no automatic playback before a gesture, repeated unlock, user mute during decode, Help, hidden document, switching between game and editor, rapid restart, rejected resume and missing assets. Run `npm test -- gameAudio`.
- [ ] Use Sound to develop the [music study](../../design/hypercc/five-corners.mp3) into a proposed 75–100 second exploration loop, then produce a contrasting lighter loop, a brief win cue and a softer loss cue. Generate effects separately for pickups, locks, socket, buttons, block pushes, water and bombs. Keep the music behind the cues and leave ordinary recovery ticks silent.
- [ ] Keep lossless originals for production. Export small browser assets and explicit loop points in decoded audio time. Listen across three returns to the beginning for clicks, cuts or drifting rhythm. Compare the mix during a run of rapid pickups. The study alone is too short to use as the complete soundtrack.
- [ ] Unlock from a deliberate play gesture or sound control. Persist mute and separate volumes locally, tolerating unavailable storage. Start music in real-time play, keep editor authoring quiet, and default manual stepping to effects only. Pause on Help or hidden document. Resume only if previously active and still permitted. Keep the same song through quick retries and play a terminal cue only once per result.
- [ ] Use accepted events for one-shot sounds. Pool decoded buffers and suppress stale async starts using a scene generation counter. Cancel pending cues on undo and disposal. Avoid an audio context per render, per tick or per tab.
- [ ] Run `npm test -- gameAudio Grid45App` and `npm run test:browser -- audio`. Check volume persistence, silent play after an injected load error, Strict Mode remounts and one pickup sound for a two-tick step. Commit the audio layer and reviewed exports.

## 6 · Finish the artwork and give hazards a playable home

**Files** — `levels/workshop.json`, `src/grid45/domain/{levelCodec.test.ts,engine.test.ts}`, `src/grid45/adapters/{spriteAtlas.ts,spriteAtlas.test.ts,canvasRenderer.ts}`, `src/grid45/ui/{Grid45App.tsx,Grid45App.test.tsx}`, `public/artwork/tilesets/hyper/`, `e2e/workshop.spec.ts`.

**Interface** — Use existing `CellKind`, `CellFeature`, `MonsterKind`, `Direction` and `EditorPaintTool` as exhaustive keys. Preserve the current level format and the session interface from checkpoint 4.

- [ ] Add a coverage test requiring an intentional rendering choice for ten terrain values including void, 17 nonempty features, seven actor or block kinds, four player facings and all 35 palette tools. Empty space and the remove-cell tool need explicit handling. Confirm it fails on remaining placeholders.
- [ ] Create a compact, solvable workshop in the editor. Give boots and water or fire a safe introduction, include a block-to-water interaction and a switch, and use isolated test fixtures for the other hazards and actor directions. Test JSON round-trip, a safe route to the exit and a failing route without boots.
- [ ] Generate the remaining clips from the [art table](../../design/hypercc/review.md). Keep switches, pop-up walls, fire, water and collected terrain synchronized with the effective state. Give the six moving creature kinds distinct silhouettes. Retain the projected heading and bounce markers. Test the ant's east and west explicitly because the BMP has a special row mapping.
- [ ] Use stable actor IDs and tick events for pop, splash, blast and disappearance. A pushed block should line up with its cell at both ends. Display final terrain immediately when effects are disabled. Keep still editor icons, actual brush direction and transparent overlays consistent after rotation, pan, undo and reload.
- [ ] Run `npm test -- engine levelCodec spriteAtlas Grid45App` and `npm run test:browser -- workshop`. Review the gallery, read small locks in grayscale and verify each key shape against its door. Use the new art by default only when every entry is covered. Keep the renderer's simple fallback usable independently of the old BMP. Commit this checkpoint.

## 7 · Verify and release

**Files** — `README.md`, `.github/workflows/deploy-pages.yml`, `e2e/release.spec.ts`, `docs/design/hypercc/release-checks.md`. If the generation test below fails, also use `src/grid45/adapters/world.worker.ts`, `src/grid45/application/createGrid45Session.ts` and its tests.

- [ ] Time generation of Large seed 9 and Huge seed 8 in a browser with music active. If it blocks input for more than 250 ms, move `createGrid45World` off the UI thread in a separate tested change. Use request IDs to ignore stale results. Check the same serialized level and initial actors before and after. Test cancellation, generator failure and preservation of the previous game.
- [ ] Run the full suite from a clean install on Node 24. Test Chromium, WebKit and Firefox under the Pages subpath. Test high pixel density, a real phone, keyboard focus, touch cancellation, hidden tabs, reduced motion, absent audio and corrupt atlas requests. Record failures and missing device coverage separately.
- [ ] Re-run both lessons and the five-size generation sample. Compare rendering medians and slow frames on the same machine with identical seeds, monsters, viewport and camera movement. Include a busy scene and an idle scene. Verify no audio or animation work accumulates after repeated editor/playtest transitions.
- [ ] Add browser smoke coverage before deployment. Update the README with actual controls, lessons, editor import/export, art and audio provenance, tests and fallback behavior. Keep authoring masters and diagnostic fixtures outside the site build.
- [ ] Commit and push the verified release. Check the Pages run and open the deployed game. Verify new media requests, one pickup, sound controls, replay and editor return. If a release breaks play, revert the offending checkpoint and verify the restored build.

## Scope after this release

A campaign, scoring, new movement rules, additional generated hazards and a GPU renderer are separate decisions. The immediate measure of success is a readable, responsive game in which the same input still solves the same puzzle, with motion and music that remain comfortable over repeated attempts.
