import { afterEach, expect, it, vi } from 'vitest'
import { createGameAudio } from './gameAudio'
import type { GameEvent } from '../domain/gameEvents'

function setup() {
  const start = vi.fn(), stop = vi.fn(), close = vi.fn()
  const resume = vi.fn(async () => {})
  const decode = vi.fn(async () => ({ duration: 90 }))
  const context = vi.fn(function () {
    return {
      currentTime: 0, resume, close, decodeAudioData: decode,
      createGain: () => ({ gain: {}, connect() {} }),
      createBufferSource: () => ({ start, stop, connect() {} }),
    }
  })
  vi.stubGlobal('AudioContext', context)
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) })))
  const audio = createGameAudio()
  audio.setScene('play')
  return { start, stop, close, resume, context, decode, audio }
}
const wait = () => new Promise(resolve => setTimeout(resolve, 5))
const pickup = { type: 'pickup' } as GameEvent
afterEach(() => vi.unstubAllGlobals())

it('waits for a gesture and keeps a single loop through a quick restart', async () => {
  const { audio, context, start, stop, close } = setup()
  expect(context).not.toHaveBeenCalled()
  await Promise.all([audio.unlock(), audio.unlock()])
  audio.setScene('play')
  await wait()
  expect(context).toHaveBeenCalledTimes(1)
  expect(start).toHaveBeenCalledTimes(1)
  audio.setScene('paused')
  expect(stop).toHaveBeenCalledTimes(1)
  audio.setScene('editor')
  await wait()
  expect(start).toHaveBeenCalledTimes(1)
  audio.setScene('playtest')
  await wait()
  expect(start).toHaveBeenCalledTimes(2)
  audio.dispose()
  expect(close).toHaveBeenCalledOnce()
})

it('cancels stale decodes on mute, pause, undo and disposal', async () => {
  const { audio, start } = setup()
  await audio.unlock()
  audio.setLevels(0, 0)
  await wait()
  expect(start).not.toHaveBeenCalled()
  audio.setLevels(0.2, 1)
  audio.setScene('paused')
  await wait()
  expect(start).not.toHaveBeenCalled()
  audio.setScene('step')
  audio.playEvents([pickup])
  audio.cancelEffects()
  await wait()
  expect(start).not.toHaveBeenCalled()
  audio.playEvents([pickup])
  await wait()
  expect(start).toHaveBeenCalledOnce()
  audio.setScene('play')
  audio.dispose()
  await wait()
  expect(start).toHaveBeenCalledOnce()
})

it('continues silently on denied resume or an unavailable file', async () => {
  const { audio, resume, start, decode } = setup()
  resume.mockRejectedValueOnce(new Error('denied'))
  await audio.unlock()
  await wait()
  expect(fetch).not.toHaveBeenCalled()
  decode.mockRejectedValueOnce(new Error('broken'))
  await audio.unlock()
  await wait()
  expect(start).not.toHaveBeenCalled()
  audio.playEvents([pickup])
  await wait()
  expect(start).toHaveBeenCalledOnce()
})
