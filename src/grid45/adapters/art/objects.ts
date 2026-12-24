import { doorColorFromFeature, keyColorFromFeature, type CellFeature, type KeyColor } from '../../domain/model'
import { localLight, shadowPoint } from './lighting'
import { at, box, brass, circle, globe, gold, ink, layer, light, line, oval, pale, plane, radialTicks, reflection, shadow, shape, star, tau, wash, type Pen } from './drawing'
import { fade, type Lens } from './lens'
import type { Stone } from './terrain'

const gems: Record<KeyColor, [string, string, string]> = {
  blue: ['#acf8ff', '#248bff', '#152b95'],
  green: ['#deff8d', '#6ad542', '#07713d'],
  yellow: ['#fffac2', '#ffcb23', '#b86107'],
  red: ['#ffb99a', '#ff4e44', '#b21935'],
}

function jewel(ctx: Pen, color: KeyColor, y: number) {
  return wash(ctx, -y, y, ...gems[color])
}

const bows = {
  red: 'M0 -51 L49 39 -49 39Z',
  green: 'M0 -53 L50 0 0 53 -50 0Z',
  yellow: 'M-44 -44 H44 V44 H-44Z',
}
const shaft = 'M-14 -7 H43 Q51 -7 50 0 V20 H39 V9 H30 V16 H20 V6 H-14Z'

function bow(ctx: Pen, color: KeyColor, size: number, hole: boolean) {
  at(ctx, { x: 0, y: 0 }, size, 0, () => {
    const fill = globe(ctx, 0, 0, 48, ...gems[color])
    if (color === 'blue') {
      circle(ctx, 0, 0, 47, fill, ink, 7)
      reflection(ctx, 0, 0, 40, 1.5, '#e6ffff', 4)
      if (hole) circle(ctx, 0, 0, 21, ink, '#b8edf7', 3)
    } else {
      const form = bows[color]
      shape(ctx, form, fill, ink, 7)
      at(ctx, { x: 0, y: 0 }, 83, 0, () =>
        shape(ctx, form, undefined, wash(ctx, -46, 46, '#ffffe8', '#ffffef9c', '#36162261'), 4))
      if (hole) at(ctx, { x: 0, y: color === 'red' ? 6 : 0 }, 42, 0, () => shape(ctx, form, ink, gems[color][0], 4))
    }
  })
}

function chip(ctx: Pen, lens: Lens, time: number, socket: boolean) {
  const metal = gold(ctx)
  // The pin count and notch are shared by the empty socket and its chip.
  for (let i = 0; i < 4; i++) {
    const sun = localLight(ctx.getTransform())
    for (const x of [-22, -7.4, 7.4, 22]) {
      box(ctx, x - 4.3, -48, 8.6, 17, 2.7, socket ? '#84abc1' : '#ffdd89', ink, 2.8)
      if (lens.trim) line(ctx, x + sun.x * 2, -45, x + sun.x * 2, -37, pale, 1.4)
    }
    ctx.rotate(Math.PI / 2)
  }
  box(ctx, -37, -34, 74, 75, 10, socket ? '#081623' : '#995124', ink, 4)
  box(ctx, -37, -38, 74, 73, 10, socket ? wash(ctx, -37, 37, '#9ebccd', '#628198', '#264660') : metal, ink, 3)
  box(ctx, -29, -30, 58, 57, 7, socket ? '#081424' : '#fa9615', socket ? '#c4ece9' : '#98481b', 2)
  if (socket) {
    box(ctx, -21, -22, 42, 41, 4, '#183148', '#456479', 1.3)
    layer(ctx, .68 + Math.sin(time * .004) * .2, () => {
      shape(ctx, 'M-12 -6 L0 5 12 -6', undefined, '#91d9e5', 5)
    })
  } else {
    box(ctx, -24, -25, 48, 46, 5, wash(ctx, -25, 22, '#fff496', '#ffd132', '#ec8313'), pale, 1.6)
    shape(ctx, 'M0 -20 L7 -7 19 -2 7 4 0 17 -6 4 -18 -2 -6 -7Z', '#a35314', '#fff6a5', 1.4)
    star(ctx, .5, -2, 12, '#fffbc0')
  }
  layer(ctx, lens.fine, () => {
    for (const dx of [-30, 30]) for (const dy of [-31, 28]) circle(ctx, dx, dy, 1.9, ink)
    const sun = localLight(ctx.getTransform())
    if (!socket) star(ctx, sun.x * 36, sun.y * 36, 6 + 5 * Math.sin(time * .0037), '#fff')
  })
}

