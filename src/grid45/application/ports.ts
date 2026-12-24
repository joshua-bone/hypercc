export type ClockPort = {
  start(onTick: () => void): () => void
}

export type SeedPort = {
  nextSeed(): number
}

export type AudioScene = 'play' | 'playtest' | 'step' | 'editor' | 'paused' | 'won' | 'lost'
export type AudioPort = {
  unlock(): Promise<void>
  setScene(scene: AudioScene): void
  setTrack(track: 'corners' | 'orbit'): void
  setLevels(music: number, effects: number): void
  playEvents(events: readonly import('../domain/gameEvents').GameEvent[]): void
  cancelEffects(): void
  dispose(): void
}
