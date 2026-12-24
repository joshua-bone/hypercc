import type { TickResult } from '../domain/gameEvents'
import { createInitialGameState, advanceWithEvents } from '../domain/engine'
import type { GameState, MazeWorld, MoveIntent } from '../domain/model'
import { createGrid45World, defaultAntCount, defaultPinkBallCount, defaultTankCount, defaultTeethCount, defaultWorldSize, type WorldSize } from '../domain/world'
import type { ClockPort, SeedPort } from './ports'

export type Grid45Session = {
  getSnapshot(): GameState
  subscribeTicks(listener: (ticks: readonly TickResult[]) => void): () => void
  subscribe(listener: (state: GameState) => void): () => void
  setIntent(intent: MoveIntent): void
  clearIntent(): void
  step(intent: MoveIntent, ticks: number): void
  undo(): void
  restart(): void
  loadWorld(world: MazeWorld): void
  reset(size?: WorldSize, antCount?: number, pinkBallCount?: number, teethCount?: number, tankCount?: number, seed?: number): void
  start(): void
  stop(): void
}

type CreateGrid45SessionOptions = {
  clock: ClockPort
  seedPort: SeedPort
  initialWorld?: MazeWorld
  initialWorldSize?: WorldSize
  initialAntCount?: number
  initialPinkBallCount?: number
  initialTeethCount?: number
  initialTankCount?: number
}

export function createGrid45Session(options: CreateGrid45SessionOptions): Grid45Session {
  const {
    clock,
    seedPort,
    initialWorld,
    initialWorldSize = defaultWorldSize,
    initialAntCount = defaultAntCount,
    initialPinkBallCount = defaultPinkBallCount,
    initialTeethCount = defaultTeethCount,
    initialTankCount = defaultTankCount,
  } = options
  const tickListeners = new Set<(ticks: readonly TickResult[]) => void>()
  const listeners = new Set<(state: GameState) => void>()
  let worldSize = initialWorldSize
  let antCount = initialAntCount
  let pinkBallCount = initialPinkBallCount
  let teethCount = initialTeethCount
  let tankCount = initialTankCount
  const createWorld = (seedOverride?: number) =>
    createGrid45World({ seed: seedOverride ?? seedPort.nextSeed(), size: worldSize, antCount, pinkBallCount, teethCount, tankCount })
  let currentWorld = initialWorld ? structuredClone(initialWorld) : createWorld()

  let state = createInitialGameState(currentWorld)
  let pendingIntent: MoveIntent = 'stay'
  let queuedTap: MoveIntent = 'stay'
  let history: GameState[] = []
  let stopClock = () => {}
  let running = false

  const emit = (ticks?: TickResult[]) => {
    if (ticks) for (const listener of tickListeners) listener(ticks)
    for (const listener of listeners) listener(state)
  }

  const pushHistory = () => {
    history = history.concat(state).slice(-256)
  }

  const clearIntent = () => {
    pendingIntent = 'stay'
    queuedTap = 'stay'
  }

  const haltClock = () => {
    clearIntent()
    if (!running) return
    running = false
    stopClock()
    stopClock = () => {}
  }

  const tick = () => {
    // A tap can begin and end between ticks or during recovery. Only an
    // eligible tick consumes it. A held direction keeps repeating afterwards.
    const intent = queuedTap === 'stay' ? pendingIntent : queuedTap
    if (state.recoveryTicks === 0) queuedTap = 'stay'
    const tick = advanceWithEvents(state, intent)
    state = tick.state
    emit([tick])
    if (state.levelComplete || state.playerDead) haltClock()
  }

  const beginTicking = () => {
    if (running || state.levelComplete || state.playerDead) return
    running = true
    stopClock = clock.start(tick)
  }

  return {
    getSnapshot() {
      return state
    },
    subscribeTicks(listener) {
      tickListeners.add(listener)
      return () => { tickListeners.delete(listener) }
    },
    subscribe(listener) {
      listeners.add(listener)
      listener(state)
      return () => {
        listeners.delete(listener)
      }
    },
    clearIntent,
    setIntent(intent) {
      if (intent !== 'stay' && intent !== pendingIntent) queuedTap = intent
      pendingIntent = intent
      if (!running && intent !== 'stay' && !state.levelComplete && !state.playerDead) {
        tick()
        if (!state.levelComplete && !state.playerDead) beginTicking()
      }
    },
    step(intent, ticks) {
      if (ticks <= 0) return
      haltClock()
      if (state.levelComplete || state.playerDead) return
      pushHistory()
      const batch: TickResult[] = []
      for (let stepIndex = 0; stepIndex < ticks; stepIndex += 1) {
        const result = advanceWithEvents(state, stepIndex === 0 ? intent : 'stay')
        state = result.state
        batch.push(result)
        if (state.levelComplete || state.playerDead) break
      }
      emit(batch)
    },
    undo() {
      haltClock()
      const previous = history[history.length - 1]
      if (!previous) return
      history = history.slice(0, -1)
      state = previous
      emit()
    },
    loadWorld(world) {
      currentWorld = structuredClone(world)
      this.restart()
    },
    restart() {
      haltClock()
      history = []
      state = createInitialGameState(currentWorld)
      emit()
    },
    reset(size = worldSize, nextAntCount = antCount, nextPinkBallCount = pinkBallCount, nextTeethCount = teethCount, nextTankCount = tankCount, seedOverride) {
      worldSize = size
      antCount = nextAntCount
      pinkBallCount = nextPinkBallCount
      teethCount = nextTeethCount
      tankCount = nextTankCount
      haltClock()
      history = []
      currentWorld = createWorld(seedOverride)
      state = createInitialGameState(currentWorld)
      emit()
    },
    start() {
      beginTicking()
    },
    stop() {
      haltClock()
    },
  }
}
