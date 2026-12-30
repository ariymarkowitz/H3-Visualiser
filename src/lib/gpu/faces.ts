import type { DomainResult } from '../core/core'
import { lorentz } from '../math/h3-math'
import type { CMat } from '../math/math'
import type { RGB } from './renderer'

// Hyperboloid points (x, y, z, t), and 4x4 matrices acting on them in column-major order. The
// product of two points is x·x' + y·y' + z·z' - t·t'.
export type Point = number[]
export type Matrix = number[]

export const product = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] - a[3] * b[3]
export const plus = (a: Point, b: Point, s: number) => a.map((x, i) => x + s * b[i])
export const times = (a: Point, s: number) => a.map(x => x * s)
export const column = (m: Matrix, i: number) => m.slice(4 * i, 4 * i + 4)
export const apply = (m: Matrix, p: Point) => [0, 1, 2, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] * p[3])
export const compose = (m: Matrix, n: Matrix) => [0, 1, 2, 3].flatMap(i => apply(m, column(n, i)))
export const negated = (p: Point) => [p[0], p[1], p[2], -p[3]]

export interface Face {
  // The unit normal, pointing out.
  normal: Point
  // What takes the outside of this face into the domain.
  pairing: Matrix
  // These are the same for both of a pair, and only depend on the word of the isometry between them, so
  // they stay the same as the group changes.
  color: RGB
  number: number
  // The face this one is glued to, which can be itself. If the domain isn't finished, it may not
  // have been found.
  pair?: Face
  // Whether this is the first of the pair. That depends on the words, not on where the faces are.
  first: boolean
}

// Of the axes of rotations.
export const AXIS_COLOR: RGB = [1, 0.72, 0.1]
// For the parts of a domain that would change if more faces were found.
export const UNFINISHED_COLOR: RGB = [1, 0.05, 0.55]

// The faces of a domain. If it isn't finished, they are those found so far. See wasm/src/faces.rs.
export function readFaces(domain: DomainResult): Face[] {
  const data = new Float64Array(domain.faces)
  const rows = Array.from({ length: data.length / 18 }, (_, i) => [...data.subarray(18 * i, 18 * i + 18)])
  const faces: Face[] = rows.map(row => ({
    normal: row.slice(0, 4),
    pairing: lorentz([4, 6, 8, 10].map(i => ({ re: row[i], im: row[i + 1] })) as CMat),
    color: row.slice(12, 15) as RGB,
    number: row[15],
    first: row[17] === 1,
  }))
  rows.forEach((row, i) => (faces[i].pair = faces[row[16]]))
  return faces
}

// These look different however they are turned or mirrored, and don't look like each other.
const LETTERS = 'FRGPLQ4kah2t&?eg£€¶ξ'

// Something drawn on a face, to show how it is glued to its pair.
export interface FaceSymbol {
  face: Face
  middle: Point
  right: Point
  up: Point
  // From the middle to each side, as tanh of the distance.
  size: number
  mirrored: boolean
  // Which picture it is, from symbolShapes.
  shape: number
}

// The largest that a letter and an arrow can be. An arrow is larger, as there can be a vertex in
// the middle of it.
const MAX_SYMBOL = 0.42
const MAX_ARROW = 0.6
// How much of the space around its middle a symbol can take up.
const SYMBOL_ROOM = 0.85