function key(ctx: Pen, color: KeyColor, lens: Lens, time: number) {
  ctx.rotate(-.62)
  const [shine, enamel, shade] = gems[color]
  const metal = plane(ctx, 15, 3, 16, enamel, enamel, shade)
  shape(ctx, shaft, metal, ink, 4)
  line(ctx, -4, -2.5, 45, -2.5, shine, 2)
  box(ctx, 1, -11, 9, 22, 2.5, jewel(ctx, color, 10), ink, 2.2)
  at(ctx, { x: -22, y: 0 }, 100, .62, () => {
    bow(ctx, color, 57, true)
    const sun = localLight(ctx.getTransform())
    layer(ctx, lens.fine, () => star(ctx, sun.x * 20, sun.y * 20, 6 + 3 * Math.cos(time / 380), '#fff'))
  })
}

function lock(ctx: Pen, color: KeyColor, lens: Lens) {
  circle(ctx, 0, 0, 48, ink, '#091324', 4)
  circle(ctx, 0, 0, 45, jewel(ctx, color, 40), '#ffedac', 2.4)
  circle(ctx, 0, 0, 34, '#0b1a30', ink, 2)
  layer(ctx, lens.trim, () => {
    radialTicks(ctx, 16, 37, 6, '#0b172d99', 2.6)
    circle(ctx, 0, 0, 34, undefined, gold(ctx), 3)
  })
  bow(ctx, color, color === 'yellow' ? 48 : 57, false)
  shape(ctx, 'M-5 3 A9 9 0 1 1 5 3 L8 16 H-8Z', ink, '#fff5cf', 1.6)
  layer(ctx, lens.fine, () => {
    for (let i = 0; i < 4; i++) {
      circle(ctx, 0, -40, 3.5, globe(ctx, 0, -40, 3.5, pale, brass, '#af6c24'), ink, 1.6)
      line(ctx, -1, -41, 1, -39, ink, 1)
      ctx.rotate(tau / 4)
    }
  })
}

function gate(ctx: Pen, stone: Stone, color: KeyColor | 'socket') {
  const palette = color === 'socket' ? ['#ebffff', '#79cace', '#47647e'] as const : gems[color]
  const { path, corners, diameter } = stone
  ctx.fillStyle = palette[2]
  ctx.fill(path)
  if (diameter < 6) return
  ctx.save()
  ctx.globalAlpha *= fade(6, 15, diameter)
  ctx.clip(path)
  ctx.fillStyle = plane(ctx, stone.x, stone.y, diameter * .7, palette[2], '#122039', '#060d21')
  ctx.fill(path)
  ctx.lineWidth = diameter * .16
  ctx.strokeStyle = plane(ctx, stone.x, stone.y, diameter * .56, ...palette)
  ctx.stroke(path)
  ctx.lineWidth = diameter * .075
  ctx.strokeStyle = ink
  ctx.stroke(path)
  const enamel = plane(ctx, stone.x, stone.y, diameter * .85, ...palette)
  for (const corner of corners) {
    line(ctx, corner.x, corner.y, stone.x, stone.y, ink, diameter * .165)
    line(ctx, corner.x, corner.y, stone.x, stone.y, enamel, diameter * .095)
    line(ctx, corner.x, corner.y, stone.x, stone.y, palette[0], diameter * .023)
  }
  ctx.restore()
}

function portal(ctx: Pen, lens: Lens, time: number) {
  circle(ctx, 0, 0, 48, '#061b4e', ink, 4)
  circle(ctx, 0, 0, 44, light(ctx, 0, 0, 45, '#faffff', '#33e9ff', '#136dff', '#262084', '#072538'), gold(ctx), 4)
  reflection(ctx, 0, 0, 44, 1.55, pale, 2.1)
  ctx.rotate(time * .00095)
  for (let i = 0; i < 4; i++) {
    shape(ctx, 'M0 0 Q-13 -22 22 -31 Q-19 -30 0 0Z', '#b7ffff')
    ctx.rotate(Math.PI / 2)
  }
  circle(ctx, 0, 0, 8, '#e8ffff')
  layer(ctx, lens.trim, () => {
    circle(ctx, 0, 0, 36, undefined, '#3aeaff', 2.4)
    radialTicks(ctx, 24, 38, 5, '#c7feff', 1)
  })
  layer(ctx, lens.fine, () => {
    ctx.rotate(-time * .002)
    for (let k = 0; k < 6; k++) {
      star(ctx, 0, -41, 7, pale)
      ctx.rotate(tau / 6)
    }
  })
}

