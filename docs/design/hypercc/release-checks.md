# HyperCC release checks

December 23, 2026 · [Implementation plan](../../superpowers/plans/2026-12-23-hypercc-presentation.md) · [Production assets](production.md)

## Playability

- Lesson 1 starts with ten chips. The two adjacent pickups work separately after undo. The browser replay wins at tick 183 after 92 directional actions, then restarts with ten chips.
- Workshop has 40 cells. A 21-action replay wins at tick 41 after both equipment pickups, a crate splash, the green switch, two chips and the socket. Going south immediately kills the player. A JSON export and re-import preserves the solution.
- [Clockwork Isles](../../../levels/clockwork/) contains 20 levels. The [route test](../../../src/grid45/application/clockwork.test.ts) exports and reloads each map, then replays its [inputs](../../../e2e/clockwork-routes.json) in the engine. The letters are compass directions relative to the view and a dot waits one tick. The runs cover all equipment, gates, terrain, switches and creature types.
- The [size check](../../../src/grid45/application/clockworkSize.test.ts) opens every gate and ignores hazards, then calculates the shortest walk through all chips to the exit. That lower bound must grow at each level and reach at least ten times the corresponding original solution length. A separate reachability check makes sure the socket guards the only path to the exit.
- [Browser checks](../../../e2e/clockwork.spec.ts) cover campaign progress, touch play, socket removal, key colors and the position of a moving ball on both sides of its recovery tick.
- The five generated sizes each passed ten structural checks using seeds 1 through 9 and 42 with default monster counts. This checks the room graph. Monsters can still block a solution.

| Size | Cells | Chip range |
| --- | ---: | ---: |
| Tiny | 760 | 6–7 |
| Small | 973 | 8–9 |
| Medium | 1,253 | 11–12 |
| Large | 1,641 | 14–15 |
| Huge | 2,497 | 16–17 |

## Rendering time

Local headless Chromium on Apple Silicon, 1440 × 900, pixel ratio 1. Medium seed 42 used a 106 px top inset and 434 px left inset. After a warmup, the test took 16 samples, each on its own animation frame. Moving samples interpolated an east move from cell 0 to 1 in sixteenths. The busy variant placed 20 of each configurable monster type. Times cover resizing the two canvases and issuing drawing commands.

| Scene | Median | Maximum |
| --- | ---: | ---: |
| Still, two actors | 0.4 ms | 0.5 ms |
| Moving, two actors | 3.3 ms | 4.3 ms |
| Moving, 80 actors | 3.65 ms | 5.4 ms |

These are CPU timings for one run. They exclude browser compositing and display presentation. The median and maximum depend on browser load. The figures do not establish a sustained frame rate.

## Earlier maze generation check

In a running game, time from clicking Generate Maze until a zero-delay timer fired fell from 3,341 to 4.9 ms for Large seed 9 and from 8,351 to 2.2 ms for Huge seed 8. Both returned the requested seed. This measures the UI stall. The worker still spends seconds constructing some mazes. Browser tests cover cancellation and a failed worker request.

## Release coverage

Run the [README commands](../../../README.md#development) on Node 24. The release suite exercises Chromium, WebKit and Firefox at the Pages subpath. Checks include the seed 42 count, editor import, undo, both puzzle solutions, restarting, 390 × 844 and 768 × 1024 layouts, double-density touch input, cancellation, manual wait and undo, and reduced motion. Drawing checks reject image draws and unequal scale factors, verify all 35 editor icons, measure the robot’s footprint on a round trip and sample the animated layer independently of the terrain. A pixel test checks the lit side of the pink ball in all four orientations. Audio tests count browser source starts, exercise a simulated visibility change, repeat the editor and playtest cycle and inject unavailable audio. The local listening check covered three returns to the start of each music loop.

No physical phone was available. Browser touch emulation leaves device-specific performance, hardware audio policies and mobile browser chrome unverified.

After a main push, check the Pages workflow and compare the live script, stylesheet, worker and eleven MP3s with the build. Play the first pickup and both lessons, open Sound, restart, and return from Editor. If a release breaks play, revert the offending commit and rerun the checks before publishing the correction.
