# HyperCC release checks

December 23, 2026 · [Implementation plan](../../superpowers/plans/2026-12-23-hypercc-presentation.md) · [Production assets](production.md)

## Playability

- Lesson 1 starts with ten chips. The two adjacent pickups work separately after undo. The browser replay wins at tick 183 after 92 directional actions, then restarts with ten chips.
- Workshop has 40 cells. A 21-action replay wins at tick 41 after both equipment pickups, a crate splash, the green switch, two chips and the socket. Going south immediately kills the player. A JSON export and re-import preserves the solution.
- The five generated sizes each passed ten structural checks using seeds 1 through 9 and 42 with default monster counts. This checks the room graph. Monsters can still block a solution.

| Size | Cells | Chip range |
| --- | ---: | ---: |
| Tiny | 760 | 6–7 |
| Small | 973 | 8–9 |
| Medium | 1,253 | 11–12 |
| Large | 1,641 | 14–15 |
| Huge | 2,497 | 16–17 |

## Timing

Local headless Chromium on the same Apple Silicon Mac, 1440 × 900, pixel ratio 1. Each pair uses Medium seed 42, a 106 px top and 434 px left inset, one warmup and 16 measured draws. Moving samples interpolate an east move from cell 0 to 1 in sixteenths. The busy variant places 20 of each configurable monster type. Times include resize and drawing calls. They exclude display presentation and are sensitive to browser load. The old numbers here are a paired rerun of the pre-update implementation. The [initial review](review.md) used a separate run.

| Scene | Previous median / max | Updated median / max |
| --- | ---: | ---: |
| Still, two actors | 76.7 / 85.4 ms | 0.3 / 0.4 ms |
| Moving, two actors | 66.1 / 71.0 ms | 7.0 / 68.9 ms |
| Moving, 80 actors | 64.6 / 70.8 ms | 7.6 / 72.9 ms |

The renderer caches a settled background and draws changing views directly to the display canvas. Rebuilding the terrain cache at the end of movement can still take longer than the 33 ms median target. The samples measure CPU time inside draw calls and do not establish a sustained frame rate.

In a running game, time from clicking Generate Maze until a zero-delay timer fired fell from 3,341 to 4.9 ms for Large seed 9 and from 8,351 to 2.2 ms for Huge seed 8. Both returned the requested seed. This measures the UI stall. The worker still spends seconds constructing some mazes. Browser tests cover cancellation and a failed worker request.

## Release coverage

Run the [README commands](../../../README.md#development) on Node 24. The release suite exercises Chromium, WebKit and Firefox at the Pages subpath. Checks include the seed 42 count, editor import, undo, both puzzle solutions, restarting, 390 × 844 and 768 × 1024 layouts, double-density touch input, cancellation, manual wait and undo, and reduced motion. Audio tests count real browser source starts, exercise a simulated visibility change, repeat the editor and playtest cycle, and inject unavailable audio and corrupt artwork. The local listening check covered three returns to the start of each music loop.

No physical phone was available. Browser touch emulation leaves device-specific performance, hardware audio policies and mobile browser chrome unverified.

After a main push, check the Pages workflow and compare the live script, stylesheet, worker, seven PNGs and eleven MP3s with the build. Play the first pickup and both lessons, open Sound, restart, and return from Editor. If a release breaks play, revert the offending commit and rerun the checks before publishing the correction.
