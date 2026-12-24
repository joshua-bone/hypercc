import { directions } from '../../domain/directions'
import type { CellKind, CellFeature, Direction, MonsterKind } from '../../domain/model'
import { at, line } from './drawing'
import { creature } from './creatures'
import { robot } from './robot'
import { drawFeature, featureArt } from './objects'
import { drawHazard, drawStone } from './terrain'

type Icon = CellKind | CellFeature | MonsterKind | 'start' | 'won' | 'lost'
const urls = new Map<string, string>()

// Only HTML controls need image URLs. Render each thumbnail once from the
// same paths as the board, at a known viewing distance and orientation.
export function artIcon(tool: Icon, facing: Direction = 'north', progress = 0) {
  const key = [tool, facing, progress].join('/')
  const cached = urls.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 112
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const center = { x: 56, y: 56, diameter: 100, trim: 1, fine: 1 }
  const tileIcon = () => {
    const path = new Path2D()
    path.roundRect(5, 5, 102, 102, 10)
    const corners = [{ x: 5, y: 5 }, { x: 107, y: 5 }, { x: 107, y: 107 }, { x: 5, y: 107 }]
    return { ...center, path, corners }
  }
  switch (tool) {
    case 'start': case 'won': case 'lost':
      at(ctx, center, tool === 'start' ? 100 : 87, 0, () => robot(ctx, {
        facing: 'south', time: 0, detail: 1, result: tool === 'start' ? undefined : tool, progress,
      }))
      break
    case 'ant': case 'teeth': case 'glider': case 'pink-ball': case 'fireball': case 'tank': case 'dirt-block':
      at(ctx, center, 104, directions.indexOf(facing) * Math.PI / 2, () => creature(ctx, tool, center, 0))
      break
    case 'socket': case 'door-red': case 'door-green': case 'door-yellow': case 'door-blue':
      drawFeature(ctx, tileIcon(), tool, 0)
      break
    case 'wall': case 'floor': case 'popup-wall': case 'toggle-floor': case 'toggle-wall':
    case 'fire': case 'water': case 'dirt': case 'gravel': case 'void': {
      const tile = tileIcon()
      drawStone(ctx, tile, tool, 1)
      if (tool === 'water' || tool === 'fire') drawHazard(ctx, tile, tool, 1, 0)
      break
    }
    case 'none':
      ctx.lineCap = 'round'
      line(ctx, 28, 28, 84, 84, '#ff957e', 12)
      line(ctx, 84, 28, 28, 84, '#ff957e', 12)
      break
    default:
      at(ctx, center, 106, 0, () => featureArt(ctx, tool, center, 0))
  }
  const url = canvas.toDataURL()
  urls.set(key, url)
  return url
}
