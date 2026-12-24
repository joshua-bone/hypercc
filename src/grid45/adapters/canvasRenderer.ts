import type { GameEvent } from '../domain/gameEvents'
import { geodesicPolyline } from '../../hyper/geodesic'
import { hyperbolicDistance } from '../../hyper/poincare'
import { dot, norm, type Vec2 } from '../../hyper/vec2'
import { toCameraView } from '../domain/camera'
import { directions, directionVectors } from '../domain/directions'
import { currentCellKind, doorColorFromFeature, keyColorFromFeature } from '../domain/model'
import { frameFor, type Grid45Tileset } from './spriteAtlas'
import type { Direction, GameState, MazeCell, MonsterState } from '../domain/model'

type ScreenPoint = {
  x: number
  y: number
}

type ProjectedOutline = ScreenPoint[][]
type ProjectedShape = {
  outline: ProjectedOutline
  corners: ScreenPoint[]
  textureCorners: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint]
}

type ProjectedCell = {
  cell: MazeCell
  shape: ProjectedShape
}

export type Grid45RenderOptions = {
  elapsedMs?: number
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

function midpoint(a: Vec2, b: Vec2): Vec2 {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  }
}

function lerp(a: number, b: number, progress: number): number {
  return a + (b - a) * progress
}

function lerpVec2(a: Vec2, b: Vec2, progress: number): Vec2 {
  return {
    x: lerp(a.x, b.x, progress),
    y: lerp(a.y, b.y, progress),
  }
}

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

function projectWorldPoint(
  point: Vec2,
  cameraCenter: Vec2,
  cameraAngle: number,
  centerX: number,
  centerY: number,
  radius: number,
): ScreenPoint {
  const viewPoint = toCameraView(point, cameraCenter, cameraAngle)
  return {
    x: centerX + viewPoint.x * radius,
    y: centerY - viewPoint.y * radius,
  }
}

function toUnitVector(a: Vec2, b: Vec2): Vec2 {
  return norm({
    x: b.x - a.x,
    y: b.y - a.y,
  })
}

const edgeCache = new WeakMap<Vec2[], Vec2[][]>()

export function terrainDetail(kind: MazeCell['kind'], maxEdgePx: number) {
  return maxEdgePx < 16 && (kind === 'wall' || kind === 'floor') ? 'fill' : 'texture'
}

function edgesFor(vertices: Vec2[]) {
  let edges = edgeCache.get(vertices)
  if (!edges) {
    edges = vertices.map((a, i) => geodesicPolyline(a, vertices[(i + 1) % vertices.length], 8))
    edgeCache.set(vertices, edges)
  }
  return edges
}

function projectCellShape(
  cell: MazeCell,
  playerCenter: MazeCell['center'],
  cameraAngle: number,
  centerX: number,
  centerY: number,
  radius: number,
): ProjectedShape {
  const corners = cell.vertices.map((point) => {
    const viewPoint = toCameraView(point, playerCenter, cameraAngle)
    return {
      x: centerX + viewPoint.x * radius,
      y: centerY - viewPoint.y * radius,
    }
  })

  const outline = edgesFor(cell.vertices).map((polyline, side) => {
    return polyline.map((point, index) => {
      if (index === 0) return corners[side]
      if (index === polyline.length - 1) return corners[(side + 1) % corners.length]

      const viewPoint = toCameraView(point, playerCenter, cameraAngle)
      return {
        x: centerX + viewPoint.x * radius,
        y: centerY - viewPoint.y * radius,
      }
    })
  })

  return {
    outline,
    corners,
    textureCorners: orientedTextureCorners(cell, corners),
  }
}

function traceProjectedPath(ctx: CanvasRenderingContext2D, outline: ProjectedOutline): void {
  let started = false

  for (const segment of outline) {
    for (let i = 0; i < segment.length; i++) {
      const point = segment[i]
      if (!started) {
        ctx.moveTo(point.x, point.y)
        started = true
      } else if (i > 0) {
        ctx.lineTo(point.x, point.y)
      }
    }
  }

  ctx.closePath()
}

function outlinePolygon(outline: ProjectedOutline): ScreenPoint[] {
  const polygon: ScreenPoint[] = []
  for (const segment of outline) {
    for (let index = 0; index < segment.length; index += 1) {
      if (polygon.length > 0 && index === 0) continue
      polygon.push(segment[index])
    }
  }
  return polygon
}

function sharedVertexIndexForSides(sideA: number, sideB: number, vertexCount: number): number | null {
  const verticesA = [sideA, (sideA + 1) % vertexCount]
  const verticesB = [sideB, (sideB + 1) % vertexCount]
  for (const vertexIndex of verticesA) {
    if (verticesB.includes(vertexIndex)) return vertexIndex
  }
  return null
}