function boots(ctx: Pen, water: boolean, lens: Lens) {
  for (const side of [-1, 1]) {
    at(ctx, { x: 20 * side, y: 0 }, 100, -.13 * side, () => {
      ctx.scale(side, 1)
      if (water) {
        shape(ctx, 'M-14 -34 Q0 -48 14 -34 L24 39 Q0 26 -20 40 Z', wash(ctx, -38, 42, '#6cfff3', '#169cdc', '#06e6dc'), ink, 4)
        oval(ctx, 0, -25, 9, 12, '#133c68', pale, 1)
        layer(ctx, lens.fine, () => {
          reflection(ctx, 0, -24, 7, 1.7, '#3eaad7', 2)
          for (const x of [-13, 14]) line(ctx, x * .63, -7, x, 31, '#133e7088', 2.2)
        })
        shape(ctx, 'M-10 23 L0 -9 12 23', undefined, '#a1ffff', 2)
      } else {
        shape(ctx, 'M-14 -29 H14 L15 7 Q35 10 29 33 H-15Z', wash(ctx, -29, 33, '#ff9561', '#e94936', '#8e2037'), ink, 4)
        box(ctx, -19, -38, 38, 16, 4, gold(ctx, -38, -22), ink, 3)
        box(ctx, -17, 25, 48, 11, 4, '#3c3241', ink, 3)
        layer(ctx, lens.fine, () => {
          for (let x = -9; x < 30; x += 7) line(ctx, x, 33, x - 1, 37, ink, 2.4)
          shape(ctx, 'M16 11 Q25 10 25 20', undefined, '#ffd591', 3)
          shape(ctx, 'M-8 -17 H7 M-8 -11 H3', undefined, '#ffac64', 1.7)
        })
        line(ctx, -10, 1, 12, 1, '#ffbd54', 6)
        box(ctx, -6, -5, 10, 11, 1, '#fff2b0', ink, 2)
      }
    })
  }
}

function bomb(ctx: Pen, time: number) {
  shape(ctx, 'M5 -26 Q-2 -50 23 -41 L31 -38', undefined, '#743617', 6)
  shape(ctx, 'M5 -26 Q-2 -50 23 -41 L31 -38', undefined, '#ffdf8c', 3)
  box(ctx, -9, -32, 26, 14, 3, gold(ctx, -32, -16), ink, 3)
  circle(ctx, 0, 9, 37, globe(ctx, 0, 9, 37, '#6f859e', '#202543', '#050821'), ink, 4)
  reflection(ctx, 0, 9, 28, .82, '#e8fbff', 4)
  star(ctx, 34, -36, 14 + 4 * Math.sin(time / 85), '#ff6227')
  circle(ctx, 34, -36, 5, '#fffa92')
}

function button(ctx: Pen, tanks: boolean) {
  oval(ctx, 0, 15, 46, 27, '#334761', ink, 4)
  oval(ctx, 0, 8, 46, 28, gold(ctx, -25, 36), ink, 3)
  box(ctx, -35, -15, 70, 38, 15, tanks ? '#143990' : '#135342', ink, 3)
  oval(ctx, 0, -10, 35, 22, globe(ctx, 0, -10, 27, ...gems[tanks ? 'blue' : 'green']), ink, 3)
  shape(ctx, 'M-22 -15 Q-13 -26 11 -24', undefined, '#ffffffa6', 3)
  if (tanks) shape(ctx, 'M-14 -7 H14 M8 -14 L15 -7 8 0 M-8 -14 L-15 -7 -8 0', undefined, pale, 4)
  else circle(ctx, 0, -7, 7, undefined, pale, 3)
}

export function featureArt(ctx: Pen, feature: CellFeature, lens: Lens, time: number) {
  const keyColor = keyColorFromFeature(feature)
  const lockColor = doorColorFromFeature(feature)
  if (keyColor) return key(ctx, keyColor, lens, time)
  if (lockColor) return lock(ctx, lockColor, lens)
  switch (feature) {
    case 'chip': case 'socket': return chip(ctx, lens, time, feature === 'socket')
    case 'exit': return portal(ctx, lens, time)
    case 'bomb': return bomb(ctx, time)
    case 'fire-boots': case 'flippers': return boots(ctx, feature === 'flippers', lens)
    case 'tank-button': case 'green-button': return button(ctx, feature === 'tank-button')
    case 'hint':
      circle(ctx, 0, 0, 45, wash(ctx, -43, 44, '#44bbf0', '#1e4baa', '#162963'), ink, 4)
      circle(ctx, 0, 0, 39, undefined, brass, 3)
      shape(ctx, 'M-15 -12 C-16 -33 23 -30 14 -10 Q13 -5 0 2 V8', undefined, pale, 9)
      circle(ctx, 0, 23, 5.6, pale)
  }
}

