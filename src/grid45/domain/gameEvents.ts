import type { CellFeature, CellKind, GameState } from './model'

export type GameEvent = {
  type: 'move' | 'pickup' | 'door' | 'socket' | 'switch' | 'terrain' | 'push' | 'splash' | 'blast' | 'death' | 'win'
  actor: 'player' | number
  cellId: number
  tick: number
  feature: CellFeature
  terrain: CellKind
}

export type TickResult = { state: GameState; events: readonly GameEvent[] }
export type EmitEvent = (type: GameEvent['type'], cellId: number, actor?: GameEvent['actor']) => void
