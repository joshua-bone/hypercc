import type { CellFeature, CellKind, Direction, KeyColor } from '../domain/model'

const TILE_SIZE = 32
const DEFAULT_TILESET_URL = `${import.meta.env.BASE_URL}artwork/tilesets/default.bmp`

type TileLocation = {
  col: number
  row: number
}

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

const playerTileRows: Record<Direction, number> = {
  north: 13,
  west: 14,
  south: 15,
  east: 16,
}

const keyTileRows: Record<KeyColor, number> = {
  blue: 5,
  red: 6,
  green: 7,
  yellow: 8,
}

const doorTileRows: Record<KeyColor, number> = {
  blue: 7,
  red: 8,
  green: 9,
  yellow: 10,
}

const antTileRows: Record<Direction, number> = {
  north: 1,
  east: 2,
  south: 3,
  west: 4,
}

const teethTileRows: Record<Direction, number> = {
  north: 5,
  west: 6,
  south: 7,
  east: 8,
}

const tankTileRows: Record<Direction, number> = {
  north: 13,
  west: 14,
  south: 15,
  east: 16,
}

const gliderTileRows: Record<Direction, number> = {
  north: 1,
  west: 2,
  south: 3,
  east: 4,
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

function drawTile(image: CanvasImageSource, location: TileLocation): HTMLCanvasElement {
  const canvas = createCanvas(TILE_SIZE, TILE_SIZE)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const sx = (location.col - 1) * TILE_SIZE
  const sy = (location.row - 1) * TILE_SIZE
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, sx, sy, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE)
  return canvas
}

function applyMask(spriteTile: HTMLCanvasElement, maskTile: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = createCanvas(TILE_SIZE, TILE_SIZE)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const spriteCtx = spriteTile.getContext('2d')
  const maskCtx = maskTile.getContext('2d')
  if (!spriteCtx || !maskCtx) return canvas

  const spriteData = spriteCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE)
  const maskData = maskCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE)

  for (let i = 0; i < spriteData.data.length; i += 4) {
    const maskLuma = maskData.data[i] + maskData.data[i + 1] + maskData.data[i + 2]
    spriteData.data[i + 3] = maskLuma === 0 ? 0 : 255
  }

  ctx.putImageData(spriteData, 0, 0)
  return canvas
}

