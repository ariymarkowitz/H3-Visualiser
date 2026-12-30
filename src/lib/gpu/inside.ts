import type { DomainResult } from '../core/core'
import { lorentz } from '../math/h3-math'
import { cconj, cmul, cnorm, cnormsq, csqrt, csub, det, minv, mmul, mnormalize, type CMat } from '../math/math'
import { apply, AXIS_COLOR, column, compose, domainLines, negated, plus, product, readFaces, times, turns, wordColor, type Face, type Line, type Matrix, type Point, type Rod } from './faces'
import { findCusps, type Cusp } from './cusps'
import { flat, Frames, fromLorentz, isUnfinished, nearestArcs, seenFrom, toPair, type Piece } from './frames'
import { findSigns, MOST_SIGNS, signTexture, type Sign } from './signs'
import insideCode from './inside.wgsl?raw'
import type { RGB } from './renderer'

interface Picture {
  texture: GPUTexture
  bindings: GPUBindGroup
}

interface Colors {
  background: RGB
  foreground: RGB
  generators: RGB[]
}

const TAN_HALF_FOV = 0.8
const UNIFORM_FLOATS = 20 + 12 * MOST_SIGNS
const FRAME_FLOATS = 32
// These three match inside.wgsl.
const EDGE_RADIUS = 0.022
const LOOP_RADIUS = 0.03
const ROUND_DISTANCE = 0.8
// Domains with more faces than this only have round edges up to that distance, as there are too many to
// check otherwise. So do unfinished ones.
const MANY_FACES = 30
const MAX_PIECES = 128
// An unfinished domain has many small faces far away. Only edges between this many of the nearest
// ones are round. The others are only drawn as strips on the faces.
const ROUND_FACES = 40
// The shortest edges to draw as strips, in the Klein model.
const SHORTEST_EDGE = 1e-4
// How close the camera can get to where the domain is unfinished.
const WALL_GAP = 0.08
// How far from the middle it can always go, if it isn't past where the domain would be cut next.
const MIN_REACH = 4
// Along each side of the map of the sphere at infinity. Matches SKY_SIZE in inside.wgsl.
const SKY_SIZE = 96
// The outline around the sky in the color of each face, as an angle from the middle of the domain. It is
// this wide, or this part of the way to the middle of the sky there if that is less.
const SKY_BAND = 0.045
const BAND_SHARE = 0.3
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
// How much to raise the resolution by at once, and after how many frames that weren't slow. If it was
// too slow last time, it waits for longer.
const RAISE = 1.15
const RAISE_AFTER = 12
const RETRY_AFTER = 150
const MIN_SCALE = 0.35
const MAX_STRIPS = 240

const KEYS: Record<string, [number, number, number]> = {
  KeyW: [0, 0, 1], ArrowUp: [0, 0, 1],
  KeyS: [0, 0, -1], ArrowDown: [0, 0, -1],
  KeyD: [1, 0, 0], ArrowRight: [1, 0, 0],
  KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0],
  KeyE: [0, 1, 0], KeyQ: [0, -1, 0],
}

interface ColoredPiece extends Piece {
  color: RGB
}

// cosh of how close a piece gets to the middle, and of how far.
function extent({ p, d, low: from, high: to, radius }: Piece): [number, number] {
  const [low, high] = [Math.atanh(Math.max(from, -1)), Math.atanh(Math.min(to, 1))]
  const distance = (t: number) => Math.acosh(Math.max(p[3] * Math.cosh(t) + d[3] * Math.sinh(t), 1))
  const nearest = Math.max(low, Math.min(high, Math.atanh(-d[3] / p[3])))
  // It can go on forever, but the GPU can't use that.
  const furthest = Math.min(Math.max(distance(Math.max(low, -40)), distance(Math.min(high, 40))), 40)
  return [Math.cosh(Math.max(0, distance(nearest) - radius)), Math.cosh(furthest + radius)]
}

// Matches Piece in inside.wgsl.
function pieceData(piece: ColoredPiece): number[] {
  const { p, d, low, high, radius, color } = piece
  return [...toPair(plus(p, d, 1)), ...toPair(plus(p, d, -1)), ...color, radius, low, high, ...extent(piece)]
}

