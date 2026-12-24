import { mobiusAdd, mobiusNeg } from '../../../hyper/poincare'
import type { Vec2 } from '../../../hyper/vec2'

// The right triangle from cell center to edge midpoint to vertex in {4,5}.
// tanh(inradius/2) gives the corresponding radius in the unit disk.
const coshInradius = Math.cos(Math.PI / 5) / Math.sin(Math.PI / 4)
const incircle = Math.sqrt((coshInradius - 1) / (coshInradius + 1))

export function fade(low: number, high: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

export type Lens = { diameter: number; trim: number; fine: number }
export type Place = Vec2 & Lens

// The nearest point on the translated incircle is on its outward radius.
// This bound is independent of tile rotation and screen aspect ratio.
export function diskLens(distance: number, diskRadius: number): Lens {
  const r = Math.min(1, Math.max(0, distance))
  const scale = 1 - r * r
  const diameter = 2 * diskRadius * incircle * scale / (1 + incircle * r)
  return {
    diameter,
    trim: fade(0.08, 0.35, scale) * fade(10, 32, diameter),
    fine: fade(0.32, 0.92, scale) * fade(32, 86, diameter),
  }
}

export function onGeodesic(a: Vec2, b: Vec2, t: number): Vec2 {
  if (t <= 0 || a === b) return a
  if (t >= 1) return b
  const local = mobiusAdd(mobiusNeg(a), b)
  const length = Math.hypot(local.x, local.y)
  if (length < 1e-10) return a
  const factor = Math.tanh(t * Math.atanh(length)) / length
  return mobiusAdd(a, { x: local.x * factor, y: local.y * factor })
}
