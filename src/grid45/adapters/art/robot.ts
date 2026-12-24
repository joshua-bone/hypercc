import type { Direction } from '../../domain/model'
import { localLight } from './lighting'
import { arc, at, box, brass, circle, globe, gold, ink, layer, light, line, oval, pale, plane, reflection, shape, star, tau, wash, type Pen } from './drawing'

type Pose = {
  facing: Direction
  time: number
  stride?: number
  swim?: boolean
  result?: 'won' | 'lost'
  progress?: number
  detail: number
}

function boot(ctx: Pen, x: number, y: number, side: number, profile: boolean) {
  at(ctx, { x, y }, 100, 0, () => {
    if (!profile) ctx.scale(side, 1)
    box(ctx, -7, -13, 15, 16, 4, '#653c36', ink, 2.8)
    box(ctx, -9, -7, 21, 13, 5, wash(ctx, -7, 6, '#ffbe73', '#eb5538', '#942737'), ink, 2.4)
    box(ctx, -9, 3, 22, 4, 1.6, brass, ink, 1.8)
    const sun = localLight(ctx.getTransform())
    line(ctx, sun.x * 3, -3, sun.x * 9, -3, '#ffe1a8', 1.8)
  })
}

function arm(ctx: Pen, x: number, y: number, dx: number, dy: number) {
  line(ctx, x, y, x + dx, y + dy, ink, 11)
  line(ctx, x, y, x + dx, y + dy, '#789aaa', 6)
  circle(ctx, x, y, 6.7, globe(ctx, x, y, 6.7, pale, brass, '#853c12'), ink, 2.4)
  circle(ctx, x + dx, y + dy, 7.3, globe(ctx, x + dx, y + dy, 7.3, '#f3fff6', '#45d7c9', '#116575'), ink, 2.3)
  reflection(ctx, x + dx, y + dy, 4.6, 1.5, '#e7ffecab', 1.5)
}

function helmet(ctx: Pen, profile: boolean, back: boolean, pose: Pose) {
  const { time, result, progress = 0, detail } = pose
  const happy = result === 'won', sad = result === 'lost'
  const metal = gold(ctx, -25, 21)
  const sun = localLight(ctx.getTransform())
  const side = Math.sign(sun.x)
  // The spindle turns independently of the head.
  const span = 6 + Math.cos(time * .002) * 2.4
  line(ctx, 0, -21, 0, -32, ink, 6)
  line(ctx, 0, -21, 0, -32, brass, 3)
  for (const sign of [-1, 1]) {
    circle(ctx, sign * span, -33, 6.4, ink, ink, 3.5)
    circle(ctx, sign * span, -33, 5.7, '#604229', '#ffcd5e', 3.1)
    reflection(ctx, sign * span, -33, 5.7, 2, pale, 1.6)
  }
  box(ctx, -8, -26, 16, 6, 2, metal, ink, 2)
  if (!profile) {
    for (const s of [-1, 1]) {
      box(ctx, s * 29 - 5, -7, 10, 20, 4, metal, ink, 2.6)
      line(ctx, s * 31, -2, s * 31, 6, '#763c31', 1.5)
    }
  }
  const enamel = globe(ctx, 0, -1, 31, '#f2fff1', '#51f3d7', '#1baeb3', '#124266')
  box(ctx, -29, -22, 58, 45, 17, enamel, ink, 2.9)
  ctx.save()
  ctx.scale(-side, 1)
  shape(ctx, 'M-24 -9 Q-21 -19 -11 -18 L5 -18 Q-3 -15 -7 -12Z', '#ffffffad')
  shape(ctx, 'M26 0 Q27 17 15 19 L7 20 Q18 15 26 0Z', '#08395352')
  ctx.restore()
  if (back) {
    box(ctx, -19, -7, 38, 21, 6, '#137887', '#94ffdb', 1)
    for (const x of [-10, 0, 10]) box(ctx, x - 2.4, -3, 4.8, 13, 2, ink)
    circle(ctx, 0, -15, 3.5, metal, ink, 1.6)
  } else {
    const left = profile ? -7 : -24
    const right = profile ? 29.5 : 24
    const w = right - left
    box(ctx, left - 1, -12, w + 2, 31, 12, metal, ink, 2)
    box(ctx, left + 1.4, -9.6, w - 2.8, 26, 10, plane(ctx, left + w / 2, 2, 20, '#375870', '#071e32', '#03101e'), ink, 1.3)
    const blink = time > 0 && time % 3900 > 3760
    for (const x of profile ? [7, 21] : [-10, 10]) {
      if (sad && progress > .55) {
        line(ctx, x - 3, .5, x + 3, 7, '#ff9b73', 2.5)
        line(ctx, x + 3, .5, x - 3, 7, '#ff9b73', 2.5)
      } else if (happy || blink) {
        arc(ctx, x, 6, 3.9, 3.35, 6.1, pale, 2.9)
      } else {
        oval(ctx, x, 4, 7, 10, light(ctx, x, 4, 9, '#ffc96e85', '#ffcf8200'))
        box(ctx, x - 3, -1, 6, 11, 3, '#fff6ba')
        circle(ctx, x + sun.x, 1, 1.7, '#fff')
      }
    }
    layer(ctx, detail, () => {
      const glint = side < 0 ? left + 9 : right - 9
      line(ctx, glint, -6, glint - side * 9, -6, '#e2faff8a', 1.6)
      if (!profile) {
        for (const sign of [-1, 1]) line(ctx, sign * 14, 10, sign * 18, 10, '#ff8b69', 1.8)
      }
    })
  }
  if (profile) {
    circle(ctx, -19, 3, 11, metal, ink, 2)
    circle(ctx, -19, 3, 7, '#16475c', '#743821', 1.2)
    circle(ctx, -19, 3, 3.7, '#6ffbdf')
    reflection(ctx, -19, 3, 9, 1.9, pale, 1.4)
  }
}

