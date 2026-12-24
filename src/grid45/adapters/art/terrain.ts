import type { CellKind } from '../../domain/model'
import type { Vec2 } from '../../../hyper/vec2'
import { arc, at, box, brass, circle, globe, gold, ink, layer, light, line, noise, oval, pale, plane, radialTicks, shape, star, tau, wash, type Pen } from './drawing'
import { fade, type Place } from './lens'
import { incidence, sunlight } from './lighting'

export type Stone = Place & { path: Path2D; corners: Vec2[] }

const ground: Record<CellKind, string> = {
  floor: '#658fa4', wall: '#11182f', 'popup-wall': '#ac8654', 'toggle-wall': '#153833',
  'toggle-floor': '#64bba2', gravel: '#8e94af', dirt: '#ac6951',
  fire: '#a44328', water: '#1263ad', void: '#050d1c',
}

export function sky(ctx: Pen, width: number, height: number, x: number, y: number, radius: number) {
  ctx.fillStyle = light(ctx, x + sunlight.x * radius, y + sunlight.y * radius, Math.max(width, height) * .9, '#16375a', '#091b31', '#050b19')
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(x, y)
  const glow = light(ctx, 0, 0, radius * 1.55, '#0e4678', '#123453', '#0b396165', '#12375800')
  circle(ctx, 0, 0, radius * 1.55, glow)
  for (let i = 0; i < 640; i++) {
    const u = noise(i * 7), v = noise(i * 7 + 1), l = noise(i * 7 + 2)
    const sx = width * u - x, sy = height * v - y
    if (l > .968) star(ctx, sx, sy, 1 + (l - .968) * 105, '#ffdc9eaa')
    else {
      ctx.fillStyle = l > .77 ? '#cfedffa6' : '#97d6ff44'
      ctx.fillRect(sx, sy, .55 + l, .55 + l)
    }
  }
  // The unused space in a small authored map shows the celestial instrument.
  for (const ratio of [.29, .55, .8, 1.14, 1.47]) {
    circle(ctx, 0, 0, radius * ratio, undefined, '#7ed9ff1c', .85)
  }
  radialTicks(ctx, 32, radius * .2, radius * .8, '#8eb8e50f', 1)
  ctx.restore()
}

export function rim(ctx: Pen, x: number, y: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  const metal = wash(ctx, -r, r, '#fff4bd', '#db9b53', '#ffdf94', '#aa6b31', '#ffcf7e')
  circle(ctx, 0, 0, r + 4, undefined, '#071322', 8)
  circle(ctx, 0, 0, r, undefined, metal, 1.7)
  circle(ctx, 0, 0, r + 7.5, undefined, metal, 1)
  radialTicks(ctx, r < 215 ? 120 : 240, r + 2.5, 2, '#ceb77d9c', 1)
  radialTicks(ctx, 48, r + 1, 5.5, '#edc380', 1.4)
  for (let i = 0; i < 8; i++) {
    at(ctx, { x: 0, y: -r - 4 }, i % 2 ? 10 : 15, 0, () => {
      shape(ctx, 'M0 -50 L35 0 0 50 -35 0Z', ink, gold(ctx), 10)
      shape(ctx, 'M0 -30 L18 0 0 30 -18 0Z', wash(ctx, -30, 30, '#e5ffff', '#5dffe0', '#0da998'))
    })
    ctx.rotate(tau / 8)
  }
  ctx.restore()
}

function edge(ctx: Pen, path: Path2D, color: string | CanvasGradient, width: number) {
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke(path)
}

