import { expect, it, vi } from 'vitest'
import { generate } from '../application/generate'
import { createWorldGenerator } from './worldGenerator'
import { createGrid45World } from '../domain/world'
import { mazeWorldToOfficialLevel } from '../domain/levelCodec'

const options = { seed: 42, size: 'tiny' as const, antCount: 1, tankCount: 1 }

it('sends back the original level data and actor facings', () => {
  const direct = createGrid45World(options)
  const result = structuredClone(generate({ id: 4, options }))
  expect(result.id).toBe(4)
  expect(mazeWorldToOfficialLevel(result.world!)).toEqual(mazeWorldToOfficialLevel(direct))
  expect(result.world!.initialMonsters).toEqual(direct.initialMonsters)
})

it('terminates replaced workers and ignores stale replies and errors', () => {
  const create = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn(), onerror: vi.fn() })
  const first = create(), second = create()
  const factory = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second)
  const generator = createWorldGenerator(factory)
  const load = vi.fn(), fail = vi.fn()
  generator.start(options, load, fail)
  generator.start(options, load, fail)
  expect(first.terminate).toHaveBeenCalledOnce()
  first.onmessage({ data: { id: 1, world: {} } })
  first.onerror({})
  expect(load).not.toHaveBeenCalled()
  expect(fail).not.toHaveBeenCalled()
  second.onmessage({ data: { id: 2, error: 'failed' } })
  expect(fail).toHaveBeenCalledOnce()
  expect(load).not.toHaveBeenCalled()
  expect(second.terminate).toHaveBeenCalledOnce()
})
