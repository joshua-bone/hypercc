# HyperCC production artwork and sound

[Concept and music studies](study-notes.md) · [Vector artwork](../../../src/grid45/adapters/art/) · [Mixer](../../../src/grid45/adapters/gameAudio.ts)

## Artwork

HyperCC draws a celestial instrument in brass, enamel and blue stone. The ring around the Poincaré disk stays still. The engraved floor, beveled walls and gate struts move with their cells. The wind-up robot stays at the center while keys, chips and creatures pass through the field of view.

![The opening view of Lesson 1](lesson.png)

### Drawing the disk

- The [renderer](../../../src/grid45/adapters/canvasRenderer.ts) projects the four vertices of each cell and draws the geodesic between each pair as a circle arc or a straight diameter. Only nearly straight segments use a subpixel chord approximation. The editor converts the pointer and vertices to Klein coordinates, where the same boundaries are straight.
- The [lens](../../../src/grid45/adapters/art/lens.ts) uses the inscribed circle of a regular square in the {4,5} tiling. For projected center distance `r`, disk radius `R` and centered inradius `a` in disk units, the available diameter is `2 R a (1 − r²) / (1 + a r)`. A turn leaves the radius unchanged. Each object uses a single uniform scale.
- Distance and CSS pixel size control two continuous fades. Near the rim, small colored marks identify chips and keys, with arrows for moving hazards. As the cell grows, its bevel and material appear. Near the center the face of a lock reveals screws, and the floor shows fine marks on the compass dial.
- [Terrain](../../../src/grid45/adapters/art/terrain.ts) stays on the lower canvas until the view, layout or map changes. The upper canvas draws the ripples, flames, [items](../../../src/grid45/adapters/art/objects.ts), [creatures](../../../src/grid45/adapters/art/creatures.ts), [robot](../../../src/grid45/adapters/art/robot.ts) and [event effects](../../../src/grid45/adapters/art/effects.ts). Both canvases track device pixel density. The browser composites them directly.
- The steel chip socket and colored doors share the same curved gate frame. The empty chip recess stays square even at the rim. Keys use their lock's enamel throughout the bow, shaft and teeth.
- [Monster motion](../../../src/grid45/adapters/actorMotion.ts) follows each creature's own recovery interval. Travel lasts 200 ms for ordinary patrols and 400 ms for Teeth. The camera can move independently. Turns take the short way around, and a tank can reverse during a crossing. Pushes, impacts and manual steps settle in 100 ms.
- Actors and camera follow geodesics between accepted simulation states. Motion of the feet, arms, scarf and wind-up key comes from separate parts. Reduced motion skips travel, idle animation and bursts. The [editor and inventory thumbnails](../../../src/grid45/adapters/art/icons.ts) use the same drawing functions at a fixed detail level.

### Light and shadow

The [light direction](../../../src/grid45/adapters/art/lighting.ts) is fixed at (−0.6, −0.8) in screen coordinates. A local transform maps it into each part’s frame before drawing. The metal on the helmet reflects light from the upper left even when the robot faces west. Rounded objects have offset highlights, metal has bands of reflected light, and each wall facet brightens according to the direction it faces. Cast shadows fall down and right. Neighboring wall shadows use a single combined outline. Fire, sparks, the exit and the robot’s eyes also emit their own light.

## Audio

Sound generated the original instrumental tracks, result cues and seven individual effects. The first song extends the [Five Corners study](five-corners.mp3) with a 55-second continuation. The second is a separate composition for Workshop and generated mazes. The music masters remain lossless outside the build. Only the MP3s under [audio](../../../public/audio/) ship.

| File | Preparation | In-game use |
| --- | --- | --- |
| corners.mp3 | Join the study to the continuation, loop period 87.915 s | Lesson 1 |
| orbit.mp3 | Loop period 76.2 s, +2 dB | Other levels |
| won.mp3, lost.mp3 | Short one-shots | Completion and death |
| pickup.mp3, unlock.mp3, socket.mp3 | +3, +5 and +31 dB respectively | Items, opening doors and clearing the socket |
| switch.mp3, push.mp3, splash.mp3, blast.mp3 | +6, 0, 0 and −3 dB respectively | Switch, block, water and bomb events |

The music exports place a 220 ms quarter-sine crossfade of the tail and head at the start of each file. The loop runs from zero to the decoded buffer duration. The MP3 encoder uses LAME quality 3 for music. The one-shots are mono 32 kHz, quality 2 with short edge fades. The default music and effects gains are 28% and 65%. The result cues use the effects bus so they can also play in Step Mode.

## Sound prompts

