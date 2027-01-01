import { Camera } from '../core/camera'
import type { DomainResult } from '../core/core'
import type { Core } from '../core/wasm'
import { lorentz } from '../math/h3-math'
import { minv, mmul, mnormalize, unpackMatrix, type CMat } from '../math/math'
import { pinched, scrolled } from './camera'
import { AXIS_COLOR, column, compose, negated, plus, product, readFaces, times, type Face, type Matrix, type Point } from './faces'
import type { Quality } from './quality'
import { MOST_SIGNS, signTexture } from './signs'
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
  // Whether to show the loop of each of the matrices.
  shown: boolean[]
}

const TAN_HALF_FOV = 0.8
const UNIFORM_FLOATS = 20 + 12 * MOST_SIGNS
const FRAME_FLOATS = 32
const PIECE_FLOATS = 16
// Domains with more faces than this are drawn with fewer details far away, to be fast enough. So are
// unfinished ones.
const MANY_FACES = 30
// How close the camera can get to where the domain is unfinished.
const WALL_GAP = 0.08
const SKIES: RGB[] = [[0.45, 0.68, 0.95], [0.98, 0.72, 0.42], [0.5, 0.82, 0.55], [0.8, 0.6, 0.92], [0.95, 0.6, 0.66], [0.85, 0.82, 0.45]]

// How fast to fly, per second, and how quickly that is reached (ms).
const SPEED = 0.9
const EASE_MS = 90
// How long to wait after moving before drawing more smoothly.
const SETTLE_MS = 120
// The time to aim for on the GPU (ms), for a frame. While moving, the picture is drawn at a lower
// resolution if needed. After, it is drawn in strips.
const TARGET_FRAME = 12.5
const SLOW_FRAME = 15
// How much to raise the resolution by at once, and after how many frames that weren't slow. If it was
// too slow last time, it waits for longer.
const RAISE = 1.15
const RAISE_AFTER = 12
const RETRY_AFTER = 150
const MAX_STRIPS = 240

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

// The quotient of hyperbolic space by a discrete group, from inside. The camera is always in the
// Dirichlet domain, and goes in through the paired face when it leaves by another.
export class InsideView {
  enabled = false

  #device: GPUDevice
  #quality: Quality
  #canvas: HTMLCanvasElement
  #context: GPUCanvasContext
  #layout: GPUBindGroupLayout
  // For each number of samples, and kind of domain. They are undefined while they are being made.
  #pipelines = new Map<string, GPURenderPipeline | undefined>()
  #describePipeline: (samples: number, unfinished: boolean, many: boolean) => GPURenderPipelineDescriptor
  #showPipeline: GPURenderPipeline
  #sampler: GPUSampler
  // The picture while moving, and the one at full size for when it is still.
  #moving: Picture | undefined
  #still: Picture | undefined
  // Whether the one for when it is still shows what is there now, and not just in some strips.
  #current = false
  #uniform: GPUBuffer
  #buffers: GPUBuffer[] = []
  #bindings: GPUBindGroup | undefined
  // How many surfaces the sky is made of.
  #surfaces = 0

  #faces: Face[] = []
  #camera: Camera
  // If the domain is unfinished, the parts of it past these planes are walled off, and so are those
  // further than #reach from the middle towards an unfinished place on the sphere.
  #walls: Point[] = []
  #reach = 0
  #many = false
  #openings: Float32Array<ArrayBuffer> = new Float32Array()
  #signs: Float32Array<ArrayBuffer> = new Float32Array()
  #signPicture: GPUTexture
  #signSampler: GPUSampler
  #unfinished = 0
  #base: CMat | undefined
  #vertex: Point = [0, 0, 0, 1]
  #arcLists = 0
  // The columns are unit tangents to the right, up and back, and the camera's place.
  #pose: Matrix = InsideView.#shift([0, 0, 0])
  #drag: object | undefined
  // Where to go once there is a domain.
  #wanted: Matrix | undefined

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

