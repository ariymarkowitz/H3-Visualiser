import { apply, column, compose, plus, product, times, type Face, type Line, type Matrix, type Point } from './faces'

const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

// In a Lorentz matrix, the inverse has the same entries as the transpose, but for some signs.
export function inverse(m: Matrix): Matrix {
  return Array.from({ length: 16 }, (_, i) => ((i % 4 === 3) !== (i >> 2 === 3) ? -1 : 1) * m[4 * (i % 4) + (i >> 2)])
}

// Moves the origin to c, without turning.
function boost(c: Point): Matrix {
  const s = 1 / (1 + c[3])
  return IDENTITY.map((x, i) => {
    const [row, col] = [i % 4, i >> 2]
    if (row === 3 || col === 3) return c[row === 3 ? col : row]
    return x + s * c[row] * c[col]
  })
}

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

const EXIT_FLOATS = 4
const STEP_FLOATS = 20

// The directions from a frame are divided into the cells of a grid on each side of a cube. These
// match inside.wgsl.
const GRID = 3
const CELLS = 6 * GRID * GRID

// The middle of each cell, and the cosine and sine of how far it reaches from there.
const cells = Array.from({ length: CELLS }, (_, i) => {
  const [side, row, col] = [Math.floor(i / GRID ** 2), Math.floor(i / GRID) % GRID, i % GRID]
  const axis = side >> 1
  const at = (x: number, y: number) => {
    const v = [0, 0, 0]
    v[axis] = side & 1 ? -1 : 1
    v[(axis + 1) % 3] = (2 * x) / GRID - 1
    v[(axis + 2) % 3] = (2 * y) / GRID - 1
    return times(v, 1 / Math.hypot(...v))
  }
  const middle = at(col + 0.5, row + 0.5)
  const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => at(col + x, row + y))
  // With room for rounding errors.
  const angle = 0.002 + Math.max(...corners.map(c => Math.acos(c[0] * middle[0] + c[1] * middle[1] + c[2] * middle[2])))
  return { middle, cosine: Math.cos(angle), sine: Math.sin(angle) }
})

// Places to measure positions from, so that they are never large where the GPU works with them, as
// it only has about 7 digits. There is one on each face, and another at the camera.
//
// Gluing two faces takes the frame of one to the frame of the other. So going through a face
// doesn't change a position in its frame at all.
export class Frames {
  // Each takes a frame to the domain. They are in the same order as the faces.
  readonly frames: Matrix[]
  // How many planes there are, which is the length of each row below.
  readonly count: number
  // For each frame, the camera's first, the planes that a ray can leave by. They are in order of how
  // close they get to it, and given so that the dot product with a point there is sinh of the
  // distance outside.
  readonly exits: Float32Array<ArrayBuffer>
  // For each of those, what takes this frame to the frame of that face, and then the number of
  // that frame, or -1 if there is no way through.
  readonly steps: Float32Array<ArrayBuffer>

  // Each plane cuts off a disk of the sphere at infinity, and a ray only meets those planes whose
  // disks it ends in. So for each frame and each cell of its directions, this has where to find the
  // list of the planes whose disks reach the cell: the start and the end. Then come the lists, of
  // places in the frame's row, in order.
  readonly nearby: Uint32Array<ArrayBuffer>

  #planes: Point[]
  #open: boolean[]

  constructor(faces: Face[], walls: Point[], lines: Line[]) {
    this.#planes = [...faces.map(f => f.normal), ...walls]
    this.#open = faces.map(f => f.pair !== undefined)
    this.count = this.#planes.length
    this.exits = new Float32Array(EXIT_FLOATS * this.count * (faces.length + 1))
    this.steps = new Float32Array(STEP_FLOATS * this.count * (faces.length + 1))
    const around = new Map(faces.map(f => [f, [] as Line[]]))
    for (const line of lines) for (const f of new Set(line.faces)) around.get(f)!.push(line)
    const placed = new Map<Face, Matrix>()
    for (const face of faces) {
      if (placed.has(face)) continue
      const frame = boost(pointOn(face, faces, around.get(face)!))
      placed.set(face, frame)
      if (face.pair && face.pair !== face) placed.set(face.pair, compose(face.pairing, frame))
    }
    this.frames = faces.map(f => placed.get(f)!)
    // The camera's lists come first, with room for them to change.
    const header = 2 * CELLS * (faces.length + 1)
    const ranges: number[] = Array(2 * CELLS).fill(0)
    const lists: number[] = []
    const start = header + CELLS * this.count
    this.frames.forEach((frame, i) => {
      for (const list of this.#fill(i + 1, frame)) {
        ranges.push(start + lists.length)
        for (const k of list) lists.push(k)
        ranges.push(start + lists.length)
      }
    })
    this.nearby = new Uint32Array(start + lists.length)
    this.nearby.set(ranges)
    this.nearby.set(lists, start)
  }

  // Sets the camera's frame. Returns its rows, which come first, and its lists with where to put them.
  setCamera(pose: Matrix) {
    const start = 2 * CELLS * (this.frames.length + 1)
    let end = start
    this.#fill(0, pose).forEach((list, i) => {
      this.nearby[2 * i] = end
      this.nearby.set(list, end)
      end += list.length
      this.nearby[2 * i + 1] = end
    })
    const ranges = this.nearby.subarray(0, 2 * CELLS)
    return { start, ranges, lists: this.nearby.subarray(start, end), exits: this.exits.subarray(0, EXIT_FLOATS * this.count), steps: this.steps.subarray(0, STEP_FLOATS * this.count) }
  }

  // Fills in the rows of a frame, and returns its lists.
  #fill(row: number, frame: Matrix): number[][] {
    const { count, exits, steps } = this
    const near = new Float64Array(count)
    const [x, y, z, t] = [0, 1, 2, 3].map(i => column(frame, i))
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
      steps[to + 16] = this.#open[i] ? i + 1 : -1
      if (!this.#open[i]) return
      // The inverse of the face's frame, times this one.
      const f = this.frames[i]
      for (let c = 0; c < 16; c += 4) {
        const [a, b, d, e] = [frame[c], frame[c + 1], frame[c + 2], frame[c + 3]]
        for (let r = 0; r < 4; r++) {
          const dot = f[4 * r] * a + f[4 * r + 1] * b + f[4 * r + 2] * d - f[4 * r + 3] * e
          steps[to + c + r] = r === 3 ? -dot : dot
        }
      }
    })
    return lists
  }
}

// What the frame of a face sees of something in the domain.
export function seenFrom(frame: Matrix, p: Point): Point {
  return apply(inverse(frame), p)
}