function orientedTextureCorners(
  cell: MazeCell,
  projectedCorners: ScreenPoint[],
): [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint] {
  const directionSides = assignDirectionSides(cell.vertices, cell.center)
  const vertexCount = projectedCorners.length
  const nwIndex = sharedVertexIndexForSides(directionSides.west, directionSides.north, vertexCount)
  const neIndex = sharedVertexIndexForSides(directionSides.north, directionSides.east, vertexCount)
  const seIndex = sharedVertexIndexForSides(directionSides.east, directionSides.south, vertexCount)
  const swIndex = sharedVertexIndexForSides(directionSides.south, directionSides.west, vertexCount)

  if (nwIndex === null || neIndex === null || seIndex === null || swIndex === null) {
    return [
      projectedCorners[0],
      projectedCorners[1],
      projectedCorners[2],
      projectedCorners[3],
    ]
  }

  return [
    projectedCorners[nwIndex],
    projectedCorners[neIndex],
    projectedCorners[seIndex],
    projectedCorners[swIndex],
  ]
}

function pointInPolygon(point: ScreenPoint, polygon: ScreenPoint[]): boolean {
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

function outlineBounds(outline: ProjectedOutline): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const segment of outline) {
    for (const point of segment) {
      minX = Math.min(minX, point.x)
      minY = Math.min(minY, point.y)
      maxX = Math.max(maxX, point.x)
      maxY = Math.max(maxY, point.y)
    }
  }

  return { minX, minY, maxX, maxY }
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

function assignDirectionSides(vertices: Vec2[], center: Vec2): Record<Direction, number> {
  const sideSignals = vertices.map((a, side) => {
    const b = vertices[(side + 1) % vertices.length]
    return {
      side,
      outward: toUnitVector(center, midpoint(a, b)),
    }
  })

  let bestScore = -Infinity
  let bestSides = [0, 1, 2, 3]
  const directionsOrder: Direction[] = ['north', 'east', 'south', 'west']
  const used = new Array(sideSignals.length).fill(false)
  const currentSides = new Array(directionsOrder.length).fill(0)

  const visit = (directionIndex: number, score: number) => {
    if (directionIndex === directionsOrder.length) {
      if (score > bestScore) {
        bestScore = score
        bestSides = currentSides.slice()
      }
      return
    }

    const direction = directionsOrder[directionIndex]
    const directionVector = directionVectors[direction]
    for (const signal of sideSignals) {
      if (used[signal.side]) continue
      used[signal.side] = true
      currentSides[directionIndex] = signal.side
      visit(directionIndex + 1, score + dot(signal.outward, directionVector))
      used[signal.side] = false
    }
  }

  visit(0, 0)

  return {
    north: bestSides[0],
    east: bestSides[1],
    south: bestSides[2],
    west: bestSides[3],
  }
}

function shapeCenter(shape: ProjectedShape): ScreenPoint {
  const sum = shape.corners.reduce(
    (acc, corner) => ({
      x: acc.x + corner.x,
      y: acc.y + corner.y,
    }),
    { x: 0, y: 0 },
  )
  return {
    x: sum.x / shape.corners.length,
    y: sum.y / shape.corners.length,
  }
}

function directionBaseAngle(direction: Direction): number {
  if (direction === 'east') return Math.PI / 2
  if (direction === 'south') return Math.PI
  if (direction === 'west') return -Math.PI / 2
  return 0
}

function monsterFacingVector(
  monster: MonsterState,
  state: Pick<GameState, 'cameraAngle' | 'playerCellId' | 'world'>,
  options?: Pick<Grid45RenderOptions, 'cameraCellId' | 'cameraCenter' | 'cameraAngle'>,
): Vec2 {
  const monsterCell = state.world.cells[monster.cellId]
  const cameraAngle = options?.cameraAngle ?? state.cameraAngle
  const cameraCenter = options?.cameraCenter ?? state.world.cells[options?.cameraCellId ?? state.playerCellId].center
  const monsterView = toCameraView(monsterCell.center, cameraCenter, cameraAngle)
  const targetId = monsterCell.exits[monster.facing]
  if (targetId !== null) {
    const targetView = toCameraView(state.world.cells[targetId].center, cameraCenter, cameraAngle)
    return {
      x: targetView.x - monsterView.x,
      y: targetView.y - monsterView.y,
    }
  }

  const sideIndex = assignDirectionSides(monsterCell.vertices, monsterCell.center)[monster.facing]
  const sideMidpoint = midpoint(monsterCell.vertices[sideIndex], monsterCell.vertices[(sideIndex + 1) % monsterCell.vertices.length])
  const facingView = toCameraView(sideMidpoint, cameraCenter, cameraAngle)
  return {
    x: facingView.x - monsterView.x,
    y: facingView.y - monsterView.y,
  }
}

function monsterSpriteRotation(
  monster: MonsterState,
  state: Pick<GameState, 'cameraAngle' | 'playerCellId' | 'world'>,
  options?: Pick<Grid45RenderOptions, 'cameraCellId' | 'cameraCenter' | 'cameraAngle'>,
): number {
  if (monster.kind === 'dirt-block' || monster.kind === 'fireball') return 0
  const facingVector = monsterFacingVector(monster, state, options)
  const actualAngle = Math.atan2(facingVector.x, facingVector.y)
  return actualAngle - directionBaseAngle(monster.facing)
}

