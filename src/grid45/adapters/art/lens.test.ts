import { expect, it } from 'vitest'
import { hyperbolicDistance } from '../../../hyper/poincare'
import { diskLens, onGeodesic } from './lens'

it('opens successive layers of detail with distance and projected size', () => {
  const center = diskLens(0, 370)
  const mid = diskLens(0.71, 370)
  const rim = diskLens(0.97, 370)
  expect(center.fine).toBe(1)
  expect(mid.fine).toBeGreaterThan(0)
  expect(mid.fine).toBeLessThan(1)
  expect(rim.fine).toBe(0)
  expect(rim.trim).toBe(0)
  expect(center.diameter).toBeGreaterThan(mid.diameter)
  expect(mid.diameter).toBeGreaterThan(rim.diameter)
  expect(diskLens(0.97, 2000).fine).toBe(0)
  expect(diskLens(0, 12).fine).toBe(0)
  expect(diskLens(0, 178).fine).toBe(1)
})

it('scales objects smoothly through each band without a level-of-detail pop', () => {
  let prior = diskLens(0, 415)
  for (let i = 1; i <= 1000; i++) {
    const next = diskLens(i / 1000, 415)
    for (const key of ['diameter', 'fine', 'trim'] as const) {
      expect(next[key]).toBeLessThanOrEqual(prior[key])
      expect(prior[key] - next[key]).toBeLessThan(key === 'diameter' ? 1 : 0.04)
      expect(next[key]).toBeGreaterThanOrEqual(0)
    }
    prior = next
  }
})

it('the camera and actors follow constant hyperbolic distance along a curved edge', () => {
  const a = { x: 0.15, y: 0.77 }, b = { x: 0.5, y: 0.62 }
  const full = hyperbolicDistance(a, b)
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const p = onGeodesic(a, b, t)
    expect(hyperbolicDistance(a, p)).toBeCloseTo(t * full, 6)
    expect(hyperbolicDistance(b, p)).toBeCloseTo((1 - t) * full, 6)
  }
  expect(onGeodesic(a, a, 0.5)).toEqual(a)
})
