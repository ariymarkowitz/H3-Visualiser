import type { DomainResult } from '../core/core'
import { lorentz } from '../math/h3-math'
import { cconj, cmul, cnorm, cnormsq, csqrt, csub, det, minv, mmul, mnormalize, type CMat } from '../math/math'
import insideCode from './inside.wgsl?raw'
import type { RGB } from './renderer'

// Hyperboloid points (x, y, z, t), and 4x4 matrices acting on them in column-major order. The
// product of two points is x·x' + y·y' + z·z' - t·t'.
type Point = number[]
type Matrix = number[]

const product = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] - a[3] * b[3]
const plus = (a: Point, b: Point, s: number) => a.map((x, i) => x + s * b[i])
const times = (a: Point, s: number) => a.map(x => x * s)
const column = (m: Matrix, i: number) => m.slice(4 * i, 4 * i + 4)
const apply = (m: Matrix, p: Point) => [0, 1, 2, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] * p[3])
const compose = (m: Matrix, n: Matrix) => [0, 1, 2, 3].flatMap(i => apply(m, column(n, i)))
const negated = (p: Point) => [p[0], p[1], p[2], -p[3]]

// Part of the line through p with unit tangent d, between these distances from p.
interface Rod {
  p: Point
  d: Point
  low: number
  high: number
}

interface Face {
  // The unit normal, pointing out.
  normal: Point
  element: CMat
  pairing: Matrix
  // The word of the element or its inverse, whichever comes first, so that paired faces agree.
  // Long ones are cut short.
  word: string
}

interface Colors {
  background: RGB
  foreground: RGB
  generators: RGB[]
}

const TAN_HALF_FOV = 0.8
const UNIFORM_FLOATS = 36
const FACE_FLOATS = 24
const PIECE_FLOATS = 16
// These two match inside.wgsl.
const EDGE_RADIUS = 0.022
const AXIS_COLOR: RGB = [1, 0.72, 0.1]
const LOOP_RADIUS = 0.03
const MAX_PIECES = 128
// Along each side of the map of the sphere at infinity. Matches SKY_SIZE in inside.wgsl.
const SKY_SIZE = 96
const SKIES: RGB[] = [[0.45, 0.68, 0.95], [0.98, 0.72, 0.42], [0.5, 0.82, 0.55], [0.8, 0.6, 0.92], [0.95, 0.6, 0.66], [0.85, 0.82, 0.45]]

// How fast to fly, per second, and how quickly that is reached (ms).
const SPEED = 0.9
const EASE_MS = 90
// How long to wait after moving before drawing more smoothly.
const SETTLE_MS = 120
const STILL_SAMPLES = 3
// The time to aim for on the GPU (ms), for a frame. While moving, the picture is drawn at a lower
// resolution if needed. After, it is drawn in strips.
const TARGET_FRAME = 12.5
const SLOW_FRAME = 15
const FAST_FRAME = 9
const MIN_SCALE = 0.35
const MAX_STRIPS = 40

const KEYS: Record<string, [number, number, number]> = {
  KeyW: [0, 0, 1], ArrowUp: [0, 0, 1],
  KeyS: [0, 0, -1], ArrowDown: [0, 0, -1],
  KeyD: [1, 0, 0], ArrowRight: [1, 0, 0],
  KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0],
  KeyE: [0, 1, 0], KeyQ: [0, -1, 0],
}

// The face a point is furthest outside of, if any.
function furthest(faces: Face[], p: Point): Face | undefined {
  let [worst, most]: [Face | undefined, number] = [undefined, 1e-9]
  for (const face of faces) {
    const out = product(face.normal, p)
    if (out > most) [worst, most] = [face, out]
  }
  return worst
}

// Whether an isometry is a rotation.
function turns(m: CMat): boolean {
  const [re, im] = [m[0].re + m[3].re, m[0].im + m[3].im]
  return Math.abs(im) < 1e-4 && Math.abs(re) < 2 - 1e-4
}

