import { lorentz } from '../math/h3-math'
import { mmul, type CMat } from '../math/math'
import { apply, column, plus, product, times, type Face, type Line, type Matrix, type Point, type Rod } from './faces'

// In a Lorentz matrix, the inverse has the same entries as the transpose, but for some signs.
export function inverse(m: Matrix): Matrix {
  return Array.from({ length: 16 }, (_, i) => ((i % 4 === 3) !== (i >> 2 === 3) ? -1 : 1) * m[4 * (i % 4) + (i >> 2)])
}

// The isometry moving the origin to c, without turning. It is the square root of the matrix for c.
function boost([x, y, z, t]: Point): CMat {
  const s = 1 / Math.sqrt(2 * (1 + t))
  return [{ re: s * (1 + t + z), im: 0 }, { re: s * x, im: -s * y }, { re: s * x, im: s * y }, { re: s * (1 + t - z), im: 0 }]
}

// The complex matrix with this action, up to sign.
export function fromLorentz(m: Matrix): CMat {
  const move = boost(column(m, 3))
  // What is left is a rotation, which is found as a quaternion, from its largest entry.
  const back = inverse(lorentz(move))
  const [a, b, c] = [0, 1, 2].map(i => apply(back, column(m, i)))
  const squares = [1 + a[0] + b[1] + c[2], 1 + a[0] - b[1] - c[2], 1 - a[0] + b[1] - c[2], 1 - a[0] - b[1] + c[2]]
  const [zy, xz, yx] = [b[2] - c[1], c[0] - a[2], a[1] - b[0]]
  const [xy, yz, zx] = [a[1] + b[0], b[2] + c[1], c[0] + a[2]]
  const rows = [[squares[0], zy, xz, yx], [zy, squares[1], xy, zx], [xz, xy, squares[2], yz], [yx, zx, yz, squares[3]]]
  const row = rows[squares.indexOf(Math.max(...squares))]
  const [w, x, y, z] = times(row, 1 / Math.hypot(...row))
  return mmul(move, [{ re: w, im: -z }, { re: -y, im: -x }, { re: y, im: -x }, { re: w, im: z }])
}

// A point at infinity (x, y, z, t), with x² + y² + z² = t², as a pair of complex numbers. This is the
// other way around from atInfinity in inside.wgsl.
export function toPair([x, y, z, t]: Point): number[] {
  const r = Math.sqrt(t + Math.abs(z))
  return z >= 0 ? [r, 0, x / r, y / r] : [x / r, -y / r, r, 0]
}

export const flat = (m: CMat) => m.flatMap(z => [z.re, z.im])

// A point on a face, close to the middle of the domain. `lines` are the edges of the face.
function pointOn(face: Face, faces: Face[], lines: Line[]): Point {
  const unit = (p: Point) => times(p, 1 / Math.sqrt(-product(p, p)))
  const origin = [0, 0, 0, 1]
  const foot = unit(plus(origin, face.normal, -product(origin, face.normal)))
  if (lines.length === 0 || faces.every(f => f === face || product(f.normal, foot) < 0)) return foot
  // The nearest point of its edges, moved towards the others so that it isn't on the edge.
  const nearest = lines.map(({ p, d, low, high }) => {
    const inset = 0.1 * (high - low)
    const t = Math.min(Math.max(-d[3] / p[3], low + inset), high - inset)
    return unit(plus(p, d, t))
  })
  const closest = nearest.reduce((a, b) => (b[3] < a[3] ? b : a))
  return unit(nearest.reduce((sum, q) => plus(sum, q, 0.5 / (nearest.length * q[3])), times(closest, 1 / closest[3])))
}

// How far apart the frames of a face are, and how far from the middle of the domain they go.
const SPACING = 1.5
const FURTHEST = 6
// How far apart to place points along the edges, to work out what is near a face.
const SAMPLING = 0.4