// What the frame of a face needs to know about a cusp the face leads into, starting with the length.
// Matches skipWalls in inside.wgsl. The points are given so that a dot product is minus the product.
function cuspData(frame: CMat, { turn, point, width, color, copies, unfinished }: Cusp): number[] {
  const seen = (p: Point) => times(negated(seenFrom(frame, p)), -1)
  return [
    6 + 2 * copies.length, unfinished.sides, unfinished.from, 0,
    ...flat(mmul(minv(frame), mmul(turn, frame))), ...seen(point), ...color, width, ...negated(seenFrom(frame, unfinished.plane)),
    ...copies.flatMap(({ middle, past, reach }) => [...seen(middle), past, reach ** 2, -0.5 * product(middle, point), 0]),
  ]
}

// Whether there is enough of a domain to go inside.
function canEnter(domain: DomainResult): boolean {
  return domain.complete || domain.outline.byteLength > 0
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

// The quotient of hyperbolic space by a discrete group, from inside. The camera is always in the
// Dirichlet domain, and goes in through the paired face when it leaves by another.
export class InsideView {
  enabled = false

  #device: GPUDevice
  #canvas: HTMLCanvasElement
  #context: GPUCanvasContext
  #layout: GPUBindGroupLayout
  // For each number of samples, and kind of domain.
  #pipelines = new Map<string, GPURenderPipeline>()
  #describePipeline: (samples: number, unfinished: boolean, many: boolean) => GPURenderPipelineDescriptor
  #showPipeline: GPURenderPipeline
  #sampler: GPUSampler
  // The picture while moving, and the one at full size for when it is still.
  #moving: Picture | undefined
  #still: Picture | undefined
  #uniform: GPUBuffer
  #buffers: GPUBuffer[] = []
  #bindings: GPUBindGroup | undefined
  #sky: GPUBuffer

  #faces: Face[] = []
  #frames: Frames | undefined
  // If the domain is unfinished, the parts of it past these planes are walled off, and so are those
  // further than #reach from the middle towards an unfinished place on the sphere.
  #walls: Point[] = []
  #reach = 0
  #many = false
  #openings: Float32Array = new Float32Array()
  #signs: Sign[] = []
  #signPicture: GPUTexture
  #signSampler: GPUSampler
  #unfinished = 0
  #base: CMat | undefined
  #vertex: Point = [0, 0, 0, 1]
  #loopCount = 0
  #arcLists = 0
  // The columns are unit tangents to the right, up and back, and the camera's place.
  #pose: Matrix = InsideView.#shift([0, 0, 0])
  #drag: object | undefined

  #pointers = new Map<number, { x: number; y: number }>()
  #keys = new Set<string>()
  #velocity = [0, 0, 0]
  #dirty = true
  #lastMotion = 0
  // Since the last movement, the picture is drawn in strips at full size, and then again more smoothly.
  // These are how many of them are done, of how many, and how smoothly.
  #strip = 0
  #strips = 1
  #samples = 1
  #scale = 1
  // Running average of the time to draw a frame while moving.
  #time = TARGET_FRAME
  // The last scale that was too slow, and how many frames there have been since the scale changed.
  #slowScale = Infinity
  #sinceChange = 0
  #abort = new AbortController()

  constructor(device: GPUDevice, canvas: HTMLCanvasElement, context: GPUCanvasContext, format: GPUTextureFormat) {
    this.#device = device
    this.#canvas = canvas
    this.#context = context
    const module = device.createShaderModule({ code: insideCode })
    this.#layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        ...[1, 2, 3, 6, 7, 8, 9, 10].map(binding => ({
          binding, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' as const },
        })),
        { binding: 11, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 12, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ],
    })
    const layout = device.createPipelineLayout({ bindGroupLayouts: [this.#layout] })
    this.#describePipeline = (samples, unfinished, many) => ({
      layout,
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'fragment', targets: [{ format }], constants: { SAMPLES: samples, UNFINISHED: +unfinished, MANY_FACES: +many } },
    })
    // These take a while, so they are made ahead of time. It doesn't matter if one fails here, as then it
    // is made when it is needed.
    for (const samples of [1, STILL_SAMPLES]) {
      for (const [unfinished, many] of [[false, false], [false, true], [true, true]]) {
        device.createRenderPipelineAsync(this.#describePipeline(samples, unfinished, many))
          .then(pipeline => this.#pipelines.set(`${samples} ${unfinished} ${many}`, pipeline), () => {})
      }
    }
    this.#showPipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'show', targets: [{ format }] },
    })
    this.#sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.#signSampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' })
    this.#signPicture = signTexture(device)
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

  // Where the camera is: the columns are unit tangents to the right, up and back, and its place.
  get pose(): Matrix {
    return this.#pose
  }

  set pose(pose: Matrix) {
    this.#pose = pose
    this.#velocity = [0, 0, 0]
    this.#enter()
  }

  // The part of the full resolution it draws at while moving, and the time that takes (ms).
  get speed() {
    return { scale: this.#scale, time: this.#time }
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
    // The middle is never walled off.
    if (!this.#avoidWalls()) this.#pose = [...right, ...cross(back, right), ...back, 0, 0, 0, 1]
  }

  // `gens` are the isometries, in the same order as their colors. If `drag` is the same as last
  // time, the group has only changed a little.
  setDomain(domain: DomainResult | undefined, gens: CMat[], drag: object | undefined, colors: Colors) {
    this.#bindings = undefined
    this.#dirty = true
    if (!domain || !canEnter(domain)) return
    const b = domain.base
    const base = [0, 2, 4, 6].map(i => ({ re: b[i], im: b[i + 1] })) as CMat
    this.#faces = readFaces(domain)
    const cuts = new Float32Array(domain.cuts)
    this.#walls = Array.from({ length: cuts.length / 4 }, (_, i) => {
      const cut = [...cuts.subarray(4 * i, 4 * i + 4)]
      return times(cut, 1 / Math.sqrt(1 - cut[3] ** 2))
    })
    this.#openings = new Float32Array(domain.openings)
    this.#unfinished = domain.unfinished
    // Only a group that looks geometrically infinite has unfinished places.
    const infinite = this.#unfinished > 0 || this.#walls.length > 0
    this.#reach = infinite ? Math.max(MIN_REACH, ...this.#walls.map(w => Math.asinh(w[3]))) : 0
    this.#many = infinite || this.#faces.length > MANY_FACES
    this.#signs = !infinite ? [] : findSigns(this.#faces.map(f => f.normal), this.#walls, this.#openings, this.#unfinished, this.#reach)
    // The domain's middle can move when the group changes, but the camera stays where it was.
    if (this.#base && drag === this.#drag) this.#pose = compose(lorentz(mnormalize(mmul(minv(base), this.#base))), this.#pose)
    this.#base = base
    if (drag === this.#drag) this.#enter()
    if (drag !== this.#drag || !this.#avoidWalls()) this.reset()
    this.#drag = drag

    const loops = this.#loops(gens, colors.generators)
    const lines = domainLines(this.#faces, SHORTEST_EDGE)
    // The edges that go furthest from the middle come first.
    const pieces = [...loops, ...this.#edges(lines, colors.foreground).sort((a, b) => extent(b)[1] - extent(a)[1])]
    this.#loopCount = loops.length
    const cusps = findCusps(this.#faces, [...this.#faces.map(f => f.normal), ...this.#walls], pieces, v => isUnfinished(this.#openings, this.#unfinished, v))
    const sky = this.#skyMap(colors.background, landmarks(gens))
    const frames = new Frames(this.#faces, this.#walls, lines, pieces, face => cusps.get(face)!.map(c => c.point), sky.bands, this.#many ? ROUND_DISTANCE : undefined)
    this.#frames = frames
    // The planes that meet each face.
    const neighbors: number[] = []
    // The camera's frame isn't on a face, and its place is set for each picture.
    const data = Array<number>(FRAME_FLOATS).fill(0)
    for (const { face, meeting, place: frame, others, next } of frames.frames) {
      const { normal, element, word } = face
      const start = neighbors.length / 4
      for (const f of meeting) neighbors.push(...negated(seenFrom(frame, f.normal)))
      const rotation = turns(element) ? 1 - (element[0].re + element[3].re) ** 2 / 4 : 0
      const turn = mmul(minv(frame), mmul(element, frame))
      const end = neighbors.length / 4
      // The other frames of the face, nearest first: where each is, its number, and what takes this
      // frame to it.
      const seen = others.map(({ frame: number, place }) => ({ number, at: column(lorentz(mmul(minv(frame), place)), 3), move: mmul(minv(place), frame) }))
      for (const { number, at, move } of seen.sort((a, b) => a.at[3] - b.at[3])) neighbors.push(...negated(at), ...flat(move), number, 0, 0, 0)
      const cusp = neighbors.length / 4
      neighbors.push(...cusps.get(face)!.flatMap(c => cuspData(frame, c)))
      data.push(...flat(frame), ...negated(seenFrom(frame, normal)), ...wordColor(word), rotation, ...flat(turn), start, end, cusp, neighbors.length / 4, next, 0, 0, 0)
    }
    this.#arcLists = frames.nearby.length
    const arcs = nearestArcs(this.#openings, this.#unfinished, this.#arcLists)
    const nearbyLists = new Uint32Array(this.#arcLists + arcs.length)
    nearbyLists.set(frames.nearby)
    nearbyLists.set(arcs, this.#arcLists)
    for (const buffer of this.#buffers) buffer.destroy()
    this.#buffers = [data, pieces.flatMap(pieceData), this.#openings, neighbors, frames.exits, frames.steps, nearbyLists].map(data => {
      // A binding can't be empty, so there is room for at least one of each.
      const buffer = this.#device.createBuffer({ size: 4 * Math.max(data.length, FRAME_FLOATS), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
      this.#device.queue.writeBuffer(buffer, 0, data instanceof Uint32Array ? data : Float32Array.from(data))
      return buffer
    })
    this.#device.queue.writeBuffer(this.#sky, 0, sky.colors)
    const [frameBuffer, pieceBuffer, openingBuffer, neighborBuffer, exits, steps, nearby] = this.#buffers
    const bound = { 0: this.#uniform, 1: frameBuffer, 2: pieceBuffer, 3: this.#sky, 6: openingBuffer, 7: neighborBuffer, 8: exits, 9: steps, 10: nearby }
    this.#bindings = this.#device.createBindGroup({
      layout: this.#layout,
      entries: [
        ...Object.entries(bound).map(([binding, buffer]) => ({ binding: +binding, resource: { buffer } })),
        { binding: 11, resource: this.#signPicture.createView() },
        { binding: 12, resource: this.#signSampler },
      ],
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
      this.#strip = 0
      this.#samples = scale < 1 ? 1 : STILL_SAMPLES
      return { encoder: this.#draw(colors, scale, 1), ondone: time => this.#adapt(time, scale) }
    }
    if (!this.#bindings || time - this.#lastMotion <= SETTLE_MS) return undefined
    if (this.#strip === this.#strips && this.#samples < STILL_SAMPLES) {
      this.#strip = 0
      this.#samples = STILL_SAMPLES
    }
    if (this.#strip === 0) {
      const whole = (this.#time * this.#samples ** 2) / this.#scale ** 2
      this.#strips = Math.min(MAX_STRIPS, this.#canvas.height, Math.ceil(whole / TARGET_FRAME))
    }
    if (this.#strip >= this.#strips) return undefined
    return { encoder: this.#draw(colors, 1, this.#samples, this.#strip++) }
  }

  // Changes the resolution while moving, from the time taken by a frame. With less to do, the GPU
  // slows down to save power, so frames can take as long at a low resolution as at a higher one. That
  // means the time can't tell how high it could go, and it has to try.
  #adapt(time: number, scale: number) {
    if (scale !== this.#scale) return
    this.#time = 0.7 * this.#time + 0.3 * time
    this.#sinceChange++
    let wanted = scale
    if (this.#time > SLOW_FRAME) {
      this.#slowScale = scale
      wanted = Math.max(MIN_SCALE, scale * Math.sqrt(TARGET_FRAME / this.#time))
      this.#time *= (wanted / scale) ** 2
    } else if (this.#sinceChange >= (scale * RAISE < this.#slowScale ? RAISE_AFTER : RETRY_AFTER)) {
      wanted = Math.min(1, scale * RAISE)
    }
    if (wanted === scale) return
    this.#scale = wanted
    this.#sinceChange = 0
  }

  dispose() {
    this.#abort.abort()
  }

  // The given picture, or a new one if it isn't the size of the canvas.
  #sized(picture: Picture | undefined): Picture {
    const { width, height } = this.#canvas
    if (picture?.texture.width === width && picture.texture.height === height) return picture
    picture?.texture.destroy()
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
    return { texture, bindings }
  }

  #pipeline(samples: number) {
    const unfinished = this.#reach > 0
    const key = `${samples} ${unfinished} ${this.#many}`
    let pipeline = this.#pipelines.get(key)
    if (!pipeline) this.#pipelines.set(key, (pipeline = this.#device.createRenderPipeline(this.#describePipeline(samples, unfinished, this.#many))))
    return pipeline
  }

  // Draws the picture at `scale` times the size of the canvas. If given a strip, draws only that
  // part, over a picture from before at the usual size.
  #draw(colors: Colors, scale: number, samples: number, strip?: number): GPUCommandEncoder {
    const encoder = this.#device.createCommandEncoder()
    const [r, g, b] = colors.background
    const clearValue = { r, g, b, a: 1 }
    const frames = this.#frames
    if (!this.#bindings || !frames) {
      const canvas = { view: this.#context.getCurrentTexture().createView(), clearValue, loadOp: 'clear' as const, storeOp: 'store' as const }
      encoder.beginRenderPass({ colorAttachments: [canvas] }).end()
      return encoder
    }

    const picture = scale < 1 ? (this.#moving = this.#sized(this.#moving)) : (this.#still = this.#sized(this.#still))
    const [width, height] = [this.#canvas.width, this.#canvas.height].map(n => Math.ceil(n * scale))
    const f = new Float32Array(UNIFORM_FLOATS)
    const u = new Uint32Array(f.buffer)
    f.set([...colors.background, (2 * TAN_HALF_FOV) / height, ...colors.foreground], 0)
    u[7] = frames.count
    f.set([width, height], 8)
    u[10] = this.#loopCount
    f.set(negated(this.#vertex), 12)
    u[16] = this.#unfinished
    f[17] = this.#reach && Math.cosh(this.#reach)
    u[18] = this.#arcLists
    u[19] = this.#signs.length
    this.#signs.forEach(({ place, toSign, size, curve }, i) => f.set([...toSign, size, Math.cosh(Math.max(Math.acosh(place[3]) - 2 * size, 0)), curve], 20 + 12 * i))
    const pose = fromLorentz(this.#pose)
    const camera = frames.setCamera(pose)
    const [frameBuffer, , , , exits, steps, nearby] = this.#buffers
    this.#device.queue.writeBuffer(frameBuffer, 0, new Float32Array(flat(pose)))
    this.#device.queue.writeBuffer(exits, 0, camera.exits)
    this.#device.queue.writeBuffer(steps, 0, camera.steps)
    this.#device.queue.writeBuffer(nearby, 0, camera.ranges)
    this.#device.queue.writeBuffer(nearby, 4 * camera.start, camera.lists)
    this.#device.queue.writeBuffer(this.#uniform, 0, f)

    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: picture.texture.createView(), clearValue, loadOp: strip === undefined ? 'clear' : 'load', storeOp: 'store' }],
    })
    pass.setViewport(0, 0, width, height, 0, 1)
    if (strip !== undefined) {
      const [top, bottom] = [strip, strip + 1].map(i => Math.round((height * i) / this.#strips))
      pass.setScissorRect(0, top, width, bottom - top)
    }
    pass.setPipeline(this.#pipeline(samples))
    pass.setBindGroup(0, this.#bindings)
    pass.draw(3)
    pass.end()
    // The one from while it was moving stays until there is a whole picture to take its place.
    if (strip !== undefined && samples < STILL_SAMPLES && strip < this.#strips - 1) return encoder

    const canvas = { view: this.#context.getCurrentTexture().createView(), clearValue, loadOp: 'clear' as const, storeOp: 'store' as const }
    const show = encoder.beginRenderPass({ colorAttachments: [canvas] })
    show.setPipeline(this.#showPipeline)
    show.setBindGroup(0, picture.bindings)
    show.draw(3)
    show.end()
    return encoder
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
  #loops(gens: CMat[], colors: RGB[]): ColoredPiece[] {
    const out: ColoredPiece[] = []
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
        out.push({ p, d, low: Math.tanh(low), high: Math.tanh(high), radius: LOOP_RADIUS, loop: true, color: colors[2 * index] ?? [0.5, 0.5, 0.5] })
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
  #edges(lines: Line[], foreground: RGB): ColoredPiece[] {
    const near = new Set(this.#reach ? this.#faces.slice(0, ROUND_FACES) : this.#faces)
    return lines.filter(l => l.high - l.low >= 1e-3 && l.faces.every(f => near.has(f))).map(({ p, d, low, high, axis }) => {
      const color = axis ? AXIS_COLOR : foreground.map(x => 0.6 * x + 0.2)
      const radius = axis ? 1.3 * EDGE_RADIUS : EDGE_RADIUS
      return { p, d, low: low - 0.01, high: high + 0.01, radius, loop: false, color: color as RGB }
    })
  }

  // Colors the parts of the sphere at infinity in the domain, with one color for each surface
  // that they are glued into.
  // The landmarks say which surface has which color, so that depends only on the isometries, and
  // not on what they were before.
  // Also finds how wide to make the outline that each face has around the sky.
  #skyMap(background: RGB, landmarks: { point: Point; color: number }[]): { colors: Uint32Array<ArrayBuffer>; bands: number[] } {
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
    // The circle nearest to a point, and how far away it is.
    const nearestCircle = (v: Point) => {
      let [best, least]: [(typeof circles)[number] | undefined, number] = [undefined, Infinity]
      for (const c of circles) {
        const distance = Math.acos(Math.max(-1, Math.min(1, dot(v, c.axis)))) - Math.acos(c.cosine)
        if (distance < least) [best, least] = [c, distance]
      }
      return { circle: best, distance: least }
    }
    // The arc nearest to a point in the domain. Nothing can be in between.
    const nearest = (v: Point) => {
      const { circle } = nearestCircle(v)
      return circle && arcAt(circle, v)
    }
    // The point of each part that is furthest from its edges, so far.
    const middles = new Map<number, { v: Point; distance: number }>()
    directions.forEach((v, i) => {
      if (parent[i] < 0) return
      const { circle, distance } = nearestCircle(v)
      const arc = circle && arcAt(circle, v)
      if (arc !== undefined) parent[find(i)] = find(arc)
      const most = middles.get(i = find(i))
      if (!most || distance > most.distance) middles.set(i, { v, distance })
    })
    // How wide each part is at its widest, from the middle. They can still have been joined since.
    const widths = new Map<number, number>()
    for (const [part, middle] of middles) {
      let { v, distance } = middle
      // The grid is coarse next to the narrow ones.
      for (let step = 1 / n; step > 1e-3; step /= 2) {
        for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const w = unit(v[0] + step * x, v[1] + step * y, v[2] + step * z)
          const further = nearestCircle(w).distance
          if (further > distance) [v, distance] = [w, further]
        }
      }
      widths.set(find(part), Math.max(widths.get(find(part)) ?? 0, distance))
    }
    const bands = circles.map(({ arcs }) => {
      const width = Math.max(0, ...arcs.map(({ id }) => widths.get(find(id)) ?? 0))
      return Math.min(SKY_BAND, BAND_SHARE * Math.max(width, 1e-3))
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
    const colors = Uint32Array.from(labels, label => {
      const color = SKIES[(colorOf.get(label) ?? 0) % SKIES.length]
      const [r, g, b] = color.map((x, i) => Math.round(255 * (0.85 * x + 0.15 * background[i])))
      return r | (g << 8) | (b << 16)
    })
    return { colors, bands }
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
    const before = this.#pose
    this.#pose = compose(this.#pose, InsideView.#shift(v))
    this.#enter()
    if (!this.#avoidWalls()) this.#pose = before
  }

  // Moves the camera straight out of anything walled off, so that it slides along the walls.
  // Returns false if it is still in one.
  #avoidWalls(): boolean {
    if (!this.#reach) return true
    for (let i = 0; i < 8; i++) {
      const place = column(this.#pose, 3)
      // Moves it by this distance, in the direction with this product with its unit tangents.
      const push = (slope: (tangent: Point) => number, distance: number) => {
        const v = [0, 1, 2].map(k => slope(column(this.#pose, k)))
        this.#pose = compose(this.#pose, InsideView.#shift(times(v, distance / Math.hypot(...v))))
        this.#enter()
      }
      const near = (wall: Point) => Math.asinh(product(wall, place)) + WALL_GAP
      const past = this.#walls.find(w => product(w, place) > 0)
      if (past) {
        push(v => product(past, v), -near(past))
        continue
      }
      // How far it is to a point, less than the gap.
      const short = (p: Point) => WALL_GAP - Math.acosh(Math.max(-product(p, place), 1))
      const closest = this.#walls.flatMap(w => (near(w) > 1e-6 ? this.#nearestOn(w, place) ?? [] : [])).find(p => short(p) > 1e-6)
      const depth = Math.acosh(Math.max(place[3], 1))
      const far = depth + WALL_GAP - this.#reach
      if (closest) push(v => product(closest, v), -short(closest))
      else if (far > 1e-6 && this.#isUnfinished(place) && (depth > this.#reach || !this.#isHidden(place))) push(v => v[3], -far)
      else return true
    }
    return false
  }

  // The nearest point to this one of the part of a wall that is in the domain. The rest of its plane is
  // behind the faces. Returns undefined if that is a corner, which is further away.
  #nearestOn(wall: Point, place: Point): [Point] | undefined {
    const unit = (p: Point) => times(p, 1 / Math.sqrt(-product(p, p)))
    const foot = unit(plus(place, wall, -product(place, wall)))
    const face = furthest(this.#faces, foot)
    if (!face) return [foot]
    // It is where the wall meets that face.
    const cosine = product(wall, face.normal)
    if (1 - cosine * cosine < 1e-9) return undefined
    const across = times(plus(face.normal, wall, -cosine), 1 / Math.sqrt(1 - cosine * cosine))
    const point = unit(plus(foot, across, -product(foot, across)))
    return this.#faces.some(f => product(f.normal, point) > 1e-6) ? undefined : [point]
  }

  // Whether there is a face between this point and the furthest it could go from the middle that way.
  #isHidden(place: Point): boolean {
    const scale = Math.sinh(this.#reach) / Math.hypot(place[0], place[1], place[2])
    return !!furthest(this.#faces, [...times(place.slice(0, 3), scale), Math.cosh(this.#reach)])
  }

  // Whether a point is towards an unfinished opening from the middle. This matches inside.wgsl.
  #isUnfinished(p: Point): boolean {
    const size = Math.hypot(p[0], p[1], p[2])
    const v = times(p.slice(0, 3), 1 / size)
    let [nearest, unfinished] = [4, false]
    for (let i = 0; i < this.#openings.length; i += 12) {
      const [x, y, z, off, a, b, c, extent] = this.#openings.subarray(i, i + 8)
      const height = Math.max(-1, Math.min(1, x * v[0] + y * v[1] + z * v[2]))
      if (height >= off * (p[3] / size) + 1e-6) return false
      const side = [v[0] - height * x, v[1] - height * y, v[2] - height * z]
      if (side[0] * a + side[1] * b + side[2] * c < extent * Math.hypot(...side)) continue
      const away = Math.acos(height) - Math.acos(off)
      if (away < nearest) [nearest, unfinished] = [away, i < 12 * this.#unfinished]
    }
    return unfinished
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
