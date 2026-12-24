# HyperCC

[Play HyperCC](https://joshua-bone.github.io/hypercc/) · [Clockwork Isles](levels/clockwork/) · [Workshop](levels/workshop.json) · [Artwork and soundtrack](docs/design/hypercc/production.md) · [Release checks](docs/design/hypercc/release-checks.md)

Guide a wind-up robot around a hyperbolic maze. Five square cells meet at each vertex. The disk moves around you, so a turn that looks straight from one spot can look different after a step.

Watch a key as you approach it. Its bow, shaft and teeth share the color of its lock. The bow also matches the shape of the lock. The closer tiles reveal compass marks and inlaid corners. Light falls from the upper left as the maze turns.

![Lesson 1 with the wind-up robot between two gold chips and the four pairs of colored gates](docs/design/hypercc/lesson.png)

## Play

- **Lesson 1** opens immediately. Try moving left or right to collect the first of ten chips. Match keys to locks by color and shape. Green keys are reusable. Collect every chip to pass the socket, then enter the blue exit.
- **Workshop** teaches equipment, fire, water, a crate and a green switch. Follow the hint under the disk. Restart Map restores the same puzzle.
- **Clockwork Isles** has 20 levels. On Home, pick a level and press **Play level**. On a narrow screen open **Options** first. Each opening tile has a hint. **Next level** continues after a win. Every level is available from the start. The browser remembers completed levels and selects the first unfinished one on reload when storage is available.
- **Maze generator** offers five sizes and adjustable monster counts. Leave Seed blank for a new maze or repeat a seed with the same settings. Random monsters can make a route impossible. Large mazes can take several seconds. You can cancel and keep your game.

| Action | Keyboard | Narrow screen |
| --- | --- | --- |
| Move relative to the view | Arrows or WASD | Tap or hold an arrow |
| Start real time | Move or press Space | Move |
| Step Mode | Move for up to two ticks, Space for one tick, Z to undo the whole step | Open Options, enable Step Mode, then use the arrows, Wait or ↶ |
| After a win or loss | Enter or Space activates the highlighted button | Next level or Play Again |

**Sound** opens the mixer. A play gesture or opening the mixer enables audio. Five Corners accompanies Lesson 1 and Orbit accompanies other maps. Music pauses in Help and hidden tabs. Step Mode plays effects only. Mute and separate volume settings persist when local storage is available. The game respects the system reduced-motion preference.

## Clockwork Isles

| Levels | Chapter | Challenge | Reference actions |
| --- | --- | --- | ---: |
| 1–5 | First Steps | Collect chips, match locks and plan a one-way crossing | 6–21 |
| 6–10 | The Foundry | Switch paths, find equipment and use crates to bridge water and clear bombs | 22–33 |
| 11–15 | Patrols | Time crossings, reverse tanks and lure Teeth into a trap | 34–41 |
| 16–20 | The Orrery | Coordinate distant switches, one-way paths and multiple patrols | 50–82 |

The [level guide](levels/clockwork/) lists each puzzle. The counts come from tested Step Mode solutions. Each move or one-tick wait counts as one action. Other routes can work.

## Make a level

Open **Editor**, then **Tools** on narrow screens. Use **File → Use Play Map** to copy the Home map, **Load JSON** or a dropped file to import a level, and **Save JSON** to download a `hypercc-level` version 2 file. Keep a saved copy before leaving the page.

- Assign brushes with left and right click. Drag to paint, or use Bucket Fill. Comma and period rotate creature brushes. Ctrl/Cmd+Z undoes an edit.
- Pan with middle drag or Ctrl/Cmd-drag. Double middle click centers a cell. Q and E orbit the camera.
- **Playtest** uses a separate game session. Escape returns to the draft. The editor stays silent while painting.

## Development

Use Node 24. The project uses Vite, React, TypeScript and Canvas 2D. The simulation runs at 10 ticks per second. The renderer interpolates accepted moves and Web Audio plays cues from the same events.

```sh
npm ci
npm run dev
```

For a production preview and checks, run these commands from the repository root.

```sh
npm test
npm run build
npx playwright install chromium webkit firefox
npm run test:browser
ALL_BROWSERS=1 npm run test:browser
npm run preview
```

Playwright runs its own preview at `/hypercc/`. Pushes to main run unit tests, a production build and Chromium browser checks before publishing `dist/` to GitHub Pages. The game uses relative asset URLs. The [renderer](src/grid45/adapters/canvasRenderer.ts) draws curved terrain and animated objects on separate canvases. The [artwork](src/grid45/adapters/art/) is part of the JavaScript bundle and needs no image downloads. Unavailable audio leaves gameplay usable. A failed generation leaves the prior level intact.