function monsterBaseSprite(monster: MonsterState, tileset: Grid45Tileset): CanvasImageSource {
  if (monster.kind === 'dirt-block') return tileset.dirtBlockSprite
  if (monster.kind === 'fireball') return tileset.fireballSprite
  if (monster.kind === 'pink-ball') return tileset.pinkBallSprite
  if (monster.kind === 'glider') return tileset.gliderSprites[monster.facing]
  if (monster.kind === 'teeth') return tileset.teethSprites[monster.facing]
  if (monster.kind === 'tank') return tileset.tankSprites[monster.facing]
  return tileset.antSprites[monster.facing]
}

function drawPinkBallArrow(
  ctx: CanvasRenderingContext2D,
  center: ScreenPoint,
  facingVector: Vec2,
  spriteSize: number,
): void {
  const screenVector = {
    x: facingVector.x,
    y: -facingVector.y,
  }
  const length = Math.hypot(screenVector.x, screenVector.y)
  if (length < 1e-6) return

  const direction = {
    x: screenVector.x / length,
    y: screenVector.y / length,
  }
  const start = {
    x: center.x + direction.x * (spriteSize * 0.1),
    y: center.y + direction.y * (spriteSize * 0.1),
  }
  const end = {
    x: center.x + direction.x * (spriteSize * 0.52),
    y: center.y + direction.y * (spriteSize * 0.52),
  }
  const headLength = spriteSize * 0.18
  const headWidth = spriteSize * 0.12
  const left = {
    x: end.x - direction.x * headLength - direction.y * headWidth,
    y: end.y - direction.y * headLength + direction.x * headWidth,
  }
  const right = {
    x: end.x - direction.x * headLength + direction.y * headWidth,
    y: end.y - direction.y * headLength - direction.x * headWidth,
  }

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#11161c'
  ctx.lineWidth = Math.max(2, spriteSize * 0.11)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.lineTo(end.x, end.y)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(left.x, left.y)
  ctx.lineTo(end.x, end.y)
  ctx.lineTo(right.x, right.y)
  ctx.stroke()

  ctx.strokeStyle = '#f5fbff'
  ctx.lineWidth = Math.max(1.25, spriteSize * 0.06)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.lineTo(end.x, end.y)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(left.x, left.y)
  ctx.lineTo(end.x, end.y)
  ctx.lineTo(right.x, right.y)
  ctx.stroke()
  ctx.restore()
}

function traceCellPath(ctx: CanvasRenderingContext2D, outline: ProjectedOutline): void {
  traceProjectedPath(ctx, outline)
}

function fillCell(
  ctx: CanvasRenderingContext2D,
  outline: ProjectedOutline,
  fillStyle: string,
): void {
  ctx.beginPath()
  traceCellPath(ctx, outline)
  ctx.fillStyle = fillStyle
  ctx.fill()
}