async function loadClassicTileset(src = DEFAULT_TILESET_URL): Promise<Grid45Tileset> {
  const image = await loadImage(src)

  return {
    tileSize: TILE_SIZE,
    tiles: {
      floor: drawTile(image, { col: 1, row: 1 }),
      wall: drawTile(image, { col: 1, row: 2 }),
      'popup-wall': drawTile(image, { col: 3, row: 15 }),
      'toggle-floor': drawTile(image, { col: 3, row: 7 }),
      'toggle-wall': drawTile(image, { col: 3, row: 6 }),
      water: drawTile(image, { col: 1, row: 4 }),
      fire: drawTile(image, { col: 1, row: 5 }),
      dirt: drawTile(image, { col: 1, row: 12 }),
      gravel: drawTile(image, { col: 3, row: 14 }),
      void: createCanvas(TILE_SIZE, TILE_SIZE),
    },
    features: {
      bomb: drawTile(image, { col: 3, row: 11 }),
      chip: drawTile(image, { col: 1, row: 3 }),
      flippers: drawTile(image, { col: 7, row: 9 }),
      'fire-boots': drawTile(image, { col: 7, row: 10 }),
      'green-button': drawTile(image, { col: 3, row: 4 }),
      hint: drawTile(image, { col: 3, row: 16 }),
      socket: drawTile(image, { col: 3, row: 3 }),
      'tank-button': drawTile(image, { col: 3, row: 9 }),
      exit: drawTile(image, { col: 2, row: 6 }),
      'key-blue': drawTile(image, { col: 7, row: keyTileRows.blue }),
      'key-red': drawTile(image, { col: 7, row: keyTileRows.red }),
      'key-green': drawTile(image, { col: 7, row: keyTileRows.green }),
      'key-yellow': drawTile(image, { col: 7, row: keyTileRows.yellow }),
      'door-blue': drawTile(image, { col: 2, row: doorTileRows.blue }),
      'door-red': drawTile(image, { col: 2, row: doorTileRows.red }),
      'door-green': drawTile(image, { col: 2, row: doorTileRows.green }),
      'door-yellow': drawTile(image, { col: 2, row: doorTileRows.yellow }),
    },
    keys: {
      blue: drawTile(image, { col: 7, row: keyTileRows.blue }),
      red: drawTile(image, { col: 7, row: keyTileRows.red }),
      green: drawTile(image, { col: 7, row: keyTileRows.green }),
      yellow: drawTile(image, { col: 7, row: keyTileRows.yellow }),
    },
    doors: {
      blue: drawTile(image, { col: 2, row: doorTileRows.blue }),
      red: drawTile(image, { col: 2, row: doorTileRows.red }),
      green: drawTile(image, { col: 2, row: doorTileRows.green }),
      yellow: drawTile(image, { col: 2, row: doorTileRows.yellow }),
    },
    playerSprites: {
      north: applyMask(drawTile(image, { col: 10, row: playerTileRows.north }), drawTile(image, { col: 13, row: playerTileRows.north })),
      east: applyMask(drawTile(image, { col: 10, row: playerTileRows.east }), drawTile(image, { col: 13, row: playerTileRows.east })),
      south: applyMask(drawTile(image, { col: 10, row: playerTileRows.south }), drawTile(image, { col: 13, row: playerTileRows.south })),
      west: applyMask(drawTile(image, { col: 10, row: playerTileRows.west }), drawTile(image, { col: 13, row: playerTileRows.west })),
    },
    swimmingPlayerSprites: {
      north: applyMask(drawTile(image, { col: 4, row: playerTileRows.north }), drawTile(image, { col: 13, row: playerTileRows.north })),
      east: applyMask(drawTile(image, { col: 4, row: playerTileRows.east }), drawTile(image, { col: 13, row: playerTileRows.east })),
      south: applyMask(drawTile(image, { col: 4, row: playerTileRows.south }), drawTile(image, { col: 13, row: playerTileRows.south })),
      west: applyMask(drawTile(image, { col: 4, row: playerTileRows.west }), drawTile(image, { col: 13, row: playerTileRows.west })),
    },
    antSprites: {
      north: applyMask(drawTile(image, { col: 8, row: antTileRows.north }), drawTile(image, { col: 11, row: antTileRows.north })),
      east: applyMask(drawTile(image, { col: 8, row: antTileRows.west }), drawTile(image, { col: 11, row: antTileRows.west })),
      south: applyMask(drawTile(image, { col: 8, row: antTileRows.south }), drawTile(image, { col: 11, row: antTileRows.south })),
      west: applyMask(drawTile(image, { col: 8, row: antTileRows.east }), drawTile(image, { col: 11, row: antTileRows.east })),
    },
    gliderSprites: {
      north: applyMask(drawTile(image, { col: 9, row: gliderTileRows.north }), drawTile(image, { col: 12, row: gliderTileRows.north })),
      east: applyMask(drawTile(image, { col: 9, row: gliderTileRows.east }), drawTile(image, { col: 12, row: gliderTileRows.east })),
      south: applyMask(drawTile(image, { col: 9, row: gliderTileRows.south }), drawTile(image, { col: 12, row: gliderTileRows.south })),
      west: applyMask(drawTile(image, { col: 9, row: gliderTileRows.west }), drawTile(image, { col: 12, row: gliderTileRows.west })),
    },
    teethSprites: {
      north: applyMask(drawTile(image, { col: 9, row: teethTileRows.north }), drawTile(image, { col: 12, row: teethTileRows.north })),
      east: applyMask(drawTile(image, { col: 9, row: teethTileRows.east }), drawTile(image, { col: 12, row: teethTileRows.east })),
      south: applyMask(drawTile(image, { col: 9, row: teethTileRows.south }), drawTile(image, { col: 12, row: teethTileRows.south })),
      west: applyMask(drawTile(image, { col: 9, row: teethTileRows.west }), drawTile(image, { col: 12, row: teethTileRows.west })),
    },
    tankSprites: {
      north: applyMask(drawTile(image, { col: 8, row: tankTileRows.north }), drawTile(image, { col: 11, row: tankTileRows.north })),
      east: applyMask(drawTile(image, { col: 8, row: tankTileRows.east }), drawTile(image, { col: 11, row: tankTileRows.east })),
      south: applyMask(drawTile(image, { col: 8, row: tankTileRows.south }), drawTile(image, { col: 11, row: tankTileRows.south })),
      west: applyMask(drawTile(image, { col: 8, row: tankTileRows.west }), drawTile(image, { col: 11, row: tankTileRows.west })),
    },
    dirtBlockSprite: drawTile(image, { col: 2, row: 1 }),
    fireballSprite: applyMask(drawTile(image, { col: 8, row: 5 }), drawTile(image, { col: 11, row: 5 })),
    pinkBallSprite: applyMask(drawTile(image, { col: 8, row: 9 }), drawTile(image, { col: 11, row: 9 })),
  }
}

export type SpriteFrame = { image: HTMLCanvasElement; insetPx: number; pivotX: number; pivotY: number }
export type SpriteClip = { frames: SpriteFrame[]; frameMs: number; loop: boolean }
type SheetClip = { id: string; cells: number[]; frameMs: number }

const atlas = { version: 1, size: 64, padding: 2, columns: 4 }
const pitch = atlas.size + 2 * atlas.padding
const directions: Direction[] = ['south', 'east', 'north', 'west']
const row = (id: string, index: number, frameMs: number): SheetClip => ({
  id, cells: [0, 1, 2, 3].map(col => index * 4 + col), frameMs,
})
const still = (id: string, cell: number): SheetClip => ({ id, cells: [cell], frameMs: 1000 })
export const sheets: Record<string, SheetClip[]> = {
  robot: directions.map((direction, i) => row('walk-' + direction, i, 25)),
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
    frames: cells.map(cell => frames[cell]), frameMs, loop: true,
  }] as const)
}

export async function loadGrid45Tileset(): Promise<Grid45Tileset> {
  const classic = await loadClassicTileset()
  if (import.meta.env.DEV && location.search.includes('classic')) return classic
  const loaded = await Promise.all(Object.entries(sheets).map(([name, entries]) => readSheet(name, entries)))
  const clips: Record<string, SpriteClip> = Object.fromEntries(loaded.flat())
  const first = (id: string) => clips[id].frames[0].image
  for (const key of Object.keys(classic.tiles) as CellKind[]) {
    if (clips[key]) classic.tiles[key] = first(key)
  }
  for (const key of Object.keys(classic.features) as Exclude<CellFeature, 'none'>[]) {
    if (clips[key]) classic.features[key] = first(key)
  }
  for (const direction of directions) classic.playerSprites[direction] = first('walk-' + direction)
  return { ...classic, tileSize: atlas.size, clips, dirtBlockSprite: first('dirt-block') }
}