// The dial is inside the cell's incircle. Only its corner inlays depend
// on the vertices. Finer marks gradually appear as the player approaches.
function dial(ctx: Pen, spot: Stone) {
  at(ctx, spot, spot.diameter, 0, () => {
    circle(ctx, 0, 0, 33, wash(ctx, -33, 33, '#1b597238', '#1b597211', '#acf8ff25'),
      wash(ctx, -33, 33, '#1e4c7477', '#d6feff7a', '#fffae0d1'), .8)
    circle(ctx, 0, 0, 32, undefined, '#19527058', .7)
    circle(ctx, 0, 0, 29, undefined, '#ebffff7c', .55)
    radialTicks(ctx, 48, 29.5, 1.7, '#17476087', .6)
    for (let j = 0; j < 8; j++) {
      shape(ctx, 'M0 -27 L3.5 -4 0 0 -3.5 -4Z', j % 2 ? '#eefcff4a' : '#19527239')
      shape(ctx, 'M0 -27 L3.5 -4 0 0Z', plane(ctx, 1, -13, 12, '#f6fff77c', '#e8fff620'))
      ctx.rotate(tau / 8)
    }
    layer(ctx, spot.fine, () => {
      for (let j = 0; j < 4; j++) {
        arc(ctx, 0, 0, 36.6, .15, 1.42, '#234e6566', .75)
        arc(ctx, 0, 0, 37.3, .15, 1.42, '#cfffff93', .6)
        arc(ctx, 0, 0, 36.6, .48, 1.09, wash(ctx, -37, 37, '#fff9be', '#ffe0a4cd', '#6745279e'), 1)
        shape(ctx, 'M0 -43 L3 -36 0 -33 -3 -36Z', '#36657a', '#dafcfb', .6)
        shape(ctx, 'M0 -41 L1.5 -36 0 -35 -1.5 -36Z', '#ffe5a0')
        ctx.rotate(Math.PI / 2)
      }
    })
  })
}

export function depth(ctx: Pen, x: number, y: number, radius: number) {
  const shade = ctx.createRadialGradient(x, y, 0, x, y, radius)
  shade.addColorStop(0, '#fff4c42e')
  shade.addColorStop(.55, '#b4fbff06')
  shade.addColorStop(.82, '#07183505')
  shade.addColorStop(1, '#07153373')
  circle(ctx, x, y, radius, shade)
}