function baseFillForCell(kind: MazeCell['kind']): string {
  if (kind === 'floor' || kind === 'toggle-floor') return '#bebebe'
  if (kind === 'popup-wall') return '#8e8a64'
  if (kind === 'water') return '#5d91c5'
  if (kind === 'fire') return '#cb7650'
  if (kind === 'dirt') return '#8f6c4a'
  if (kind === 'gravel') return '#969389'
  return '#474e66'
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

function featureFillForCell(
  cell: MazeCell,
  state: Pick<GameState, 'remainingChipCellIds' | 'collectedKeyCellIds' | 'collectedPickupCellIds' | 'openedDoorCellIds' | 'removedBombCellIds' | 'socketCleared'>,
): string | null {
  if (!featureIsVisible(cell, state)) return null
  if (cell.feature === 'bomb') return '#a85d5d'
  if (cell.feature === 'chip') return '#e0c15b'
  if (cell.feature === 'flippers') return '#63d4ea'
  if (cell.feature === 'fire-boots') return '#f0a15c'
  if (cell.feature === 'green-button') return '#7ad065'
  if (cell.feature === 'hint') return '#9dc3f8'
  if (cell.feature === 'socket') return '#5ea0c6'
  if (cell.feature === 'tank-button') return '#b58f5f'
  if (cell.feature === 'exit') return '#6cb774'

  const keyColor = keyColorFromFeature(cell.feature)
  if (keyColor === 'blue') return '#6cb7ff'
  if (keyColor === 'red') return '#ff7878'
  if (keyColor === 'green') return '#75d98f'
  if (keyColor === 'yellow') return '#f2d466'

  const doorColor = doorColorFromFeature(cell.feature)
  if (doorColor === 'blue') return '#3e6b99'
  if (doorColor === 'red') return '#9a4747'
  if (doorColor === 'green') return '#457653'
  if (doorColor === 'yellow') return '#9d8340'

  return null
}

function featureSpriteForCell(
  cell: MazeCell,
  state: Pick<GameState, 'remainingChipCellIds' | 'collectedKeyCellIds' | 'collectedPickupCellIds' | 'openedDoorCellIds' | 'removedBombCellIds' | 'socketCleared'>,
  tileset: Grid45Tileset,
): HTMLCanvasElement | null {
  if (!featureIsVisible(cell, state)) return null
  if (cell.feature === 'none') return null
  return tileset.features[cell.feature]
}

function playerSpriteForState(state: GameState, tileset: Grid45Tileset): CanvasImageSource {
  const playerTerrain = currentCellKind(state.world.cells[state.playerCellId].kind, state.togglePhase, state.terrainOverrides.get(state.playerCellId))
  if (playerTerrain === 'water' && state.hasFlippers) {
    return tileset.swimmingPlayerSprites[state.playerFacing]
  }
  return tileset.playerSprites[state.playerFacing]
}

function spriteSizeForShape(shape: ProjectedShape | undefined, minimum: number, maximum: number, multiplier: number): number {
  if (!shape) return minimum
  const { minX, minY, maxX, maxY } = outlineBounds(shape.outline)
  return Math.max(minimum, Math.min(maximum, Math.min(maxX - minX, maxY - minY) * multiplier))
}

function transitionForState(
  state: GameState,
  options?: Grid45RenderOptions,
): { fromState: GameState; progress: number } | null {
  const transition = options?.transition
  if (!transition || transition.fromState.world !== state.world) return null
  if (transition.progress <= 0 || transition.progress >= 1) return transition.progress >= 1 ? null : transition
  return transition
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
  return lerpVec2(transition.fromState.world.cells[fromCellId].center, state.world.cells[cellId].center, transition.progress)
}

export function sampleEdge(points: ScreenPoint[], t: number): ScreenPoint {
  const at = t * (points.length - 1)
  const index = Math.floor(at)
  return lerpVec2(points[index], points[Math.min(index + 1, points.length - 1)], at - index)
}

function drawCellSprite(
  ctx: CanvasRenderingContext2D,
  shape: ProjectedShape,
  sprite: HTMLCanvasElement,
): void {
  const { outline, textureCorners } = shape
  const { minX, minY, maxX, maxY } = outlineBounds(outline)
  const maxDimension = Math.max(maxX - minX, maxY - minY)
  const subdivisions = Math.max(2, Math.min(4, Math.ceil(maxDimension / 84)))
  const sourceSize = sprite.width
  const sourceInset = 1

  // A Coons patch makes each texture boundary follow the same geodesic as its neighbor.
  const edge = (a: number, b: number, t: number) => {
    const from = shape.corners.indexOf(textureCorners[a])
    const to = shape.corners.indexOf(textureCorners[b])
    return (from + 1) % 4 === to ? sampleEdge(outline[from], t) : sampleEdge(outline[to], 1 - t)
  }

  const bilerp = (u: number, v: number): ScreenPoint => {
    const top = {
      x: textureCorners[0].x * (1 - u) + textureCorners[1].x * u,
      y: textureCorners[0].y * (1 - u) + textureCorners[1].y * u,
    }
    const bottom = {
      x: textureCorners[3].x * (1 - u) + textureCorners[2].x * u,
      y: textureCorners[3].y * (1 - u) + textureCorners[2].y * u,
    }

    const vertical = lerpVec2(edge(0, 1, u), edge(3, 2, u), v)
    const horizontal = lerpVec2(edge(0, 3, v), edge(1, 2, v), u)
    const linear = lerpVec2(top, bottom, v)
    return { x: vertical.x + horizontal.x - linear.x, y: vertical.y + horizontal.y - linear.y }
  }

  const drawTriangle = (
    s0: ScreenPoint,
    s1: ScreenPoint,
    s2: ScreenPoint,
    d0: ScreenPoint,
    d1: ScreenPoint,
    d2: ScreenPoint,
  ): void => {
    const expandTriangle = (p0: ScreenPoint, p1: ScreenPoint, p2: ScreenPoint, amount: number): [ScreenPoint, ScreenPoint, ScreenPoint] => {
      const center = {
        x: (p0.x + p1.x + p2.x) / 3,
        y: (p0.y + p1.y + p2.y) / 3,
      }

      const expandPoint = (point: ScreenPoint): ScreenPoint => {
        const dx = point.x - center.x
        const dy = point.y - center.y
        const length = Math.hypot(dx, dy) || 1
        return {
          x: point.x + (dx / length) * amount,
          y: point.y + (dy / length) * amount,
        }
      }

      return [expandPoint(p0), expandPoint(p1), expandPoint(p2)]
    }

    const [e0, e1, e2] = expandTriangle(d0, d1, d2, 0.45)
    const denom = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y)
    if (Math.abs(denom) < 1e-6) return

    const a = (e0.x * (s1.y - s2.y) + e1.x * (s2.y - s0.y) + e2.x * (s0.y - s1.y)) / denom
    const b = (e0.y * (s1.y - s2.y) + e1.y * (s2.y - s0.y) + e2.y * (s0.y - s1.y)) / denom
    const c = (e0.x * (s2.x - s1.x) + e1.x * (s0.x - s2.x) + e2.x * (s1.x - s0.x)) / denom
    const d = (e0.y * (s2.x - s1.x) + e1.y * (s0.x - s2.x) + e2.y * (s1.x - s0.x)) / denom
    const e =
      (e0.x * (s1.x * s2.y - s2.x * s1.y) +
        e1.x * (s2.x * s0.y - s0.x * s2.y) +
        e2.x * (s0.x * s1.y - s1.x * s0.y)) /
      denom
    const f =
      (e0.y * (s1.x * s2.y - s2.x * s1.y) +
        e1.y * (s2.x * s0.y - s0.x * s2.y) +
        e2.y * (s0.x * s1.y - s1.x * s0.y)) /
      denom

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(e0.x, e0.y)
    ctx.lineTo(e1.x, e1.y)
    ctx.lineTo(e2.x, e2.y)
    ctx.closePath()
    ctx.clip()
    ctx.transform(a, b, c, d, e, f)
    ctx.drawImage(sprite, 0, 0)
    ctx.restore()
  }

  ctx.save()
  ctx.beginPath()
  traceCellPath(ctx, outline)
  ctx.clip()

  ctx.imageSmoothingEnabled = true
  for (let y = 0; y < subdivisions; y++) {
    const v0 = y / subdivisions
    const v1 = (y + 1) / subdivisions
    for (let x = 0; x < subdivisions; x++) {
      const u0 = x / subdivisions
      const u1 = (x + 1) / subdivisions

      const q00 = bilerp(u0, v0)
      const q10 = bilerp(u1, v0)
      const q11 = bilerp(u1, v1)
      const q01 = bilerp(u0, v1)

      const s00 = { x: sourceInset + u0 * (sourceSize - sourceInset * 2), y: sourceInset + v0 * (sourceSize - sourceInset * 2) }
      const s10 = { x: sourceInset + u1 * (sourceSize - sourceInset * 2), y: sourceInset + v0 * (sourceSize - sourceInset * 2) }
      const s11 = { x: sourceInset + u1 * (sourceSize - sourceInset * 2), y: sourceInset + v1 * (sourceSize - sourceInset * 2) }
      const s01 = { x: sourceInset + u0 * (sourceSize - sourceInset * 2), y: sourceInset + v1 * (sourceSize - sourceInset * 2) }

      drawTriangle(s00, s10, s11, q00, q10, q11)
      drawTriangle(s00, s11, s01, q00, q11, q01)
    }
  }
  ctx.restore()
}

