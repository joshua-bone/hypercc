import type { GameEvent } from '../domain/gameEvents'
import { computeGeodesic } from '../../hyper/geodesic'
import { hyperbolicDistance } from '../../hyper/poincare'
import { lenSq, type Vec2 } from '../../hyper/vec2'
import { toCameraView, toPlayerView } from '../domain/camera'
import { assignGrid45DirectionSides } from '../domain/cellGeometry'
import { directions } from '../domain/directions'
import { currentCellKind, doorColorFromFeature, keyColorFromFeature } from '../domain/model'
import { depth, drawStone, drawHazard, rim, sky, wallShadows, type Stone } from './art/terrain'
import { at, oval, shadow, tau } from './art/drawing'
import type { ActorMotion } from './actorMotion'
import { diskLens, fade, onGeodesic } from './art/lens'
import { drawFeature } from './art/objects'
import { robot } from './art/robot'
import { drawActor } from './art/creatures'
import { burst } from './art/effects'
import type { GameState, MazeCell, MonsterState } from '../domain/model'

type ProjectedCell = {
  cell: MazeCell
  vertices: Vec2[]
}

export type Grid45RenderOptions = {
  elapsedMs?: number
  actors?: { motions: ReadonlyMap<number, ActorMotion>; now: number; time: number }
  effects?: { event: GameEvent; age: number }[]
  cameraCellId?: number
  cameraCenter?: Vec2
  cameraAngle?: number
  transition?: {
    fromState: GameState
    progress: number
  }
  highlightCellId?: number | null
  previewCellId?: number | null
  previewCellIds?: Iterable<number>
  previewCells?: MazeCell[]
  showPlayer?: boolean
  viewportInset?: {
    top: number
    right: number
    bottom: number
    left: number
  }
}

export type Grid45DiskFrame = {
  centerX: number
  centerY: number
  diskRadius: number
}

const MAX_RENDER_CELL_DISTANCE = 8

function normalizeAngle(angle: number): number {
  let nextAngle = angle
  while (nextAngle <= -Math.PI) nextAngle += Math.PI * 2
  while (nextAngle > Math.PI) nextAngle -= Math.PI * 2
  return nextAngle
}

function lerpAngle(fromAngle: number, toAngle: number, progress: number): number {
  const delta = normalizeAngle(toAngle - fromAngle)
  return normalizeAngle(fromAngle + delta * progress)
}

function screenPoint(view: Vec2, { centerX, centerY, diskRadius }: Grid45DiskFrame) {
  return { x: centerX + view.x * diskRadius, y: centerY - view.y * diskRadius }
}

// Camera translations preserve geodesics. Reconstruct their circles from
// the projected endpoints so even a full-screen curve stays smooth.
function cellPath(vertices: Vec2[], corners: Vec2[], frame: Grid45DiskFrame) {
  const path = new Path2D()
  path.moveTo(corners[0].x, corners[0].y)
  for (let i = 0; i < vertices.length; i++) {
    const j = (i + 1) % vertices.length
    const a = vertices[i], b = vertices[j]
    const edge = computeGeodesic(a, b)
    const dx = corners[i].x - corners[j].x, dy = corners[i].y - corners[j].y
    // Diameters are straight. Use a chord for near-lines below a small
    // fraction of a pixel to avoid floating point error in huge arc radii.
    if (edge.kind === 'line' || dx * dx + dy * dy < .24 * edge.radius * frame.diskRadius) {
      path.lineTo(corners[j].x, corners[j].y)
      continue
    }
    const c = screenPoint(edge.center, frame)
    const start = Math.atan2(edge.center.y - a.y, a.x - edge.center.x)
    const end = Math.atan2(edge.center.y - b.y, b.x - edge.center.x)
    path.arc(c.x, c.y, edge.radius * frame.diskRadius, start, end, normalizeAngle(end - start) < 0)
  }
  path.closePath()
  return path
}

// The same boundary becomes a straight line in the Klein disk. Picking
// there is exact, including between the old polyline sample locations.
function klein(p: Vec2) {
  const factor = 2 / (1 + lenSq(p))
  return { x: p.x * factor, y: p.y * factor }
}