function paving(ctx: Pen, spot: Stone, seed: number, kind: CellKind) {
  const { x, y, diameter: d, fine, trim, corners } = spot
  const raised = kind === 'wall' || kind === 'toggle-wall'
  if (raised) {
    const green = kind === 'toggle-wall'
    ctx.fillStyle = plane(ctx, x, y, d * .55,
      ...(green ? ['#4abd89', '#185645', '#0b2227'] : ['#435679', '#202e50', '#0d1933']))
    ctx.fill(spot.path)
    // A side facet is bounded by the actual arc. The adjacent faces share a vertex.
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], b = corners[(i + 1) % corners.length]
      const sun = incidence((a.x + b.x) / 2 - x, (a.y + b.y) / 2 - y)
      ctx.fillStyle = sun > 0 ? 'rgba(183,229,255,' + (.48 * sun) + ')' : 'rgba(1,7,23,' + (-.76 * sun) + ')'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (a.x - x) * 1.6, y + (a.y - y) * 1.6)
      ctx.lineTo(x + (b.x - x) * 1.6, y + (b.y - y) * 1.6)
      ctx.fill()
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(.74, .74)
    ctx.translate(-x, -y)
    ctx.fillStyle = plane(ctx, x, y, d * .6, green ? '#387c5a' : '#3b5279', green ? '#0c352e' : '#101b34')
    ctx.fill(spot.path)
    edge(ctx, spot.path, plane(ctx, x, y, d * .53,
      green ? '#b0ffce' : '#b3deff', green ? '#5cc890' : '#6b88af', '#0f1628'), 1.5)
    ctx.restore()
    if (fine > 0) layer(ctx, fine, () => {
      at(ctx, spot, d, 0, () => {
        for (let i = 0; i < 4; i++) {
          shape(ctx, 'M0 -24 L3 -5 0 0 -3 -5Z', '#6486ac63')
          ctx.rotate(Math.PI / 2)
        }
        circle(ctx, 0, 0, 5, '#0a1529', '#687b95', 1)
        circle(ctx, 0, 0, 2, globe(ctx, 0, 0, 2, pale, brass, '#8d5624'))
      })
    })
    return
  }

  const tint = noise(seed) * 9
  const base = kind === 'floor' ? ['#adcfce', '#83b5be', '#59879c'] :
    kind === 'toggle-floor' ? ['#a6efd1', '#6fc7a8', '#399575'] :
    kind === 'water' ? ['#27bace', '#126cab', '#143878'] :
    kind === 'fire' ? ['#401f37', '#922d2b', '#e76b1e'] :
    kind === 'dirt' ? ['#df9b5f', '#ae6548', '#743e35'] :
    kind === 'gravel' ? ['#afb3c8', '#898ca6', '#556078'] : ['#e8c982', '#bd904e', '#97643d']
  ctx.fillStyle = plane(ctx, x, y + tint / 2, d * .64, ...base)
  ctx.fill(spot.path)
  const band = Math.max(1.5, d * .06)
  edge(ctx, spot.path, plane(ctx, x, y, d * .54, '#e9fffca6', '#c1e5f538', '#0b344d9c'), band)
  layer(ctx, trim, () => {
    edge(ctx, spot.path, '#143c557e', 1.9)
    if (kind === 'popup-wall' || kind.startsWith('toggle-')) {
      ctx.setLineDash([d * .08, d * .048])
      edge(ctx, spot.path, kind === 'popup-wall' ? '#604124' : '#09694b', d * .18)
    }
  })

  if (kind === 'gravel' || kind === 'dirt') {
    for (let i = 0; i < 65; i++) {
      const k = seed * 137 + 3 * i, radius = d * (.012 + .055 * noise(k))
      const px = x + d * (noise(k + 1) - .5) * 1.5, py = y + d * (noise(k + 2) - .5) * 1.5
      const grain = radius > 2
        ? globe(ctx, px, py, radius, '#fff7d383', '#19132713', '#1a102b87')
        : i % 2 ? '#fff6eb32' : '#00031a38'
      oval(ctx, px, py, radius, radius * .73, grain, '#31182d32', .8)
    }
  } else if (kind === 'floor' || kind === 'toggle-floor') {
    layer(ctx, fine, () => {
      // Pinstripes follow the perimeter. The points are inlaid where five tiles meet.
      edge(ctx, spot.path, '#163c5c24', d * .118)
      edge(ctx, spot.path, '#e8ffff62', d * .102)
      edge(ctx, spot.path, '#1b496331', d * .088)
      dial(ctx, spot)
      for (const p of corners) {
        const dx = x - p.x, dy = y - p.y
        const length = Math.hypot(dx, dy)
        const point = { x: p.x + dx * d * .115 / length, y: p.y + dy * d * .115 / length }
        at(ctx, point, d * .115, Math.atan2(dy, dx), () => {
          shape(ctx, 'M-45 0 L0 -23 85 0 0 23Z', '#2850688a', '#e4fbef9c', 6)
          circle(ctx, 1, 0, 13, globe(ctx, 1, 0, 13, pale, brass, '#af6c24'), '#3b5666', 3)
          line(ctx, 10, -4, 85, -14, '#214e6d63', 4)
          line(ctx, 10, 4, 85, 14, '#214e6d63', 4)
        })
      }
    })
  }
}

export function wallShadows(ctx: Pen, walls: Stone[]) {
  // Cast all raised stones as one silhouette, so adjoining shadows
  // never double the darkness on a walkable corner.
  const shape = new Path2D()
  for (const { path, diameter, trim } of walls) {
    if (trim <= 0) continue
    const length = diameter * .095 * trim
    shape.addPath(path, new DOMMatrix().translate(-sunlight.x * length, -sunlight.y * length))
  }
  ctx.fillStyle = '#06102a4f'
  ctx.fill(shape)
  edge(ctx, shape, '#0c16321f', 2)
}