export function robot(ctx: Pen, pose: Pose) {
  const { facing, time, stride = 0, swim, result, progress = 0 } = pose
  const profile = facing === 'east' || facing === 'west'
  const back = facing === 'north'
  const gait = Math.sin(tau * stride)
  const lift = Math.sin(Math.PI * stride)
  const swing = swim ? Math.sin(time * .009) : gait
  const salute = result === 'won' ? progress : 0
  const slump = result === 'lost' ? progress : 0
  ctx.save()
  if (facing === 'west') ctx.scale(-1, 1)
  if (swim) {
    oval(ctx, 0, 28, 43, 13, '#0059878c', '#9cffff', 2)
    ctx.beginPath()
    ctx.rect(-65, -60, 130, 91)
    ctx.clip()
  } else {
    for (const side of [-1, 1]) {
      const step = gait * side
      boot(ctx, (profile ? 7 : 12) * side + (profile ? 9 * gait * side : 0),
        40 - Math.max(0, step) * 8 - lift * 2, side, profile)
    }
  }
  ctx.translate(0, 4 * slump - lift * 3 + (swim ? Math.sin(time * .005) * 3 - 6 : 0))
  // A silk scarf behind the shoulder makes changes in heading visible.
  at(ctx, { x: -12, y: 10 }, 100, -.15 + Math.sin(time * .004) * .09 - .14 * lift, () => {
    shape(ctx, 'M2 1 Q-17 -6 -33 6 L-23 9 -28 16 Q-16 10 1 13Z', plane(ctx, -13, 5, 18, '#ff8249', '#d53539', '#86192a'), ink, 2)
    shape(ctx, 'M-4 4 Q-16 0 -24 6', undefined, '#ffac5f', 1.8)
  })
  for (const side of [-1, 1]) {
    if (profile && side < 0) continue
    arm(ctx, (profile ? 12 : 20) * side, 16, side * (9 + 8 * salute), 11 - 13 * swing * side - 35 * salute)
  }
  box(ctx, -19, 8, 38, 27, 10, wash(ctx, 8, 35, '#b3fff0', '#27bcae', '#0a6179'), ink, 2.6)
  box(ctx, -16, 27, 32, 6, 2, '#644033', ink, 1.8)
  box(ctx, -5, 26, 10, 8, 2, brass, ink, 1.5)
  if (!profile && !back) {
    circle(ctx, 0, 20, 5, '#143149', brass, 1.8)
    star(ctx, 0, 20, 4, '#abfff7')
  }
  if (profile) arm(ctx, -12, 16, -13 * swing, 13 - lift * 5)
  box(ctx, -21, 7, 42, 8, 4, wash(ctx, -1, 22, '#ff9852', '#e64933', '#991f31'), ink, 2)
  const highlight = localLight(ctx.getTransform()).x * 25
  line(ctx, highlight, 9, 1, 9, '#ffca81', 1.6)
  const breathe = Math.sin(time * .003) * .95
  at(ctx, { x: 0, y: -11 + breathe + slump * 6 }, 100, .04 * gait - .17 * slump, () => helmet(ctx, profile, back, pose))
  ctx.restore()
  if (swim) {
    shape(ctx, 'M-42 28 Q-24 39 -6 32 T40 30 M-28 39 Q-12 46 16 40', undefined, '#d0ffff', 2.4)
  }
  if (salute) {
    star(ctx, -40, -32, 9 * salute, pale)
    star(ctx, 41, -21, 12 * salute, '#ffe26c')
  }
  if (slump) {
    const y = -28 - 11 * slump, r = 8 * slump
    circle(ctx, 26, y, r, globe(ctx, 26, y, r, '#e1f2ffda', '#acbeceaa', '#566e9466'))
  }
}