// Finds where to put a symbol on each face of a domain, given a point on each in the Klein model.
// If it isn't finished, they stay away from where it would be cut next, given as planes n·x = off.
// Paired faces have the same letter. It is moved from one to the other by the isometry that
// glues them, so it covers the same points. A face can only be glued to itself by a half turn around
// a line in it, which folds it over. Those have an arrow across that line instead.
export function gluingSymbols(faces: Face[], middles: Map<Face, number[]>, cuts: number[][]): FaceSymbol[] {
  const edges = [...faces.map(f => f.normal), ...cuts.map(c => times(c, 1 / Math.sqrt(1 - c[3] ** 2)))]
  const out: FaceSymbol[] = []
  const used = new Set<number>()
  const firsts = faces.filter(f => f.first && f.pair && middles.has(f)).sort((a, b) => a.number - b.number)
  for (const face of firsts) {
    const { normal, pairing } = face
    const onFace = (p: Point) => plus(p, normal, -product(p, normal))
    const point = (p: Point) => times(p, 1 / Math.sqrt(-product(p, p)))
    const unit = (v: Point) => times(v, 1 / Math.sqrt(product(v, v)))
    let middle = point(onFace([...middles.get(face)!, 1]))
    const folded = face.pair === face
    if (folded) middle = point(onFace(plus(middle, apply(pairing, middle), 1)))

    const tangent = (v: Point) => plus(onFace(v), middle, product(onFace(v), middle))
    // The x axis points up, until the ball is turned.
    const directions = [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]].map(tangent)
      // Along the line that it is folded over.
      .map(v => (folded ? plus(v, apply(pairing, v), 1) : v))
    const up = unit(directions.find(v => product(v, v) > 0.1) ?? directions.reduce((a, b) => (product(b, b) > product(a, a) ? b : a)))
    // The one at right angles that puts it the right way round from outside.
    let right = unit([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]].map(tangent).map(v => plus(v, up, -product(v, up)))
      .reduce((a, b) => (product(b, b) > product(a, a) ? b : a)))
    if (determinant([right, up, normal, middle]) < 0) right = times(right, -1)

    let size = folded ? MAX_ARROW : MAX_SYMBOL
    // If the domain is finished, both faces have the same shape.
    for (const [on, at] of [[normal, middle], [face.pair!.normal, apply(pairing, middle)]]) {
      for (const edge of edges) {
        const cosine = product(on, edge)
        if (edge === on || cosine * cosine > 1 - 1e-6) continue
        const away = -product(edge, at) / Math.sqrt(1 - cosine * cosine)
        size = Math.min(size, (SYMBOL_ROOM * away) / Math.sqrt(1 + away * away))
      }
    }
    if (!(size > 1e-3)) continue

    if (folded) {
      out.push({ face, middle, right, up, size, mirrored: false, shape: LETTERS.length })
      continue
    }
    // With too many faces, they have to be used again, but the colors are still different.
    if (used.size === LETTERS.length) used.clear()
    let shape = face.number % LETTERS.length
    while (used.has(shape)) shape = (shape + 1) % LETTERS.length
    used.add(shape)
    out.push({ face, middle, right, up, size, mirrored: false, shape })
    out.push({ face: face.pair!, middle: apply(pairing, middle), right: apply(pairing, right), up: apply(pairing, up), size, mirrored: true, shape })
  }
  return out
}

function determinant(m: number[][]): number {
  if (m.length === 1) return m[0][0]
  return m[0].reduce((sum, x, i) => sum + (i % 2 ? -x : x) * determinant(m.slice(1).map(row => row.filter((_, j) => j !== i))), 0)
}

const SHAPE_SIZE = 256

// White pictures of the letters, then of the arrow, on black. Each has its own smaller copies, so
// they stay smooth from far away.
export function symbolShapes(device: GPUDevice): GPUTexture {
  const levels = Math.log2(SHAPE_SIZE) - 2
  const texture = device.createTexture({
    size: [SHAPE_SIZE, SHAPE_SIZE, LETTERS.length + 1],
    format: 'rgba8unorm',
    mipLevelCount: levels,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  for (let level = 0; level < levels; level++) {
    const size = SHAPE_SIZE >> level
    for (let i = 0; i <= LETTERS.length; i++) {
      const canvas = new OffscreenCanvas(size, size)
      const c = canvas.getContext('2d')!
      c.fillRect(0, 0, size, size)
      // From -1 to 1 each way, with y going down.
      c.setTransform(size / 2, 0, 0, size / 2, size / 2, size / 2)
      c.fillStyle = c.strokeStyle = 'white'
      if (i < LETTERS.length) {
        c.font = 'bold 1.7px sans-serif'
        const box = c.measureText(LETTERS[i])
        c.fillText(LETTERS[i], (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
      } else {
        c.lineWidth = 0.13
        c.setLineDash([0.26, 0.17])
        c.beginPath()
        c.moveTo(0, -0.95)
        c.lineTo(0, 0.95)
        c.stroke()
        c.setLineDash([])
        c.beginPath()
        c.moveTo(-0.6, 0)
        c.lineTo(0.6, 0)
        c.stroke()
        for (const side of [-1, 1]) {
          c.beginPath()
          c.moveTo(0.92 * side, 0)
          c.lineTo(0.5 * side, -0.3)
          c.lineTo(0.5 * side, 0.3)
          c.fill()
        }
      }
      device.queue.copyExternalImageToTexture({ source: canvas }, { texture, mipLevel: level, origin: [0, 0, i] }, [size, size])
    }
  }
  return texture
}