// Points along a rod, not too far from the middle of the domain.
function pointsAlong({ p, d, low, high }: Rod): Point[] {
  const [from, to] = [Math.max(Math.atanh(Math.max(low, -1)), -9), Math.min(Math.atanh(Math.min(high, 1)), 9)]
  const n = Math.max(1, Math.ceil((to - from) / SAMPLING))
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n
    return plus(times(p, Math.cosh(t)), d, Math.sinh(t))
  })
  return points.filter(q => q[3] < Math.cosh(FURTHEST))
}

// Points going from this one towards a point at infinity, not too far from the middle of the domain.
function pointsTowards(start: Point, end: Point): Point[] {
  const size = -product(start, end)
  const points: Point[] = []
  for (let s = SPACING; ; s += SPACING) {
    const point = plus(times(start, Math.exp(-s)), end, Math.sinh(s) / size)
    if (!(point[3] < Math.cosh(FURTHEST))) return points
    points.push(point)
  }
}

// Enough of these points that all of them are close to one, or to the start.
function spread(start: Point, points: Point[]): Point[] {
  const chosen: Point[] = []
  const nearest = points.map(q => -product(q, start))
  for (;;) {
    const i = nearest.reduce((best, x, i) => (x > nearest[best] ? i : best), 0)
    if (!(nearest[i] > Math.cosh(SPACING))) return chosen
    chosen.push(points[i])
    points.forEach((q, j) => (nearest[j] = Math.min(nearest[j], -product(q, points[i]))))
  }
}

// Which faces meet this one close to each of these places on it. Any point close to an edge has to
// find it from the place nearest to that point.
function meetings(face: Face, places: Point[], lines: Line[]): Face[][] {
  const near = places.map(() => new Set<Face>())
  for (const line of lines) {
    const [a, b] = line.faces
    if (a === b) continue
    const points = pointsAlong(line)
    // Past where the points stop, the nearest place could be any that is close to the last ones.
    const limits = points.map((_, i) => (i === 0 || i === points.length - 1 ? 1 : 0))
    const distances = places.map(place => points.map(q => Math.acosh(Math.max(-product(place, q), 1))))
    const least = points.map((_, i) => Math.min(...distances.map(d => d[i])))
    places.forEach((_, k) => {
      const close = distances[k].some((x, i) => x < SPACING + SAMPLING + 0.3 || x < least[i] + limits[i])
      if (close || points.length === 0) near[k].add(a === face ? b : a)
    })
  }
  return near.map(faces => [...faces])
}

const EXIT_FLOATS = 4
const STEP_FLOATS = 12

// The directions from a frame are divided into the cells of a grid on each side of a cube. These
// match inside.wgsl.
const GRID = 3
const ARC_GRID = 8
const CELLS = 6 * GRID * GRID
// The start and end of a list of planes and of a list of pieces, for each cell.
const HEADER = 4 * CELLS

// A loop or an edge. Its ends are tanh of the distance along it.
export interface Piece extends Rod {
  radius: number
  loop: boolean
}

// How far away a piece is, from the product of its middle with a point and that of its direction. It is
// given as where that is along it, as tanh, and cosh of the distance there.
function nearestOn({ low, high }: Rod, a: number, b: number): [number, number] {
  const at = Math.max(low, Math.min(high, -b / a))
  return [at, Math.max((a + b * at) / Math.sqrt(Math.max(1 - at * at, 1e-30)), 1)]
}

// An entry in a list of pieces: its number, with how far away it is above that. This matches
// inside.wgsl.
const DISTANCE_STEPS = 256
const pieceEntry = (index: number, cosh: number, radius: number) =>
  65536 * Math.min(Math.floor(DISTANCE_STEPS * Math.max(Math.acosh(cosh) - radius, 0)), 65535) + index