// Points at infinity that depend only on the isometries, and move with them, to tell the surfaces
// apart by. Each has the color to give the surface it is in.
//
// ab - ba is a half turn taking a and b to their inverses. If the group is that of a punctured torus
// with a surface on each side of the limit set, it fixes one point in each. The same goes for its
// products with a and b, but where there is a cusp, some of these are in the limit set. If a and b
// don't cross, as for a sphere with three holes, a point of each side is fixed by the sum or
// difference of them, leaving out their traces.
function landmarks(gens: CMat[]): { point: Point; color: number }[] {
  if (gens.length < 2) return []
  const [a, b] = gens.map(mnormalize)
  const add = (m: CMat, n: CMat, sign: number) => m.map((z, i) => ({ re: z.re + sign * n[i].re, im: z.im + sign * n[i].im })) as CMat
  const traceless = (m: CMat): CMat => {
    const half = { re: (m[0].re + m[3].re) / 2, im: (m[0].im + m[3].im) / 2 }
    return [csub(m[0], half), m[1], m[2], csub(m[3], half)]
  }
  const turn = add(mmul(a, b), mmul(b, a), -1)
  const [a0, b0] = [traceless(a), traceless(b)]
  return [turn, mmul(turn, a), mmul(turn, b), add(a0, b0, -1), add(a0, b0, 1)].flatMap(m => {
    const root = csqrt(det(m))
    if (cnorm(root) < 1e-6) return []
    // The fixed points are the eigenvectors for i√det and -i√det, in that order.
    return [1, -1].map((sign, color) => {
      const s = { re: -sign * root.im, im: sign * root.re }
      const [v, w] = [[m[1], csub(s, m[0])], [csub(s, m[3]), m[2]]].sort((v, w) => cnormsq(w[0]) + cnormsq(w[1]) - cnormsq(v[0]) - cnormsq(v[1]))[0]
      const q = cmul(v, cconj(w))
      return { point: [q.re, -q.im, (cnormsq(v) - cnormsq(w)) / 2, (cnormsq(v) + cnormsq(w)) / 2], color }
    })
  })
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
function wordColor(word: string): RGB {
  let n = WORD_NUMBERS.get(word)
  if (n === undefined) {
    n = 7
    for (const x of word) n = (Math.imul(n, 31) + +x + 1) >>> 0
  }
  return hue(n * 0.61803398875)
}

function hue(h: number): RGB {
  const part = (k: number) => 0.55 + 0.35 * Math.cos(2 * Math.PI * (h - k / 3))
  return [part(0), part(1), part(2)]
}

// The quotient of hyperbolic space by a discrete group, from inside. The camera is always in the
// Dirichlet domain, and goes in through the paired face when it leaves by another.
export class InsideView {
  enabled = false

  #device: GPUDevice
  #canvas: HTMLCanvasElement
  #context: GPUCanvasContext
  #pipeline: GPURenderPipeline
  #showPipeline: GPURenderPipeline
  #sampler: GPUSampler
  #picture: { texture: GPUTexture; bindings: GPUBindGroup } | undefined
  #uniform: GPUBuffer
  #buffers: GPUBuffer[] = []
  #bindings: GPUBindGroup | undefined
  #sky: GPUBuffer

  #faces: Face[] = []
  #base: CMat | undefined
  #vertex: Point = [0, 0, 0, 1]
  #loopCount = 0
  #pieceCount = 0
  // The columns are unit tangents to the right, up and back, and the camera's place.
  #pose: Matrix = InsideView.#shift([0, 0, 0])
  #drag: object | undefined

  #pointers = new Map<number, { x: number; y: number }>()
  #keys = new Set<string>()
  #velocity = [0, 0, 0]
  #dirty = true
  #lastMotion = 0
  // Strips drawn smoothly since the last movement, of how many. It is -1 if the picture isn't at
  // the usual size yet.
  #strip = 0
  #strips = 1
  #scale = 1
  // Running average of the time to draw a frame while moving.
  #time = TARGET_FRAME
  #abort = new AbortController()

  constructor(device: GPUDevice, canvas: HTMLCanvasElement, context: GPUCanvasContext, format: GPUTextureFormat) {
    this.#device = device
    this.#canvas = canvas
    this.#context = context
    const module = device.createShaderModule({ code: insideCode })
    this.#pipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
    })
    this.#showPipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'show', targets: [{ format }] },
    })
    this.#sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.#uniform = device.createBuffer({ size: 4 * UNIFORM_FLOATS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.#sky = device.createBuffer({ size: 4 * SKY_SIZE ** 2, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })

    const options = { signal: this.#abort.signal }
    canvas.addEventListener('pointerdown', this.#down, options)
    canvas.addEventListener('pointermove', this.#move, options)
    canvas.addEventListener('pointerup', this.#release, options)
    canvas.addEventListener('pointercancel', this.#release, options)
    canvas.addEventListener('wheel', this.#wheel, { ...options, passive: false })
    window.addEventListener('keydown', this.#keydown, options)
    window.addEventListener('keyup', e => this.#keys.delete(e.code), options)
    window.addEventListener('blur', () => this.#keys.clear(), options)
  }

  invalidate() {
    this.#dirty = true
  }

  // Back to where it started: near the middle, facing the nearest face.
  reset() {
    const [x, y, z] = this.#faces[0] ? times(this.#faces[0].normal, -1) : [0, 0, 1]
    const back = times([x, y, z, 0], 1 / Math.hypot(x, y, z))
    const cross = (a: Point, b: Point) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 0]
    const side = cross(Math.abs(back[2]) < 0.9 ? [0, 0, 1, 0] : [0, 1, 0, 0], back)
    const right = times(side, 1 / Math.hypot(...side))
    this.#pose = compose([...right, ...cross(back, right), ...back, 0, 0, 0, 1], InsideView.#shift([0.18, 0.24, 0.8]))
    this.#velocity = [0, 0, 0]
    this.#enter()
  }

  // `gens` are the isometries, in the same order as their colors. If `drag` is the same as last
  // time, the group has only changed a little.
  setDomain(domain: DomainResult | undefined, gens: CMat[], drag: object | undefined, colors: Colors) {
    this.#bindings = undefined
    this.#dirty = true
    if (!domain?.complete) return
    const b = domain.base
    const base = [0, 2, 4, 6].map(i => ({ re: b[i], im: b[i + 1] })) as CMat
    this.#readFaces(domain)
    // The domain's middle can move when the group changes, but the camera stays where it was.
    if (this.#base && drag === this.#drag) this.#pose = compose(lorentz(mnormalize(mmul(minv(base), this.#base))), this.#pose)
    this.#base = base
    if (drag === this.#drag) this.#enter()
    else this.reset()
    this.#drag = drag

    const loops = this.#loops(gens, colors.generators)
    const pieces = [...loops, ...this.#edges(colors.foreground)]
    this.#loopCount = loops.length / PIECE_FLOATS
    this.#pieceCount = pieces.length / PIECE_FLOATS
    const faces = this.#faces.flatMap(({ normal, element, pairing, word }) => {
      const rotation = turns(element) ? 1 - (element[0].re + element[3].re) ** 2 / 4 : 0
      return [...negated(normal), ...wordColor(word), rotation, ...pairing]
    })
    for (const buffer of this.#buffers) buffer.destroy()
    this.#buffers = [faces, pieces].map(data => {
      const buffer = this.#device.createBuffer({ size: 4 * Math.max(data.length, FACE_FLOATS), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
      this.#device.queue.writeBuffer(buffer, 0, new Float32Array(data))
      return buffer
    })
    this.#device.queue.writeBuffer(this.#sky, 0, this.#skyMap(colors.background, landmarks(gens)))
    this.#bindings = this.#device.createBindGroup({
      layout: this.#pipeline.getBindGroupLayout(0),
      entries: [this.#uniform, ...this.#buffers, this.#sky].map((buffer, binding) => ({ binding, resource: { buffer } })),
    })
  }

  // Draws a frame if anything has changed. Returns the commands for it, and what to call with the
  // time they took.
  frame(time: number, dt: number, colors: Colors): { encoder: GPUCommandEncoder; ondone?: (time: number) => void } | undefined {
    if (this.#fly(dt)) this.#dirty = true
    if (this.#dirty) {
      this.#dirty = false
      this.#lastMotion = time
      const scale = this.#scale
      this.#strip = scale < 1 ? -1 : 0
      return { encoder: this.#draw(colors, scale, 1), ondone: time => this.#adapt(time, scale) }
    }
    if (!this.#bindings || time - this.#lastMotion <= SETTLE_MS) return undefined
    if (this.#strip < 0) {
      // The strips go over a picture at the usual size.
      this.#strip = 0
      return { encoder: this.#draw(colors, 1, 1) }
    }
    if (this.#strip === 0) {
      const whole = (this.#time * STILL_SAMPLES ** 2) / this.#scale ** 2
      this.#strips = Math.min(MAX_STRIPS, Math.ceil(whole / TARGET_FRAME))
    }
    if (this.#strip >= this.#strips) return undefined
    return { encoder: this.#draw(colors, 1, STILL_SAMPLES, this.#strip++) }
  }

  // Changes the resolution while moving, from the time taken by a frame.
  #adapt(time: number, scale: number) {
    if (scale !== this.#scale) return
    this.#time = 0.7 * this.#time + 0.3 * time
    if (this.#time < SLOW_FRAME && (this.#time > FAST_FRAME || scale === 1)) return
    const wanted = Math.min(1, Math.max(MIN_SCALE, scale * Math.sqrt(TARGET_FRAME / this.#time)))
    this.#time *= (wanted / scale) ** 2
    this.#scale = wanted
  }

  dispose() {
    this.#abort.abort()
  }

  #getPicture() {
    const { width, height } = this.#canvas
    if (this.#picture?.texture.width === width && this.#picture.texture.height === height) return this.#picture
    this.#picture?.texture.destroy()
    const texture = this.#device.createTexture({
      size: [width, height],
      format: navigator.gpu.getPreferredCanvasFormat(),
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    })
    const bindings = this.#device.createBindGroup({
      layout: this.#showPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.#uniform } },
        { binding: 4, resource: texture.createView() },
        { binding: 5, resource: this.#sampler },
      ],
    })
    return (this.#picture = { texture, bindings })
  }

  // Draws the picture at `scale` times the size of the canvas. If given a strip, draws only that
  // part, over a picture from before at the usual size.
  #draw(colors: Colors, scale: number, samples: number, strip?: number): GPUCommandEncoder {
    const encoder = this.#device.createCommandEncoder()
    const [r, g, b] = colors.background
    const clearValue = { r, g, b, a: 1 }
    const canvas = { view: this.#context.getCurrentTexture().createView(), clearValue, loadOp: 'clear' as const, storeOp: 'store' as const }
    if (!this.#bindings) {
      encoder.beginRenderPass({ colorAttachments: [canvas] }).end()
      return encoder
    }

    const picture = this.#getPicture()
    const [width, height] = [this.#canvas.width, this.#canvas.height].map(n => Math.ceil(n * scale))
    const f = new Float32Array(UNIFORM_FLOATS)
    const u = new Uint32Array(f.buffer)
    f.set([...column(this.#pose, 0), ...column(this.#pose, 1), ...times(column(this.#pose, 2), -1), ...column(this.#pose, 3)], 0)
    f.set([...colors.background, (2 * TAN_HALF_FOV) / height, ...colors.foreground], 16)
    u[23] = this.#faces.length
    f.set([width, height], 24)
    u[26] = this.#loopCount
    u[32] = this.#pieceCount
    u[27] = samples
    f.set(negated(this.#vertex), 28)
    this.#device.queue.writeBuffer(this.#uniform, 0, f)

    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: picture.texture.createView(), clearValue, loadOp: strip === undefined ? 'clear' : 'load', storeOp: 'store' }],
    })
    pass.setViewport(0, 0, width, height, 0, 1)
    if (strip !== undefined) {
      const [top, bottom] = [strip, strip + 1].map(i => Math.round((height * i) / this.#strips))
      pass.setScissorRect(0, top, width, bottom - top)
    }
    pass.setPipeline(this.#pipeline)
    pass.setBindGroup(0, this.#bindings)
    pass.draw(3)
    pass.end()

    const show = encoder.beginRenderPass({ colorAttachments: [canvas] })
    show.setPipeline(this.#showPipeline)
    show.setBindGroup(0, picture.bindings)
    show.draw(3)
    show.end()
    return encoder
  }

  #readFaces(domain: DomainResult) {
    const steps = new Float32Array(domain.steps)
    const refs = new Uint32Array(domain.steps)
    const letters = new Uint32Array(domain.words)
    const read = (at: number, count: number) =>
      Array.from({ length: Math.min(count, WORD_LETTERS) }, (_, i) => (letters[at + (i >> 4)] >>> (2 * (i & 15))) & 3).join('')
    this.#faces = Array.from({ length: domain.faceCount }, (_, i) => {
      const s = steps.subarray(16 * i, 16 * i + 16)
      // The face is halfway between the middle and this point of its orbit.
      const [x, y, z] = [-s[1], -s[2], -s[3]]
      // This is t - 1. If the point is close to the middle, t itself is rounded too much for that.
      const square = x * x + y * y + z * z
      const rise = square / (Math.sqrt(1 + square) + 1)
      // Where the word and its inverse are, and how many letters of each, 16 bits each.
      const [at, inverseAt, , known] = refs.subarray(16 * i + 12, 16 * i + 16)
      const word = firstWord(read(at, known & 0xffff), read(inverseAt, known >>> 16))
      const element = mnormalize([4, 6, 8, 10].map(j => ({ re: s[j], im: s[j + 1] })) as CMat)
      return { normal: times([x, y, z, rise], 1 / Math.sqrt(2 * rise)), element, pairing: lorentz(element), word }
    })
    // If the isometries have relations, paired faces can be found by different words.
    const paired = this.#faces.map(face => {
      const off = (other: Face) => {
        // The paired face is where the outside of this one goes.
        const image = times(apply(face.pairing, face.normal), -1)
        return Math.hypot(...image.map((x, i) => x - other.normal[i]))
      }
      return this.#faces.reduce((a, b) => (off(b) < off(a) ? b : a))
    })
    const words = this.#faces.map((face, i) => firstWord(face.word, paired[i].word))
    this.#faces.forEach((face, i) => (face.word = words[i]))
  }

  // Moves the camera into the domain. It sees the same thing from there.
  #enter() {
    for (let i = 0; i < 500; i++) {
      const face = furthest(this.#faces, column(this.#pose, 3))
      if (!face) break
      this.#pose = compose(face.pairing, this.#pose)
    }
    // Undo any rounding errors.
    const [right, up, back, place] = [0, 1, 2, 3].map(i => column(this.#pose, i))
    const p = times(place, 1 / Math.sqrt(-product(place, place)))
    const done: Point[] = []
    for (const v of [right, up, back]) {
      let w = plus(v, p, product(v, p))
      for (const d of done) w = plus(w, d, -product(w, d))
      done.push(times(w, 1 / Math.sqrt(product(w, w))))
    }
    this.#pose = [...done.flat(), ...p]
    this.#dirty = true
  }

  // The edges of the tree from its middle, one for each isometry. In the quotient they are loops.
  // Going through a face moves an edge to another copy of it, so this finds all of the copies that
  // are in the domain. That includes those with only their side in it, as they are thick.
  #loops(gens: CMat[], colors: RGB[]): number[] {
    const out: number[] = []
    const base = this.#base!
    let start = apply(lorentz(minv(base)), [0, 0, 0, 1])
    let toDomain: Matrix[] = []
    for (let i = 0; i < 500; i++) {
      const face = furthest(this.#faces, start)
      if (!face) break
      start = apply(face.pairing, start)
      toDomain.push(face.pairing)
    }
    this.#vertex = start
    gens.forEach((g, index) => {
      const m = lorentz(mmul(mmul(minv(base), mnormalize(g)), base))
      let end = apply(m, apply(lorentz(minv(base)), [0, 0, 0, 1]))
      for (const pairing of toDomain) end = apply(pairing, end)
      const cosh = -product(start, end)
      if (!(cosh > 1 + 1e-9)) return
      const length = Math.acosh(cosh)
      const d = times(plus(end, start, -cosh), 1 / Math.sinh(length))
      const first = this.#clip({ p: start, d, low: 0, high: length })
      const copies = first ? [first] : []
      for (let k = 0; k < copies.length; k++) {
        for (const { pairing } of this.#faces) {
          if (copies.length >= MAX_PIECES / gens.length) break
          const { p, d, low, high } = copies[k]
          const copy = this.#clip({ p: apply(pairing, p), d: apply(pairing, d), low, high })
          if (!copy) continue
          // They start from the middle of what is in the domain, so if two are the same then they
          // start from the same point, though they could go opposite ways.
          const near = (a: Point, b: Point, sign = 1) => Math.hypot(...plus(a, b, -sign)) < 1e-3 * copy.p[3]
          if (!copies.some(c => near(c.p, copy.p) && (near(c.d, copy.d) || near(c.d, copy.d, -1)))) copies.push(copy)
        }
      }
      for (const { p, d, low, high } of copies) {
        out.push(...negated(p), ...negated(d), ...(colors[2 * index] ?? [0.5, 0.5, 0.5]), LOOP_RADIUS, Math.tanh(low), Math.tanh(high), 0, 0)
      }
    })
    return out
  }

  // Moves the start of a rod to the middle of the part of it in the domain, so that it is accurate
  // there. Returns undefined if none of it is.
  #clip({ p, d, low, high }: Rod): Rod | undefined {
    const reach = Math.sinh(1.01 * LOOP_RADIUS)
    let [from, to] = [low, high]
    for (const { normal } of this.#faces) {
      // At a distance t along it, this is how far it is past the face: a e^t + b e^-t < reach.
      const [at, speed] = [product(normal, p), product(normal, d)]
      const [a, b] = [(at + speed) / 2, (at - speed) / 2]
      const square = reach * reach - 4 * a * b
      if (square < 0) {
        if (a > 0) return undefined
        continue
      }
      const root = reach + Math.sqrt(square)
      if (a > 0) to = Math.min(to, Math.log(root / (2 * a)))
      if (b > 0) from = Math.max(from, Math.log((2 * b) / root))
    }
    if (from > to) return undefined
    const t = (from + to) / 2
    const [cosh, sinh] = [Math.cosh(t), Math.sinh(t)]
    const moved = plus(times(p, cosh), d, sinh)
    const q = times(moved, 1 / Math.sqrt(-product(moved, moved)))
    const along = plus(times(d, cosh), p, sinh)
    const e = plus(along, q, product(along, q))
    return { p: q, d: times(e, 1 / Math.sqrt(product(e, e))), low: low - t, high: high - t }
  }

  // The edges of the domain, and the axes of rotations through its faces.
  #edges(foreground: RGB): number[] {
    const out: number[] = []
    const normals = this.#faces.map(f => f.normal)
    const middles: Point[] = []
    // The part in the domain of the line where these planes meet.
    const add = (a: Point, b: Point, axis: boolean) => {
      const cosine = product(a, b)
      if (1 - cosine * cosine < 1e-9) return
      // The nearest point of the line to the middle of the domain, by removing the normals.
      const e = times(plus(b, a, -cosine), 1 / Math.sqrt(1 - cosine * cosine))
      const project = (p: Point) => plus(plus(p, a, -product(p, a)), e, -product(p, e))
      let p = project([0, 0, 0, 1])
      p = times(p, 1 / Math.sqrt(-product(p, p)))
      const d = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]
        .map(v => project(v)).map(v => plus(v, p, product(v, p)))
        .reduce((v, w) => (product(w, w) > product(v, v) ? w : v))
      const along = times(d, 1 / Math.sqrt(product(d, d)))
      let [low, high] = [-1, 1]
      for (const n of normals) {
        // Other faces can touch the edge, up to rounding error.
        const slack = 1e-5 * p[3]
        const [at, speed] = [product(n, p) - slack, product(n, along)]
        if (Math.abs(speed) < slack) {
          if (at > 0) return
        } else if (speed > 0) high = Math.min(high, -at / speed)
        else low = Math.max(low, -at / speed)
      }
      if (high - low < 1e-3) return
      // If more than two faces meet there, it is found more than once.
      const middle = plus(p, along, (low + high) / 2)
      const size = Math.sqrt(-product(middle, middle)) || 1
      if (middles.some(m => Math.hypot(...m.map((x, i) => x - middle[i] / size)) < 1e-3 * m[3])) {
        if (!axis) return
      }
      middles.push(times(middle, 1 / size))
      const color = axis ? AXIS_COLOR : foreground.map(x => 0.6 * x + 0.2)
      out.push(...negated(p), ...negated(along), ...color, axis ? 1.3 * EDGE_RADIUS : EDGE_RADIUS, low - 0.01, high + 0.01, 0, 0)
    }
    this.#faces.forEach(({ normal, element, pairing }, i) => {
      for (const other of normals.slice(i + 1)) {
        // The faces on each side of an axis are paired.
        const image = times(apply(pairing, normal), -1)
        add(normal, other, Math.hypot(...image.map((x, k) => x - other[k])) < 1e-3 && turns(element))
      }
      // A half turn swaps the sides of its axis within the face, so it moves the middle of the
      // domain straight across it.
      if (turns(element) && Math.hypot(element[0].re + element[3].re) < 1e-4) {
        const [r, s] = halfTurn(pairing)
        if (r && s) add(r, s, true)
      }
    })
    return out
  }

  // Colors the parts of the sphere at infinity in the domain, with one color for each surface
  // that they are glued into.
  // The landmarks say which surface has which color, so that depends only on the isometries, and
  // not on what they were before.
  #skyMap(background: RGB, landmarks: { point: Point; color: number }[]): Uint32Array<ArrayBuffer> {
    const n = SKY_SIZE
    const planes = this.#faces.map(f => f.normal)
    const free = (v: Point) => planes.every(p => product(p, v) < 0)
    const unit = (x: number, y: number, z: number): Point => {
      const r = Math.hypot(x, y, z)
      return [x / r, y / r, z / r, 1]
    }
    const directions = Array.from({ length: n * n }, (_, i) => {
      const [x, y] = [(2 * ((i % n) + 0.5)) / n - 1, (2 * (Math.floor(i / n) + 0.5)) / n - 1]
      const z = 1 - Math.abs(x) - Math.abs(y)
      return z >= 0 ? unit(x, y, z) : unit((1 - Math.abs(y)) * Math.sign(x), (1 - Math.abs(x)) * Math.sign(y), z)
    })
    const parent = directions.map((v, i) => (free(v) ? i : -1))
    const find = (i: number): number => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]]
      return i
    }
    // Whether the arc between two points stays in the domain. Two faces that meet at a cusp touch
    // there, so it can't go through the cusp either. The planes are only good to about 1e-6, which
    // could leave a gap there.
    const between = (a: Point, b: Point) => {
      const cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
      const side = unit(b[0] - cosine * a[0], b[1] - cosine * a[1], b[2] - cosine * a[2])
      return planes.every(p => {
        const [u, v] = [p[0] * a[0] + p[1] * a[1] + p[2] * a[2], p[0] * side[0] + p[1] * side[1] + p[2] * side[2]]
        // It is u cos θ + v sin θ along the arc.
        const end = p[0] * b[0] + p[1] * b[1] + p[2] * b[2]
        const size = Math.hypot(u, v)
        const inside = v > 0 && u > size * cosine
        return (inside ? size : Math.max(u, end)) - p[3] < -1e-5 * p[3]
      })
    }
    for (let i = 0; i < n * n; i++) {
      // Diagonals too, as the part next to a cusp gets very thin.
      const [column, below] = [i % n, i + n < n * n]
      for (const j of [column < n - 1 ? i + 1 : -1, below ? i + n : -1, below && column < n - 1 ? i + n + 1 : -1, below && column > 0 ? i + n - 1 : -1]) {
        if (j < 0 || parent[i] < 0 || parent[j] < 0 || find(i) === find(j)) continue
        if (between(directions[i], directions[j])) parent[find(i)] = find(j)
      }
    }
    // The edges of the map are folded together.
    for (let k = 0; k < n; k++) {
      for (const [i, j] of [[k, n - 1 - k], [n * (n - 1) + k, n * n - 1 - k], [n * k, n * (n - 1 - k)], [n * k + n - 1, n * (n - 1 - k) + n - 1]]) {
        if (parent[i] >= 0 && parent[j] >= 0 && between(directions[i], directions[j])) parent[find(i)] = find(j)
      }
    }
    // The grid misses narrow passages, so also follow the edges of the parts, which are arcs of the
    // circles where the faces meet the sphere.
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const turn = 2 * Math.PI
    const wrap = (x: number) => x - turn * Math.floor(x / turn)
    const circles = planes.map(p => {
      const size = Math.hypot(p[0], p[1], p[2])
      const axis = unit(p[0], p[1], p[2])
      const e = unit(...(cross(axis, Math.abs(axis[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0]) as [number, number, number]))
      const arcs: { start: number; length: number; id: number }[] = []
      return { axis, e, f: cross(axis, e), cosine: p[3] / size, sine: Math.sqrt(1 - (p[3] / size) ** 2), arcs }
    })
    // Arcs ending where two circles meet, by the circle, the other one, and which of the two places.
    const ends = new Map<string, number>()
    circles.forEach((c, i) => {
      // The angles covered by other faces. Where one only touches, at a cusp, that is a single angle.
      const covered: { from: number; to: number; by: number }[] = []
      let whole = false
      planes.forEach((q, j) => {
        if (i === j) return
        const [x, y] = [dot(q, c.e), dot(q, c.f)]
        const cosine = (q[3] - c.cosine * dot(q, c.axis)) / (c.sine * Math.hypot(x, y))
        const touching = Math.abs(product(planes[i], q) + 1) < 1e-5 * planes[i][3] * q[3]
        if (cosine >= 1 && !touching) return
        if (cosine <= -1) whole = true
        const half = touching ? 0 : Math.acos(Math.max(-1, cosine))
        const from = wrap(Math.atan2(y, x) - half)
        covered.push({ from, to: from + 2 * half, by: j })
      })
      if (whole) return
      const add = (start: number, length: number) => {
        parent.push(parent.length)
        c.arcs.push({ start: wrap(start), length, id: parent.length - 1 })
        return parent.length - 1
      }
      if (covered.length === 0) {
        add(0, turn)
        return
      }
      covered.sort((a, b) => a.from - b.from)
      // Start from the one reaching furthest past the end of the circle.
      let last = covered.reduce((a, b) => (b.to > a.to ? b : a))
      let reach = last.to - turn
      for (const next of covered) {
        // Shorter ones come from rounding, where several faces meet at a cusp.
        if (next.from - reach > 2e-3) {
          const id = add(reach, next.from - reach)
          ends.set(`${i} ${last.by} +`, id)
          ends.set(`${i} ${next.by} -`, id)
        }
        if (next.to > reach) [last, reach] = [next, next.to]
      }
    })
    for (const [key, id] of ends) {
      const [i, j, side] = key.split(' ')
      const other = ends.get(`${j} ${i} ${side === '+' ? '-' : '+'}`)
      if (other !== undefined) parent[find(id)] = find(other)
    }
    const arcAt = (c: (typeof circles)[number], v: number[]) => {
      const angle = Math.atan2(dot(v, c.f), dot(v, c.e))
      return c.arcs.find(a => wrap(angle - a.start) <= a.length)?.id
    }
    // The arc nearest to a point in the domain. Nothing can be in between.
    const nearest = (v: Point) => {
      let [best, least]: [(typeof circles)[number] | undefined, number] = [undefined, Infinity]
      for (const c of circles) {
        const distance = Math.acos(Math.max(-1, Math.min(1, dot(v, c.axis)))) - Math.acos(c.cosine)
        if (distance < least) [best, least] = [c, distance]
      }
      return best && arcAt(best, v)
    }
    directions.forEach((v, i) => {
      const arc = parent[i] < 0 ? undefined : nearest(v)
      if (arc !== undefined) parent[find(i)] = find(arc)
    })
    // Where a part ends at a face, it carries on from the paired face.
    this.#faces.forEach(({ normal, pairing }, i) => {
      const paired = times(apply(pairing, normal), -1)
      const other = circles[planes.reduce((best, p, j) => (Math.hypot(...plus(p, paired, -1)) < Math.hypot(...plus(planes[best], paired, -1)) ? j : best), 0)]
      const c = circles[i]
      for (const { start, length, id } of c.arcs) {
        const angle = start + length / 2
        const v = [0, 1, 2].map(k => c.cosine * c.axis[k] + c.sine * (Math.cos(angle) * c.e[k] + Math.sin(angle) * c.f[k]))
        const arc = arcAt(other, apply(pairing, [...v, 1]))
        if (arc !== undefined) parent[find(id)] = find(arc)
      }
    })

    const toDomain = lorentz(minv(this.#base!))
    // Moves a point at infinity into the domain, if it isn't in the limit set.
    const enter = (v: Point) => {
      for (let i = 0; i < 200; i++) {
        v = unit(v[0], v[1], v[2])
        const face = furthest(this.#faces, v)
        if (!face) break
        v = apply(face.pairing, v)
      }
      return v
    }
    const labels = directions.map((_, i) => (parent[i] < 0 ? -1 : find(i)))
    const counts = new Map<number, number>()
    for (const label of labels) if (label >= 0) counts.set(label, (counts.get(label) ?? 0) + 1)
    const order = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!)
    const colorOf = new Map<number, number>()
    const give = (label: number, color: number) => {
      const taken = new Set(colorOf.values())
      while (taken.has(color)) color = color === 1 && !taken.has(0) ? 0 : color + 1
      colorOf.set(label, color)
    }
    // One on its own is always the first color.
    for (const { point, color } of order.length > 1 ? landmarks : []) {
      if (colorOf.size === order.length) break
      const v = enter(apply(toDomain, point))
      // It could be in the limit set, or on the edge of the domain. So look all around it, and
      // leave it out if that isn't all in the same surface.
      const found = new Set<number | undefined>()
      for (const [x, y, z] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, -1]]) {
        for (const e of [0.015, -0.015]) {
          const arc = nearest(enter(unit(v[0] + e * x, v[1] + e * y, v[2] + e * z)))
          found.add(arc === undefined ? undefined : find(arc))
        }
      }
      found.delete(undefined)
      const [label] = found
      if (found.size === 1 && counts.has(label!) && !colorOf.has(label!)) give(label!, color)
    }
    for (const label of order) if (!colorOf.has(label)) give(label, 0)
    // Spread a little past the edges, where a texel is only partly in the domain.
    for (let pass = 0; pass < 2; pass++) {
      const old = [...labels]
      old.forEach((label, i) => {
        if (label < 0) labels[i] = [i - 1, i + 1, i - n, i + n].map(j => old[j] ?? -1).find(l => l >= 0) ?? -1
      })
    }
    return Uint32Array.from(labels, label => {
      const color = SKIES[(colorOf.get(label) ?? 0) % SKIES.length]
      const [r, g, b] = color.map((x, i) => Math.round(255 * (0.85 * x + 0.15 * background[i])))
      return r | (g << 8) | (b << 16)
    })
  }

  // The isometry moving the camera's starting place by v, in its own directions.
  static #shift(v: number[]): Matrix {
    const distance = Math.hypot(...v)
    if (distance === 0) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    const [s, c] = [Math.sinh(distance), Math.cosh(distance)]
    const w = v.map(x => x / distance)
    const out = [0, 1, 2].flatMap(j => [...[0, 1, 2].map(i => (i === j ? 1 : 0) + (c - 1) * w[i] * w[j]), s * w[j]])
    return [...out, ...w.map(x => x * s), c]
  }

  #travel(v: number[]) {
    this.#pose = compose(this.#pose, InsideView.#shift(v))
    this.#enter()
  }

  // Turns by a drag in CSS pixels, so that what is seen follows the pointer.
  #turn(dx: number, dy: number) {
    const pixel = (2 * TAN_HALF_FOV) / this.#canvas.clientHeight
    const [a, b] = [dx * pixel, dy * pixel]
    const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)]
    const yaw = [ca, 0, -sa, 0, 0, 1, 0, 0, sa, 0, ca, 0, 0, 0, 0, 1]
    const pitch = [1, 0, 0, 0, 0, cb, sb, 0, 0, -sb, cb, 0, 0, 0, 0, 1]
    this.#pose = compose(this.#pose, compose(yaw, pitch))
    this.#enter()
  }

  // Moves by the keys held down. Returns whether it is moving.
  #fly(dt: number): boolean {
    const wanted = [0, 0, 0]
    for (const code of this.#keys) KEYS[code]?.forEach((x, i) => (wanted[i] += x))
    const mix = 1 - Math.exp(-Math.min(dt, 100) / EASE_MS)
    this.#velocity = this.#velocity.map((v, i) => v + (wanted[i] * SPEED - v) * mix)
    if (Math.hypot(...this.#velocity) < 0.003) {
      this.#velocity = [0, 0, 0]
      return false
    }
    const [x, y, z] = times(this.#velocity, Math.min(dt, 100) / 1000)
    this.#travel([x, y, -z])
    return true
  }

  #keydown = (e: KeyboardEvent) => {
    const typing = e.target instanceof HTMLElement && e.target.closest('input, select, textarea')
    if (!this.enabled || typing || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'KeyR') this.reset()
    if (!KEYS[e.code]) return
    e.preventDefault()
    this.#keys.add(e.code)
  }

  #down = (e: PointerEvent) => {
    if (!this.enabled) return
    this.#canvas.focus({ preventScroll: true })
    this.#canvas.setPointerCapture(e.pointerId)
    this.#pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }

  #move = (e: PointerEvent) => {
    const last = this.#pointers.get(e.pointerId)
    if (!last || !this.enabled) return
    const now = { x: e.clientX, y: e.clientY }
    const other = [...this.#pointers].find(([id]) => id !== e.pointerId)?.[1]
    this.#pointers.set(e.pointerId, now)
    if (other) {
      const gap = (p: { x: number; y: number }) => Math.max(Math.hypot(p.x - other.x, p.y - other.y), 1)
      this.#travel([0, 0, -Math.log(gap(now) / gap(last))])
    } else {
      this.#turn(now.x - last.x, now.y - last.y)
    }
  }

  #release = (e: PointerEvent) => {
    this.#pointers.delete(e.pointerId)
  }

  #wheel = (e: WheelEvent) => {
    if (!this.enabled) return
    e.preventDefault()
    const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 * e.deltaY : e.deltaY
    this.#travel([0, 0, Math.min(Math.max(pixels, -120), 120) * (e.ctrlKey ? 0.01 : 0.002)])
  }
}