function pointInPolygon(point: Vec2, polygon: Vec2[]): boolean {
  let inside = false

  for (let index = 0, previousIndex = polygon.length - 1; index < polygon.length; previousIndex = index, index += 1) {
    const current = polygon[index]
    const previous = polygon[previousIndex]
    const intersects =
      current.y > point.y !== previous.y > point.y &&
      point.x < ((previous.x - current.x) * (point.y - current.y)) / ((previous.y - current.y) || 1e-9) + current.x
    if (intersects) inside = !inside
  }

  return inside
}

function isMapCell(cell: Pick<MazeCell, 'kind'>): boolean {
  return cell.kind !== 'void'
}

function hasAdjacentMapCell(world: GameState['world'], cellId: number): boolean {
  const cell = world.cells[cellId]
  return directions.some((direction) => {
    const neighborId = cell.exits[direction]
    return neighborId !== null && isMapCell(world.cells[neighborId])
  })
}

function nearestMapCellId(world: GameState['world'], point: Vec2): number {
  let bestCellId = world.startCellId
  let bestDistance = Number.POSITIVE_INFINITY

  for (const cell of world.cells) {
    if (!isMapCell(cell)) continue

    const distance = hyperbolicDistance(cell.center, point)
    if (distance < bestDistance) {
      bestDistance = distance
      bestCellId = cell.id
    }
  }

  return bestCellId
}

function collectProjectedCellIds(
  world: GameState['world'],
  anchorCellId: number,
  options?: {
    includeBoundaryVoid?: boolean
    previewCellId?: number | null
    previewCellIds?: Set<number>
  },
): Set<number> {
  const projectedCellIds = new Set<number>()
  const visited = new Set<number>([anchorCellId])
  const queue: Array<{ cellId: number; distance: number }> = [{ cellId: anchorCellId, distance: 0 }]

  while (queue.length > 0) {
    const entry = queue.shift()
    if (!entry) break

    const cell = world.cells[entry.cellId]
    if (
      isMapCell(cell) ||
      entry.cellId === options?.previewCellId ||
      options?.previewCellIds?.has(entry.cellId) ||
      (options?.includeBoundaryVoid && hasAdjacentMapCell(world, entry.cellId))
    ) {
      projectedCellIds.add(entry.cellId)
    }

    if (entry.distance >= MAX_RENDER_CELL_DISTANCE) continue

    for (const direction of directions) {
      const neighborId = cell.exits[direction]
      if (neighborId === null || visited.has(neighborId)) continue
      visited.add(neighborId)
      queue.push({
        cellId: neighborId,
        distance: entry.distance + 1,
      })
    }
  }

  return projectedCellIds
}

function monsterHeading(
  monster: MonsterState,
  world: GameState['world'],
  cameraCenter: Vec2,
  cameraAngle: number,
) {
  const cell = world.cells[monster.cellId]
  const targetId = cell.exits[monster.facing]
  let target: Vec2
  if (targetId !== null) {
    target = world.cells[targetId].center
  } else {
    const side = assignGrid45DirectionSides(cell.vertices, cell.center)[monster.facing]
    target = onGeodesic(cell.vertices[side], cell.vertices[(side + 1) % cell.vertices.length], .5)
  }
  // Face the tangent at the actor, even when the path curves sharply.
  const view = toCameraView(cell.center, cameraCenter, cameraAngle)
  const facing = toPlayerView(toCameraView(target, cameraCenter, cameraAngle), view)
  return Math.atan2(facing.x, facing.y)
}

function featureIsVisible(
  cell: MazeCell,
  state: Pick<GameState, 'remainingChipCellIds' | 'collectedKeyCellIds' | 'collectedPickupCellIds' | 'openedDoorCellIds' | 'removedBombCellIds' | 'socketCleared'>,
): boolean {
  if (cell.feature === 'none') return false
  if (cell.feature === 'bomb') return !state.removedBombCellIds.has(cell.id)
  if (cell.feature === 'chip') return state.remainingChipCellIds.has(cell.id)
  if (cell.feature === 'flippers' || cell.feature === 'fire-boots') return !state.collectedPickupCellIds.has(cell.id)
  if (cell.feature === 'socket') return !state.socketCleared
  if (keyColorFromFeature(cell.feature) !== null) return !state.collectedKeyCellIds.has(cell.id)
  if (doorColorFromFeature(cell.feature) !== null) return !state.openedDoorCellIds.has(cell.id)
  return true
}

function transitionForState(
  state: GameState,
  options?: Grid45RenderOptions,
): { fromState: GameState; progress: number } | null {
  const transition = options?.transition
  if (!transition || transition.fromState.world !== state.world) return null
  return transition.progress < 1 ? transition : null
}