- **corners** (55 s requested) Continue this playful FM mallet and reed lead puzzle instrumental with the same plucky bass and rim click pulse. Let them trade a new syncopated response over that steady groove, then return to the opening texture for a seamless loop. No fade, silence, voice or effects.
- **orbit** (84 s requested) Original instrumental early nineties computer maze music, gentle 100 bpm swing, rounded FM electric piano, pizzicato bass, wooden mallet counterpoint and brushed ticks. Airy, sunny and quietly clever. A lilting opening, a spacious contrasting passage, then a return to the opening groove for a seamless repeat. Constant level, no fade, no vocals.
- **won** (2.5 s requested) Short original victory music cue, brisk happy leaping FM marimba and synth brass answering with a joyful resolved flourish, clean decay. No voice.
- **lost** (1.8 s requested) Short original comical game loss music cue, gentle descending muted FM reed and plucked bass, soft rounded ending, no voice.
- **pickup** (0.45 s requested) One short bright arcade microchip pickup sound, tiny electronic glass ping with crisp attack and fast decay, dry isolated, no music.
- **unlock** (0.65 s requested) Small brass key turning in a metal latch, crisp click then a chunky spring release. Isolated game sound effect.
- **socket** (0.8 s requested) Arcade security gate retracting, tiny electric motor whirr then a small metal clunk. Isolated game effect.
- **switch** (0.35 s requested) Single dry snappy plastic push button click, close up, no voices.
- **push** (0.5 s requested) One small heavy crate sliding a short distance on stone with a soft thump at the end. Dry game effect.
- **splash** (0.75 s requested) One compact water splash and quick bubble, clean isolated game effect.
- **blast** (0.9 s requested) One punchy cartoon bomb pop with low rumble and quick gritty decay, dry game effect.

## Archived image prompts

The first artwork pass used these prompts for seven imagegen sheets. They remain here as design history. The current game uses the original vector drawings described above.

### robot.png

```text
Create a production sprite sheet on a transparent background for the original teal wind-up robot from the reference, matching the cute chunky design, red boots, brass key on its head, dark faceplate, ivory pixel eyes and crisp 1990s low resolution pixel art. ONLY the robot, no board. Square image. Strict 4 columns by 4 rows of 16 separate equally spaced figures arranged in equal square cells, each centered with plenty of clear space on every side. No grid lines, no shadows or text. Pixel-perfect orthographic walk animation.
Row 1: four poses robot facing DOWN toward viewer, front. Columns 1 to 4: standing both boots on ground, left boot forward, passing, right boot forward.
Row 2: four walk cycle poses in profile facing RIGHT, standing, stride, passing, opposite stride.
Row 3: four walk cycle poses facing UP, showing only the BACK of robot with tiny vent slots on back of his head instead of face. Standing, stride, passing, opposite stride.
Row 4: four walk cycle poses in profile facing LEFT, standing, stride, passing, opposite stride.
Maintain consistent figure size and expression, no perspective drift. Each of the 16 wind-up toys fits completely in its own cell including the key on top. Clean alpha transparency.
```

### poses.png

```text
Transparent square original pixel art game sprite sheet. EXACT 4 columns x 4 rows, each figure centered in its own square with clear generous margin all around. Same little mint wind-up robot with brass key, dark visor, tiny cream eyes, red boots and black outline as reference. NO walking animation. Keep feet side by side planted firmly on ground, fixed size. No shadows, ground, borders or captions. Clean opaque pixels.
TOP ROW: four standing poses facing viewer, RIGHT profile, BACK with vents, LEFT profile. Brass winding key on his head has turned side on so looks like a tiny straight gold stake.
2ND ROW: four idle poses in same order, front, right, back with vents, left. Both feet planted. Winding key turned partway. Eyes blink closed into short lines.
3RD ROW: four frames of happy facing viewer victory celebration, arms halfway up, arms fully raised, gold star sparkle near raised hands, eyes smiling arms raised.
4TH ROW: four facing viewer robot malfunction animation poses, surprised, sputter little gray smoke, slumped, down sitting with x eyes, winding key droops to one side.
Strict square grid same proportions.
```

### swim.png

```text
Make a production game sprite sheet in the same crisp chunky pixel art as the reference. Transparent square image. ONLY 16 isolated sprites in a very regular 4x4 arrangement, exactly four equal columns and four equal rows. Each sprite centered inside its own square, generous transparent margins on ALL sides, fully separated, no lines, no shadows, no text. Each row shows four frames of a different looping sprite animation. Clean strong near-black outlines, bold solid saturated colors and 2-step highlights, perfect for 32px. The very same original little turquoise wind-up robot, brass key on top of his head, dark visor and ivory eyes from reference. He is swimming! Replace boots and lower half with little blue and cyan water ripples around his body. Head and paddling hands visible. In each row four animated stroke poses with alternating raised hands making little splashing droplets.
Row 1: four swims facing down toward viewer with face visible.
Row 2: four swims facing RIGHT, profile.
Row 3: four swims facing UP, back of head with vent slots instead of face.
Row 4: four swims facing LEFT, profile.
Matching directions to reference. No background except the ripples, no legs.
```

### items.png

