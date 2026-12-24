import { expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { onGeodesic } from './art/lens'
import { computeGrid45DiskFrame, pickGrid45CellAtPoint, resizeCanvasToDisplaySize } from './canvasRenderer'
import { createInitialGameState } from '../domain/engine'
import { loadMazeWorldFromJson } from '../domain/levelCodec'
import { toCameraView } from '../domain/camera'

it('keeps the editor hit areas aligned with projected cell centers under rotation', () => {
  const world = loadMazeWorldFromJson(readFileSync('levels/lesson_1.json', 'utf8'))
  const state = createInitialGameState(world)
  const start = world.cells[state.playerCellId]
  const inset = { left: 220, right: 28, top: 44, bottom: 48 }
  const { centerX, centerY, diskRadius } = computeGrid45DiskFrame(1000, 780, inset)
  for (const angle of [0, 0.27, -1.04, Math.PI]) {
    for (const id of [start.id, start.exits.east!]) {
      const { x, y } = toCameraView(world.cells[id].center, start.center, angle)
      expect(pickGrid45CellAtPoint(state, 1000, 780, centerX + x * diskRadius, centerY - y * diskRadius,
        { cameraAngle: angle, viewportInset: inset })).toBe(id)
    }
  }
})

it('does not discard the same-sized backing store on a redraw', () => {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  resizeCanvasToDisplaySize(canvas, ctx)
  const width = vi.spyOn(canvas, 'width', 'set')
  resizeCanvasToDisplaySize(canvas, ctx)
  expect(width).not.toHaveBeenCalled()
})

it('selects the correct side of a geodesic in the editor, even between sample points', () => {
  const world = loadMazeWorldFromJson(readFileSync('levels/lesson_1.json', 'utf8'))
  const state = createInitialGameState(world)
  const cell = world.cells[state.playerCellId]
  const { centerX, centerY, diskRadius } = computeGrid45DiskFrame(900, 900)
  const p = onGeodesic(cell.vertices[0], cell.vertices[1], .44)
  const pick = (factor: number) => pickGrid45CellAtPoint(state, 900, 900,
    centerX + p.x * factor * diskRadius, centerY - p.y * factor * diskRadius, { cameraAngle: 0 })
  expect(pick(.9999)).toBe(cell.id)
  expect(pick(1.0001)).toBe(pick(1.5))
  expect(pick(1.5)).not.toBe(cell.id)
  expect(pick(1.5)).not.toBeNull()
})