function entityCenter(
  state: GameState,
  cellId: number,
  transition: { fromState: GameState; progress: number } | null,
  previousCellId?: number,
): Vec2 {
  if (!transition) return state.world.cells[cellId].center
  const fromCellId = previousCellId ?? cellId
  if (fromCellId === cellId) return state.world.cells[cellId].center
  return onGeodesic(transition.fromState.world.cells[fromCellId].center, state.world.cells[cellId].center, transition.progress)
}

export function resizeCanvasToDisplaySize(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): { width: number; height: number } {
  const rect = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  const width = Math.max(1, Math.round(rect.width * dpr))
  const height = Math.max(1, Math.round(rect.height * dpr))
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return {
    width: rect.width,
    height: rect.height,
  }
}

export function computeGrid45DiskFrame(
  width: number,
  height: number,
  viewportInset?: Grid45RenderOptions['viewportInset'],
): Grid45DiskFrame {
  const insetTop = viewportInset?.top ?? 0
  const insetRight = viewportInset?.right ?? 0
  const insetBottom = viewportInset?.bottom ?? 0
  const insetLeft = viewportInset?.left ?? 0
  const availableWidth = Math.max(1, width - insetLeft - insetRight)
  const availableHeight = Math.max(1, height - insetTop - insetBottom)
  const diskRadius = Math.max(1, Math.min(availableWidth, availableHeight) * 0.48 - 8)
  const centerX = insetLeft + availableWidth / 2
  const centerY = insetTop + availableHeight / 2

  return {
    centerX,
    centerY,
    diskRadius,
  }
}

function projectWorldCells(
  world: GameState['world'],
  viewCenter: Vec2,
  cameraAngle: number,
  width: number,
  height: number,
  options?: Pick<Grid45RenderOptions, 'cameraCellId' | 'previewCellId' | 'previewCellIds' | 'previewCells' | 'viewportInset'> & { includeBoundaryVoid?: boolean },
): {
  centerX: number
  centerY: number
  diskRadius: number
  projectedCells: ProjectedCell[]
} {
  const { centerX, centerY, diskRadius } = computeGrid45DiskFrame(width, height, options?.viewportInset)
  const anchorCellId =
    options?.cameraCellId !== undefined && isMapCell(world.cells[options.cameraCellId])
      ? options.cameraCellId
      : nearestMapCellId(world, viewCenter)
  const previewCellIds = new Set<number>(options?.previewCellIds ?? [])
  const projectedCellIds = collectProjectedCellIds(world, anchorCellId, {
    includeBoundaryVoid: options?.includeBoundaryVoid,
    previewCellId: options?.previewCellId,
    previewCellIds,
  })
  const allCells = options?.previewCells ? world.cells.concat(options.previewCells) : world.cells
  for (const previewCellId of previewCellIds) projectedCellIds.add(previewCellId)
  const seen = new Set<number>()
  const projectedCells = allCells
    .filter((cell) => {
      if (!projectedCellIds.has(cell.id) || seen.has(cell.id)) return false
      seen.add(cell.id)
      return true
    })
    .map((cell) => ({
      cell,
      vertices: cell.vertices.map(vertex => toCameraView(vertex, viewCenter, cameraAngle)),
    }))

  return {
    centerX,
    centerY,
    diskRadius,
    projectedCells,
  }
}

export function pickGrid45CellAtPoint(
  state: Pick<GameState, 'world' | 'playerCellId' | 'cameraAngle'>,
  width: number,
  height: number,
  x: number,
  y: number,
  options?: Pick<Grid45RenderOptions, 'cameraCellId' | 'cameraCenter' | 'cameraAngle' | 'viewportInset'> & { includeBoundaryVoid?: boolean },
): number | null {
  const cameraCenter = options?.cameraCenter ?? state.world.cells[options?.cameraCellId ?? state.playerCellId].center
  const cameraAngle = options?.cameraAngle ?? state.cameraAngle
  const { projectedCells, centerX, centerY, diskRadius } = projectWorldCells(state.world, cameraCenter, cameraAngle, width, height, {
    cameraCellId: options?.cameraCellId,
    viewportInset: options?.viewportInset,
    includeBoundaryVoid: options?.includeBoundaryVoid,
  })

  const view = { x: (x - centerX) / diskRadius, y: (centerY - y) / diskRadius }
  if (lenSq(view) >= 1) return null
  const point = klein(view)
  for (const { cell, vertices } of projectedCells) {
    if (pointInPolygon(point, vertices.map(klein))) return cell.id
  }
  return null
}

