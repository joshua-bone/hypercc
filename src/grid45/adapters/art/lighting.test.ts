import { expect, it } from 'vitest'
import { localLight, sunlight, incidence } from './lighting'

it('keeps the light above and left on screen through turns, scaling and reflections', () => {
  expect(sunlight.x).toBeLessThan(0)
  expect(sunlight.y).toBeLessThan(0)
  for (const angle of [0, Math.PI / 2, Math.PI, -2.56, 1.4]) {
    for (const scale of [.07, 1, 3.6]) {
      for (const mirror of [-1, 1]) {
        const a = mirror * scale * Math.cos(angle), b = mirror * scale * Math.sin(angle)
        const c = -scale * Math.sin(angle), d = scale * Math.cos(angle)
        const { x, y } = localLight({ a, b, c, d })
        expect(Math.hypot(x, y)).toBeCloseTo(1)
        expect((a * x + c * y) / scale).toBeCloseTo(sunlight.x)
        expect((b * x + d * y) / scale).toBeCloseTo(sunlight.y)
      }
    }
  }
})

it('lights wall bevels continuously according to their outward normal', () => {
  expect(incidence(sunlight.x, sunlight.y)).toBeCloseTo(1)
  expect(incidence(-sunlight.x, -sunlight.y)).toBeCloseTo(-1)
  expect(incidence(-sunlight.y, sunlight.x)).toBeCloseTo(0)
  expect(incidence(0, 0)).toBe(0)
})