```text
Make a production atlas with exactly 16 separate chunkily outlined low-res pixel art inventory icons, based on the reference's sweet original puzzle game sprites. Square image. 4 columns x 4 rows tightly consistent aligned grid. Transparent background, each separate object centered in equal cells with wide transparent gutters on all sides. No board, no text, no labels, no robot. All are seen straight on in a crisp 1990s desktop computer game 32x32 style. Bright highlights at upper left, dark outline and bevels, compact and iconic.
First row, four big colorful horizontal KEYS with different heads, all pointing to the right: red triangular head key, cyan blue circular head key, yellow square head key, green diamond head key.
Second row, four square steel security DOORS with matching large colorful lock plates and obvious black keyhole cutout: red triangular badge door, blue circular badge door, yellow square badge door, green diamond badge door.
Third row: gold CPU microchip with silver pins as in the reference, an empty black square microchip socket surrounded by silver contacts, a cobalt electric blue portal formed by concentric squares as in the reference, a shiny round black bomb with a short sparking fuse.
Fourth row: turquoise diving flippers, a pair of red and orange fireproof boots, raised lime green pushbutton on chunky gray disk, raised deep blue pushbutton on chunky gray disk.
Every item entirely within its own cell. No extraneous details, no captions.
```

### tiles.png

```text
Make a SQUARE production texture atlas, exactly FOUR columns by FOUR rows of perfect square game tile textures touching edge-to-edge filling the entire image. No gaps, no gutters, no margins and no corner rounding. All 16 cells are the same size and each cell is ONE texture only. Use the same chunky 1990s Windows pixel art, materials, colors and lighting as the terrain at bottom right of reference. Orthographic top-down. Crisp pixel clusters. No characters, text, shadows outside tiles, or board.
ROW ONE: first a very quiet light cool silver steel FLOOR panel with subtle edge bevel, small corner screws and smooth empty center; second a contrasting dark SLATE BLUE raised WALL with thick lit silver-blue upper bevel and dark lower edge; third a richly textured brown DIRT tile; fourth a grey GRAVEL tile with small charcoal stones.
ROW TWO: FOUR animation frames of ultramarine blue water, with bright broken sweeping cyan pixel ripple lines gradually moving right from frame to frame. Fill each cell with water to its edges.
ROW THREE: FOUR animation frames of vivid tall orange and yellow campfire flame shapes flickering on the same charcoal base. Vary tips and height. One fat iconic fire per square.
ROW FOUR: first a mint green striped outline surrounding an empty silver floor tile (toggle floor); second a solid dark green raised steel wall edged in lime green hazard stripes (toggle wall); third silver floor inset with a small round pressure plate in its middle (pop up wall); fourth a chunky brown crate braced with dark iron corners (pushable block). Straight clean equal divisions at exact quarters.
```

### creatures.png

```text
Make a production game sprite sheet in the same crisp chunky pixel art as the reference. Transparent square image. ONLY 16 isolated sprites in a very regular 4x4 arrangement, exactly four equal columns and four equal rows. Each sprite centered inside its own square, generous transparent margins on ALL sides, fully separated, no lines, no shadows, no text. Each row shows four frames of a different looping sprite animation. Clean strong near-black outlines, bold solid saturated colors and 2-step highlights, perfect for 32px. All viewed from DIRECTLY OVERHEAD, every creature points UP, toward the north (top) of the page. Same orientation throughout. No robots.
Row 1: scarlet red mechanical ant, large red head with two antennae at TOP of sprite, black segmented body red legs doing alternating tripod gait.
Row 2: steel blue military toy tank, yellow hatch, long cannon pointing straight UP. Rubber track tread pattern moves from frame to frame.
Row 3: violet and lilac manta ray glider with bright lemon yellow triangular nose at the top, long tail at bottom. Wing fins expand, sweep back, open, bank, same heading.
Row 4: lime green alien jaw-trap beetle monster with curved white fangs pointing forward toward top and angry white eyes, opening jaws, widest bite, jaws close, snap shut.
The topmost parent edge of every sprite points UP. Exactly 4x4.
```

### effects.png

```text
Make a production game sprite sheet in the same crisp chunky pixel art as the reference. Transparent square image. ONLY 16 isolated sprites in a very regular 4x4 arrangement, exactly four equal columns and four equal rows. Each sprite centered inside its own square, generous transparent margins on ALL sides, fully separated, no lines, no shadows, no text. Each row shows four frames of a different looping sprite animation. Clean strong near-black outlines, bold solid saturated colors and 2-step highlights, perfect for 32px. No robots. Only the following sixteen new game sprites.
Row 1: four phases of bright magenta glossy superball, round, squash a bit, round with white highlight, bright pink pulse.
Row 2: four frames of round orange and yellow fireball, small white center with red-orange swirling tails curling clockwise, keep shape round like a tiny flaming sun and spin.
Row 3: first cell only is dark royal blue square hint plaque with large bright white question mark. Second cell is a gold starburst with small sparkles. Third cell is expanding gold glints. Fourth cell sparse little sparks.
Row 4: first two are a small turquoise blue water splash crown then exploded spray of droplets. Last two are a cartoon bomb explosion sprite, first bright yellow red spiky ball of fire then black smoke and orange embers.
Make a precisely aligned 4x4 square sheet.
```
