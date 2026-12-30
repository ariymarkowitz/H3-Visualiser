import { minv } from '../math/math'
import { plus, product, times, type Point } from './faces'
import { flat, fromLorentz, isUnfinished } from './frames'

// Signs screwed to the wall in front of where the domain is unfinished.
export interface Sign {
  // The point of the wall that its middle is at.
  place: Point
  // The complex matrix that moves that to the origin, with the sign facing along z, and y up.
  toSign: number[]
  // Half of its width.
  size: number
  // tanh of the radius of the wall there if it is a sphere, or 0 if it is flat.
  curve: number
}

// Matches inside.wgsl.
export const MOST_SIGNS = 4
const HEIGHT = 0.625
const LEVELS = 8
const [WIDTH_PX, HEIGHT_PX] = [1024, 1024 * HEIGHT]

// Directions to try, and how close the best is found.
const SAMPLES = 6000
const [FIRST_STEP, LAST_STEP] = [0.03, 1e-4]
// How many places to start from, how far apart, and how many times to move from each.
const MOST_TRIES = 16
const START_GAP = 0.02
const MOST_MOVES = 60
// How much of the space around the middle of a sign to fill, and the least space for one, unless there
// isn't any place with more.
const FILL = 0.28
const MOST_SIZE = 0.35
const LEAST_ROOM = 0.3
// The cosine of the angle between two parts of the wall that look like one.
const SAME_WALL = 0.9998

const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (v: number[]) => times(v, 1 / Math.hypot(...v))

