import type { GameEvent } from '../../domain/gameEvents'
import { at, circle, globe, layer, noise, oval, pale, star, tau, type Pen } from './drawing'
import type { Place } from './lens'

export function burst(ctx: Pen, spot: Place, event: GameEvent, age: number) {
  if (event.type === 'push') return
  const delay = event.actor === 'player' ? 30 : 75
  const t = (age - delay) / (330 - delay)
  if (t < 0 || t >= 1) return
  const splash = event.type === 'splash'
  const blast = event.type === 'blast'
  const color = splash ? '#82f6ff' : blast ? '#ff712e' : '#ffe269'
  const reach = 1 - (1 - t) ** 2
  at(ctx, spot, Math.max(12, spot.diameter), 0, () => layer(ctx, 1 - t * t, () => {
    if (splash) oval(ctx, 0, 4, reach * 51, reach * 28, undefined, '#d7fffb', 3 - 2 * t)
    if (blast) circle(ctx, 0, 0, reach * 48, '#ff672d70', pale, 5 * (1 - t))
    const count = splash || blast ? 14 : 8
    for (let i = 0; i < count; i++) {
      const a = i * tau / count + .25
      const radius = (16 + 40 * reach) * (.72 + .28 * noise(i + event.tick))
      const x = Math.cos(a) * radius
      const y = Math.sin(a) * radius - (blast ? 0 : 21 * Math.sin(t * Math.PI))
      const r = (1 - t) * (i % 2 ? 6 : 10)
      if (splash) oval(ctx, x, y, r * .37, r * .72, globe(ctx, x, y, r * .65, '#fff', color, '#129dd7'), '#e6feff', 1)
      else star(ctx, x, y, r, i % 2 ? pale : color)
    }
  }))
}
