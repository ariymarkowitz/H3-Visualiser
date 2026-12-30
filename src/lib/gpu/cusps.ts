import { lorentz } from '../math/h3-math'
import { mmul, type CMat } from '../math/math'
import { apply, plus, product, times, wordColor, type Face, type Point, type Rod } from './faces'
import { inverse } from './frames'

// Near some cusps, the domain only has two walls, which touch at infinity. A ray going into one of those
// crosses the same few walls many times. Going through each of them once is a parabolic element, so
// its kth power is I + k N, and the ray can go past all of those walls in one step.
export interface Cusp {
  // For a ray about to leave by a face, what takes it to where it next leaves by that face is I + N.
  // The entries are complex.
  turn: CMat
  // The product of this null vector with a point is less than 1 close to the cusp, where there is
  // nothing else in the domain.
  point: Point
  // Dividing the product of the face's plane with a point by the one above gives how far it is past the
  // face, which is the same all along each of the other walls. This is how far it is to the same face again.
  width: number
  // The average color of the walls.
  color: number[]
  // The copies of the domain it goes through: the middle of each, how far past the face that is, and the
  // furthest it is from there to either wall.
  copies: { middle: Point; past: number; reach: number }[]
}

// How many walls there can be before they repeat.
const MOST_WALLS = 6

// How much closer to the cusp to start than anything else gets.
const MARGIN = 1.1

// The point at infinity that a parabolic element I + N fixes.
function fixedPoint(n: CMat): Point {
  const [s, t] = [[n[0], n[2]], [n[1], n[3]]].reduce((a, b) => {
    const size = ([x, y]: typeof a) => x.re ** 2 + x.im ** 2 + y.re ** 2 + y.im ** 2
    return size(b) > size(a) ? b : a
  })
  const [a, b] = [s.re ** 2 + s.im ** 2, t.re ** 2 + t.im ** 2]
  const p = [s.re * t.re + s.im * t.im, s.re * t.im - s.im * t.re, 0.5 * (a - b), 0.5 * (a + b)]
  return times(p, 1 / p[3])
}

// The cusps like that, for each face that leads into one. `planes` are all of the walls, and `rods` are
// everything else in the domain.
export function findCusps(faces: Face[], planes: Point[], rods: Rod[]): Map<Face, Cusp> {
  // The face that each face touches at infinity.
  const touching = new Map<Face, Face>()
  const crowded = new Set<Face>()
  faces.forEach((f, i) => faces.slice(i + 1).forEach(g => {
    if (!f.pair || !g.pair || Math.abs(product(f.normal, g.normal) + 1) > 1e-6) return
    const sum = plus(f.normal, g.normal, 1)
    const point = times(sum, 1 / sum[3])
    if (!(sum[3] > 1e-6) || planes.some(p => p !== f.normal && p !== g.normal && product(p, point) > -1e-6)) return
    for (const [a, b] of [[f, g], [g, f]]) {
      if (touching.has(a)) crowded.add(a)
      touching.set(a, b)
    }
  }))
  return new Map(faces.flatMap(face => {
    const cusp = touching.has(face) && follow(face, touching, crowded, planes, rods)
    return cusp ? [[face, cusp] as const] : []
  }))
}

function follow(face: Face, touching: Map<Face, Face>, crowded: Set<Face>, planes: Point[], rods: Rod[]): Cusp | undefined {
  // Go through the walls until it comes to the same one.
  const walls: Face[] = []
  const moves: CMat[] = []
  let total: CMat = [{ re: 1, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }, { re: 1, im: 0 }]
  for (let f = face; walls.length === 0 || f !== face; f = touching.get(f.pair!)!) {
    // A face that touches others in two cusps would need to know which one the ray is in.
    if (walls.length === MOST_WALLS || crowded.has(f) || crowded.has(f.pair!) || !touching.has(f.pair!)) return
    walls.push(f)
    total = mmul(f.element, total)
    moves.push(total)
  }
  const sign = total[0].re + total[3].re < 0 ? -1 : 1
  const turn = total.map(({ re, im }, i) => ({ re: sign * re - (i % 3 === 0 ? 1 : 0), im: sign * im })) as CMat
  if (Math.hypot(turn[0].re + turn[3].re, turn[0].im + turn[3].im) > 1e-5) return
  const point = fixedPoint(turn)
  const size = plus(face.normal, touching.get(face)!.normal, 1)
  if (point.some((x, i) => Math.abs(x - size[i] / size[3]) > 1e-3)) return

  // How far a plane that meets the others at the cusp is past the face.
  const past = (n: Point) => {
    const change = plus(n, face.normal, -1)
    return change.reduce((sum, x, i) => sum + x * point[i], 0) / point.reduce((sum, x) => sum + x * x, 0)
  }
  const height = (p: Point) => -product(p, point)
  const copies: Cusp['copies'] = []
  let [from, closest] = [0, Infinity]
  moves.forEach((move, i) => {
    const back = inverse(lorentz(move))
    const last = walls[(i + 1) % walls.length]
    const to = past(apply(back, last.normal))
    const middle = apply(back, [0, 0, 0, 1])
    const at = product(middle, face.normal) / height(middle)
    copies.push({ middle, past: at, reach: Math.max(at - from, to - at) })
    closest = Math.min(closest, height(middle))
    // The highest point of each other plane that is over the strip between the two walls.
    const first = walls[i].pair!
    for (const plane of planes) {
      if (plane === last.normal || plane === first.normal) continue
      const n = apply(back, plane)
      const lowest = Math.abs(height(n))
      const top = plus(point, n, -product(point, n))
      const x = product(top, face.normal) / Math.max(-product(top, point), 1e-30)
      const outside = Math.max(from - x, x - to, 0)
      // The radius of its circle, when a height of 1 is at a distance of 1, is 1 / lowest.
      const above = 1 / lowest ** 2 - outside ** 2
      if (above > 0) closest = Math.min(closest, 1 / Math.sqrt(above))
    }
    for (const { p, d, low, high } of rods) {
      const [a, b] = [height(apply(back, p)), height(apply(back, d))]
      const t = Math.min(Math.max(-b / a, low), high)
      closest = Math.min(closest, (a + b * t) / Math.sqrt(Math.max(1 - t * t, 1e-30)))
    }
    from = to
  })
  closest /= MARGIN
  if (!(from > 0) || !(closest > 1e-6)) return
  const colors = walls.map(f => wordColor(f.word))
  // Dividing the point by this makes 1 the closest that anything else gets, and distances smaller.
  return {
    turn,
    point: times(point, 1 / closest),
    width: from * closest,
    color: [0, 1, 2].map(i => colors.reduce((sum, c) => sum + c[i], 0) / colors.length),
    copies: copies.map(({ middle, past, reach }) => ({ middle, past: past * closest, reach: reach * closest })),
  }
}
