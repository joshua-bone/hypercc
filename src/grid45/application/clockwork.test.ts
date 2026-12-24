import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { loadMazeWorldFromJson, mazeWorldToOfficialLevel, stringifyOfficialLevel } from '../domain/levelCodec'
import { advanceWithEvents, createInitialGameState } from '../domain/engine'
import { directions } from '../domain/directions'
import { clockwork } from './clockwork'

const routes: string[] = JSON.parse(readFileSync('e2e/clockwork-routes.json', 'utf8'))

it('contains 20 different puzzles with progressively longer reference routes', () => {
  expect(clockwork).toHaveLength(20)
  expect(routes).toHaveLength(20)
  expect(new Set(clockwork.map(stage => stage.title)).size).toBe(20)
  for (let i = 1; i < routes.length; i++) expect(routes[i].length).toBeGreaterThan(routes[i - 1].length)
})

it('solves every exported puzzle in Step Mode and exercises all terrain, items and creatures', () => {
  const elements = new Set<string>()
  for (const [index, stage] of clockwork.entries()) {
    const source = loadMazeWorldFromJson(stage.source)
    const world = loadMazeWorldFromJson(stringifyOfficialLevel(mazeWorldToOfficialLevel(source)))
    expect(world.title).toBe(stage.title)
    expect(world.hint).toBeTruthy()
    expect(world.cells[world.startCellId].feature).toBe('hint')
    expect(world.cells.filter(cell => cell.feature === 'socket')).toHaveLength(1)
    expect(world.cells.filter(cell => cell.feature === 'exit')).toHaveLength(1)
    expect(world.cells.some(cell => cell.kind === 'wall')).toBe(true)
    let state = createInitialGameState(world)
    for (const code of routes[index]) {
      const waiting = code === '.'
      const direction = directions['NESW'.indexOf(code)]
      if (!waiting) expect(direction).toBeDefined()
      const before = state.playerCellId
      for (const intent of waiting ? ['stay'] as const : [direction, 'stay'] as const) {
        const tick = advanceWithEvents(state, intent)
        for (const e of tick.events) {
          if (e.actor !== 'player' && (e.type === 'move' || e.type === 'push')) {
            elements.add(state.monsters.find(m => m.id === e.actor)!.kind)
          }
          if (e.actor === 'player' && e.type === 'move') elements.add(e.terrain)
          if (e.type === 'switch' || e.type === 'door' || e.type === 'pickup') elements.add(e.feature)
          if (e.type === 'blast' || e.type === 'splash') elements.add(e.type)
        }
        state = tick.state
        expect(state.playerDead, stage.title).toBe(false)
        if (state.levelComplete) break
      }
      if (!waiting) expect(state.playerCellId, stage.title).not.toBe(before)
    }
    expect(state.remainingChipCellIds.size, stage.title).toBe(0)
    expect(state.socketCleared, stage.title).toBe(true)
    expect(state.levelComplete, stage.title).toBe(true)
  }
  for (const element of [
    'floor', 'popup-wall', 'toggle-floor', 'water', 'fire', 'dirt', 'gravel',
    'chip', 'flippers', 'fire-boots', 'green-button', 'tank-button', 'blast', 'splash',
    'ant', 'pink-ball', 'teeth', 'tank', 'glider', 'fireball', 'dirt-block',
    ...['blue', 'red', 'green', 'yellow'].flatMap(color => ['door-' + color, 'key-' + color]),
  ]) expect(elements.has(element), element).toBe(true)
}, 30_000)