function place(point: Vec2, center: Vec2, angle: number, frame: Grid45DiskFrame) {
  const view = toCameraView(point, center, angle)
  const screen = screenPoint(view, frame)
  const radius = Math.hypot(view.x, view.y)
  return { ...screen, ...diskLens(radius, frame.diskRadius) }
}

function makeScene(projection: ReturnType<typeof projectWorldCells>, center: Vec2, angle: number, state: GameState) {
  const stones = new Map<number, Stone>()
  const tiles = projection.projectedCells.map(({ cell, vertices }) => {
    const corners = vertices.map(point => screenPoint(point, projection))
    const path = cellPath(vertices, corners, projection)
    const spot = { ...place(cell.center, center, angle, projection), path, corners }
    stones.set(cell.id, spot)
    const kind = currentCellKind(cell.kind, state.togglePhase, state.terrainOverrides.get(cell.id))
    return { cell, spot, kind }
  })
  const { centerX, centerY, diskRadius } = projection
  return { centerX, centerY, diskRadius, tiles, stones }
}

type Projection = ReturnType<typeof makeScene>
const backgroundCache = new WeakMap<CanvasRenderingContext2D, {
  key: unknown[]
  projection: Projection
}>()

function clipDisk(ctx: CanvasRenderingContext2D, frame: Grid45DiskFrame) {
  ctx.beginPath()
  ctx.arc(frame.centerX, frame.centerY, frame.diskRadius, 0, tau)
  ctx.clip()
}

function paintTerrain(ctx: CanvasRenderingContext2D, width: number, height: number, projection: Projection) {
  const { diskRadius, centerX, centerY, tiles } = projection
  sky(ctx, width, height, centerX, centerY, diskRadius)
  ctx.save()
  clipDisk(ctx, projection)
  const walls = []
  for (const tile of tiles) {
    if (tile.kind === 'wall' || tile.kind === 'toggle-wall') walls.push(tile)
    else drawStone(ctx, tile.spot, tile.kind, tile.cell.id)
  }
  wallShadows(ctx, walls.map(tile => tile.spot))
  for (const { cell, spot, kind } of walls) drawStone(ctx, spot, kind, cell.id)
  depth(ctx, centerX, centerY, diskRadius)
  ctx.restore()
}