// Distant objects use dedicated, high-contrast silhouettes. No tiny pin grids.
function signal(ctx: Pen, feature: CellFeature) {
  const key = keyColorFromFeature(feature)
  const lock = doorColorFromFeature(feature)
  if (key || lock) {
    const color = gems[(key ?? lock)!][1]
    if (key) {
      ctx.rotate(-.6)
      line(ctx, -20, 0, 35, 0, ink, 36)
      line(ctx, -20, 0, 35, 0, color, 17)
      at(ctx, { x: -20, y: 0 }, 100, .6, () => bow(ctx, key, 64, true))
    } else {
      circle(ctx, 0, 0, 46, globe(ctx, 0, 0, 46, ...gems[lock!]), ink, 9)
      circle(ctx, 0, -6, 18, ink)
      line(ctx, 0, 0, 0, 19, ink, 14)
    }
  } else if (feature === 'chip') {
    box(ctx, -40, -40, 80, 80, 9, wash(ctx, -40, 40, '#fff099', '#ffc229'), ink, 12)
    line(ctx, -17, -18, 14, -18, pale, 9)
  } else if (feature === 'socket') {
    box(ctx, -39, -39, 78, 78, 9, ink, '#c4ece9', 12)
  } else if (feature === 'exit') {
    circle(ctx, 0, 0, 47, '#1385ff', ink, 7)
    circle(ctx, 0, 0, 31, undefined, '#a0faff', 10)
    star(ctx, 0, 0, 25, '#fff')
  } else {
    featureArt(ctx, feature, { diameter: 10, fine: 0, trim: 0 }, 0)
  }
}

export function drawFeature(ctx: Pen, spot: Stone, feature: CellFeature, time: number, release = 0) {
  const barrier = feature === 'socket' ? 'socket' : doorColorFromFeature(feature)
  const turn = fade(.04, .8, release)
  if (barrier) layer(ctx, 1 - turn, () => gate(ctx, spot, barrier))
  const keyColor = keyColorFromFeature(feature)
  const pickup = !!keyColor || ['chip', 'flippers', 'fire-boots'].includes(feature)
  const size = Math.max(barrier || feature === 'exit' ? 8 : 5.5,
    spot.diameter * (barrier ? .84 : feature === 'exit' ? .94 : feature === 'chip' ? .54 : .69))
  const ms = time && spot.trim > 0 ? time : 0
  const lift = pickup ? size * turn * .38 : 0
  const hover = ms && pickup ? Math.sin(ms * .003 + spot.x * .001) * size * .029 * spot.trim : 0
  if (size > 12 && turn < 1) {
    layer(ctx, (1 - turn) * fade(12, 23, size), () => {
      if (keyColor) {
        const cast = shadowPoint(spot, size * .14)
        at(ctx, cast, size, -.62, () => {
          shape(ctx, shaft, '#08153055')
          at(ctx, { x: -22, y: 0 }, 59, .62, () => {
            if (keyColor === 'blue') circle(ctx, 0, 0, 48, '#08153055')
            else shape(ctx, bows[keyColor], '#08153055')
          })
        })
      } else if (feature === 'chip' || feature === 'socket') {
        const cast = shadowPoint(spot, size * (pickup ? .14 : .08))
        at(ctx, cast, size, 0, () => box(ctx, -41, -42, 85, 86, 9, '#05162d52', '#05162d1f', 5))
      } else {
        shadow(ctx, spot, size, pickup ? .18 : .12, .44, feature.endsWith('button') ? .3 : .41)
      }
    })
  }
  // Keep the item at its world position during the approach. Let its
  // lock turn or its pickup lift into the event burst before it leaves.
  const angle = barrier ? turn * tau / 4 : 0
  at(ctx, { x: spot.x, y: spot.y + hover - lift }, size * (1 - turn * turn), angle, () => {
    const weight = fade(10, 19, size)
    // Keep an opaque silhouette underneath during the handoff.
    layer(ctx, 1 - weight ** 3, () => signal(ctx, feature))
    layer(ctx, weight, () => featureArt(ctx, feature, spot, ms))
  })
}
