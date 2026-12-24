import { expect, it } from 'vitest'
import type { MonsterState } from '../domain/model'
import { trackActors, type ActorMotion } from './actorMotion'

const ant: MonsterState = { id: 1, kind: 'ant', facing: 'north', cellId: 0, recoveryTicks: 0 }
const teeth: MonsterState = { ...ant, id: 2, kind: 'teeth', cellId: 2 }

it('carries independent movement across recovery ticks and subsequent moves', () => {
  const tracks = new Map<number, ActorMotion>()
  const first = [{ ...ant, cellId: 1, recoveryTicks: 1 }, { ...teeth, cellId: 3, recoveryTicks: 3 }]
  trackActors(tracks, [ant, teeth], first, [], 10, false)
  const second = first.map(m => ({ ...m, recoveryTicks: m.recoveryTicks - 1 }))
  trackActors(tracks, first, second, [], 110, false)
  expect(tracks.get(1)).toMatchObject({ from: ant, start: 10, duration: 200 })
  expect(tracks.get(2)).toMatchObject({ from: teeth, start: 10, duration: 400 })
  trackActors(tracks, second, [ant, second[1]], [], 210, false)
  expect(tracks.get(1)).toMatchObject({ from: second[0], start: 210 })
  expect(tracks.get(2)).toMatchObject({ from: teeth, start: 10 })
})

it('keeps a tank moving while a switch reverses its heading', () => {
  const tracks = new Map<number, ActorMotion>()
  const tank: MonsterState = { ...ant, kind: 'tank' }
  const moving = { ...tank, cellId: 7, recoveryTicks: 1 }
  trackActors(tracks, [tank], [moving], [], 0, false)
  trackActors(tracks, [moving], [{ ...moving, facing: 'south', recoveryTicks: 0 }], [], 100, false)
  expect(tracks.get(1)).toMatchObject({ from: tank, start: 0, duration: 200, turnFrom: moving, turnStart: 100 })
})

it('settles each manual step and keeps a disappearing block until the splash', () => {
  const tracks = new Map<number, ActorMotion>()
  const block: MonsterState = { ...ant, kind: 'dirt-block' }
  trackActors(tracks, [teeth, block], [{ ...teeth, cellId: 3, recoveryTicks: 2 }], [
    { type: 'splash', tick: 1, cellId: 4, actor: block.id, feature: 'none', terrain: 'water' },
  ], 50, true)
  expect(tracks.get(2)?.duration).toBe(100)
  expect(tracks.get(1)).toMatchObject({ to: { cellId: 4 }, leaving: true, duration: 100 })
})