export function drawStone(ctx: Pen, spot: Stone, kind: CellKind, id: number) {
  if (kind === 'void') return
  const { path, diameter: d, trim } = spot
  ctx.lineJoin = 'round'
  ctx.fillStyle = ground[kind]
  ctx.fill(path)
  if (trim > 0) layer(ctx, trim, () => {
    ctx.clip(path)
    paving(ctx, spot, id, kind)
    if (kind === 'toggle-wall' || kind === 'popup-wall') {
      at(ctx, spot, d * .43, 0, () => {
        circle(ctx, 0, 0, 41, '#0b2732', gold(ctx), 5)
        shape(ctx, 'M-22 10 L0 -10 22 10 M-22 -8 L0 -28 22 -8', undefined, kind === 'toggle-wall' ? '#74ff9d' : pale, 8)
        line(ctx, -18, 21, 18, 21, brass, 6)
      })
    }
  })
  edge(ctx, path, '#091932', .25 + .52 * fade(1, 14, d) + 1.08 * trim)
}

// Only the water surface and flame tongues need another pass each frame.
export function drawHazard(ctx: Pen, spot: Stone, kind: 'water' | 'fire', seed: number, time: number) {
  if (spot.diameter < 10) return
  ctx.save()
  ctx.clip(spot.path)
  at(ctx, spot, spot.diameter, 0, () => {
    if (kind === 'water') {
      const crest = wash(ctx, -55, 55, '#f5fffcda', '#c7fcff97', '#40ccff49')
      const ripple = wash(ctx, -55, 55, '#bfffffb0', '#39f2e580', '#0ab6d750')
      for (let i = -5; i <= 5; i++) {
        const offset = Math.sin(time * .0017 + i * 3 + seed) * 9
        const y = i * 15 + 3 * Math.cos(time * .002 + i)
        ctx.beginPath()
        ctx.moveTo(-120 + offset, y)
        for (let j = -120; j < 120; j += 40) {
          ctx.bezierCurveTo(j + offset + 9, y - 12, j + offset + 28, y + 11, j + offset + 40, y)
        }
        ctx.strokeStyle = i % 2 ? crest : ripple
        ctx.lineWidth = i % 2 ? 2 : 1
        ctx.stroke()
      }
      layer(ctx, spot.fine, () => {
        for (let i = 0; i < 10; i++) {
          const phase = (time / 2300 + noise(seed + i)) % 1
          const x = noise(seed + i * 2) * 82 - 41, y = 53 - 106 * phase, r = 1 + 2 * phase
          circle(ctx, x, y, r, globe(ctx, x, y, r, '#d9ffffac', '#c4fff800', '#0c64b45e'), '#b9ffff8c', .65)
        }
      })
    } else {
      for (let i = -3; i <= 3; i++) {
        const a = Math.sin(time * .006 + seed + i * 3.5)
        const size = 61 + (i === 0 ? 35 : i % 2 ? 0 : 12) + 7 * a
        at(ctx, { x: i * 24, y: 53 - size * .39 }, size, .11 * a, () => {
          shape(ctx, 'M0 46 C-38 41 -29 6 -13 -10 Q-9 0 -5 3 C-13 -19 7 -33 0 -50 C27 -32 11 -13 22 -6 C29 -14 28 -17 29 -21 C45 16 26 46 0 46Z',
            wash(ctx, -46, 46, '#ffb638', '#ff721f', '#e93c22'))
          shape(ctx, 'M0 41 Q-22 31 -5 5 L0 15 Q11 1 10 -10 Q29 33 0 41Z', '#fff6b7')
        })
      }
      layer(ctx, fade(20, 70, spot.diameter), () => {
        for (let i = 0; i < 16; i++) {
          const t = (time / 910 + noise(i + seed)) % 1
          box(ctx, (noise(i * 19 + seed) - .5) * 100, 22 - 83 * t, 1.7, 3, .8, '#ffe399')
        }
      })
    }
  })
  ctx.restore()
}
