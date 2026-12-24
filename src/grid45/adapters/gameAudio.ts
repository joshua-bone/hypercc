import type { AudioPort, AudioScene } from '../application/ports'
import type { GameEvent } from '../domain/gameEvents'

const cues: Partial<Record<GameEvent['type'], string>> = {
  pickup: 'pickup', door: 'unlock', socket: 'socket', switch: 'switch', push: 'push',
  splash: 'splash', blast: 'blast', win: 'won', death: 'lost',
}

function createMixer() {
  const context = new AudioContext()
  const music = context.createGain()
  const effects = context.createGain()
  music.connect(context.destination)
  effects.connect(context.destination)
  return { context, music, effects }
}

export function createGameAudio(): AudioPort {
  let mixer: ReturnType<typeof createMixer> | undefined
  let scene: AudioScene = 'editor'
  let track = 'corners'
  let music = 0.28, effects = 0.65
  let disposed = false
  let ready: Promise<boolean> | undefined
  const buffers = new Map<string, Promise<AudioBuffer | null>>()
  const playing = new Set<AudioBufferSourceNode>()
  let loop: AudioBufferSourceNode | undefined
  let offset = 0, started = 0
  let songVersion = 0, cueVersion = 0
  let loading = false

  function load(path: string) {
    const cached = buffers.get(path)
    if (cached) return cached
    const buffer = fetch(import.meta.env.BASE_URL + 'audio/' + path + '.mp3')
      .then(async response => response.ok && mixer && !disposed
        ? mixer.context.decodeAudioData(await response.arrayBuffer()) : null)
      .catch(() => null)
    buffers.set(path, buffer)
    return buffer
  }

  function stopMusic() {
    songVersion++
    loading = false
    if (!loop || !mixer) return
    offset = (offset + mixer.context.currentTime - started) % loop.loopEnd
    loop.stop()
    loop = undefined
  }

  function syncMusic() {
    if (!music || (scene !== 'play' && scene !== 'playtest')) return stopMusic()
    if (disposed || !ready || loop || loading) return
    const version = ++songVersion
    loading = true
    void ready.then(async ok => {
      if (!ok || version !== songVersion) return
      const buffer = await load('music/' + track)
      if (!buffer || !mixer || version !== songVersion) return
      const source = mixer.context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopStart = 0
      source.loopEnd = buffer.duration
      source.connect(mixer.music)
      started = mixer.context.currentTime
      source.start(0, offset)
      loop = source
    }).catch(() => {}).finally(() => {
      if (version === songVersion) loading = false
    })
  }

  function cancelEffects() {
    cueVersion++
    for (const source of playing) source.stop()
    playing.clear()
  }

  function applyLevels() {
    if (!mixer) return
    mixer.music.gain.value = music
    mixer.effects.gain.value = effects
  }

  return {
    async unlock() {
      if (disposed || (!music && !effects)) return
      try {
        mixer ??= createMixer()
        applyLevels()
        if (!ready || mixer.context.state === 'suspended') {
          ready = mixer.context.resume().then(() => true, () => {
            ready = undefined
            return false
          })
        }
        syncMusic()
        await ready
      } catch { /* Web Audio may be unavailable. */ }
    },
    setScene(next) {
      if (next === scene) return
      scene = next
      if (scene === 'editor' || scene === 'paused') cancelEffects()
      syncMusic()
    },
    setTrack(next) {
      if (next === track) return
      stopMusic()
      offset = 0
      track = next
      syncMusic()
    },
    setLevels(m, e) {
      music = Math.min(1, Math.max(0, m))
      effects = Math.min(1, Math.max(0, e))
      applyLevels()
      if (!effects) cancelEffects()
      syncMusic()
    },
    playEvents(events) {
      if (!effects || disposed || !ready || scene === 'editor' || scene === 'paused') return
      const version = cueVersion
      for (const event of events) {
        const cue = cues[event.type]
        if (!cue) continue
        void ready.then(async ok => {
          if (!ok || cueVersion !== version) return
          const buffer = await load('sfx/' + cue)
          if (!buffer || !mixer || version !== cueVersion) return
          const source = mixer.context.createBufferSource()
          source.buffer = buffer
          source.connect(mixer.effects)
          source.onended = () => playing.delete(source)
          playing.add(source)
          source.start()
        }).catch(() => {})
      }
    },
    cancelEffects,
    dispose() {
      disposed = true
      stopMusic()
      cancelEffects()
      buffers.clear()
      void mixer?.context.close()
    },
  }
}
