# HyperCC

[Play HyperCC](https://joshua-bone.github.io/hypercc/) · [Clockwork Isles](levels/clockwork/) · [Artwork and soundtrack](docs/design/hypercc/production.md) · [Release checks](docs/design/hypercc/release-checks.md)

Explore the 20 levels of **Clockwork Isles** with a wind-up robot. Five square cells meet at each vertex. The disk moves around you, so a turn that looks straight from one spot can look different after a step.

Watch a key as you approach it. Its bow, shaft and teeth share the color of its lock. The bow also matches the shape of the lock. The closer tiles reveal compass marks and inlaid corners. Light falls from the upper left as the maze turns.

![First Light with the numbered campaign chapters and a view of the great hall](docs/design/hypercc/clockwork.png)

## Play

The game opens on your first unfinished level. Move left or right to pick up a chip in **First Light**. Search the three galleries and look for gravel at their entrances when you want to return. Collect every chip, pass through the steel socket and enter the blue exit. Keys match locks by color and shape. Green keys are reusable.

Choose a numbered level to jump to it, or **Next level** after a win. On a phone, open **Levels** for the campaign grid and Step Mode. Gold marks the current level. Check marks record completed levels in this browser when local storage is available. The expanded campaign keeps its own record separate from the original short levels.

**Menu** opens Lesson 1, Workshop, the editor and the random maze generator. Workshop teaches equipment, fire, water, crates and switches. The generator offers five sizes and adjustable monster counts. Leave Seed blank for a new maze or repeat a seed with the same settings. Random monsters can make a route impossible. You can cancel generation and keep your game.

| Action | Keyboard | Narrow screen |
| --- | --- | --- |
| Move relative to the view | Arrows or WASD | Tap or hold an arrow |
| Start real time | Move or press Space | Move |
| Step Mode | Move for up to two ticks, Space for one tick, Z to undo the whole step | Open Levels, enable Step Mode, then use the arrows, Wait or ↶ |
| After a win or loss | Enter or Space activates the highlighted button | Next level or Play Again |

**Sound** opens the mixer. A play gesture or opening the mixer enables audio. Five Corners accompanies Lesson 1 and Orbit accompanies other maps. Music pauses in Help and hidden tabs. Step Mode plays effects only. Mute and separate volume settings persist when local storage is available. The game respects the system reduced-motion preference.

## Clockwork Isles

| Levels | Chapter | Challenge | Reference actions |
| --- | --- | --- | ---: |
| 1–5 | First Steps | Collect chips, match locks and plan a one-way crossing | 63–228 |
| 6–10 | The Foundry | Switch paths, find equipment and use crates to bridge water and clear bombs | 250–380 |
| 11–15 | Patrols | Time crossings, reverse tanks and lure Teeth into a trap | 384–468 |
| 16–20 | The Orrery | Coordinate distant switches, one-way paths and multiple patrols | 558–931 |

The [level guide](levels/clockwork/) lists each puzzle. The counts come from tested Step Mode solutions. Each move or one-tick wait counts as one action. Other routes can work.

## Make a level

Open **Menu → Editor**, then **Tools** on narrow screens. Use **File → Use Play Map** to copy the Home map, **Load JSON** or a dropped file to import a level, and **Save JSON** to download a `hypercc-level` version 2 file. Keep a saved copy before leaving the page.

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
