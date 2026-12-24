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