// The middle of each cell, and how far it reaches from there, with the cosine and sine of that.
const makeCells = (grid: number) => Array.from({ length: 6 * grid * grid }, (_, i) => {
  const [side, row, col] = [Math.floor(i / grid ** 2), Math.floor(i / grid) % grid, i % grid]
  const axis = side >> 1
  const at = (x: number, y: number) => {
    const v = [0, 0, 0]
    v[axis] = side & 1 ? -1 : 1
    v[(axis + 1) % 3] = (2 * x) / grid - 1
    v[(axis + 2) % 3] = (2 * y) / grid - 1
    return times(v, 1 / Math.hypot(...v))
  }
  const middle = at(col + 0.5, row + 0.5)
  const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => at(col + x, row + y))
  // With room for rounding errors.
  const angle = 0.002 + Math.max(...corners.map(c => Math.acos(c[0] * middle[0] + c[1] * middle[1] + c[2] * middle[2])))
  return { middle, angle, cosine: Math.cos(angle), sine: Math.sin(angle) }
})

const cells = makeCells(GRID)
const arcCells = makeCells(ARC_GRID)

// Whether a direction is towards an unfinished opening, going by which arc is the nearest. This is
// isUnfinished in inside.wgsl for a point in the domain.
export function isUnfinished(openings: Float32Array, unfinished: number, v: number[]): boolean {
  // This is used a lot, so it makes no arrays.
  const [p, q, r] = v
  let nearest = Infinity
  let index = 0
  for (let i = 0; i < openings.length; i += 12) {
    const x = openings[i]
    const y = openings[i + 1]
    const z = openings[i + 2]
    const height = Math.max(-1, Math.min(1, x * p + y * q + z * r))
    const a = p - height * x
    const b = q - height * y
    const c = r - height * z
    if (a * openings[i + 4] + b * openings[i + 5] + c * openings[i + 6] < openings[i + 7] * Math.sqrt(a * a + b * b + c * c)) continue
    const distance = Math.acos(height) - Math.acos(openings[i + 3])
    if (distance < nearest) {
      nearest = distance
      index = i
    }
  }
  return index < 12 * unfinished
}

// For each cell of a finer grid, which of the arcs around the openings could be the nearest one to a
// place on the sphere there, leaving out the unfinished ones, which come first. It has the start and end
// of each list, counting from `start`, and then the lists.
export function nearestArcs(openings: Float32Array, unfinished: number, start: number): Uint32Array<ArrayBuffer> {
  const arcs = Array.from({ length: openings.length / 12 }, (_, i) => {
    const [x, y, z, off, a, b, c, extent] = openings.subarray(12 * i, 12 * i + 8)
    const [radius, sine] = [Math.sqrt(1 - off * off), Math.sqrt(Math.max(1 - extent * extent, 0))]
    const n = [y * c - z * b, z * a - x * c, x * b - y * a]
    const ends = [-1, 1].map(s => [x, y, z].map((p, k) => off * p + radius * (extent * [a, b, c][k] + s * sine * n[k])))
    return { x, y, z, a, b, c, extent, ends, angle: Math.acos(off) }
  })
  const ranges: number[] = []
  const lists: number[] = []
  for (const { middle: v, angle } of arcCells) {
    const from = start + 2 * arcCells.length + lists.length
    let nearest = Math.PI
    // How far it is from each arc.
    const distances = arcs.map(arc => {
      const height = Math.max(-1, Math.min(1, arc.x * v[0] + arc.y * v[1] + arc.z * v[2]))
      const side = [v[0] - height * arc.x, v[1] - height * arc.y, v[2] - height * arc.z]
      let distance = Infinity
      if (side[0] * arc.a + side[1] * arc.b + side[2] * arc.c >= arc.extent * Math.hypot(...side)) distance = Math.abs(Math.acos(height) - arc.angle)
      else if (arc.extent < 1) distance = Math.acos(Math.min(1, Math.max(...arc.ends.map(p => p[0] * v[0] + p[1] * v[1] + p[2] * v[2]))))
      nearest = Math.min(nearest, distance)
      return distance
    })
    // Moving by an angle can't change how far it is to anything by more than that.
    distances.forEach((d, i) => {
      if (i >= unfinished && d <= nearest + 2 * angle + 1e-3) lists.push(i)
    })
    ranges.push(from, start + 2 * arcCells.length + lists.length)
  }
  return Uint32Array.from([...ranges, ...lists])
}

