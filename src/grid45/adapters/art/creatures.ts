import type { MonsterKind } from '../../domain/model'
import { shadowPoint } from './lighting'
import { at, box, brass, circle, globe, gold, ink, layer, line, oval, pale, plane, reflection, shadow, shape, star, tau, wash, type Pen } from './drawing'
import { fade, type Lens, type Place } from './lens'

const colors: Record<MonsterKind, string> = {
  ant: '#ff5338', teeth: '#acfc42', tank: '#7dc1ff', glider: '#c277ff',
  'pink-ball': '#ff43ac', fireball: '#ff811f', 'dirt-block': '#d4823c',
}

function beetle(ctx: Pen, jaws: boolean, time: number, lens: Lens) {
  const wave = Math.sin(time * .018)
  const colors = jaws ? ['#fbffb2', '#a1dd33', '#246029'] : ['#ffe184', '#ff472c', '#841830']
  const shell = globe(ctx, 0, -13, 22, ...colors)
  for (const side of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const y = j * 16 + 6
      const foot = y + 10 + (j === 0 ? -1 : 1) * side * wave * 7
      line(ctx, 9 * side, y, 33 * side, y - 6, ink, 8)
      line(ctx, 33 * side, y - 6, 40 * side, foot, ink, 7)
      line(ctx, 18 * side, y - 2, 33 * side, y - 6, shell, 3.8)
      circle(ctx, 33 * side, y - 6, 3, brass)
    }
    at(ctx, { x: side * 13, y: -18 }, 100, side * (jaws ? .22 + wave * .36 : -.12), () => {
      ctx.scale(side, 1)
      if (jaws) shape(ctx, 'M0 3 Q22 -12 1 -32 Q6 -15 -10 -5Z', wash(ctx, -30, 2, pale, '#bdaf80'), ink, 3)
      else {
        shape(ctx, 'M-3 -5 Q1 -24 15 -25', undefined, ink, 4)
        circle(ctx, 15, -25, 4.2, '#ff7754', ink, 2)
      }
    })
  }
  const back = globe(ctx, 0, 22, 23, ...(jaws ? colors : ['#595770', '#25263e', '#0e1323']))
  oval(ctx, 0, 22, jaws ? 24 : 19, 24, back, ink, 3.7)
  reflection(ctx, 0, 22, jaws ? 18 : 15, .95, '#fffdd063', 2)
  if (!jaws) oval(ctx, 0, 5, 16, 12, shell, ink, 3)
  layer(ctx, lens.trim, () => {
    if (jaws) line(ctx, 0, 11, 0, 42, '#294634', 2)
    else shape(ctx, 'M-15 22 Q0 15 15 22 M-14 32 Q0 25 14 32', undefined, '#ee5741', 3)
  })
  oval(ctx, 0, -13, 23, 18, shell, ink, 3.5)
  reflection(ctx, 0, -13, 14, .85, '#fffabd97', 2.3)
  for (const side of [-1, 1]) {
    at(ctx, { x: side * 10, y: -15 }, 100, .4 * side, () => {
      oval(ctx, 0, 0, 7.8, 5.5, pale, ink, 2.6)
      circle(ctx, 0, -2, 3, ink)
    })
  }
}

function tank(ctx: Pen, stride: number, lens: Lens) {
  const paint = wash(ctx, -30, 36, '#a6e9ff', '#3976ba', '#243878')
  for (const x of [-28, 28]) {
    box(ctx, x - 12, -35, 24, 76, 7, '#162637', ink, 4)
    for (let j = 0; j < 7; j++) {
      const y = -32 + j * 9 + (stride * 45) % 9
      box(ctx, x - 9, y, 18, 5.5, 1, plane(ctx, x, y + 3, 8, '#bdd5e4', '#516885'), ink, 1.4)
    }
  }
  box(ctx, -25, -30, 50, 68, 8, paint, ink, 4)
  layer(ctx, lens.trim, () => {
    for (let i = 0; i < 3; i++) line(ctx, -12, 22 + 5 * i, 12, 22 + 5 * i, ink, 2)
    for (const s of [-1, 1]) circle(ctx, s * 17, -22, 4, '#fff995', ink, 1.8)
  })
  circle(ctx, 0, 3, 20, globe(ctx, 0, 3, 20, '#9fdfec', '#438dc6', '#15325e'), ink, 3)
  reflection(ctx, 0, 3, 16, 1.5, '#d5faffae', 2)
  box(ctx, -6, -43, 12, 42, 2, wash(ctx, -43, -1, '#bcf5ff', '#3976ba', '#11345c'), ink, 3)
  box(ctx, -9, -48, 18, 10, 3, '#447899', ink, 3)
  circle(ctx, 0, 6, 9, gold(ctx, -4, 16), ink, 2)
}

const wingOutline = 'M2 -20 Q35 -17 48 27 Q26 12 4 37Z'
const bodyOutline = 'M0 -46 Q28 -9 0 32 Q-28 -9 0 -46Z'