export function renderGrid45Scene(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  width: number,
  height: number,
  terrain: CanvasRenderingContext2D,
  options?: Grid45RenderOptions,
): void {
  const transition = transitionForState(state, options)
  const targetCameraCenter = options?.cameraCenter ?? state.world.cells[options?.cameraCellId ?? state.playerCellId].center
  const targetCameraAngle = options?.cameraAngle ?? state.cameraAngle
  const cameraCenter =
    transition && options?.cameraCenter === undefined
      ? onGeodesic(
          transition.fromState.world.cells[options?.cameraCellId ?? transition.fromState.playerCellId].center,
          targetCameraCenter,
          transition.progress,
        )
      : targetCameraCenter
  const cameraAngle =
    transition && options?.cameraAngle === undefined
      ? lerpAngle(transition.fromState.cameraAngle, targetCameraAngle, transition.progress)
      : targetCameraAngle
  const computeProjection = () => makeScene(projectWorldCells(state.world, cameraCenter, cameraAngle, width, height, {
    cameraCellId: options?.cameraCellId,
    previewCellId: options?.previewCellId,
    previewCellIds: options?.previewCellIds,
    previewCells: options?.previewCells,
    viewportInset: options?.viewportInset,
  }), cameraCenter, cameraAngle, state)

  const key = [state.world, state.togglePhase, state.terrainOverrides, cameraCenter.x, cameraCenter.y,
    cameraAngle, options?.viewportInset?.top, options?.viewportInset?.left, options?.viewportInset?.right,
    options?.viewportInset?.bottom, width, height, ctx.canvas.width, ctx.canvas.height, options?.previewCells,
    options?.previewCellId, options?.previewCellIds, options?.cameraCellId]
  // Keep the ground on its own surface. Idle movement only clears the
  // transparent foreground, and camera moves never read pixels back.
  const cached = backgroundCache.get(terrain)
  const reuse = cached && key.every((item, index) => item === cached.key[index])
  const projection = reuse ? cached.projection : computeProjection()
  if (!reuse) {
    paintTerrain(terrain, width, height, projection)
    backgroundCache.set(terrain, { key, projection })
  }
  const { diskRadius, centerX, centerY, tiles, stones } = projection
  ctx.clearRect(0, 0, width, height)
  const time = options?.elapsedMs ?? 0
  ctx.save()
  clipDisk(ctx, projection)
  for (const { cell, spot, kind } of tiles) {
    if (kind === 'water' || kind === 'fire') drawHazard(ctx, spot, kind, cell.id, time)
    if (kind === 'void' || cell.feature === 'none') continue
    if (featureIsVisible(cell, state)) {
      drawFeature(ctx, spot, cell.feature, time)
    } else if (transition && cell.id === state.playerCellId && featureIsVisible(cell, transition.fromState)) {
      drawFeature(ctx, spot, cell.feature, time, transition.progress)
    }
  }

  const animation = options?.actors
  const actors = [...state.monsters]
  for (const motion of animation?.motions.values() ?? []) {
    if (motion.leaving) actors.push(motion.to)
  }
  for (const monster of actors) {
    const motion = animation?.motions.get(monster.id)
    if (!stones.has(monster.cellId) && (!motion || !stones.has(motion.from.cellId))) continue
    let center = state.world.cells[monster.cellId].center
    let angle = monster.kind === 'dirt-block' ? 0 : monsterHeading(monster, state.world, cameraCenter, cameraAngle)
    let stride = 0
    if (motion && animation) {
      const progress = Math.min(1, Math.max(0, (animation.now - motion.start) / motion.duration))
      if (motion.from.cellId !== monster.cellId) {
        center = onGeodesic(state.world.cells[motion.from.cellId].center, center, progress)
        stride = progress
      }
      if (monster.kind !== 'dirt-block') {
        const initial = monsterHeading(motion.turnFrom, state.world, cameraCenter, cameraAngle)
        const turn = fade(motion.turnStart, motion.start + motion.duration, animation.now)
        angle = lerpAngle(initial, angle, turn)
      }
    }
    const spot = place(center, cameraCenter, cameraAngle, projection)
    drawActor(ctx, spot, monster.kind, angle, (animation?.time ?? time) + monster.id * 69, stride)
  }

  const highlight = stones.get(options?.highlightCellId ?? -1)
  if (highlight) {
    ctx.strokeStyle = '#ffd166'
    ctx.lineWidth = 2.5
    ctx.stroke(highlight.path)
  }

  const previewIds = new Set<number>(options?.previewCellIds ?? [])
  if (options?.previewCellId != null) previewIds.add(options.previewCellId)
  for (const id of previewIds) {
    const spot = stones.get(id)
    if (!spot) continue
    ctx.save()
    ctx.fillStyle = '#59cfff29'
    ctx.fill(spot.path)
    ctx.strokeStyle = '#59cfff'
    ctx.lineWidth = 2
    ctx.setLineDash([8, 5])
    ctx.stroke(spot.path)
    ctx.restore()
  }

  if ((options?.showPlayer ?? true) && stones.has(state.playerCellId)) {
    const previous = transition?.fromState.playerCellId
    const center = entityCenter(state, state.playerCellId, transition, previous)
    const spot = place(center, cameraCenter, cameraAngle, projection)
    const size = Math.max(10, spot.diameter * .58)
    const stride = transition && previous !== state.playerCellId ? transition.progress : 0
    const swim = state.hasFlippers && currentCellKind(state.world.cells[state.playerCellId].kind,
      state.togglePhase, state.terrainOverrides.get(state.playerCellId)) === 'water'
    if (!swim) {
      shadow(ctx, { x: spot.x, y: spot.y + size * .2 }, size, .31, .34, .13)
      oval(ctx, spot.x, spot.y + size * .44, size * .34, size * .07, '#0e173548')
    }
    at(ctx, spot, size, 0, () => robot(ctx, { facing: state.playerFacing, time, stride, swim, detail: spot.fine }))
  }

  for (const { event, age } of options?.effects ?? []) {
    const spot = stones.get(event.cellId)
    if (spot) burst(ctx, spot, event, age)
  }
  ctx.restore()
  rim(ctx, centerX, centerY, diskRadius)
}
