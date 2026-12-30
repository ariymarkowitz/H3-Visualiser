import { mmul } from '../math/math'
import { apply, compose, turns, type Face, type Matrix } from './faces'

// How long the same length is at each place in the sky, so that things drawn there can look the same size
// everywhere, for any group. It is measured against the limit set: if a point of the sky is taken to
// infinity, it is one over how large the limit set is then. This is Ferrand's metric. It doesn't depend on
// the domain or its middle, as the isometries of the group keep it the same, and inside a round disk it is
// the usual hyperbolic metric.

// Along each side of the map of it. Matches RULER_SIZE in inside.wgsl.
export const RULER_SIZE = 65

// How close together the points of the limit set to measure from can be, near the domain and further than
// this from it, and about how many to find. The ones near it matter the most.
const SPACING = 0.012
const NEAR = 0.15
const FAR_SPACING = 0.12
const MOST_POINTS = 1000
// The most products of two faces to look for limit points in, if the faces are only rotations.
const MOST_PRODUCTS = 400
// Places this far outside the domain are left out, as an angle. It is a bit more than the map's spacing.
const MARGIN = 0.12
// Limit points closer than this are the same one, from rounding.
const SAME = 0.01

type Vector = [number, number, number]

const between = (a: Vector, b: Vector) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

function move(m: Matrix, [x, y, z]: Vector): Vector {
  const [u, v, w, t] = apply(m, [x, y, z, 1])
  return [u / t, v / t, w / t]
}

// Tells whether a direction is further than an angle from the domain, or almost.
function measure(faces: Face[]) {
  // The circles where the faces meet the sphere.
  const circles = Float64Array.from(faces.flatMap(({ normal }) => {
    const size = Math.hypot(normal[0], normal[1], normal[2])
    return normal.map(x => x / size)
  }))
  // Places next to each other are mostly outside the same one, so it starts from there.
  let last = 0
  return ([x, y, z]: Vector, angle: number) => {
    const past = (k: number) => circles[k] * x + circles[k + 1] * y + circles[k + 2] * z - circles[k + 3] > angle
    if (circles.length > 0 && past(last)) return true
    for (let k = 0; k < circles.length; k += 4) {
      if (past(k)) {
        last = k
        return true
      }
    }
    return false
  }
}

// Where an isometry that isn't a rotation takes everything in the end.
function attractor(m: Matrix): Vector {
  for (let i = 0; i < 12; i++) {
    m = compose(m, m)
    const size = m.reduce((a, x) => Math.max(a, Math.abs(x)), 0)
    m = m.map(x => x / size)
  }
  const size = Math.hypot(m[12], m[13], m[14])
  return [m[12] / size, m[13] / size, m[14] / size]
}

// Points spread around the limit set.
function limitPoints(faces: Face[], outside: ReturnType<typeof measure>): Vector[] {
  const points: Vector[] = faces.filter(f => !turns(f.element)).map(f => attractor(f.pairing))
  const several = () => points.some(p => between(p, points[0]) > SAME)
  for (let i = 0; i < Math.min(faces.length ** 2, MOST_PRODUCTS) && !several(); i++) {
    const [f, g] = [faces[i % faces.length], faces[Math.floor(i / faces.length)]]
    if (!turns(mmul(f.element, g.element))) points.push(attractor(compose(f.pairing, g.pairing)))
  }
  if (!several()) return points.slice(0, 1)
  const found = new Set<number>()
  const spread: Vector[] = []
  const add = (p: Vector) => {
    const spacing = outside(p, NEAR) ? FAR_SPACING : SPACING
    const [a, b, c] = p.map(x => Math.round(x / spacing) + 500)
    const key = (a * 1000 + b) * 1000 + c + (spacing === SPACING ? 0 : 1e9)
    if (found.has(key)) return
    found.add(key)
    spread.push(p)
  }
  points.forEach(add)
  for (let i = 0; i < spread.length && spread.length < MOST_POINTS; i++) {
    for (const { pairing } of faces) add(move(pairing, spread[i]))
  }
  return spread
}

// The length at each place on the map, as an angle from the middle of the domain. The places are in rows on
// an octahedron, and the last ones are on its folds.
export function skyRuler(faces: Face[]): Float32Array<ArrayBuffer> {
  const outside = measure(faces)
  const points = limitPoints(faces, outside)
  // With one limit point, taking it to infinity leaves a flat plane, so it is how far that is moved.
  let flat = 1
  if (points.length === 1) {
    const far = points[0].map(x => -x) as Vector
    const moved = faces.filter(f => !turns(f.element)).map(({ pairing }) => between(move(pairing, far), far) * Math.sqrt(apply(pairing, [...far, 1])[3]) / 4)
    if (moved.length > 0) flat = Math.min(...moved)
  }
  const count = points.length
  const limit = Float64Array.from(points.flat())
  const seen = new Float64Array(3 * count)
  // The one furthest from a point, of the limit set as seen below, and the square of how far.
  let most = 0
  const furthest = (x: number, y: number, z: number) => {
    let best = 0
    most = 0
    for (let k = 0; k < 3 * count; k += 3) {
      const a = seen[k] - x
      const b = seen[k + 1] - y
      const c = seen[k + 2] - z
      const square = a * a + b * b + c * c
      if (square > most) {
        best = k
        most = square
      }
    }
    return best
  }
  return Float32Array.from({ length: RULER_SIZE ** 2 }, (_, i) => {
    const [x, y] = [i % RULER_SIZE, Math.floor(i / RULER_SIZE)].map(k => (2 * k) / (RULER_SIZE - 1) - 1)
    const z = 1 - Math.abs(x) - Math.abs(y)
    const [u, v] = z >= 0 ? [x, y] : [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]
    const size = Math.hypot(u, v, z)
    const place: Vector = [u / size, v / size, z / size]
    if (count === 0) return 1
    if (count === 1) return flat * between(place, points[0]) ** 2
    if (outside(place, MARGIN)) return 0
    // The limit set, with this place at infinity.
    for (let k = 0; k < 3 * count; k += 3) {
      const a = limit[k] - place[0]
      const b = limit[k + 1] - place[1]
      const c = limit[k + 2] - place[2]
      const square = Math.max(a * a + b * b + c * c, 1e-12)
      seen[k] = a / square
      seen[k + 1] = b / square
      seen[k + 2] = c / square
    }
    // Going to the furthest one a few times finds two that are about as far apart as any.
    let from = furthest(0, 0, 0)
    let width = 0
    for (let k = 0; k < 3; k++) {
      from = furthest(seen[from], seen[from + 1], seen[from + 2])
      width = Math.max(width, most)
    }
    return 1 / Math.sqrt(width)
  })
}
