import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { loadMazeWorldFromJson } from '../domain/levelCodec'
import { createGrid45Session } from './createGrid45Session'

const initialWorld = loadMazeWorldFromJson(readFileSync('levels/lesson_1.json', 'utf8'))
const start = vi.fn(() => () => {})
const sessionForLesson = () => createGrid45Session({ initialWorld, clock: { start }, seedPort: { nextSeed: () => 1 } })

it('steps twice and undoes both ticks without starting the clock', () => {
  const session = sessionForLesson()
  session.step('east', 2)
  expect(session.getSnapshot()).toMatchObject({ tick: 2, playerCellId: 1 })
  expect(session.getSnapshot().remainingChipCellIds.size).toBe(9)
  session.undo()
  expect(session.getSnapshot()).toMatchObject({ tick: 0, playerCellId: 0 })
  expect(session.getSnapshot().remainingChipCellIds.size).toBe(10)
  expect(start).not.toHaveBeenCalled()
})

it('publishes exactly one ordered batch per step, never on undo or restart', () => {
  const session = sessionForLesson()
  const batches = vi.fn()
  session.subscribeTicks(batches)
  session.step('east', 2)
  session.undo()
  session.restart()
  expect(batches).toHaveBeenCalledTimes(1)
  expect(batches.mock.calls[0][0]).toMatchObject([
    { state: { tick: 1 }, events: [{ type: 'move' }, { type: 'pickup', cellId: 1, feature: 'chip' }] },
    { state: { tick: 2 }, events: [] },
  ])
})

it('restarts a cloned authored level and can return to generation', () => {
  const session = sessionForLesson()
  session.loadWorld(initialWorld)
  expect(session.getSnapshot().world).not.toBe(initialWorld)
  session.step('west', 2)
  session.restart()
  expect(session.getSnapshot().remainingChipCellIds.size).toBe(10)
  session.reset('tiny', 0, 0, 0, 0, 42)
  expect(session.getSnapshot().world.title).toBe('Generated Maze')
})

it('consumes a quick tap once after recovery and clears cancelled or stopped input', () => {
  let tick = () => {}
  const world = loadMazeWorldFromJson(readFileSync('levels/workshop.json', 'utf8'))
  const session = createGrid45Session({
    initialWorld: world, seedPort: { nextSeed: () => 1 },
    clock: { start: run => { tick = run; return () => {} } },
  })
  session.setIntent('west')
  session.setIntent('stay')
  expect(session.getSnapshot().hasFireBoots).toBe(true)
  session.setIntent('west')
  session.setIntent('stay')
  tick()
  expect(session.getSnapshot().hasFlippers).toBe(false)
  tick()
  expect(session.getSnapshot().hasFlippers).toBe(true)
  session.setIntent('east')
  session.clearIntent()
  tick()
  tick()
  expect(session.getSnapshot().playerCellId).toBe(8)
  session.setIntent('east')
  session.stop()
  session.start()
  tick()
  expect(session.getSnapshot().playerCellId).toBe(8)
  session.setIntent('east')
  session.setIntent('stay')
  tick()
  tick()
  tick()
  expect(session.getSnapshot().playerCellId).toBe(3)
})
