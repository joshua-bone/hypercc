import type { Vec2 } from '../../../hyper/vec2'
import { localLight, shadowPoint } from './lighting'

export type Pen = CanvasRenderingContext2D
export type Paint = string | CanvasGradient
export const tau = Math.PI * 2
export const ink = '#071425'
export const brass = '#e8b360'
export const pale = '#fff3c8'

function stops(gradient: CanvasGradient, colors: string[]) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

// Linear falloff on a flat face, radial falloff on a rounded one.
export function plane(ctx: Pen, x: number, y: number, radius: number, ...colors: string[]) {
  const sun = localLight(ctx.getTransform())
  const dx = sun.x * radius, dy = sun.y * radius
  return stops(ctx.createLinearGradient(x + dx, y + dy, x - dx, y - dy), colors)
}

export function wash(ctx: Pen, top: number, bottom: number, ...colors: string[]) {
  return plane(ctx, 0, (top + bottom) / 2, (bottom - top) / 2, ...colors)
}

export function globe(ctx: Pen, x: number, y: number, radius: number, ...colors: string[]) {
  const sun = localLight(ctx.getTransform())
  return light(ctx, x + sun.x * radius * .56, y + sun.y * radius * .56, radius * 1.56, ...colors)
}

export function reflection(ctx: Pen, x: number, y: number, r: number, span: number, color: Paint, width: number) {
  const sun = localLight(ctx.getTransform())
  const a = Math.atan2(sun.y, sun.x)
  arc(ctx, x, y, r, a - span / 2, a + span / 2, color, width)
}

// Cast the shadow before entering the object's local coordinate system.
// The tiny penumbra and contact patch scale with the projected footprint.
export function shadow(ctx: Pen, p: Vec2, size: number, elevation: number, rx: number, ry: number) {
  if (size < 12) return
  const center = shadowPoint(p, size * elevation)
  const w = size * rx, h = size * ry
  oval(ctx, center.x, center.y, w, h, '#07172947', '#0a1e3419', size * .045)
  oval(ctx, center.x, center.y, w * .8, h * .77, '#08173230')
}

export function light(ctx: Pen, x: number, y: number, r: number, ...colors: string[]) {
  return stops(ctx.createRadialGradient(x, y, 0, x, y, r), colors)
}

export function gold(ctx: Pen, top = -40, bottom = 40) {
  return wash(ctx, top, bottom, '#fff9c5', '#ffdb75', '#d8872c', '#f8b34e', '#91451c')
}

export function layer(ctx: Pen, opacity: number, draw: () => void) {
  if (opacity <= 0) return
  ctx.save()
  ctx.globalAlpha *= opacity
  draw()
  ctx.restore()
}

// Draw rigid objects in local units. Never use a cell's bounding box as a transform.
export function at(ctx: Pen, center: Vec2, size: number, angle: number, draw: () => void) {
  if (size <= 0) return
  ctx.save()
  ctx.translate(center.x, center.y)
  if (angle) ctx.rotate(angle)
  ctx.scale(size / 100, size / 100)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  draw()
  ctx.restore()
}

function finish(ctx: Pen, fill?: Paint, edge?: Paint, width = 2, path?: Path2D) {
  if (fill) {
    ctx.fillStyle = fill
    if (path) ctx.fill(path)
    else ctx.fill()
  }
  if (edge) {
    ctx.lineWidth = width
    ctx.strokeStyle = edge
    if (path) ctx.stroke(path)
    else ctx.stroke()
  }
}

export function oval(ctx: Pen, x: number, y: number, rx: number, ry: number, fill?: Paint, edge?: Paint, width?: number) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, tau)
  finish(ctx, fill, edge, width)
}

export function circle(ctx: Pen, x: number, y: number, r: number, fill?: Paint, edge?: Paint, width?: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
  finish(ctx, fill, edge, width)
}

export function arc(ctx: Pen, x: number, y: number, r: number, from: number, to: number, edge: Paint, width = 2) {
  ctx.beginPath()
  ctx.arc(x, y, r, from, to)
  finish(ctx, undefined, edge, width)
}

export function box(ctx: Pen, x: number, y: number, w: number, h: number, r: number, fill?: Paint, edge?: Paint, width?: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  finish(ctx, fill, edge, width)
}

export function line(ctx: Pen, x: number, y: number, x2: number, y2: number, edge: Paint, width: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  finish(ctx, undefined, edge, width)
}

// Only constant silhouette outlines go in this cache. Moving parts use transforms.
const outlines = new Map<string, Path2D>()
export function shape(ctx: Pen, outline: string, fill?: Paint, edge?: Paint, width?: number) {
  let path = outlines.get(outline)
  if (!path) {
    path = new Path2D(outline)
    outlines.set(outline, path)
  }
  finish(ctx, fill, edge, width, path)
}

export function star(ctx: Pen, x: number, y: number, r: number, fill: Paint) {
  at(ctx, { x, y }, r * 2, 0, () =>
    shape(ctx, 'M0 -50 Q4 -6 40 0 Q4 5 0 50 Q-4 5 -40 0 Q-4 -6 0 -50Z', fill))
}

export function radialTicks(ctx: Pen, count: number, radius: number, length: number, color: string, width: number) {
  ctx.beginPath()
  for (let i = 0; i < count; i++) {
    const a = tau * i / count
    const dx = Math.cos(a), dy = Math.sin(a)
    ctx.moveTo(dx * radius, dy * radius)
    ctx.lineTo(dx * (radius + length), dy * (radius + length))
  }
  finish(ctx, undefined, color, width)
}

// Stable details never shimmer when the board is stationary or the camera pans.
export function noise(seed: number) {
  let n = Math.imul(seed ^ 0x7fe239b1, 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