function strokeCell(
  ctx: CanvasRenderingContext2D,
  outline: ProjectedOutline,
): void {
  ctx.beginPath()
  traceCellPath(ctx, outline)
  ctx.stroke()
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
  projectedCellById: Map<number, ProjectedCell>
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
      shape: projectCellShape(cell, viewCenter, cameraAngle, centerX, centerY, diskRadius),
    }))
  const projectedCellById = new Map(projectedCells.map((projected) => [projected.cell.id, projected]))

  return {
    centerX,
    centerY,
    diskRadius,
    projectedCells,
    projectedCellById,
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
  const { projectedCells } = projectWorldCells(state.world, cameraCenter, cameraAngle, width, height, {
    cameraCellId: options?.cameraCellId,
    viewportInset: options?.viewportInset,
    includeBoundaryVoid: options?.includeBoundaryVoid,
  })

  let bestMatch: { cellId: number; distance: number } | null = null

  for (const projected of projectedCells) {
    if (!pointInPolygon({ x, y }, outlinePolygon(projected.shape.outline))) continue

    const center = shapeCenter(projected.shape)
    const distance = Math.hypot(center.x - x, center.y - y)
    if (!bestMatch || distance < bestMatch.distance) {
      bestMatch = {
        cellId: projected.cell.id,
        distance,
      }
    }
  }

  return bestMatch?.cellId ?? null
}

type Projection = ReturnType<typeof projectWorldCells>
const backgroundCache = new WeakMap<CanvasRenderingContext2D, {
  key: unknown[]
  canvas: HTMLCanvasElement
  projection: Projection
}>()

