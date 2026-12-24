import type { CellFeature, CellKind, Direction, KeyColor } from '../domain/model'

export type Grid45Tileset = {
  tileSize: number
  clips?: Record<string, SpriteClip>
  tiles: Record<CellKind, HTMLCanvasElement>
  features: Record<Exclude<CellFeature, 'none'>, HTMLCanvasElement>
  keys: Record<KeyColor, HTMLCanvasElement>
  doors: Record<KeyColor, HTMLCanvasElement>
  playerSprites: Record<Direction, HTMLCanvasElement>
  swimmingPlayerSprites: Record<Direction, HTMLCanvasElement>
  antSprites: Record<Direction, HTMLCanvasElement>
  gliderSprites: Record<Direction, HTMLCanvasElement>
  teethSprites: Record<Direction, HTMLCanvasElement>
  tankSprites: Record<Direction, HTMLCanvasElement>
  dirtBlockSprite: HTMLCanvasElement
  fireballSprite: HTMLCanvasElement
  pinkBallSprite: HTMLCanvasElement
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Failed to load image: ${src}`))
    image.src = src
  })
}

export type SpriteFrame = { image: HTMLCanvasElement; insetPx: number; pivotX: number; pivotY: number }
export type SpriteClip = { frames: SpriteFrame[]; frameMs: number; loop: boolean }
type SheetClip = { id: string; cells: number[]; frameMs: number }

const atlas = { version: 2, size: 64, padding: 2, columns: 4 }
const pitch = atlas.size + 2 * atlas.padding
const directions: Direction[] = ['south', 'east', 'north', 'west']
const row = (id: string, index: number, frameMs: number): SheetClip => ({
  id, cells: [0, 1, 2, 3].map(col => index * 4 + col), frameMs,
})
const still = (id: string, cell: number): SheetClip => ({ id, cells: [cell], frameMs: 1000 })
export const sheets: Record<string, SheetClip[]> = {
  robot: directions.map((direction, i) => row('walk-' + direction, i, 25)),
  swim: directions.map((direction, i) => row('swim-' + direction, i, 140)),
  poses: [
    ...directions.map((direction, i) => ({ id: 'idle-' + direction, cells: [i, i + 4], frameMs: 140 })),
    row('won', 2, 120), row('lost', 3, 120),
  ],
  creatures: [row('ant', 0, 100), row('tank', 1, 125), row('glider', 2, 180), row('teeth', 3, 160)],
  effects: [
    row('pink-ball', 0, 160), row('fireball', 1, 105), still('hint', 8),
    { id: 'spark', cells: [9, 10, 11], frameMs: 72 },
    { id: 'splash', cells: [12, 13], frameMs: 110 },
    { id: 'blast', cells: [14, 15], frameMs: 125 },
  ],
  items: [
    'key-red', 'key-blue', 'key-yellow', 'key-green',
    'door-red', 'door-blue', 'door-yellow', 'door-green',
    'chip', 'socket', 'exit', 'bomb', 'flippers', 'fire-boots', 'green-button', 'tank-button',
  ].map(still),
  tiles: [
    ...['floor', 'wall', 'dirt', 'gravel'].map(still),
    row('water', 1, 180), { id: 'fire', cells: [8, 9, 10, 11, 10, 9], frameMs: 100 },
    still('toggle-floor', 12), still('toggle-wall', 13), still('popup-wall', 14), still('dirt-block', 15),
  ],
}

export function validateSheet(clips: SheetClip[], width: number, height: number) {
  if (width !== pitch * atlas.columns || height !== pitch * 4) throw new Error('Invalid sprite sheet dimensions')
  const ids = new Set<string>()
  for (const { id, cells, frameMs } of clips) {
    if (ids.has(id)) throw new Error('Duplicate clip ' + id)
    ids.add(id)
    if (!Number.isFinite(frameMs) || frameMs <= 0 || !cells.length ||
        cells.some(cell => !Number.isInteger(cell) || cell < 0 || cell >= 16)) throw new Error('Invalid clip ' + id)
  }
}

export function frameFor(clip: SpriteClip, elapsedMs: number, reducedMotion: boolean): SpriteFrame {
  const index = reducedMotion ? 0 : Math.floor(Math.max(0, elapsedMs) / clip.frameMs)
  return clip.frames[clip.loop ? index % clip.frames.length : Math.min(clip.frames.length - 1, index)]
}

async function readSheet(name: string, entries: SheetClip[]) {
  const image = await loadImage(`${import.meta.env.BASE_URL}artwork/tilesets/hyper/${name}.png?v=${atlas.version}`)
  validateSheet(entries, image.naturalWidth, image.naturalHeight)
  const frames = Array.from({ length: 16 }, (_, cell): SpriteFrame => {
    const canvas = createCanvas(atlas.size, atlas.size)
    const x = cell % atlas.columns * pitch + atlas.padding
    const y = Math.floor(cell / atlas.columns) * pitch + atlas.padding
    canvas.getContext('2d')!.drawImage(image, x, y, atlas.size, atlas.size, 0, 0, atlas.size, atlas.size)
    return { image: canvas, insetPx: 0, pivotX: 0.5, pivotY: 0.5 }
  })
  return entries.map(({ id, cells, frameMs }) => [id, {
    frames: cells.map(cell => frames[cell]), frameMs, loop: !singleShots.has(id),
  }] as const)
}

const singleShots = new Set(['spark', 'splash', 'blast', 'won', 'lost'])
export const turnsFromNorth: Record<Direction, number> = { north: 0, east: 1, south: 2, west: 3 }

function rotateNorth(frame: SpriteFrame, direction: Direction): SpriteFrame {
  if (direction === 'north') return frame
  const image = createCanvas(atlas.size, atlas.size)
  const ctx = image.getContext('2d')!
  const half = atlas.size / 2
  ctx.translate(half, half)
  ctx.rotate(turnsFromNorth[direction] * Math.PI / 2)
  ctx.drawImage(frame.image, -half, -half)
  return { ...frame, image }
}

async function readTileset(): Promise<Grid45Tileset> {
  const loaded = await Promise.all(Object.entries(sheets).map(([name, entries]) => readSheet(name, entries)))
  const clips: Record<string, SpriteClip> = Object.fromEntries(loaded.flat())
  const first = (id: string) => clips[id].frames[0].image
  function facings(name: string) {
    const result = {} as Record<Direction, HTMLCanvasElement>
    for (const direction of directions) {
      const id = name + '-' + direction
      if (clips[name]) {
        const base = clips[name]
        clips[id] = { ...base, frames: base.frames.map(frame => rotateNorth(frame, direction)) }
      }
      result[direction] = first(id)
    }
    return result
  }
  const keys = { blue: first('key-blue'), green: first('key-green'), red: first('key-red'), yellow: first('key-yellow') }
  const doors = { blue: first('door-blue'), green: first('door-green'), red: first('door-red'), yellow: first('door-yellow') }
  return {
    tileSize: atlas.size, clips, doors, keys,
    tiles: {
      floor: first('floor'), wall: first('wall'), dirt: first('dirt'), gravel: first('gravel'),
      'popup-wall': first('popup-wall'), 'toggle-floor': first('toggle-floor'), 'toggle-wall': first('toggle-wall'),
      water: first('water'), fire: first('fire'), void: createCanvas(atlas.size, atlas.size),
    },
    features: {
      'key-red': keys.red, 'key-green': keys.green, 'key-blue': keys.blue, 'key-yellow': keys.yellow,
      'door-red': doors.red, 'door-green': doors.green, 'door-blue': doors.blue, 'door-yellow': doors.yellow,
      'tank-button': first('tank-button'), 'green-button': first('green-button'), 'fire-boots': first('fire-boots'),
      chip: first('chip'), flippers: first('flippers'), socket: first('socket'),
      exit: first('exit'), hint: first('hint'), bomb: first('bomb'),
    },
    playerSprites: facings('walk'), swimmingPlayerSprites: facings('swim'),
    antSprites: facings('ant'), gliderSprites: facings('glider'), teethSprites: facings('teeth'), tankSprites: facings('tank'),
    dirtBlockSprite: first('dirt-block'), pinkBallSprite: first('pink-ball'), fireballSprite: first('fireball'),
  }
}

let cached: Promise<Grid45Tileset> | undefined
export function loadGrid45Tileset() {
  cached ??= readTileset().catch(error => {
    cached = undefined
    throw error
  })
  return cached
}