  constructor(device: GPUDevice, canvas: HTMLCanvasElement, context: GPUCanvasContext, format: GPUTextureFormat, core: Core, quality: Quality) {
    this.#quality = quality
    this.#camera = new Camera(core)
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
    this.#showPipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'show', targets: [{ format }] },
    })
    this.#sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.#signSampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' })
    this.#signPicture = signTexture(device)
    this.#uniform = device.createBuffer({ size: 4 * UNIFORM_FLOATS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })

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

  // The same in 7 numbers: the direction and distance from the middle of the domain, and then a unit quaternion
  // for how it is turned after going straight there.
  get view(): number[] {
    const [x, y, z, t] = column(this.#pose, 3)
    const size = Math.hypot(x, y, z)
    const place = [x, y, z].map(v => (size > 0 ? (v * Math.acosh(Math.max(t, 1))) / size : 0))
    const m = compose(InsideView.#shift(times(place, -1)), this.#pose)
    // The largest entry is found first, so that nothing small is divided by.
    const [a, e, i] = [m[0], m[5], m[10]]
    const squares = [1 + a + e + i, 1 + a - e - i, 1 - a + e - i, 1 - a - e + i]
    const k = squares.indexOf(Math.max(...squares))
    const [yz, zx, xy] = [m[6] - m[9], m[8] - m[2], m[1] - m[4]]
    const [YZ, ZX, XY] = [m[6] + m[9], m[8] + m[2], m[1] + m[4]]
    const turn = [[squares[0], yz, zx, xy], [yz, squares[1], XY, ZX], [zx, XY, squares[2], YZ], [xy, ZX, YZ, squares[3]]][k]
    return [...place, ...times(turn, 1 / Math.hypot(...turn))]
  }

  // It goes there when there is next a domain.
  set view(view: number[]) {
    const size = Math.hypot(...view.slice(3))
    const [w, x, y, z] = times(view.slice(3), 1 / size)
    const turn = [
      1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0,
      2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0,
      2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0,
      0, 0, 0, 1,
    ]
    this.#wanted = compose(InsideView.#shift(view.slice(0, 3)), turn)
  }

  // The part of the full resolution it draws at while moving, and the time that takes (ms).
  get speed() {
    return { scale: this.#scale, time: this.#time }
  }

  invalidate() {
    this.#dirty = true
  }

  // The domain has to be set again after this.
  setQuality(quality: Quality) {
    this.#quality = quality
    this.#scale = 1
    this.#time = TARGET_FRAME
    this.#slowScale = Infinity
    this.#sinceChange = 0
  }

  // Back to where it started: near the middle, facing the nearest face.
  reset() {
    const [x, y, z] = this.#faces[0] ? times(this.#faces[0].normal, -1) : [0, 0, 1]
    const back = times([x, y, z, 0], 1 / Math.hypot(x, y, z))
    const cross = (a: Point, b: Point) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 0]
    const side = cross(Math.abs(back[2]) < 0.9 ? [0, 0, 1, 0] : [0, 1, 0, 0], back)
    const right = times(side, 1 / Math.hypot(...side))
    const middle = [...right, ...cross(back, right), ...back, 0, 0, 0, 1]
    this.#pose = compose(middle, InsideView.#shift([0.18, 0.24, 0.8]))
    this.#velocity = [0, 0, 0]
    this.#enter()
    // The middle is never walled off.
    if (!this.#avoidWalls()) this.#pose = middle
  }

  // Nothing is shown unless the domain has what is needed for this. If `drag` is the same as last time, the
  // group has only changed a little.
  setDomain(domain: DomainResult | undefined, drag: object | undefined, colors: Colors) {
    this.#bindings = undefined
    this.#dirty = true
    const inside = domain?.inside
    if (!inside) return
    const base = unpackMatrix(domain.base)
    this.#faces = readFaces(domain)
    const walls = new Float64Array(inside.walls)
    this.#walls = Array.from({ length: walls.length / 4 }, (_, i) => [...walls.subarray(4 * i, 4 * i + 4)])
    this.#openings = new Float32Array(domain.openings)
    this.#unfinished = domain.unfinished
    this.#signs = new Float32Array(inside.signs)
    const [x, y, z, t, reach, arcLists] = new Float64Array(inside.other)
    this.#vertex = [x, y, z, t]
    this.#reach = reach
    this.#arcLists = arcLists
    this.#many = this.#quality.plain || reach > 0 || this.#faces.length > MANY_FACES
    this.#camera.load(inside.scene)
    // The domain's middle can move when the group changes, but the camera stays where it was.
    if (this.#base && drag === this.#drag) this.#pose = compose(lorentz(mnormalize(mmul(minv(base), this.#base))), this.#pose)
    this.#base = base
    if (drag === this.#drag) this.#enter()
    if (drag !== this.#drag || !this.#avoidWalls()) this.reset()
    this.#drag = drag
    if (this.#wanted) {
      this.pose = this.#wanted
      this.#wanted = undefined
      if (!this.#avoidWalls()) this.reset()
    }

    // Each piece has the number of its isometry in place of its color, or -1 if it is the axis of a rotation.
    const pieces = new Float32Array(inside.pieces.slice(0))
    for (let i = 8; i < pieces.length; i += PIECE_FLOATS) {
      // One that ends before it starts is never seen.
      if (pieces[i] >= 0 && !colors.shown[pieces[i]]) pieces[i + 4] = 2
      pieces.set(pieces[i] < 0 ? AXIS_COLOR : colors.generators[2 * pieces[i]] ?? [0.5, 0.5, 0.5], i)
    }
    // The numbers of the surfaces give their colors, after the ruler.
    const skies = SKIES.map(color => {
      const [r, g, b] = color.map((x, i) => Math.round(255 * (0.85 * x + 0.15 * colors.background[i])))
      return r | (g << 8) | (b << 16)
    })
    const surfaces = [...new Uint32Array(inside.sky)]
    this.#surfaces = new Set(surfaces).size
    const skyData = new Uint32Array([...new Uint32Array(inside.ruler), skies[0], ...surfaces.map(surface => skies[surface % skies.length])])
    for (const buffer of this.#buffers) buffer.destroy()
    this.#buffers = [inside.frames, pieces, this.#openings, inside.neighbors, inside.exits, inside.steps, inside.nearby, skyData].map(data => {
      // A binding can't be empty, so there is room for at least one of each.
      const buffer = this.#device.createBuffer({ size: Math.max(data.byteLength, 4 * FRAME_FLOATS), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
      this.#device.queue.writeBuffer(buffer, 0, data)
      return buffer
    })
    const [frameBuffer, pieceBuffer, openingBuffer, neighborBuffer, exits, steps, nearby, sky] = this.#buffers
    const bound = { 0: this.#uniform, 1: frameBuffer, 2: pieceBuffer, 3: sky, 6: openingBuffer, 7: neighborBuffer, 8: exits, 9: steps, 10: nearby }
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
      if (this.#bindings && !this.#pipeline(1)) return undefined
      this.#dirty = false
      this.#lastMotion = time
      const scale = this.#scale
      this.#strip = 0
      this.#samples = scale < 1 ? 1 : this.#quality.samples
      // It may already be as good as it gets.
      if (scale === 1 && this.#samples === 1) this.#strip = this.#strips
      return { encoder: this.#draw(colors, scale, 1), ondone: time => this.#adapt(time, scale) }
    }
    if (!this.#bindings || time - this.#lastMotion <= SETTLE_MS) return undefined
    if (this.#strip === this.#strips && this.#samples < this.#quality.samples) {
      this.#strip = 0
      this.#samples = this.#quality.samples
    }
    if (this.#strip === 0) {
      const whole = (this.#time * this.#samples ** 2) / this.#scale ** 2
      this.#strips = Math.min(MAX_STRIPS, this.#canvas.height, Math.ceil(whole / TARGET_FRAME))
    }
    if (this.#strip >= this.#strips || !this.#pipeline(this.#samples)) return undefined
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
      wanted = Math.max(this.#quality.minScale, scale * Math.sqrt(TARGET_FRAME / this.#time))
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

  // The pipeline for the domain there is now, or undefined if it isn't ready yet. Each takes a while to make,
  // and Safari can't draw anything else in the meantime, so they are only made once they are needed.
  #pipeline(samples: number): GPURenderPipeline | undefined {
    const unfinished = this.#reach > 0
    const key = `${samples} ${unfinished} ${this.#many}`
    if (!this.#pipelines.has(key)) {
      this.#pipelines.set(key, undefined)
      const description = this.#describePipeline(samples, unfinished, this.#many)
      this.#device.createRenderPipelineAsync(description)
        .catch(() => this.#device.createRenderPipeline(description))
        .then(pipeline => this.#pipelines.set(key, pipeline))
    }
    return this.#pipelines.get(key)
  }

  // Draws the picture at `scale` times the size of the canvas. If given a strip, draws only that
  // part, over a picture from before at the usual size.
  #draw(colors: Colors, scale: number, samples: number, strip?: number): GPUCommandEncoder {
    const encoder = this.#device.createCommandEncoder()
    const [r, g, b] = colors.background
    const begin = (texture: GPUTexture, loadOp: GPULoadOp = 'clear') => encoder.beginRenderPass({
      colorAttachments: [{ view: texture.createView(), clearValue: { r, g, b, a: 1 }, loadOp, storeOp: 'store' }],
    })
    if (!this.#bindings) {
      begin(this.#context.getCurrentTexture()).end()
      return encoder
    }

    const picture = scale < 1 ? (this.#moving = this.#sized(this.#moving)) : (this.#still = this.#sized(this.#still))
    const [width, height] = [this.#canvas.width, this.#canvas.height].map(n => Math.ceil(n * scale))
    const f = new Float32Array(UNIFORM_FLOATS)
    const u = new Uint32Array(f.buffer)
    f.set([...colors.background, (2 * TAN_HALF_FOV) / height, ...colors.foreground], 0)
    u[7] = this.#faces.length + this.#walls.length
    f.set([width, height], 8)
    u[10] = this.#surfaces
    f.set(negated(this.#vertex), 12)
    u[16] = this.#unfinished
    f[17] = this.#reach && Math.cosh(this.#reach)
    u[18] = this.#arcLists
    u[19] = this.#signs.length / 12
    f.set(this.#signs, 20)
    const camera = this.#camera.move(this.#pose)
    const [frameBuffer, , , , exits, steps, nearby] = this.#buffers
    const { queue } = this.#device
    queue.writeBuffer(frameBuffer, 0, camera.frame)
    queue.writeBuffer(exits, 0, camera.exits)
    queue.writeBuffer(steps, 0, camera.steps)
    queue.writeBuffer(nearby, 0, camera.ranges)
    queue.writeBuffer(nearby, 4 * camera.start, camera.lists)
    queue.writeBuffer(this.#uniform, 0, f)

    const pass = begin(picture.texture, strip === undefined ? 'clear' : 'load')
    pass.setViewport(0, 0, width, height, 0, 1)
    if (strip !== undefined) {
      const [top, bottom] = [strip, strip + 1].map(i => Math.round((height * i) / this.#strips))
      pass.setScissorRect(0, top, width, bottom - top)
    }
    pass.setPipeline(this.#pipeline(samples)!)
    pass.setBindGroup(0, this.#bindings)
    pass.draw(3)
    pass.end()
    // The one from while it was moving stays until there is a whole picture to take its place.
    if (strip === undefined) this.#current = scale === 1
    else if (strip === this.#strips - 1) this.#current = true
    if (strip !== undefined && !this.#current) return encoder

    const show = begin(this.#context.getCurrentTexture())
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
      this.#travel([0, 0, Math.log(pinched(last, now, other))])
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
    this.#travel([0, 0, scrolled(e)])
  }
}