// The directions to the right and up, when looking this way.
function axes(out: number[]): [number[], number[]] {
  const right = unit(cross(out, Math.abs(out[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]))
  return [right, cross(right, out)]
}

// The places on the unfinished wall with the most space around them. There is always one if there is any
// of the wall. `faces` and `walls` are planes, and the wall is `reach` from the middle where there isn't
// one of those.
export function findSigns(faces: Point[], walls: Point[], openings: Float32Array, unfinished: number, reach: number): Sign[] {
  // The wall that way, if it is one of `walls`, and tanh of how far away it is.
  const wallTowards = (v: number[]): [Point | undefined, number] => {
    let [wall, away]: [Point | undefined, number] = [undefined, Math.tanh(reach)]
    for (const w of walls) {
      const towards = w[0] * v[0] + w[1] * v[1] + w[2] * v[2]
      if (towards * away > w[3]) [wall, away] = [w, w[3] / towards]
    }
    return [wall, away]
  }
  // How far the wall is from any face that way, or from where another part of the wall is in front of it.
  // If it is behind a face, this is minus how far.
  const room = (v: number[]): number => {
    const [wall, away] = wallTowards(v)
    const cosh = 1 / Math.sqrt(1 - away * away)
    let outside = -Infinity
    for (const n of faces) outside = Math.max(outside, cosh * (away * (n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) - n[3]))
    // This is slow, so it is only checked for places that are in front of the faces.
    if (outside < 0 && !wall && !isUnfinished(openings, unfinished, v)) return -Infinity
    if (outside >= 0) return Math.asinh(-outside)
    for (const w of walls) {
      // One that is nearly the same doesn't show.
      if (w === wall || (wall && product(w, wall) > SAME_WALL)) continue
      outside = Math.max(outside, cosh * (away * (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) - w[3]))
    }
    const space = Math.asinh(-outside)
    if (!wall) return space
    // From the nearest point of this wall to the middle, to where it is `reach` from there, and to here.
    const nearest = Math.sqrt(1 + wall[3] ** 2)
    const [edge, here] = [Math.cosh(reach), cosh].map(c => Math.acosh(Math.max(c / nearest, 1)))
    return Math.min(space, edge - here)
  }
  const spiral = Array.from({ length: SAMPLES }, (_, i) => {
    const z = 1 - (2 * i + 1) / SAMPLES
    const [r, angle] = [Math.sqrt(1 - z * z), i * Math.PI * (3 - Math.sqrt(5))]
    return [r * Math.cos(angle), r * Math.sin(angle), z]
  })
  // Small parts can be between those, so it also looks from the middle of each wall, and just inside
  // the edges of the unfinished openings.
  const edges = Array.from({ length: unfinished }, (_, i) => {
    const [x, y, z, off, a, b, c] = openings.subarray(12 * i, 12 * i + 7)
    const angle = Math.acos(off) + 1e-3
    return unit([x, y, z].map((p, k) => Math.cos(angle) * p + Math.sin(angle) * [a, b, c][k]))
  })
  const starts = [...spiral, ...edges, ...walls.map(w => unit(w.slice(0, 3)))]
    .map(v => ({ v, space: room(v) })).filter(s => s.space > -Infinity).sort((a, b) => b.space - a.space)
  const signs: Sign[] = []
  const spaces: number[] = []
  let smaller: { v: number[]; space: number } | undefined
  const add = (v: number[], space: number) => {
    const [wall, away] = wallTowards(v)
    const cosh = 1 / Math.sqrt(1 - away * away)
    const place = [...times(v, cosh * away), cosh]
    if (signs.some((s, i) => Math.acosh(Math.max(-product(s.place, place), 1)) < Math.max(spaces[i], space))) return
    const back = wall ? times(wall, -1) : [...times(v, -cosh), -cosh * away]
    // Make these perpendicular to it.
    const [right, up] = axes(v).map(a => [...a, 0])
    const flatten = (a: Point, others: Point[]) => {
      const b = others.reduce((b, o) => plus(b, o, -product(b, o)), plus(a, place, product(a, place)))
      return times(b, 1 / Math.sqrt(product(b, b)))
    }
    const y = flatten(up, [back])
    const x = flatten(right, [back, y])
    signs.push({ place, toSign: flat(minv(fromLorentz([...x, ...y, ...back, ...place]))), size: Math.min(FILL * space, MOST_SIZE), curve: wall ? 0 : away })
    spaces.push(space)
  }
  const tried: number[][] = []
  for (let { v, space } of starts) {
    // It keeps going if there isn't one yet.
    if (signs.length === MOST_SIGNS || tried.length >= (smaller || signs.length ? MOST_TRIES : 10 * MOST_TRIES)) break
    if (tried.some(t => Math.hypot(...t.map((x, i) => x - v[i])) < START_GAP)) continue
    tried.push(v)
    // Move it to where there is the most space nearby.
    for (let step = FIRST_STEP, moves = 0; step > LAST_STEP && moves < MOST_MOVES; moves++) {
      const [right, up] = axes(v)
      const better = Array.from({ length: 8 }, (_, k) => {
        const [c, s] = [step * Math.cos((k * Math.PI) / 4), step * Math.sin((k * Math.PI) / 4)]
        return unit(v.map((x, i) => x + c * right[i] + s * up[i]))
      }).map(v => ({ v, space: room(v) })).find(s => s.space > space + 1e-6)
      if (better) ({ v, space } = better)
      else step /= 2
    }
    if (space >= LEAST_ROOM) add(v, space)
    else if (space > (smaller?.space ?? 0)) smaller = { v, space }
  }
  if (signs.length === 0 && smaller) add(smaller.v, smaller.space)
  return signs
}

// A picture of the sign, at each size down to a few pixels.
export function signTexture(device: GPUDevice): GPUTexture {
  const canvas = new OffscreenCanvas(WIDTH_PX, HEIGHT_PX)
  const c = canvas.getContext('2d')!
  const [w, h] = [WIDTH_PX, HEIGHT_PX]
  const [black, yellow] = ['#1c1a17', '#ffc21a']
  // Around the middle, given half of the width and height, and the radius of the corners.
  const rectangle = (color: string, x: number, y: number, radius: number) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(((1 - x) * w) / 2, (h - y * w) / 2, x * w, y * w, (radius * w) / 2)
    c.fill()
  }
  // Stripes all over the board, then the panel, with a black edge.
  c.fillStyle = yellow
  c.fillRect(0, 0, w, h)
  c.fillStyle = black
  for (let x = -h; x < w; x += 136) {
    c.beginPath()
    c.moveTo(x, h)
    c.lineTo(x + 68, h)
    c.lineTo(x + 68 + h, 0)
    c.lineTo(x + h, 0)
    c.fill()
  }
  // These match the shape in inside.wgsl. The edge covers the sides of the hole that the panel is in.
  rectangle(black, 0.838, 0.463, 0.068)
  rectangle(yellow, 0.812, 0.437, 0.042)
  c.fillStyle = black
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const write = (text: string, y: number) => {
    c.font = '900 100px "Arial Black", "Helvetica Neue", Arial, sans-serif'
    const size = Math.min(165, (100 * 0.71 * w) / c.measureText(text).width)
    c.font = c.font.replace('100px', `${size}px`)
    c.fillText(text, w / 2, y)
  }
  write('UNDER', 0.375 * h)
  write('CONSTRUCTION', 0.635 * h)

  const texture = device.createTexture({
    size: [WIDTH_PX, HEIGHT_PX],
    mipLevelCount: LEVELS,
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  let data = c.getImageData(0, 0, w, h).data
  for (let level = 0; level < LEVELS; level++) {
    const [width, height] = [w >> level, h >> level]
    if (level > 0) {
      const last = data
      data = new Uint8ClampedArray(4 * width * height)
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let k = 0; k < 4; k++) {
        const at = 4 * (2 * y * 2 * width + 2 * x) + k
        data[4 * (y * width + x) + k] = (last[at] + last[at + 4] + last[at + 8 * width] + last[at + 8 * width + 4]) / 4
      }
    }
    device.queue.writeTexture({ texture, mipLevel: level }, data, { bytesPerRow: 4 * width }, [width, height])
  }
  return texture
}
