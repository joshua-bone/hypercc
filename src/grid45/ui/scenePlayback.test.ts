import { expect, it } from 'vitest'
import { progressAt } from './scenePlayback'

it('uses elapsed time and settles even if the next frame is late', () => {
  expect([0, 20, 70, 120, 500].map(now => progressAt(now, 20, 100))).toEqual([0, 0, 0.5, 1, 1])
})
