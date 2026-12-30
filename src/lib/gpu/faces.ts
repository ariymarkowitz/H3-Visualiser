import type { DomainResult } from '../core/core'
import { lorentz } from '../math/h3-math'
import { mnormalize, type CMat } from '../math/math'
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

// Part of the line through p with unit tangent d, between these distances from p.
export interface Rod {
  p: Point
  d: Point
  low: number
  high: number
}

// Part of an edge of the domain, or of the axis of a rotation.
export interface Line extends Rod {
  axis: boolean
  // The faces that meet there. Both are the same if a face is folded there.
  faces: [Face, Face]
}

export interface Face {
  // The unit normal, pointing out.
  normal: Point
  element: CMat
  pairing: Matrix
  // The word of the element or its inverse, whichever comes first, so that paired faces agree.
  // Long ones are cut short.
  word: string
  // The face this one is glued to, which can be itself. If the domain isn't finished, it may not
  // have been found.
  pair?: Face
  // Whether this is the first of the pair. That depends on the words, not on where the faces are.
  first: boolean
}

export const AXIS_COLOR: RGB = [1, 0.72, 0.1]
// For the parts of a domain that would change if more faces were found.
export const UNFINISHED_COLOR: RGB = [1, 0.05, 0.55]

// Whether an isometry is a rotation.
export function turns(m: CMat): boolean {
  const [re, im] = [m[0].re + m[3].re, m[0].im + m[3].im]
  return Math.abs(im) < 1e-4 && Math.abs(re) < 2 - 1e-4
}

// Unit normals of two planes meeting at right angles in the axis of a half turn. They are what
// it takes to their negatives.
function halfTurn(m: Matrix): Point[] {
  const out: Point[] = []
  for (const v of [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]) {
    let w = plus(v, apply(m, v), -1)
    for (const n of out) w = plus(w, n, -product(w, n))
    const size = product(w, w)
    if (out.length < 2 && size > 1e-3) out.push(times(w, 1 / Math.sqrt(size)))
  }
  return out
}

// Of two words, the shorter, or else the first alphabetically.
const firstWord = (a: string, b: string) => (a.length < b.length || (a.length === b.length && a < b) ? a : b)

// The most letters of a word to look at.
const WORD_LETTERS = 64

// Numbers the short words, counting each and its inverse as the same. The letters 0 to 3 are the
// isometries and their inverses, as in wasm/src/word.rs, so x ^ 1 is the inverse of x.
const WORD_NUMBERS = new Map<string, number>()
for (let length = 1, words = ['']; length <= 5; length++) {
  words = words.flatMap(w => [...'0123'].filter(x => w === '' || +x !== (+w.at(-1)! ^ 1)).map(x => w + x))
  for (const w of words) {
    const inverse = [...w].reverse().map(x => +x ^ 1).join('')
    if (firstWord(w, inverse) === w) WORD_NUMBERS.set(w, WORD_NUMBERS.size)
  }
}

// A color that only depends on the word, so it stays the same as the group changes. The isometries
// themselves are red and blue, like their loops.
export function wordColor(word: string): RGB {
  return hue(wordNumber(word) * 0.61803398875)
}

function wordNumber(word: string): number {
  let n = WORD_NUMBERS.get(word)
  if (n === undefined) {
    n = 7
    for (const x of word) n = (Math.imul(n, 31) + +x + 1) >>> 0
  }
  return n
}

function hue(h: number): RGB {
  const part = (k: number) => 0.55 + 0.35 * Math.cos(2 * Math.PI * (h - k / 3))
  return [part(0), part(1), part(2)]
}

// How far a face can be from where its pair goes, from rounding.
const PAIR_EPS = 1e-4
// The same if the domain isn't finished, but the group doesn't look geometrically infinite. Then it can have
// several copies of a face very close to each other, which count as one, so that they have pairs.
const ROUGH_PAIR_EPS = 1e-3

// The faces of a domain. If it isn't finished, they are those found so far.
export function readFaces(domain: DomainResult): Face[] {
  const elements = new Float64Array(domain.elements)
  const refs = new Uint32Array(domain.steps)
  const letters = new Uint32Array(domain.words)
  const read = (at: number, count: number) =>
    Array.from({ length: Math.min(count, WORD_LETTERS) }, (_, i) => (letters[at + (i >> 4)] >>> (2 * (i & 15))) & 3).join('')
  const found: Face[] = Array.from({ length: domain.faceCount }, (_, i) => {
    const element = mnormalize([0, 2, 4, 6].map(j => ({ re: elements[8 * i + j], im: elements[8 * i + j + 1] })) as CMat)
    const pairing = lorentz(element)
    // The face is halfway between the middle and this point of its orbit, which the element takes to
    // the middle.
    const [x, y, z] = [-pairing[3], -pairing[7], -pairing[11]]
    // This is t - 1. If the point is close to the middle, t itself is rounded too much for that.
    const square = x * x + y * y + z * z
    const rise = square / (Math.sqrt(1 + square) + 1)
    // Where the word and its inverse are, and how many letters of each, 16 bits each.
    const [at, inverseAt, , known] = refs.subarray(16 * i + 12, 16 * i + 16)
    const own = read(at, known & 0xffff)
    const word = firstWord(own, read(inverseAt, known >>> 16))
    return { normal: times([x, y, z, rise], 1 / Math.sqrt(2 * rise)), element, pairing, word, first: own === word }
  })
  const infinite = domain.unfinished > 0 || domain.cuts.byteLength > 0
  const eps = infinite ? PAIR_EPS : ROUGH_PAIR_EPS
  // Rounding error can give the same face twice if the domain isn't finished.
  const near = (a: Point, b: Point, eps: number) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 + (a[3] - b[3]) ** 2 < (eps * a[3]) ** 2 + eps ** 2
  const faces = domain.complete ? found : found.filter((f, i) => !found.slice(0, i).some(g => near(f.normal, g.normal, eps)))
  // If the isometries have relations, paired faces can be found by different words.
  const paired = faces.map(face => {
    // The paired face is where the outside of this one goes.
    const [x, y, z, t] = times(apply(face.pairing, face.normal), -1)
    let [best, least] = [-1, Infinity]
    faces.forEach(({ normal: n }, j) => {
      const off = (n[0] - x) ** 2 + (n[1] - y) ** 2 + (n[2] - z) ** 2 + (n[3] - t) ** 2
      if (off < least) [best, least] = [j, off]
    })
    return domain.complete || least < eps ** 2 * (x * x + y * y + z * z) ? best : -1
  })
  const words = faces.map((face, i) => (paired[i] < 0 ? face.word : firstWord(face.word, faces[paired[i]].word)))
  const own = faces.map((face, i) => face.first && face.word === words[i])
  faces.forEach((face, i) => {
    const j = paired[i]
    if (j < 0 || (!domain.complete && paired[j] !== i)) return
    face.word = words[i]
    face.pair = faces[j]
    face.first = own[i] === own[j] ? i <= j : own[i]
  })
  return faces
}

