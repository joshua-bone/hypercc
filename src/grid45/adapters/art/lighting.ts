import type { Vec2 } from '../../../hyper/vec2'

// Screen coordinates have positive y down. This vector points TO the light.
// Elevation is encoded in the cast distance for each material.
export const sunlight = { x: -.6, y: -.8 } as const

// Every art transform is a rotation/reflection times a uniform scale.
// Its normalized transpose brings the screen light into the drawing's frame.
// Translation, pixel ratio, zoom and the camera's position drop out.
export function localLight({ a, b, c, d }: Pick<DOMMatrix, 'a' | 'b' | 'c' | 'd'>): Vec2 {
  const scale = Math.hypot(a, b) || 1
  return {
    x: (a * sunlight.x + b * sunlight.y) / scale,
    y: (c * sunlight.x + d * sunlight.y) / scale,
  }
}

export function incidence(nx: number, ny: number) {
  const length = Math.hypot(nx, ny)
  return length ? (nx * sunlight.x + ny * sunlight.y) / length : 0
}

export function shadowPoint(p: Vec2, distance: number): Vec2 {
  return { x: p.x - sunlight.x * distance, y: p.y - sunlight.y * distance }
}
