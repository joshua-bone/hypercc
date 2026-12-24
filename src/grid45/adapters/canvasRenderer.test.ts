import { expect, it, vi } from 'vitest'
import { resizeCanvasToDisplaySize, terrainDetail } from './canvasRenderer'

it('keeps every hazard while simplifying plain materials at the rim', () => {
  expect(terrainDetail('floor', 15.9)).toBe('fill')
  expect(terrainDetail('wall', 16)).toBe('texture')
  expect(terrainDetail('water', 12)).toBe('texture')
  expect(terrainDetail('fire', 12)).toBe('texture')
})

it('does not discard the same-sized backing store on a redraw', () => {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  resizeCanvasToDisplaySize(canvas, ctx)
  const width = vi.spyOn(canvas, 'width', 'set')
  resizeCanvasToDisplaySize(canvas, ctx)
  expect(width).not.toHaveBeenCalled()
})