function paintTerrain(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  width: number,
  height: number,
  tileset: Grid45Tileset | null | undefined,
  projection: Projection,
) {
  const { diskRadius, centerX, centerY, projectedCells } = projection
  ctx.fillStyle = '#061222'
  ctx.fillRect(0, 0, width, height)

  const backdrop = ctx.createRadialGradient(centerX, centerY * 0.9, diskRadius * 0.1, centerX, centerY, diskRadius * 1.3)
  backdrop.addColorStop(0, '#183451')
  backdrop.addColorStop(1, '#070c1d')
  ctx.fillStyle = backdrop
  ctx.fillRect(0, 0, width, height)

  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, diskRadius, 0, 2 * Math.PI)
  ctx.clip()

  ctx.fillStyle = '#0d1319'
  ctx.fillRect(centerX - diskRadius, centerY - diskRadius, diskRadius * 2, diskRadius * 2)

  for (const projected of projectedCells) {
    const effectiveKind = currentCellKind(projected.cell.kind, state.togglePhase, state.terrainOverrides.get(projected.cell.id))
    if (effectiveKind === 'void') continue
    fillCell(
      ctx,
      projected.shape.outline,
      tileset
        ? baseFillForCell(effectiveKind)
        : effectiveKind === 'floor' || effectiveKind === 'toggle-floor'
          ? '#d3d7de'
          : effectiveKind === 'popup-wall'
            ? '#a39c74'
          : effectiveKind === 'water'
            ? '#6d9bcb'
            : effectiveKind === 'fire'
              ? '#c76f50'
              : effectiveKind === 'dirt'
                ? '#8b6948'
                : effectiveKind === 'gravel'
                  ? '#9e9991'
                  : '#363d46',
    )
    const { minX, minY, maxX, maxY } = outlineBounds(projected.shape.outline)
    if (tileset && terrainDetail(effectiveKind, Math.max(maxX - minX, maxY - minY)) === 'texture') {
      drawCellSprite(ctx, projected.shape, tileset.tiles[effectiveKind])
    }
  }
  ctx.strokeStyle = tileset ? 'rgba(36, 36, 36, 0.18)' : 'rgba(5, 8, 12, 0.28)'
  ctx.lineWidth = tileset ? 0.8 : 1
  for (const projected of projectedCells) {
    if (!isMapCell(projected.cell)) continue
    strokeCell(ctx, projected.shape.outline)
  }

  ctx.restore()
}

