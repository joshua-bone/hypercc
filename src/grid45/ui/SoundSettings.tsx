import { useEffect, useRef, useState } from 'react'
import type { Grid45Session } from '../application/createGrid45Session'
import type { AudioPort, AudioScene } from '../application/ports'
import { createGameAudio } from '../adapters/gameAudio'
import { isInteractiveKeyboardTarget } from '../adapters/keyboardIntent'
import { directionFromKey } from '../domain/directions'

const key = 'hypercc.sound.v1'
const defaults = { music: 28, effects: 65, muted: false }
function readLevels() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (saved && [saved.music, saved.effects].every(n => Number.isFinite(n) && n >= 0 && n <= 100)
        && typeof saved.muted === 'boolean') return saved as typeof defaults
  } catch { /* Private browsing may disable storage. */ }
  return defaults
}

type Props = { session: Grid45Session | null; scene: AudioScene; track: 'corners' | 'orbit' }

export function SoundSettings({ session, scene, track }: Props) {
  const [levels, setLevels] = useState(readLevels)
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const audio = useRef<AudioPort>()

  useEffect(() => {
    const port = createGameAudio()
    audio.current = port
    return () => port.dispose()
  }, [])

  useEffect(() => {
    audio.current?.setLevels(levels.muted ? 0 : levels.music / 100, levels.muted ? 0 : levels.effects / 100)
    try { localStorage.setItem(key, JSON.stringify(levels)) } catch { /* In-memory controls still work. */ }
  }, [levels])

  useEffect(() => {
    const sync = () => audio.current?.setScene(document.hidden ? 'paused' : scene)
    audio.current?.setTrack(track)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [scene, track])

  useEffect(() => {
    if (!session) return
    let forward = session.getSnapshot()
    const ticks = session.subscribeTicks(batch => {
      forward = batch[batch.length - 1].state
      audio.current?.playEvents(batch.flatMap(tick => tick.events))
    })
    const states = session.subscribe(state => {
      if (state !== forward) audio.current?.cancelEffects()
    })
    return () => {
      ticks()
      states()
      audio.current?.cancelEffects()
    }
  }, [session])

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
      if (session && scene !== 'paused' && !isInteractiveKeyboardTarget(event.target) &&
          (directionFromKey(event.key) || event.key === ' ')) void audio.current?.unlock()
    }
    const pointer = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node)) setOpen(false)
      if ((event.target as Element).closest?.('.touchPad')) void audio.current?.unlock()
    }
    window.addEventListener('keydown', keyDown, true)
    window.addEventListener('pointerdown', pointer, true)
    return () => {
      window.removeEventListener('keydown', keyDown, true)
      window.removeEventListener('pointerdown', pointer, true)
    }
  }, [session, scene])

  function update(next: typeof defaults) {
    setLevels(next)
    audio.current?.setLevels(next.muted ? 0 : next.music / 100, next.muted ? 0 : next.effects / 100)
    void audio.current?.unlock()
  }

  return <div ref={panel} className="soundSettings">
    <button className="grid45NavTab" type="button" aria-label="Sound settings" aria-expanded={open}
      onClick={() => { setOpen(!open); void audio.current?.unlock() }}>
      {levels.muted ? 'Muted' : 'Sound'}
    </button>
    {open && <div className="soundPanel">
      <label><input type="checkbox" checked={levels.muted}
        onChange={event => update({ ...levels, muted: event.target.checked })} /> Mute all</label>
      {(['music', 'effects'] as const).map(bus => {
        const name = bus === 'music' ? 'Music' : 'Effects'
        return <label key={bus}>{name} · {levels[bus]}%
          <input type="range" min={0} max={100} aria-label={name + ' volume'} value={levels[bus]}
            onChange={event => update({ ...levels, [bus]: Number(event.target.value) })} />
        </label>
      })}
      {scene === 'step' && <small>Effects only in Step Mode</small>}
    </div>}
  </div>
}
