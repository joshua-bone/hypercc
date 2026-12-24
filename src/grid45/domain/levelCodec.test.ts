import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { directions } from './directions'
import { createGrid45World } from './world'
import { loadMazeWorldFromJson, mazeWorldToOfficialLevel, stringifyOfficialLevel } from './levelCodec'
import { countEditorMapCells, createBlankFloorEditorWorld, paintEditorWorld } from '../ui/editorHelpers'

function createEditorWorld() {
  const sourceWorld = createGrid45World({
    seed: 11,
    size: 'tiny',
    antCount: 0,
    pinkBallCount: 0,
    teethCount: 0,
    tankCount: 0,
  })
  return createBlankFloorEditorWorld(sourceWorld, sourceWorld.startCellId)
}

describe('levelCodec', () => {
  it('loads the authored lesson_1 official level with expected metadata and content', () => {
    const world = loadMazeWorldFromJson(readFileSync('levels/lesson_1.json', 'utf8'), {
      fileName: 'lesson_1.json',
    })

    expect(world.title).toBe('Lesson 1')
    expect(world.author).toBe('')
    expect(world.startCellId).toBe(0)
    expect(world.cells.length).toBe(1253)
    expect(world.cells.filter((cell) => cell.feature === 'chip')).toHaveLength(10)
    expect(world.cells.filter((cell) => cell.feature === 'socket')).toHaveLength(1)
    expect(world.cells.filter((cell) => cell.feature === 'exit')).toHaveLength(1)
    expect(world.cells.every((cell) => cell.vertices.length === 4)).toBe(true)
  })

  it('round-trips title, author, hint, and sparse authored cells through the official format', () => {
    let world = createEditorWorld()
    const adjacentCellIds = directions
      .map((direction) => world.cells[world.startCellId].exits[direction])
      .filter((cellId): cellId is number => cellId !== null && world.cells[cellId].kind !== 'void')

    const hintCellId = adjacentCellIds[0]
    const popupWallCellId = adjacentCellIds[1]

    if (hintCellId === undefined) throw new Error('Expected a neighboring map cell to place a hint.')
    if (popupWallCellId === undefined) throw new Error('Expected a second neighboring map cell to place a pop-up wall.')

    world = paintEditorWorld(world, hintCellId, 'hint', 'north')
    world = paintEditorWorld(world, popupWallCellId, 'popup-wall', 'north')
    world = {
      ...world,
      title: 'Round Trip Level',
      author: 'Test Author',
      hint: 'Stay on the bright path.',
    }

    const officialLevel = mazeWorldToOfficialLevel(world)
    const reloaded = loadMazeWorldFromJson(stringifyOfficialLevel(officialLevel), {
      fileName: 'round_trip_level.json',
    })

    expect(officialLevel.title).toBe('Round Trip Level')
    expect(officialLevel.author).toBe('Test Author')
    expect(officialLevel.hint).toBe('Stay on the bright path.')
    expect(officialLevel.cells).toHaveLength(countEditorMapCells(world))
    expect(officialLevel.cells.some((cell) => cell[4]?.terrain === 'popup-wall')).toBe(true)
    expect(reloaded.title).toBe('Round Trip Level')
    expect(reloaded.author).toBe('Test Author')
    expect(reloaded.hint).toBe('Stay on the bright path.')
    expect(reloaded.cells.every((cell) => cell.kind !== 'void')).toBe(true)
    expect(reloaded.cells.some((cell) => cell.feature === 'hint')).toBe(true)
    expect(reloaded.cells.some((cell) => cell.kind === 'popup-wall')).toBe(true)
  })
})

import { advanceWithEvents, createInitialGameState } from './engine'
import { resolveCameraRelativeExits } from './directions'

it('Workshop survives an editor round trip and requires equipment to cross its hazards', () => {
  const source = loadMazeWorldFromJson(readFileSync('levels/workshop.json', 'utf8'))
  const world = loadMazeWorldFromJson(stringifyOfficialLevel(mazeWorldToOfficialLevel(source)))
  expect(world.title).toBe('Workshop')
  let state = createInitialGameState(world)
  expect(advanceWithEvents(state, 'south').state.playerDead).toBe(true)
  const events: string[] = []
  for (const dir of 'WWEESSNNESNEEEWWWWNNN') {
    const intent = directions['NESW'.indexOf(dir)]
    expect(resolveCameraRelativeExits(state)[intent]).not.toBeNull()
    const tick = advanceWithEvents(state, intent)
    events.push(...tick.events.map(event => event.type))
    state = advanceWithEvents(tick.state, 'stay').state
  }
  expect(events).toEqual(expect.arrayContaining(['push', 'splash', 'switch', 'socket', 'win']))
  expect(state.levelComplete).toBe(true)
})