// Places to measure positions from, so that they are never large where the GPU works with them, as
// it only has about 7 digits. There is one on each face, with more if it is long, and another at the
// camera.
//
// Gluing two faces takes the frame of one to the frame of the other. So going through a face
// doesn't change a position in its frame at all.
export class Frames {
  // `place` takes a frame to the domain, and `next` is the number of the matching frame of the paired
  // face, or -1. `meeting` are the faces that meet this one close to there. `others` are the other
  // frames of the same face, with their numbers and where they are.
  readonly frames: { face: Face; place: CMat; next: number; meeting: Face[]; others: { frame: number; place: CMat }[] }[] = []
  // How many planes there are, which is the length of each row below.
  readonly count: number
  // For each frame, the camera's first, the planes that a ray can leave by. They are in order of how
  // close they get to it, and given so that the dot product with a point there is sinh of the
  // distance outside.
  readonly exits: Float32Array<ArrayBuffer>
  // For each of those, the complex matrix taking this frame to the nearest frame of that face, and
  // then the number of that frame, or -1 if there is no way through.
  readonly steps: Float32Array<ArrayBuffer>

  // Each plane cuts off a disk of the sphere at infinity, and a ray only meets those planes whose
  // disks it ends in. So for each frame and each cell of its directions, this has where to find the
  // list of the planes whose disks reach the cell: the start and the end. After those for the cells
  // are the same for the list of pieces that could be seen there. Then come the lists, of places in
  // the frame's row, and of pieces. The loops come first there. If there is a limit to how far edges are
  // seen from, the nearest edges to the frame are first, and otherwise they are in order.
  readonly nearby: Uint32Array<ArrayBuffer>

  #planes: Point[]
  // For each face, the numbers of its frames, where they are and their entries, if it leads anywhere.
  #into: ({ frame: number; at: Point; entries: number[] }[] | undefined)[]
  #pieces: Piece[]
  #sorted: boolean
  // How wide the outline that each face has around the sky is.
  #bands: number[]

