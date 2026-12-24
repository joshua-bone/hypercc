import { expect, it } from 'vitest'
import { frameFor, type SpriteClip, validateSheet } from './spriteAtlas'

it('checks versioned 64px frames with two pixels of padding and unique IDs', () => {
  const clip = { id: 'walk', cells: [0,1], frameMs: 50 }
  expect(() => validateSheet([clip], 272, 272)).not.toThrow()
  expect(() => validateSheet([clip, clip], 272, 272)).toThrow(/duplicate/i)
  for (const invalid of [{ cells: [16] }, { cells: [] }, { frameMs: 0 }]) {
    expect(() => validateSheet([{ ...clip, ...invalid }], 272, 272)).toThrow()
  }
  expect(() => validateSheet([clip], 271, 272)).toThrow()
})

it('selects representative stills and respects loop boundaries', () => {
  const frames = [0,1].map(() => ({ image: document.createElement('canvas'), pivotX: 0.5, pivotY: 0.5, insetPx: 0 }))
  const clip: SpriteClip = { frames, frameMs: 50, loop: true }
  expect(frameFor(clip, 50, true)).toBe(frames[0])
  expect(frameFor(clip, 75, false)).toBe(frames[1])
  expect(frameFor(clip, 100, false)).toBe(frames[0])
  expect(frameFor({ ...clip, loop: false }, 120, false)).toBe(frames[1])
})

import { sheets, turnsFromNorth } from './spriteAtlas'
it('covers terrain, features, creatures and both player cycles with unique clips', () => {
  const ids = Object.values(sheets).flat().map(clip => clip.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids).toEqual(expect.arrayContaining([
    'floor', 'wall', 'popup-wall', 'toggle-wall', 'toggle-floor', 'fire', 'water', 'dirt', 'gravel',
    'bomb', 'chip', 'flippers', 'fire-boots', 'green-button', 'hint', 'socket', 'tank-button', 'exit',
    ...['blue', 'green', 'yellow', 'red'].flatMap(color => ['key-' + color, 'door-' + color]),
    'ant', 'pink-ball', 'glider', 'fireball', 'tank', 'teeth', 'dirt-block',
    ...['north', 'east', 'south', 'west'].flatMap(dir => ['walk-' + dir, 'swim-' + dir, 'idle-' + dir]),
    'blast', 'splash', 'spark', 'won', 'lost',
  ]))
  expect(turnsFromNorth.east).toBe(1)
  expect(turnsFromNorth.west).toBe(3)
})