export function renderGrid45Scene(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  width: number,
  height: number,
  tileset?: Grid45Tileset | null,
  options?: Grid45RenderOptions,
): void {
  const transition = transitionForState(state, options)
  const targetCameraCenter = options?.cameraCenter ?? state.world.cells[options?.cameraCellId ?? state.playerCellId].center
  const targetCameraAngle = options?.cameraAngle ?? state.cameraAngle
  const cameraCenter =
    transition && options?.cameraCenter === undefined
      ? lerpVec2(
          transition.fromState.world.cells[options?.cameraCellId ?? transition.fromState.playerCellId].center,
          targetCameraCenter,
          transition.progress,
        )
      : targetCameraCenter
  const cameraAngle =
    transition && options?.cameraAngle === undefined
      ? lerpAngle(transition.fromState.cameraAngle, targetCameraAngle, transition.progress)
      : targetCameraAngle
  const computeProjection = () => projectWorldCells(state.world, cameraCenter, cameraAngle, width, height, {
    cameraCellId: options?.cameraCellId,
    previewCellId: options?.previewCellId,
    previewCellIds: options?.previewCellIds,
    previewCells: options?.previewCells,
    viewportInset: options?.viewportInset,
  })

  const key = [state.world, state.togglePhase, state.terrainOverrides, tileset, cameraCenter.x, cameraCenter.y,
    cameraAngle, options?.viewportInset?.top, options?.viewportInset?.left, options?.viewportInset?.right,
    options?.viewportInset?.bottom, width, height, ctx.canvas.width, ctx.canvas.height, options?.previewCells,
    options?.previewCellId, options?.previewCellIds, options?.cameraCellId]
  let cached = backgroundCache.get(ctx)
  const reuse = cached && key.every((item, index) => item === cached?.key[index])
  const projection = reuse && cached ? cached.projection : computeProjection()
  const { diskRadius, centerX, centerY, projectedCells, projectedCellById } = projection
  // A moving camera won't reuse this terrain. Copying an intermediate canvas
  // would force the browser to finish rasterizing every frame before returning.
  if (transition && !reuse) {
    paintTerrain(ctx, state, width, height, tileset, projection)
    ctx.imageSmoothingEnabled = false
  } else {
    if (!cached || !reuse) {
      const canvas = cached?.canvas ?? document.createElement('canvas')
      if (canvas.width !== ctx.canvas.width) canvas.width = ctx.canvas.width
      if (canvas.height !== ctx.canvas.height) canvas.height = ctx.canvas.height
      const target = canvas.getContext('2d', { alpha: false })
      if (!target) return
      target.setTransform(ctx.getTransform())
      paintTerrain(target, state, width, height, tileset, projection)
      cached = { key, canvas, projection }
      backgroundCache.set(ctx, cached)
    }
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(cached.canvas, 0, 0, width, height)
  }
  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, diskRadius, 0, Math.PI * 2)
  ctx.clip()
  for (const projected of projectedCells) {
    const kind = currentCellKind(projected.cell.kind, state.togglePhase, state.terrainOverrides.get(projected.cell.id))
    if (options?.elapsedMs && (kind === 'water' || kind === 'fire') && tileset?.clips) {
      const frame = frameFor(tileset.clips[kind], options.elapsedMs + projected.cell.id * 47, false)
      if (frame.image !== tileset.tiles[kind]) drawCellSprite(ctx, projected.shape, frame.image)
    }
    if (projected.cell.feature === 'none' || kind === 'void') continue
    const featureSprite = tileset ? featureSpriteForCell(projected.cell, state, tileset) : null
    if (featureSprite) {
      const feature = projected.cell.feature
      const { minX, minY, maxX, maxY } = outlineBounds(projected.shape.outline)
      const span = Math.min(maxX - minX, maxY - minY)
      if ((doorColorFromFeature(feature) || feature === 'exit') && span >= 16) {
        drawCellSprite(ctx, projected.shape, featureSprite)
        if (feature === 'exit' && options?.elapsedMs) {
          ctx.save()
          ctx.globalAlpha = 0.13 + 0.12 * Math.sin(options.elapsedMs / 320)
          fillCell(ctx, projected.shape.outline, '#8fffff')
          ctx.restore()
        }
      } else {
        const center = projectWorldPoint(projected.cell.center, cameraCenter, cameraAngle, centerX, centerY, diskRadius)
        const hover = span > 40 && (feature === 'chip' || keyColorFromFeature(feature)) && options?.elapsedMs
          ? Math.sin(options.elapsedMs / 380 + projected.cell.id) * 2 : 0
        const size = Math.max(7, Math.min(86, span * 0.61))
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(featureSprite, center.x - size / 2, center.y - size / 2 + hover, size, size)
      }
    }
    if (!tileset) {
      const featureFill = featureFillForCell(projected.cell, state)
      if (featureFill) {
        fillCell(ctx, projected.shape.outline, featureFill)
        const center = shapeCenter(projected.shape)
        const feature = projected.cell.feature
        const label = feature.startsWith('door-') ? '🔒' : feature.startsWith('key-') ? '⚿' :
          feature === 'exit' ? '⇥' : feature === 'socket' ? '□' : feature === 'chip' ? '◆' :
          feature === 'hint' ? '?' : feature === 'bomb' ? '✹' : feature === 'flippers' ? '≈' : feature === 'fire-boots' ? '♨' : '●'
        ctx.fillStyle = '#08101f'
        ctx.font = 'bold ' + spriteSizeForShape(projected.shape, 8, 36, 0.45) + 'px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, center.x, center.y)
      }
    }
  }

  const previousMonsterById = transition ? new Map(transition.fromState.monsters.map((monster) => [monster.id, monster])) : new Map<number, MonsterState>()

  const actors = [...state.monsters]
  // A block disappearing in water still travels to the splash cell.
  if (transition) {
    for (const { event } of options?.effects ?? []) {
      if (event.type !== 'push' || event.actor === 'player' || actors.some(actor => actor.id === event.actor)) continue
      const prior = previousMonsterById.get(event.actor)
      if (prior) actors.push({ ...prior, cellId: event.cellId })
    }
  }
  for (const monster of actors) {
    const monsterShape = projectedCellById.get(monster.cellId)?.shape
    const previousMonster = previousMonsterById.get(monster.id)
    const previousMonsterShape = previousMonster ? projectedCellById.get(previousMonster.cellId)?.shape : undefined
    const monsterRenderCenter = projectWorldPoint(
      entityCenter(state, monster.cellId, transition, previousMonster?.cellId),
      cameraCenter,
      cameraAngle,
      centerX,
      centerY,
      diskRadius,
    )

    if (monster.kind === 'dirt-block' && (!previousMonster || previousMonster.cellId === monster.cellId)) {
      if (!monsterShape) continue
      if (tileset) {
        drawCellSprite(ctx, monsterShape, tileset.dirtBlockSprite)
      } else {
        fillCell(ctx, monsterShape.outline, '#7e6547')
      }
      continue
    }

    if (!monsterShape && !previousMonsterShape) continue
    const spriteSize = spriteSizeForShape(monsterShape ?? previousMonsterShape, 9, 82, monster.kind === 'dirt-block' ? 0.88 : 0.55)

    if (tileset) {
      const clip = tileset.clips?.[monster.kind + '-' + monster.facing] ?? tileset.clips?.[monster.kind]
      const sprite = clip && options?.elapsedMs && spriteSize >= 14
        ? frameFor(clip, options.elapsedMs + monster.id * 69, false).image : monsterBaseSprite(monster, tileset)
      const rotation = monsterSpriteRotation(monster, state, { cameraCenter, cameraAngle })
      const facingVector = monsterFacingVector(monster, state, { cameraCenter, cameraAngle })
      ctx.imageSmoothingEnabled = false
      ctx.save()
      ctx.translate(monsterRenderCenter.x, monsterRenderCenter.y)
      ctx.rotate(rotation)
      ctx.drawImage(sprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize)
      ctx.restore()
      if (monster.kind === 'pink-ball' || monster.kind === 'fireball') {
        drawPinkBallArrow(ctx, monsterRenderCenter, facingVector, spriteSize)
      }
    } else {
      ctx.fillStyle =
        monster.kind === 'pink-ball'
          ? '#ff71c4'
          : monster.kind === 'fireball'
            ? '#ffb167'
            : monster.kind === 'glider'
              ? '#9fd8ff'
              : monster.kind === 'teeth'
                ? '#f1c9f9'
                : '#7b311d'
      ctx.beginPath()
      ctx.arc(monsterRenderCenter.x, monsterRenderCenter.y, Math.max(3, spriteSize * 0.18), 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  if (options?.highlightCellId !== undefined && options.highlightCellId !== null) {
    const highlightShape = projectedCellById.get(options.highlightCellId)?.shape
    if (highlightShape) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)'
      ctx.lineWidth = 2.5
      strokeCell(ctx, highlightShape.outline)
    }
  }

  const previewIds = new Set<number>(options?.previewCellIds ?? [])
  if (options?.previewCellId !== undefined && options.previewCellId !== null) {
    previewIds.add(options.previewCellId)
  }
  if (previewIds.size > 0) {
    for (const previewId of previewIds) {
      const previewShape = projectedCellById.get(previewId)?.shape
      if (!previewShape) continue
      ctx.save()
      fillCell(ctx, previewShape.outline, 'rgba(89, 207, 255, 0.12)')
      ctx.strokeStyle = 'rgba(89, 207, 255, 0.92)'
      ctx.lineWidth = 2
      ctx.setLineDash([8, 5])
      strokeCell(ctx, previewShape.outline)
      ctx.restore()
    }
  }

  if (options?.showPlayer ?? true) {
    const playerShape = projectedCellById.get(state.playerCellId)?.shape
    const previousPlayerShape = transition ? projectedCellById.get(transition.fromState.playerCellId)?.shape : undefined
    const playerRenderCenter = projectWorldPoint(
      entityCenter(state, state.playerCellId, transition, transition?.fromState.playerCellId),
      cameraCenter,
      cameraAngle,
      centerX,
      centerY,
      diskRadius,
    )
    if (playerShape && tileset) {
      // While the camera follows the player, the robot stays at the origin.
      // The starting square supplies a fixed scale across every edge.
      const startCell = state.world.cells[state.world.startCellId]
      const corner = toCameraView(startCell.vertices[0], startCell.center, 0)
      const centeredWidth = Math.SQRT2 * Math.hypot(corner.x, corner.y) * diskRadius
      const spriteSize = options?.cameraCenter || options?.cameraCellId !== undefined
        ? spriteSizeForShape(playerShape, 9, 96, 0.42)
        : Math.max(36, Math.min(96, centeredWidth * 0.42))
      ctx.imageSmoothingEnabled = false
      const moving = transition && transition.fromState.playerCellId !== state.playerCellId
      const swim = state.hasFlippers && currentCellKind(state.world.cells[state.playerCellId].kind,
        state.togglePhase, state.terrainOverrides.get(state.playerCellId)) === 'water'
      const idle = (options?.elapsedMs ?? 0) % 3900
      const clipId = swim ? 'swim-' : moving ? 'walk-' : idle > 3620 ? 'idle-' : 'walk-'
      const clip = tileset.clips?.[clipId + state.playerFacing]
      const time = swim ? options?.elapsedMs ?? 0 : moving ? transition.progress * 100 : Math.max(0, idle - 3620)
      const pose = clip ? frameFor(clip, time, false).image : playerSpriteForState(state, tileset)
      ctx.fillStyle = 'rgba(14,23,53,.28)'
      ctx.beginPath()
      ctx.ellipse(playerRenderCenter.x, playerRenderCenter.y + spriteSize * 0.47, spriteSize * 0.33, spriteSize * 0.068, 0, 0, 2 * Math.PI)
      ctx.fill()
      ctx.drawImage(
        pose,
        playerRenderCenter.x - spriteSize / 2,
        playerRenderCenter.y - spriteSize / 2,
        spriteSize,
        spriteSize,
      )
    } else if (playerShape || previousPlayerShape) {
      ctx.fillStyle = '#2a1d00'
      ctx.beginPath()
      ctx.arc(playerRenderCenter.x, playerRenderCenter.y, 5, 0, 2 * Math.PI)
      ctx.fill()
    }
  }

  if (tileset?.clips) {
    for (const { event, age } of options?.effects ?? []) {
      const id = event.type === 'blast' || event.type === 'splash' ? event.type : 'spark'
      const clip = tileset.clips[id]
      const ms = age - (event.actor === 'player' ? 30 : 75)
      const projected = projectedCellById.get(event.cellId)
      if (!projected || ms < 0 || ms >= clip.frames.length * clip.frameMs || event.type === 'push') continue
      const center = projectWorldPoint(projected.cell.center, cameraCenter, cameraAngle, centerX, centerY, diskRadius)
      const size = spriteSizeForShape(projected.shape, 10, id === 'spark' ? 64 : 115, 0.66)
      const lift = id === 'spark' ? size * (0.45 + ms / 420) : 0
      ctx.drawImage(frameFor(clip, ms, false).image, center.x - size / 2, center.y - size / 2 - lift, size, size)
    }
  }
  ctx.restore()

  ctx.strokeStyle = '#6e94af'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(centerX, centerY, diskRadius, 0, 2 * Math.PI)
  ctx.stroke()
}
