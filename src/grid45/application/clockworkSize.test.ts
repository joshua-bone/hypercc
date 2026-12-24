import { expect, it } from 'vitest'
import { loadMazeWorldFromJson } from '../domain/levelCodec'
import type { MazeWorld } from '../domain/model'
import { clockwork } from './clockwork'

// Original winning action counts. A long replay alone could hide a short solution.
const original = [6, 8, 11, 18, 21, 22, 25, 26, 28, 33, 34, 37, 39, 40, 41, 50, 51, 55, 56, 82]

// Open all locks and ignore monsters, switches, equipment and hazards. Split
// this easier maze at bridges. Each required side trip must cross its bridge
// twice, but the branch containing the exit only has to be entered once.
function shortestWalk(world: MazeWorld) {
  const { cells, startCellId, exitCellId, socketCellId } = world
  const links = cells.map(c => Object.values(c.exits).filter((n): n is number =>
    n !== null && cells[n].kind !== 'wall' && cells[n].kind !== 'void'))
  const order = new Map<number, number>()
  const bridges = new Set<number>()
  function scan(id: number, parent: number) {
    const arrival = order.size
    order.set(id, arrival)
    let low = arrival
    for (const n of links[id]) {
      if (n === parent) continue
      if (order.has(n)) low = Math.min(low, order.get(n)!)
      else {
        const back = scan(n, id)
        if (back > arrival) bridges.add(n)
        low = Math.min(low, back)
      }
    }
    return low
  }
  scan(startCellId, -1)

  const reached = new Set([startCellId])
  for (const id of reached) for (const n of links[id]) if (n !== socketCellId) reached.add(n)
  expect(reached.has(exitCellId)).toBe(false)
  const visited = new Set<number>()
  let rooms = 0
  function cost(start: number) {
    const region = new Set([start])
    const stops = new Set<number>()
    let finish = start, distance = 0, exits = false
    visited.add(start)
    for (const id of region) {
      if (cells[id].feature === 'chip') stops.add(id)
      if (id === exitCellId) {
        finish = id
        exits = true
      }
      for (const n of links[id]) {
        if (visited.has(n)) continue
        visited.add(n)
        if (!bridges.has(n)) {
          region.add(n)
          continue
        }
        const branch = cost(n)
        if (!branch.required) continue
        distance += branch.distance + (branch.exits ? 1 : 2)
        if (branch.exits) {
          finish = id
          exits = true
        } else stops.add(id)
      }
    }
    if (region.size >= 8) rooms++
    const required = exits || stops.size > 0
    stops.delete(start)
    stops.delete(finish)
    const targets = [...stops]
    // Solve the small visit-order problem inside each room exactly. This
    // includes alternate routes around the five tiles meeting at a corner.
    const points = [start, ...targets, finish]
    const distances = points.map(src => {
      const steps = new Map([[src, 0]])
      for (const [x, d] of steps) for (const n of links[x]) {
        if (region.has(n) && !steps.has(n)) steps.set(n, d + 1)
      }
      return points.map(dst => steps.get(dst)!)
    })
    // Guard against allocating an exponential table on a malformed room.
    if (targets.length > 18) throw new Error('Too many room stops in ' + world.title)
    const count = 1 << targets.length
    const memo = new Int32Array(points.length * count)
    function tour(from: number, mask: number): number {
      if (!mask) return distances[from][points.length - 1]
      const key = from * count + mask
      if (memo[key]) return memo[key]
      let best = Infinity
      for (let i = 0; i < targets.length; i++) {
        const bit = 1 << i
        if (mask & bit) best = Math.min(best, distances[from][i + 1] + tour(i + 1, mask ^ bit))
      }
      return memo[key] = best
    }
    return { distance: distance + tour(0, count - 1), required, exits }
  }
  return { ...cost(startCellId), rooms }
}

it('requires at least ten times the original journey even with every obstacle removed', () => {
  let last = 0
  for (const [index, level] of clockwork.entries()) {
    const { rooms, distance, exits } = shortestWalk(loadMazeWorldFromJson(level.source))
    expect(exits, level.title).toBe(true)
    expect(rooms, level.title).toBeGreaterThanOrEqual(4)
    expect(distance, level.title).toBeGreaterThanOrEqual(10 * original[index])
    expect(distance, level.title).toBeGreaterThan(last)
    last = distance
  }
}, 30_000)