  // `ends` are the points at infinity in cusps that each face goes into without any edges.
  // `reach` is how far edges are seen from, if there is a limit.
  constructor(faces: Face[], walls: Point[], lines: Line[], pieces: Piece[], ends: (face: Face) => Point[], bands: number[], reach?: number) {
    this.#bands = bands
    this.#planes = [...faces.map(f => f.normal), ...walls]
    this.#pieces = pieces
    this.#sorted = !!reach
    this.count = this.#planes.length
    const around = new Map(faces.map(f => [f, [] as Line[]]))
    for (const line of lines) for (const f of new Set(line.faces)) around.get(f)!.push(line)
    const placed = new Map<Face, CMat[]>()
    const points = new Map(faces.map(f => [f, around.get(f)!.filter(l => !l.axis).flatMap(pointsAlong)]))
    for (const face of faces) {
      if (placed.has(face)) continue
      const middle = pointOn(face, faces, around.get(face)!)
      const deep = ends(face).flatMap(end => pointsTowards(middle, end))
      const places = [middle, ...deep, ...spread(middle, points.get(face)!)].map(boost)
      placed.set(face, places)
      if (face.pair && face.pair !== face) placed.set(face.pair, places.map(place => mmul(face.element, place)))
    }
    // The camera's is number 0.
    const first = new Map<Face, number>()
    let total = 1
    for (const face of faces) {
      first.set(face, total)
      total += placed.get(face)!.length
    }
    for (const face of faces) {
      const places = placed.get(face)!
      const meeting = meetings(face, places.map(place => column(lorentz(place), 3)), around.get(face)!)
      places.forEach((place, i) => {
        const others = places.map((place, j) => ({ frame: first.get(face)! + j, place })).filter((_, j) => j !== i)
        this.frames.push({ face, meeting: meeting[i], place, others, next: face.pair ? first.get(face.pair)! + i : -1 })
      })
    }
    this.#into = faces.map(f => f.pair && placed.get(f)!.map((place, i) => (
      { frame: first.get(f)! + i, at: column(lorentz(place), 3), entries: flat(place) }
    )))
    this.exits = new Float32Array(EXIT_FLOATS * this.count * total)
    this.steps = new Float32Array(STEP_FLOATS * this.count * total)
    // The camera's lists come first, with room for them to change.
    const header = HEADER * total
    const ranges: number[] = Array(HEADER).fill(0)
    const lists: number[] = []
    const start = header + CELLS * (this.count + pieces.length)
    const add = (list: number[]) => {
      const from = start + lists.length
      for (const k of list) lists.push(k)
      return [from, start + lists.length]
    }
    const samples = pieces.map(p => (p.loop ? [] : pointsAlong(p)))
    const seen = new Map(faces.map(f => {
      const near = pieces.flatMap((p, i) => (p.loop || !reach || this.#isNear(f, points.get(f)!, samples[i], reach) ? [i] : []))
      return [f, near]
    }))
    this.frames.forEach(({ face, place }, i) => {
      for (const list of this.#fill(i + 1, place)) ranges.push(...add(list))
      const t = column(lorentz(place), 3)
      const entries = seen.get(face)!.map(k => {
        const { p, d, radius } = pieces[k]
        return pieceEntry(k, nearestOn(pieces[k], -product(t, p), -product(t, d))[1], radius)
      })
      const range = add(this.#inOrder(entries))
      for (let cell = 0; cell < CELLS; cell++) ranges.push(...range)
    })
    this.nearby = new Uint32Array(start + lists.length)
    this.nearby.set(ranges)
    this.nearby.set(lists, start)
  }

  // Sets the camera's frame. Returns its rows, which come first, and its lists with where to put them.
  setCamera(pose: CMat) {
    const start = HEADER * (this.frames.length + 1)
    let end = start
    const lists = [...this.#fill(0, pose), ...this.#look(pose)]
    lists.forEach((list, i) => {
      this.nearby[2 * i] = end
      this.nearby.set(list, end)
      end += list.length
      this.nearby[2 * i + 1] = end
    })
    const ranges = this.nearby.subarray(0, HEADER)
    return { start, ranges, lists: this.nearby.subarray(start, end), exits: this.exits.subarray(0, EXIT_FLOATS * this.count), steps: this.steps.subarray(0, STEP_FLOATS * this.count) }
  }

  // Whether a piece could be within `reach` of a face, from points on it and on the edges of the face.
  #isNear(face: Face, edges: Point[], piece: Point[], reach: number): boolean {
    const limit = Math.cosh(reach + SAMPLING)
    for (const p of piece) for (const q of edges) if (-product(p, q) < limit) return true
    // Otherwise, the nearest point of the face can only be the nearest point of its plane.
    return piece.some(p => {
      const out = product(p, face.normal)
      if (Math.abs(out) > Math.sinh(reach + SAMPLING)) return false
      const foot = plus(p, face.normal, -out)
      return this.#planes.every(n => product(n, foot) < 0.5 * foot[3])
    })
  }

  // Puts a list of pieces in the order that the shader goes through them.
  #inOrder(entries: number[]): number[] {
    if (!this.#sorted) return entries
    const isLoop = (entry: number) => this.#pieces[entry % 65536].loop
    return [...entries.filter(isLoop), ...entries.filter(e => !isLoop(e)).sort((a, b) => a - b)]
  }

  // Which pieces can be seen from a place, for each cell of the directions.
  #look(pose: CMat): number[][] {
    const place = lorentz(pose)
    const [x, y, z, t] = [0, 1, 2, 3].map(i => column(place, i))
    const lists: number[][] = cells.map(() => [])
    this.#pieces.forEach((piece, k) => {
      const { p, d, low, high, radius } = piece
      // How far it is, at this distance along it: cosh is a cosh s + b sinh s.
      const [a, b] = [-product(t, p), -product(t, d)]
      const cosh = nearestOn(piece, a, b)[1]
      const entry = pieceEntry(k, cosh, radius)
      const sine = Math.sinh(radius) / Math.sqrt(cosh * cosh - 1)
      // The angle that its thickness adds.
      const extra = sine < 1 ? Math.asin(sine) : Math.PI
      const [u, v] = [low, high].map(s => {
        const q = plus(p, d, s)
        const w = [product(x, q), product(y, q), product(z, q)]
        return times(w, 1 / Math.max(Math.hypot(...w), 1e-30))
      })
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const size = Math.hypot(...n)
      const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
      cells.forEach(({ middle: m, angle }, cell) => {
        // The angle from the middle of the cell to the nearest point of the arc from u to v.
        const height = size > 1e-9 ? dot(m, n) / size : 0
        const [atU, atV, along] = [dot(m, u), dot(m, v), dot(u, v)]
        const between = size > 1e-9 && atU > along * atV && atV > along * atU
        const away = between ? Math.asin(Math.min(Math.abs(height), 1)) : Math.acos(Math.min(Math.max(atU, atV), 1))
        if (away <= angle + extra) lists[cell].push(entry)
      })
    })
    return lists.map(list => this.#inOrder(list))
  }

  // Fills in the rows of a frame, and returns its lists.
  #fill(row: number, frame: CMat): number[][] {
    const { count, exits, steps } = this
    const near = new Float64Array(count)
    const place = lorentz(frame)
    const [x, y, z, t] = [0, 1, 2, 3].map(i => column(place, i))
    const own = flat(frame)
    this.#planes.forEach((n, i) => (near[i] = product(t, n)))
    const order = Array.from(near.keys()).sort((a, b) => near[b] - near[a])
    const lists: number[][] = cells.map(() => [])
    order.forEach((i, k) => {
      const n = this.#planes[i]
      const at = EXIT_FLOATS * (row * count + k)
      exits[at] = product(x, n)
      exits[at + 1] = product(y, n)
      exits[at + 2] = product(z, n)
      exits[at + 3] = near[i]
      // The angle the disk reaches is the one with this cosine.
      const size = Math.sqrt(1 + near[i] * near[i])
      const [cosine, sine] = [-near[i] / size, 1 / size]
      const [u, v, w] = [exits[at] / size, exits[at + 1] / size, exits[at + 2] / size]
      cells.forEach(({ middle, cosine: c, sine: s }, cell) => {
        // If the angles add up to more than half a turn, it reaches everywhere.
        const all = cosine < 0 && -cosine >= c
        if (all || middle[0] * u + middle[1] * v + middle[2] * w > cosine * c - sine * s) lists[cell].push(k)
      })
      const to = STEP_FLOATS * (row * count + k)
      const into = this.#into[i]?.reduce((a, b) => (product(b.at, t) > product(a.at, t) ? b : a))
      steps[to + 8] = into ? into.frame : -1
      steps[to + 9] = this.#bands[i] ?? 0
      if (!into) return
      // The inverse of the face's frame, times this one.
      const f = into.entries
      for (let r = 0; r < 2; r++) {
        // The rows are d, -b and -c, a.
        const [p, q, sign] = r === 0 ? [6, 2, 1] : [4, 0, -1]
        for (let c = 0; c < 4; c += 2) {
          const [a, b, d, e] = [own[c], own[c + 1], own[4 + c], own[5 + c]]
          steps[to + 4 * r + c] = sign * (f[p] * a - f[p + 1] * b - f[q] * d + f[q + 1] * e)
          steps[to + 4 * r + c + 1] = sign * (f[p] * b + f[p + 1] * a - f[q] * e - f[q + 1] * d)
        }
      }
    })
    return lists
  }
}

// What the frame of a face sees of something in the domain.
export function seenFrom(frame: CMat, p: Point): Point {
  return apply(inverse(lorentz(frame)), p)
}
