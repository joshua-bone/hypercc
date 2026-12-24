import type { GameEvent } from '../domain/gameEvents'
import type { MonsterState } from '../domain/model'

export const tickMs = 100

export type ActorMotion = {
  from: MonsterState
  to: MonsterState
  start: number
  duration: number
  turnFrom: MonsterState
  turnStart: number
  leaving: boolean
}

export function finishMotions(tracks: Map<number, ActorMotion>, now: number) {
  for (const [id, motion] of tracks) {
    if (now >= motion.start + motion.duration) tracks.delete(id)
  }
}

// The simulation updates cells immediately. A recovery tick belongs to the
// same stride, even if the camera or another creature has started a new one.
export function trackActors(
  tracks: Map<number, ActorMotion>,
  previous: MonsterState[],
  current: MonsterState[],
  events: readonly GameEvent[],
  now: number,
  manual: boolean,
) {
  finishMotions(tracks, now)
  const actors = new Map(current.map(actor => [actor.id, actor]))
  for (const from of previous) {
    let to = actors.get(from.id)
    const leaving = !to
    if (!to) {
      const impact = events.find(e => e.actor === from.id && (e.type === 'splash' || e.type === 'blast'))
      if (!impact) continue
      to = { ...from, cellId: impact.cellId }
    }
    const moved = from.cellId !== to.cellId
    if (!moved && from.facing === to.facing) continue
    const active = tracks.get(from.id)
    if (!moved && active) {
      // A tank button can reverse the barrel midway through a crossing.
      tracks.set(from.id, { ...active, to, turnFrom: from, turnStart: now })
      continue
    }
    const duration = manual || leaving || !moved ? tickMs : (to.recoveryTicks + 1) * tickMs
    tracks.set(from.id, { from, to, start: now, duration, turnFrom: from, turnStart: now, leaving })
  }
}