// Whether two planes with this product touch at infinity, up to rounding error. That can make them look
// like they meet, very far away.
export const touches = (cosine: number) => Math.abs(cosine + 1) < 1e-6

// The edges of the domain, and the axes of rotations through its faces. The ends are given as tanh
// of the distance. Leaves out any shorter than this in the Klein model.
export function domainLines(faces: Face[], shortest = 1e-3): Line[] {
  const out: Line[] = []
  const normals = faces.map(f => f.normal)
  const middles: Point[] = []
  const flat = Float64Array.from(normals.flat())
  // The part in the domain of the line where these planes meet. Most pairs of planes have none, and
  // there are many of them, so this makes no arrays until it finds some.
  const add = (a: Point, b: Point, axis: boolean, sides: [Face, Face]) => {
    const [a0, a1, a2, a3] = a
    const [b0, b1, b2, b3] = b
    const cosine = a0 * b0 + a1 * b1 + a2 * b2 - a3 * b3
    const sine = 1 - cosine * cosine
    if (sine < 1e-9 || touches(cosine)) return
    // The nearest point of the line to the middle of the domain, by removing the normals.
    const s = (b3 - cosine * a3) / sine
    const r = a3 - cosine * s
    let [p0, p1, p2, p3] = [r * a0 + s * b0, r * a1 + s * b1, r * a2 + s * b2, 1 + r * a3 + s * b3]
    const size = 1 / Math.sqrt(p3 * p3 - p0 * p0 - p1 * p1 - p2 * p2)
    p0 *= size
    p1 *= size
    p2 *= size
    p3 *= size
    // At right angles to all three. It has no t part, as that point is the nearest.
    let [d0, d1, d2] = [a1 * b2 - a2 * b1, a2 * b0 - a0 * b2, a0 * b1 - a1 * b0]
    const length = Math.hypot(d0, d1, d2)
    d0 /= length
    d1 /= length
    d2 /= length
    // Other faces can touch the edge, up to rounding error.
    const slack = 1e-5 * p3
    let [low, high] = [-1, 1]
    for (let k = 0; k < flat.length; k += 4) {
      const at = flat[k] * p0 + flat[k + 1] * p1 + flat[k + 2] * p2 - flat[k + 3] * p3 - slack
      const speed = flat[k] * d0 + flat[k + 1] * d1 + flat[k + 2] * d2
      if (Math.abs(speed) < slack) {
        if (at > 0) return
      } else if (speed > 0) high = Math.min(high, -at / speed)
      else low = Math.max(low, -at / speed)
      if (high - low < shortest) return
    }
    const [p, along] = [[p0, p1, p2, p3], [d0, d1, d2, 0]]
    // If more than two faces meet there, it is found more than once.
    const between = plus(p, along, (low + high) / 2)
    const middle = times(between, 1 / (Math.sqrt(-product(between, between)) || 1))
    if (middles.some(m => Math.hypot(m[0] - middle[0], m[1] - middle[1], m[2] - middle[2], m[3] - middle[3]) < 1e-3 * m[3])) {
      if (!axis) return
    }
    middles.push(middle)
    out.push({ p, d: along, low, high, axis, faces: sides })
  }
  faces.forEach((face, i) => {
    const { normal, element, pairing } = face
    const turning = turns(element)
    const image = times(apply(pairing, normal), -1)
    for (let j = i + 1; j < faces.length; j++) {
      const other = normals[j]
      // The faces on each side of an axis are paired.
      add(normal, other, turning && Math.hypot(...image.map((x, k) => x - other[k])) < 1e-3, [face, faces[j]])
    }
    // A half turn swaps the sides of its axis within the face, so it moves the middle of the
    // domain straight across it.
    if (turning && Math.hypot(element[0].re + element[3].re) < 1e-4) {
      const [r, s] = halfTurn(pairing)
      if (r && s) add(r, s, true, [face, face])
    }
  })
  return out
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
  const firsts = faces.filter(f => f.first && f.pair && middles.has(f)).sort((a, b) => wordNumber(a.word) - wordNumber(b.word))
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
    let shape = wordNumber(face.word) % LETTERS.length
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