function glider(ctx: Pen, time: number, cast = false) {
  const skin = cast ? ink : wash(ctx, -34, 34, '#edd9ff', '#ab69fb', '#3e1878')
  shape(ctx, 'M-5 0 Q0 52 11 42 Q4 54 -4 43 L-11 9Z', skin, ink, 2.8)
  for (const s of [-1, 1]) {
    at(ctx, { x: 0, y: -9 }, 100, s * Math.sin(time * .006) * .25, () => {
      ctx.scale(s, 1)
      const wing = cast ? ink : plane(ctx, 22, 8, 32, '#f4e3ff', '#9951f4', '#42138b')
      shape(ctx, wingOutline, wing, ink, 3)
      if (cast) return
      shape(ctx, 'M12 -6 Q25 -4 36 13 L11 3Z', '#fca4ff')
      star(ctx, 22, 5, 5, pale)
    })
  }
  shape(ctx, bodyOutline, skin, ink, 3)
  if (cast) return
  shape(ctx, 'M0 -46 L10 -22 0 -27 -10 -22Z', gold(ctx, -45, -24), ink, 2.5)
  for (const x of [-6, 6]) oval(ctx, x, -10, 3.3, 6, '#ffefa3', ink, 1.8)
}

function block(ctx: Pen, lens: Lens) {
  box(ctx, -46, -46, 92, 92, 7, wash(ctx, -46, 46, '#faac64', '#9d4926', '#6a3029'), ink, 4)
  for (const x of [-20, 0, 20]) {
    line(ctx, x, -37, x, 37, '#572622', 3)
    line(ctx, x + 2, -36, x + 2, 36, '#ffbc6c', 1.3)
  }
  shape(ctx, 'M-41 28 L28 -41 H41 V-28 L-28 41 H-41Z', gold(ctx), '#452522', 3)
  box(ctx, -44, -44, 88, 88, 5, undefined, wash(ctx, -42, 42, '#ffce83', '#d17834', '#843b23'), 6)
  layer(ctx, lens.trim, () => {
    for (const x of [-37, 37]) for (const y of [-37, 37]) circle(ctx, x, y, 5, globe(ctx, x, y, 5, '#effeff', '#a1b5c5', '#405069'), ink, 2)
  })
}

function orb(ctx: Pen, fire: boolean, time: number) {
  if (fire) {
    at(ctx, { x: 0, y: 0 }, 100, time * .004, () => {
      for (let i = 0; i < 7; i++) {
        shape(ctx, 'M-19 -23 Q-34 -53 12 -47 Q-15 -41 14 -18Z', plane(ctx, -2, -33, 17, '#ffd344', '#ff6928', '#c22717'), '#8a2320', 2)
        ctx.rotate(tau / 7)
      }
    })
    circle(ctx, 0, 0, 34, globe(ctx, 0, 0, 34, '#ffffb7', '#ffc02d', '#f02b0b'))
  } else {
    const pulse = 39 + Math.sin(time / 190) * 2.8
    circle(ctx, 0, 0, pulse, globe(ctx, 0, 0, pulse, '#ffd8f0', '#ff52aa', '#cb146f', '#7a0753'), ink, 4)
    reflection(ctx, 0, 0, pulse - 8, .88, '#fff0fa', 4.7)
  }
  shape(ctx, 'M0 -38 L18 -8 0 -14 -18 -8Z', '#fffdec', ink, 3.6)
}

export function drawActor(ctx: Pen, spot: Place, kind: MonsterKind, angle: number, time: number, stride: number) {
  const lift = Math.sin(stride * Math.PI)
  const size = Math.max(8, spot.diameter * (kind === 'dirt-block' ? .94 : .68))
  layer(ctx, fade(12, 24, size), () => {
    if (kind === 'dirt-block' || kind === 'tank') {
      const extent = kind === 'tank' ? 40 : 47
      at(ctx, shadowPoint(spot, size * .13), size, angle, () =>
        box(ctx, -extent, -extent, 2 * extent, 2 * extent, 7, '#07172950', '#07172926', 3))
    } else if (kind === 'glider') {
      layer(ctx, .23, () => at(ctx, shadowPoint(spot, size * (.29 + .07 * lift)), size, angle, () => glider(ctx, time, true)))
    } else {
      const height = kind === 'fireball' ? .26 : kind === 'pink-ball' ? .17 + .1 * lift : .17
      shadow(ctx, spot, size, height, .39, .33)
    }
  })
  const bounce = kind === 'pink-ball' ? .075 : kind === 'glider' ? .035 : 0
  at(ctx, spot, size * (1 + bounce * lift), angle, () => creature(ctx, kind, spot, time, stride))
}

export function creature(ctx: Pen, kind: MonsterKind, spot: Lens, time: number, stride = 0) {
  const weight = fade(10, 29, spot.diameter)
  layer(ctx, 1 - weight ** 3, () => {
    if (kind === 'dirt-block') box(ctx, -41, -41, 82, 82, 6, wash(ctx, -41, 41, '#ffbd7f', colors[kind]), ink, 9)
    else shape(ctx, 'M0 -50 L42 33 0 18 -42 33Z', wash(ctx, -50, 33, pale, colors[kind], colors[kind]), ink, 9)
  })
  layer(ctx, weight, () => {
    switch (kind) {
      case 'dirt-block': return block(ctx, spot)
      case 'ant': case 'teeth': return beetle(ctx, kind === 'teeth', time, spot)
      case 'tank': return tank(ctx, stride, spot)
      case 'glider': return glider(ctx, time)
      case 'fireball': case 'pink-ball': return orb(ctx, kind === 'fireball', time)
    }
  })
}
