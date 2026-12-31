import { CoreWorker, packMatrices, type DomainRequest, type DomainResult, type MoveRequest, type MoveResult, type TreeRequest, type TreeResult } from '../core/core'
import { lorentz } from '../math/h3-math'
import { cnormsq, mequal, mId, minv, mmul, mnormalize, mpow, packMatrix, unpackMatrix, type CMat, type Vec3 } from '../math/math'
import { OrbitCamera, TAN_HALF_FOV } from './camera'
import { gluingSymbols, readFaces, symbolShapes, times, UNFINISHED_COLOR, type Face } from './faces'
import { loadCore, type Core } from '../core/wasm'
import { Handles } from './handles'
import { InsideView } from './inside'
import { QUALITIES, type Quality, type QualityName } from './quality'
import commonCode from './common.wgsl?raw'
import domainCode from './domain.wgsl?raw'
import coverCode from './cover.wgsl?raw'
import cullCode from './cull.wgsl?raw'
import densityCode from './density.wgsl?raw'
import limitCode from './limit.wgsl?raw'
import sphereCode from './sphere.wgsl?raw'
import treeCode from './tree.wgsl?raw'

export type RGB = [number, number, number]

export type LimitSetColor = 'plain' | 'generator'
// When colored, there are also symbols to show how the faces are glued together.
export type DomainStyle = 'none' | 'plain' | 'colored'
// With partial visibility, the tree shows through the limit set.
export type LimitSetVisibility = 'none' | 'partial' | 'full'

// A drag changes a group in small steps. Each has its own object for `drag`.
type Group = Pick<TreeRequest, 'matrices'> & { drag: object }
// What the search for the tree uses from the domain.
type Known = Pick<TreeRequest, 'discrete' | 'faces'>
const UNKNOWN: Known = { discrete: true, faces: new ArrayBuffer(0) }

export interface Look {
  background: RGB
  foreground: RGB
  axes: RGB[]
  // Colors of g₁, g₁⁻¹, g₂, g₂⁻¹ in the tree and in the limit set.
  generators: RGB[]
  letters: RGB[]
  // Whether to show the edges of each of the matrices. If not, everything past them is hidden too.
  shown: boolean[]
  limitSetColor: LimitSetColor
  limitSetVisibility: LimitSetVisibility
  // The color of the Dirichlet domain, when it is plain.
  domain: RGB
  domainStyle: DomainStyle
}

// The camera around the ball, and the one inside the quotient.
export interface Place {
  ball: { forward: Vec3; up: Vec3; height: number }
  inside: number[]
  insideSpeed: { scale: number; time: number }
}

export interface Status extends Pick<DomainResult, 'proof' | 'imprecise' | 'type' | 'guess'> {
  edges: number
  truncated: boolean
  faces: number
  // Whether the group was shown to be discrete, by finding its Dirichlet domain.
  discrete: boolean
  // Whether there are faces to show, even if only of an approximate domain.
  outlined: boolean
}

// The log of the amount of light in each channel of an sRGB color. No paint is perfectly
// pure, and a channel at 0 would stay there whatever it was mixed with.
const MIN_LIGHT = 0.02
function logLight(color: RGB): RGB {
  return color.map(x => Math.log(Math.max(MIN_LIGHT, x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))) as RGB
}

const SAMPLES = 4
const DEPTH_FORMAT = 'depth24plus'
const LIMIT_FORMAT = 'rgba8unorm'
// Pieces along each edge at each level of detail, and around it. The last ones are for thick
// edges. See cull.wgsl.
const LEVELS = [[1, 1], [2, 1], [3, 1], [5, 1], [9, 1], [24, 1], [1, 3], [2, 3], [4, 3], [10, 3], [3, 6], [8, 6], [24, 6], [24, 12]]
// Corners of each vertex. With this many, one is within half a pixel of round until it is 200 pixels wide.
const NODE_CORNERS = 32
// Pixels along each side of the tiles in cover.wgsl.
const TILES = [8, 32, 128]
// The most that the matrices change by in one step of a drag. The tree isn't moved to fit if they
// change by more, as it would look too different.
const MAX_STEP = 0.5
// If this long passes without a step, the drag has probably stopped.
const STEP_MS = 60

// Aim for the time a frame takes on the GPU (ms) while something is moving. The
// limit set is drawn at a lower resolution if needed to stay near it.
const SLOW_FRAME = 15
const FAST_FRAME = 10
const TARGET_FRAME = 12.5
// The furthest from its place that an edge can be drawn, in pixels. It gets to this while something is
// moving, if needed, as fewer pieces are quicker to draw. This is for a canvas this many pixels high,
// and it is more for a larger one.
const MAX_OFF = 1.5
const MAX_OFF_HEIGHT = 1500
// If a frame would still take much too long (ms), only the first edges are drawn, which are
// about the closest to the middle, but at least the quality's minEdges. It is easy to notice, so it is better to be a bit slow.
const CUT_FRAME = 70
// How long to wait after the last movement before drawing at full resolution. That
// can take several frames' worth of time, so it is done in strips, one per frame,
// and dropped if anything moves.
const SETTLE_MS = 120
// How often to have the browser check for finished work.
const PROMPT_MS = 4
const STRIPS = 12

// If the limit set is too slow to draw at full resolution, it is also stored on a
// cube map, to draw from while the view turns. Its faces are filled in strips. The number
// per frame depends on how long they take, unless the limit set is being worked out for the
// frame as well.
const FACE_STRIPS = 24
const STORE_STRIPS = 6 * FACE_STRIPS
const MAX_STORE_RATE = 12
const MOVING_STORE_RATE = 1
const ANIMATED_STORE_RATE = 2
// The animation magnifies parts of the store. So it is also stored as it is at the end, and
// halfway if needed to keep below this.
const MAX_STRETCH = 1.7

// If the group isn't discrete, its limit set is drawn from a cube map of where random words
// lead. This many batches of walks are followed, one per frame. See density.wgsl.
const DENSITY_BATCHES = 64
// The points counted for each group of walks.
const GROUP_POINTS = 64 * 128

const FRAME_FLOATS = 80
const LIMIT_FLOATS = 32
const DOMAIN_FLOATS = 24
const DENSITY_FLOATS = 24
// Steps from the centre of a face of the domain to its outline.
const DOMAIN_RINGS = 12
const DOMAIN_OPACITY = 0.13
const COLORED_OPACITY = 0.2
const SYMBOL_FLOATS = 20
// 6 for each cell in domain.wgsl.
const SYMBOL_VERTICES = 6 * 8 * 8

// The parts of a domain that are given to the GPU.
const DOMAIN_PARTS = ['steps', 'points', 'words', 'cancellations', 'grid', 'letters', 'outline', 'openings', 'cuts'] as const
type DomainBuffers = Record<typeof DOMAIN_PARTS[number], GPUBuffer>

// Where the limit set is drawn from.
type Source = 'exact' | 'stored' | 'density'

export class Renderer {
  camera: OrbitCamera
  // For changing the group by dragging.
  handles: Handles
  onstatus: ((status: Status) => void) | undefined

  #device: GPUDevice
  #inside: InsideView
  // Whether the domain or colors have changed since it was given them.
  #insideStale = true
  // The drag that the domain is from, as far as is known.
  #domainDrag: object | undefined
  #canvas: HTMLCanvasElement
  #context: GPUCanvasContext
  #density = 1
  #quality: Quality
  // The size of the canvas in device pixels, before the quality is taken into account.
  #size = { width: 0, height: 0, density: 1 }

  #frameUniform: GPUBuffer
  #limitUniform: GPUBuffer
  #storeUniform: GPUBuffer
  #axesUniform: GPUBuffer
  #domainUniform: GPUBuffer
  #densityUniform: GPUBuffer
  #lookUniforms: { back: GPUBuffer; front: GPUBuffer }
  #draws: GPUBuffer
  #sampler: GPUSampler

  #cullLayout: GPUBindGroupLayout
  #cullEdges: GPUComputePipeline
  #cullNodes: GPUComputePipeline
  #coverLayouts: { find: GPUBindGroupLayout; use: GPUBindGroupLayout }
  #coverPipelines: GPUComputePipeline[]
  #edgePipelines: GPURenderPipeline[]
  #nodePipeline: GPURenderPipeline
  #axisPipeline: GPURenderPipeline
  #limitPipelines: Record<Source, GPURenderPipeline>
  #storePipeline: GPURenderPipeline
  #densityPipelines: { walk: GPUComputePipeline; faces: GPURenderPipeline }
  #domainLayout: GPUBindGroupLayout
  #domainPipelines: { lines: GPURenderPipeline; faces: GPURenderPipeline[]; symbols: GPURenderPipeline[]; openings: GPURenderPipeline[] }
  #spherePipeline: GPURenderPipeline

  #tree: { edges: number; vertices: number; generators: TreeResult['generators']; truncated: boolean; partial: boolean } | undefined
  #treeBuffers: { vertices: GPUBuffer; edges: GPUBuffer; visible: GPUBuffer; nodes: GPUBuffer } | undefined
  #treeBindings: { cull: GPUBindGroup; draw: GPUBindGroup[] } | undefined
  #group: Group | undefined
  #domain: DomainResult | undefined
  #limitBindings: GPUBindGroup | undefined
  // The colors of the domain's faces, and the symbols on them. Made when they are needed.
  #paint: { bindings: GPUBindGroup; symbols: number; open: boolean } | undefined
  #paintBuffers: GPUBuffer[] = []
  #shapes: GPUTexture
  #shapeSampler: GPUSampler
  // Remade for each domain.
  #domainBuffers: DomainBuffers | undefined
  #axisBindings: { frame: GPUBindGroup; axes: GPUBindGroup }
  #targets:
    | { color: GPUTexture; depth: GPUTexture; front: GPUTexture; back: GPUTexture; sides: { back: GPUBindGroup; front: GPUBindGroup }; cover: { buffer: GPUBuffer; find: GPUBindGroup; use: GPUBindGroup } }
    | undefined

  // Finds the first part of each tree.
  #treeWorker = new CoreWorker<TreeRequest, TreeResult>(r => {
    const more = r.truncated && this.#searches
    // There may be a whole one by now.
    if (this.#mover === undefined) this.#setTree(r, more)
    if (more) this.#search()
  })
  // The whole of a large tree takes a while to find. So as the group changes, one of these moves
  // the last one found to fit, while the other finds the next. Then they swap.
  #wholeTreeWorkers = [0, 1].map(i => new CoreWorker<TreeRequest | MoveRequest, TreeResult | MoveResult>(r => {
    if (r.kind === 'tree') this.#setWhole(i, r)
    else if (i === this.#mover) this.#setMoved(r)
  }))
  // The one that has a tree to move, if there is one that suits the group.
  #mover: number | undefined
  // What the other one is finding the tree of.
  #searching: Group | undefined
  // What the last domain says about the group, which is nearly always right for the next one too, and which of
  // these that search was given.
  #known = UNKNOWN
  #searchedWith: Known | undefined
  // Whether it has found one that is more recent than the mover's, though not for this group.
  // It is only used if the group changes again, so that the tree doesn't change without it.
  #newer = false
  // Whether to search again once the group stops changing, as more is known about it.
  #again = false
  #lastGroup = 0
  #domainWorker = new CoreWorker<DomainRequest, DomainResult>(r => this.#setDomain(r))

  #look: Look | undefined
  // The limit set as moved by each of these isometries is stored. The first is the identity,
  // and the others are for the animation.
  #storeMoves: CMat[] = [mId()]
  // How many strips are filled of each.
  #stores: ({ texture: GPUTexture; view: GPUBindGroup; strips: number } | undefined)[] = []
  #storeBindings: GPUBindGroup | undefined
  #storeRate = 4
  #lastDomain = 0
  // The density map, and how many batches of walks, and points, are in it.
  #densityMap: { counts: GPUBuffer; texture: GPUTexture; faces: GPUBindGroup; view: GPUBindGroup } | undefined
  #walkBindings: GPUBindGroup | undefined
  #batches = 0
  #points = 0
  // How many groups of walks there are in a batch while something is moving.
  #walkGroups: number

  #animated: CMat | undefined
  // How far through the animation it is, from 0 to 1.
  #progress = 0
  #transform: CMat = mId()
  #dirty = true
  #scale = 1
  // How far off edges can be, and how many to draw at most, while something is moving.
  #off: number
  #edgeLimit = Infinity
  // Whether the edges shown aren't all there, or not as good as they could be.
  #edgesRough = false
  // Of the last frame that the limit set was worked out for.
  #exactTime = 0
  // Running average.
  #frameTime = TARGET_FRAME
  // Below 1 if the limit set shown isn't exact. It is 0 if it came from the store.
  #drawnScale = 1
  // Strips of the limit set drawn at full resolution since the last movement.
  #strips = 0
  #lastDone = 0
  #lastMotion = 0
  #lastFrame = 0
  #inFlight = 0
  #prompting = false
  #disposed = false

  static async create(canvas: HTMLCanvasElement, quality: QualityName): Promise<Renderer> {
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
    if (!adapter) throw new Error('This browser or device does not support WebGPU.')
    const [device, core] = await Promise.all([adapter.requestDevice(), loadCore()])
    return new Renderer(device, canvas, core, QUALITIES[quality])
  }

  constructor(device: GPUDevice, canvas: HTMLCanvasElement, core: Core, quality: Quality) {
    this.#device = device
    this.#quality = quality
    this.#walkGroups = quality.walkGroups
    this.#off = quality.off
    this.#canvas = canvas
    this.#context = canvas.getContext('webgpu')!
    const format = navigator.gpu.getPreferredCanvasFormat()
    this.#context.configure({ device, format, alphaMode: 'opaque' })
    this.camera = new OrbitCamera(canvas, () => this.invalidate())
    this.handles = new Handles(canvas, this.camera, () => this.#treeShown, () => this.invalidate())
    this.#inside = new InsideView(device, canvas, this.#context, format, core, quality)

    const uniform = (floats: number) =>
      device.createBuffer({ size: 4 * floats, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.#frameUniform = uniform(FRAME_FLOATS)
    this.#limitUniform = uniform(LIMIT_FLOATS)
    this.#storeUniform = uniform(LIMIT_FLOATS)
    this.#axesUniform = uniform(12)
    this.#domainUniform = uniform(DOMAIN_FLOATS)
    this.#densityUniform = uniform(DENSITY_FLOATS)
    this.#lookUniforms = { back: uniform(4), front: uniform(4) }
    this.#draws = device.createBuffer({
      size: 4 * 4 * (LEVELS.length + 1),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST,
    })
    this.#sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })

    const module = (code: string) => device.createShaderModule({ code: commonCode + code })
    const cull = module(cullCode)
    const cover = module(coverCode)
    const tree = module(treeCode)
    const limit = module(limitCode)
    const sphere = module(sphereCode)
    const domain = module(domainCode)
    const density = module(densityCode)

    // Explicit, as each entry point uses only some of the buffers.
    const layout = (visibility: number, ...entries: Omit<GPUBindGroupLayoutEntry, 'binding' | 'visibility'>[]) =>
      device.createBindGroupLayout({ entries: entries.map((entry, binding) => ({ binding, visibility, ...entry })) })
    const uniforms = { buffer: { type: 'uniform' as const } }
    const read = { buffer: { type: 'read-only-storage' as const } }
    const write = { buffer: { type: 'storage' as const } }
    const { COMPUTE, VERTEX, FRAGMENT } = GPUShaderStage
    this.#cullLayout = layout(COMPUTE, uniforms, read, read, write, write, write)
    this.#coverLayouts = {
      find: layout(COMPUTE, uniforms, { texture: {} }, uniforms, write, { sampler: {} }),
      use: layout(COMPUTE, read),
    }
    this.#domainLayout = layout(VERTEX | FRAGMENT, uniforms, uniforms, read, read, read, { texture: { viewDimension: '2d-array' } }, { sampler: {} }, read, read)

    const compute = (module: GPUShaderModule, entryPoint: string, bindGroupLayouts: GPUBindGroupLayout[], constants = {}) =>
      device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts }), compute: { module, entryPoint, constants } })
    this.#coverPipelines = TILES.map((SIZE, i) => compute(cover, i === 0 ? 'smallest' : 'larger', [this.#coverLayouts.find], { SIZE }))
    this.#cullEdges = compute(cull, 'cullEdges', [this.#cullLayout, this.#coverLayouts.use])
    this.#cullNodes = compute(cull, 'cullNodes', [this.#cullLayout, this.#coverLayouts.use])

    // Draws the limit set to a texture, or to one for each side of the sphere.
    const limitPipeline = (module: GPUShaderModule, vertex: string, fragment: string, textures: number) =>
      device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: vertex },
        fragment: { module, entryPoint: fragment, targets: Array(textures).fill({ format: LIMIT_FORMAT }) },
      })
    this.#limitPipelines = {
      exact: limitPipeline(limit, 'screenVertex', 'fragment', 2),
      stored: limitPipeline(limit, 'screenVertex', 'storedFragment', 2),
      density: limitPipeline(limit, 'screenVertex', 'densityFragment', 2),
    }
    this.#storePipeline = limitPipeline(limit, 'cubeVertex', 'storeFragment', 1)
    this.#densityPipelines = {
      walk: device.createComputePipeline({ layout: 'auto', compute: { module: density, entryPoint: 'walk' } }),
      faces: limitPipeline(density, 'cubeVertex', 'faceFragment', 1),
    }

    // Draws part of the picture. What is see-through is blended with what is behind it.
    const over: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }
    type Options = { constants?: Record<string, number>; seeThrough?: boolean; depthCompare?: GPUCompareFunction } & Partial<GPURenderPipelineDescriptor>
    const pipeline = (module: GPUShaderModule, vertex: string, fragment: string, { constants, seeThrough = false, depthCompare = 'less', ...rest }: Options) =>
      device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: vertex, constants },
        fragment: { module, entryPoint: fragment, constants, targets: [{ format, blend: seeThrough ? { color: over, alpha: over } : undefined }] },
        depthStencil: { format: DEPTH_FORMAT, depthWriteEnabled: !seeThrough, depthCompare },
        multisample: { count: SAMPLES },
        ...rest,
      })
    const strip = { topology: 'triangle-strip' as const }
    this.#edgePipelines = LEVELS.map(([SEGMENTS, PIECES]) => pipeline(tree, 'edgeVertex', 'edgeFragment', { primitive: strip, constants: { SEGMENTS, PIECES } }))
    this.#nodePipeline = pipeline(tree, 'nodeVertex', 'nodeFragment', { primitive: strip, constants: { CORNERS: NODE_CORNERS } })
    this.#axisPipeline = pipeline(tree, 'axisVertex', 'axisFragment', { primitive: strip })
    this.#spherePipeline = pipeline(sphere, 'screenVertex', 'fragment', { seeThrough: true, depthCompare: 'always' })
    const domainLayout = device.createPipelineLayout({ bindGroupLayouts: [this.#domainLayout] })
    // The far side, then the near one, so they blend in the right order.
    const sides = ['front', 'back'] as const
    this.#domainPipelines = {
      lines: pipeline(domain, 'lineVertex', 'lineFragment', { layout: domainLayout, primitive: strip }),
      faces: sides.map(cullMode => pipeline(domain, 'faceVertex', 'faceFragment', {
        layout: domainLayout, seeThrough: true, primitive: { ...strip, frontFace: 'cw', cullMode }, constants: { RINGS: DOMAIN_RINGS },
      })),
      symbols: sides.map(cullMode => pipeline(domain, 'symbolVertex', 'symbolFragment', { layout: domainLayout, seeThrough: true, primitive: { cullMode } })),
      openings: [1, 0].map(FAR => pipeline(domain, 'screenVertex', 'openingFragment', {
        layout: domainLayout, seeThrough: true, depthCompare: 'always', constants: { FAR },
      })),
    }
    this.#shapes = symbolShapes(device)
    this.#shapeSampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 })

    this.#axisBindings = {
      frame: this.#bind(this.#axisPipeline, [this.#frameUniform]),
      axes: this.#bind(this.#axisPipeline.getBindGroupLayout(1), [this.#axesUniform]),
    }
  }

  // Where the cameras are, for debugging.
  get place(): Place {
    const { forward, up, height } = this.camera
    return { ball: { forward, up, height }, inside: this.#inside.pose, insideSpeed: this.#inside.speed }
  }

  // The camera inside the quotient, in a few numbers. When this is set, it goes there once there is a quotient.
  get insideView(): number[] {
    return this.#inside.view
  }

  set insideView(view: number[]) {
    this.#inside.view = view
  }

  set place({ ball, inside }: Place) {
    Object.assign(this.camera, ball)
    this.#inside.pose = inside
    this.invalidate()
  }

  // Shows the quotient by the group from inside, instead of the ball.
  setInside(inside: boolean) {
    this.#inside.enabled = inside
    this.camera.enabled = !inside
    this.#insideStale = true
    // What it needs is only worked out while it is shown.
    if (inside && this.#group && !this.#domain?.inside) this.#findDomain()
    this.invalidate()
  }

  setQuality(name: QualityName) {
    const quality = QUALITIES[name]
    if (quality === this.#quality) return
    this.#quality = quality
    this.#inside.setQuality(quality)
    this.#insideStale = true
    for (const store of this.#stores.splice(0)) store?.texture.destroy()
    this.#densityMap?.counts.destroy()
    this.#densityMap?.texture.destroy()
    this.#densityMap = undefined
    this.#walkBindings = undefined
    if (this.#dense) this.#setLetters({ buffer: this.#domainBuffers!.letters, size: this.#domain!.letters.byteLength })
    this.#clearStored()
    // Start again at finding out what there is time for.
    this.#scale = 1
    this.#off = quality.off
    this.#edgeLimit = Infinity
    this.#walkGroups = quality.walkGroups
    this.#frameTime = TARGET_FRAME
    const { width, height, density } = this.#size
    this.resize(width, height, density)
    if (!this.#group) return
    // With a new object, any tree that is still being found is dropped.
    this.#group = { ...this.#group, drag: {} }
    this.#mover = undefined
    this.#newer = this.#again = false
    this.#findFirst()
  }

  #findDomain() {
    this.#domainWorker.request({ kind: 'domain', matrices: this.#group!.matrices, inside: this.#inside.enabled })
  }

  // Shows the group generated by gens.
  setGroup(gens: CMat[]) {
    this.handles.gens = gens
    const matrices = packMatrices(gens)
    const old = this.#group
    const step = old && old.matrices.length === matrices.length
      ? Math.hypot(...matrices.map((x, i) => x - old.matrices[i]))
      : Infinity
    const drag = step <= MAX_STEP ? old!.drag : {}
    this.#group = { matrices, drag }
    this.#findDomain()
    this.#lastGroup = performance.now()
    const swap = this.#newer
    this.#newer = false
    this.#again = false
    if (step > MAX_STEP) {
      this.#mover = undefined
      this.#known = UNKNOWN
    } else if (swap) this.#mover = this.#searcher
    if (this.#mover === undefined) {
      this.#findFirst()
    } else {
      this.#move(swap)
      this.#search()
    }
  }

  // Whether to look for a larger tree in the background.
  get #searches(): boolean {
    return this.#quality.maxVertices > this.#quality.firstVertices
  }

  get #searcher(): number {
    return this.#mover === 0 ? 1 : 0
  }

  // Whether a better tree for this group is on its way.
  get #settling(): boolean {
    return this.#searching !== undefined || this.#newer || this.#again
  }

  #findFirst() {
    const { matrices } = this.#group!
    this.#treeWorker.request({ kind: 'tree', matrices, ...this.#known, minSize: this.#quality.minEdgeSize, maxVertices: this.#quality.firstVertices })
  }

  // Finds the whole tree, unless it is still finding another. Then this is called again after.
  #search() {
    if (this.#searching || !this.#searches) return
    const { matrices } = this.#searching = this.#group!
    this.#searchedWith = this.#known
    this.#wholeTreeWorkers[this.#searcher].request({ kind: 'tree', matrices, ...this.#known, minSize: this.#quality.minEdgeSize, maxVertices: this.#quality.maxVertices })
  }

  // Keeps what a domain says about where the tree is, and looks again if that is new.
  #learn(known: Known) {
    const old = this.#known
    if (known.discrete === old.discrete && equalBytes(known.faces, old.faces)) return
    this.#known = known
    if (this.#mover === undefined) this.#findFirst()
    else this.#again = true
  }

  #move(edges: boolean) {
    this.#wholeTreeWorkers[this.#mover!].request({ kind: 'move', matrices: this.#group!.matrices, edges })
  }

  #setWhole(worker: number, result: TreeResult) {
    const found = this.#searching!
    const group = this.#group!
    this.#searching = undefined
    if (found.drag !== group.drag) {
      // The group is another one now. If its tree is large too, that is still to be found.
      if (this.#tree?.partial) this.#search()
      return
    }
    const large = result.vertices.byteLength / 16 > this.#quality.firstVertices
    if (found === group) {
      // A small one is as quick to find again.
      this.#mover = large ? worker : undefined
      this.#setTree(result, false, true)
      // The domain has been found since.
      if (this.#searchedWith !== this.#known) this.#again = true
    } else if (!large) {
      this.#mover = undefined
      this.#findFirst()
    } else if (this.#mover === undefined) {
      this.#mover = worker
      this.#move(true)
      this.#search()
    } else {
      this.#newer = true
    }
  }

  #setMoved(result: MoveResult) {
    if (result.fits) {
      this.#setTree(result, false)
    } else {
      this.#mover = undefined
      this.#findFirst()
    }
  }

  // Moves everything by m^t, where t goes from 0 to 1. This costs nothing beyond drawing a
  // frame. If there is no m, everything is put back.
  animate(m: CMat | undefined, t = 0) {
    const old = this.#animated
    if (m !== old && !(m && old && mequal(m, old))) {
      const part = (t: number) => mnormalize(mpow(m!, t))
      const between = !m ? 0 : stretch(part(0.5)) <= MAX_STRETCH ? 1 : 2
      this.#storeMoves = [mId(), ...Array.from({ length: between }, (_, i) => part((i + 1) / between))]
      for (const store of this.#stores.splice(1)) store?.texture.destroy()
      // What there was time for with nothing moving is too much now.
      this.#storeRate = ANIMATED_STORE_RATE
    }
    this.#animated = m
    this.#progress = t
    this.#transform = m ? mnormalize(mpow(m, t)) : mId()
    this.invalidate()
  }

  setLook(look: Look) {
    const old = this.#look
    const colors = (l: Look) => JSON.stringify([l.limitSetColor, l.letters, l.foreground])
    if (!old || colors(old) !== colors(look)) this.#clearStored()
    this.#look = look
    this.handles.shown = look.shown
    this.#paint = undefined
    this.#device.queue.writeBuffer(this.#axesUniform, 0, new Float32Array(look.axes.flatMap(c => [...c, 1])))
    this.#insideStale = true
    this.invalidate()
  }

  // Sets the canvas size in device pixels.
  resize(width: number, height: number, density: number) {
    if (width === 0 || height === 0) return
    this.#size = { width, height, density }
    const part = Math.min(1, this.#quality.density / density)
    this.#canvas.width = Math.round(width * part)
    this.#canvas.height = Math.round(height * part)
    this.#density = density * part
    this.#destroyTargets()
    this.#inside.invalidate()
    this.invalidate()
  }

  invalidate() {
    this.#dirty = true
  }

  // Draws a frame if anything has changed. Call once per animation frame.
  frame(time: number) {
    const dt = time - this.#lastFrame
    this.#lastFrame = time
    this.camera.update(dt)
    if ((this.#newer || this.#again) && performance.now() - this.#lastGroup > STEP_MS) {
      this.#newer = this.#again = false
      this.#search()
    }
    // If the GPU is behind, let it catch up rather than queueing frames.
    if (this.#inFlight > 1 || !this.#look) return
    if (this.#inside.enabled) {
      if (this.#insideStale) {
        this.#insideStale = false
        this.#inside.setDomain(this.#domain, this.#domainDrag, this.#look)
      }
      const drawn = this.#inside.frame(time, dt, this.#look)
      if (drawn) this.#submit(drawn.encoder, drawn.ondone)
      return
    }
    if (this.#dirty) {
      this.handles.update()
      this.#dirty = false
      this.#lastMotion = time
      this.#strips = 0
      if (this.#dense) this.#draw(1, 'density')
      else if (this.#bestStore() !== undefined) this.#draw(1, 'stored')
      else this.#draw(this.#scale)
    } else if (this.#dense && this.#points < this.#allPoints && this.#look.limitSetVisibility !== 'none') {
      // It changes less and less, so once nothing is moving it isn't shown every time.
      const last = this.#points + this.#quality.walkGroups * GROUP_POINTS >= this.#allPoints
      if (time - this.#lastMotion <= SETTLE_MS || last || this.#batches % 4 === 0) {
        this.#draw(1, 'density')
      } else {
        const encoder = this.#device.createCommandEncoder()
        this.#fillDensity(encoder, this.#quality.walkGroups)
        this.#submit(encoder)
      }
    } else if ((this.#drawnScale < 1 || (this.#edgesRough && !this.#settling)) && time - this.#lastMotion > SETTLE_MS) {
      if (this.#drawnScale < 1 && this.#strips < STRIPS) this.#drawStrip(this.#strips++)
      else this.#draw(1, 'ready')
    } else if (this.#storeWanted() !== undefined) {
      const encoder = this.#device.createCommandEncoder()
      const strips = this.#storeRate
      this.#fillStore(encoder, strips)
      this.#submit(encoder, time => this.#adaptStore(time, strips))
    }
  }

  dispose() {
    this.#disposed = true
    this.camera.dispose()
    this.handles.dispose()
    this.#inside.dispose()
    this.#treeWorker.dispose()
    for (const worker of this.#wholeTreeWorkers) worker.dispose()
    this.#domainWorker.dispose()
    this.#device.destroy()
  }

  // Whether the tree is where the generators say, and isn't hidden by the limit set.
  get #treeShown(): boolean {
    const covered = this.#look?.limitSetVisibility === 'full' && this.#domain?.full
    return !this.#inside.enabled && !this.#animated && !covered
  }

  // The number of the generator that is held, from 1. It is negative for an edge, and 0 for none.
  get #held(): number {
    const held = this.handles.held
    if (!held || !this.#tree) return 0
    const label = 2 * held.isometry + +held.inverse
    const { generators } = this.#tree
    // One that is its own inverse is only there once.
    const i = Math.max(generators.findIndex(g => g.label === label), generators.findIndex(g => g.label === label - 1 && held.inverse))
    return held.part === 'vertex' ? i + 1 : -(i + 1)
  }

  // The resources are in order, or by the numbers of their bindings.
  #bind(to: GPURenderPipeline | GPUComputePipeline | GPUBindGroupLayout, resources: GPUBindingResource[] | Record<number, GPUBindingResource>): GPUBindGroup {
    return this.#device.createBindGroup({
      layout: 'getBindGroupLayout' in to ? to.getBindGroupLayout(0) : to,
      entries: Object.entries(resources).map(([binding, resource]) => ({ binding: +binding, resource })),
    })
  }

  #storage(bytes: number): GPUBuffer {
    return this.#device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
  }

  // A binding can't be empty, so there is always some room.
  #stored(data: ArrayBuffer | Float32Array<ArrayBuffer>): GPUBuffer {
    const buffer = this.#storage(Math.max(data.byteLength, 4 * SYMBOL_FLOATS))
    this.#device.queue.writeBuffer(buffer, 0, data)
    return buffer
  }

  // Partial if there is more of it to come. If there are no edges, they are the same as before.
  // If it is final, it may be all that changes, so it is drawn as well as it can be, once
  // nothing is moving.
  #setTree(result: TreeResult | MoveResult, partial: boolean, final = false) {
    const old = this.#tree
    const edges = result.edges ? result.edges.byteLength / 8 : old!.edges
    const vertices = result.vertices.byteLength / 16
    this.#tree = { edges, vertices, generators: result.generators, truncated: result.truncated, partial }
    if (!result.edges) {
      this.#device.queue.writeBuffer(this.#treeBuffers!.vertices, 0, result.vertices)
    } else {
      this.#treeBindings = undefined
      this.#uploadTree(result.vertices, result.edges, edges, vertices)
    }
    this.#reportStatus()
    if (final) this.#edgesRough = true
    else this.invalidate()
  }

  #uploadTree(vertexData: ArrayBuffer, edgeData: ArrayBuffer, edges: number, vertices: number) {
    let buffers = this.#treeBuffers
    if (!buffers || buffers.edges.size < 8 * edges || buffers.vertices.size < 16 * vertices) {
      for (const b of buffers ? Object.values(buffers) : []) b.destroy()
      // Room to grow, so changing the group rarely reallocates.
      const [e, v] = [edges, vertices].map(n => Math.max(1 << 14, Math.ceil(1.5 * n)))
      buffers = this.#treeBuffers = {
        vertices: this.#storage(16 * v),
        edges: this.#storage(8 * e),
        visible: this.#storage(4 * LEVELS.length * roomFor(e)),
        nodes: this.#storage(4 * v),
      }
    }
    this.#device.queue.writeBuffer(buffers.vertices, 0, vertexData)
    this.#device.queue.writeBuffer(buffers.edges, 0, edgeData)

    const frame = this.#frameUniform
    // Bound at their used size, which the shader reads as the array length. A binding can't be
    // empty, so if there is only the vertex in the middle, there is still room for an edge.
    const usedVertices = { buffer: buffers.vertices, size: 16 * vertices }
    const usedEdges = { buffer: buffers.edges, size: 8 * Math.max(edges, 1) }
    const { nodes, visible } = buffers
    const room = 4 * roomFor(Math.max(edges, 1))
    this.#treeBindings = {
      cull: this.#bind(this.#cullLayout, [frame, usedVertices, usedEdges, this.#draws, visible, nodes]),
      draw: [
        ...this.#edgePipelines.map((p, i) => this.#bind(p, [frame, usedVertices, usedEdges, { buffer: visible, offset: i * room, size: room }])),
        this.#bind(this.#nodePipeline, { 0: frame, 1: usedVertices, 3: nodes }),
      ],
    }
  }

  #setDomain(result: DomainResult) {
    const same = this.#domain?.matrices.join() === result.matrices.join()
    this.#domain = result
    this.#domainDrag = this.#group?.drag
    this.#insideStale = true
    this.#learn({ discrete: !result.proof, faces: result.faceWords })
    // It was only for the view from inside.
    if (same) return
    // If it is too far wrong to guess the kind of group, it can be very slow to draw with.
    if (!result.complete && !result.proof && !result.guess) this.#scale = this.#quality.minScale
    for (const b of Object.values(this.#domainBuffers ?? {})) b.destroy()
    const buffers = this.#domainBuffers = Object.fromEntries(DOMAIN_PARTS.map(name => [name, this.#stored(result[name])])) as DomainBuffers
    const { steps, points, words, cancellations, grid, letters } = buffers
    const bind = (pipeline: GPURenderPipeline, uniform: GPUBuffer) =>
      this.#bind(pipeline, { 0: this.#frameUniform, 1: uniform, 2: steps, 3: points, 6: words, 7: cancellations, 8: grid })
    this.#limitBindings = bind(this.#limitPipelines.exact, this.#limitUniform)
    this.#storeBindings = bind(this.#storePipeline, this.#storeUniform)
    this.#walkBindings = undefined
    if (this.#dense) this.#setLetters({ buffer: letters, size: result.letters.byteLength })
    this.#clearStored()
    this.#lastDomain = performance.now()
    this.#paint = undefined
    this.#reportStatus()
    this.invalidate()
  }

  // Works out what to draw the domain with.
  #paintDomain(domain: DomainResult, look: Look) {
    const rims = new Float32Array(domain.outline)
    const cuts = new Float32Array(domain.cuts)
    const colors: number[] = []
    const symbols: number[] = []
    // A plain domain has the same color all over.
    const faces = look.domainStyle === 'colored' ? readFaces(domain) : []
    const planes = faces.map(({ normal }) => times(normal, 1 / Math.hypot(...normal.slice(0, 3))))
    const middles = new Map<Face, number[]>()
    let last: number[] = []
    let color: RGB = look.domain
    for (let i = 0; i < rims.length; i += 16) {
      // The pieces of each face are together.
      const plane = [...rims.subarray(i + 12, i + 16)]
      if (faces.length > 0 && plane.some((x, k) => x !== last[k])) {
        const off = planes.map(p => Math.hypot(...p.map((x, k) => x - plane[k])))
        const face = faces[off.indexOf(Math.min(...off))]
        color = face.color
        middles.set(face, [...rims.subarray(i + 8, i + 11)])
        last = plane
      }
      // Each piece is a triangle, so if a cut reaches it, a corner is past that cut.
      let reached = 0
      for (let k = 0; k < cuts.length && !reached; k += 4) {
        for (let c = i; c < i + 12; c += 4) {
          if (cuts[k] * rims[c] + cuts[k + 1] * rims[c + 1] + cuts[k + 2] * rims[c + 2] > cuts[k + 3]) reached = 1
        }
      }
      colors.push(...color, reached)
    }
    const nextCuts = Array.from({ length: cuts.length / 4 }, (_, i) => [...cuts.subarray(4 * i, 4 * i + 4)])
    for (const { face, middle, right, up, size, mirrored, shape } of gluingSymbols(faces, middles, nextCuts)) {
      const ink = face.color.map((x, k) => 0.4 * x + 0.6 * look.foreground[k])
      symbols.push(...middle, ...right, ...up, ...ink, shape, size, +mirrored, 0, 0)
    }
    for (const b of this.#paintBuffers) b.destroy()
    this.#paintBuffers = [colors, symbols].map(data => this.#stored(new Float32Array(data)))
    const { outline, openings, cuts: cutBuffer } = this.#domainBuffers!
    this.#paint = {
      bindings: this.#bind(this.#domainLayout, [
        this.#frameUniform, this.#domainUniform, outline, ...this.#paintBuffers, this.#shapes.createView({ dimension: '2d-array' }), this.#shapeSampler, openings, cutBuffer,
      ]),
      symbols: symbols.length / SYMBOL_FLOATS,
      open: domain.unfinished > 0,
    }
    return this.#paint
  }

  // How many points the density map has in the end.
  get #allPoints(): number {
    return DENSITY_BATCHES * this.#quality.walkGroups * GROUP_POINTS
  }

  // Whether the limit set is drawn as a density map.
  get #dense(): boolean {
    return !!this.#domain && this.#domain.letters.byteLength > 0
  }

  #setLetters(letters: GPUBufferBinding) {
    const { walk, faces } = this.#densityPipelines
    if (!this.#densityMap) {
      const counts = this.#storage(16 * 6 * this.#quality.densitySize ** 2)
      const texture = this.#cubeMap(this.#quality.densitySize)
      this.#densityMap = {
        counts,
        texture,
        faces: this.#bind(faces, { 1: this.#densityUniform, 3: counts }),
        view: this.#bindCube(this.#limitPipelines.density, texture),
      }
    }
    this.#walkBindings = this.#bind(walk, { 1: this.#densityUniform, 2: letters, 3: this.#densityMap.counts })
  }

  // Follows some more random words, and adds where they lead to the density map.
  #fillDensity(encoder: GPUCommandEncoder, groups: number) {
    const { counts, texture, faces } = this.#densityMap!
    const look = this.#look!
    const d = new Float32Array(DENSITY_FLOATS)
    const u = new Uint32Array(d.buffer)
    for (let i = 0; i < 4; i++) d.set(logLight(look.letters[i] ?? look.foreground), 4 * i)
    u[16] = this.#quality.densitySize
    u[17] = this.#batches
    this.#points += groups * GROUP_POINTS
    d[18] = this.#points
    u[19] = look.limitSetColor === 'generator' ? 1 : 0
    d.set(look.foreground, 20)
    this.#device.queue.writeBuffer(this.#densityUniform, 0, d)

    if (this.#batches++ === 0) encoder.clearBuffer(counts)
    const walk = encoder.beginComputePass()
    walk.setPipeline(this.#densityPipelines.walk)
    walk.setBindGroup(0, this.#walkBindings!)
    walk.dispatchWorkgroups(groups)
    walk.end()
    for (let face = 0; face < 6; face++) {
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: faceView(texture, face), loadOp: 'clear', storeOp: 'store' }] })
      pass.setPipeline(this.#densityPipelines.faces)
      pass.setBindGroup(0, faces)
      pass.draw(3, 1, 0, face)
      pass.end()
    }
  }

  #cubeMap(size: number): GPUTexture {
    return this.#device.createTexture({
      size: [size, size, 6],
      format: LIMIT_FORMAT,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    })
  }

  // For drawing the limit set from a cube map.
  #bindCube(pipeline: GPURenderPipeline, texture: GPUTexture): GPUBindGroup {
    return this.#bind(pipeline, { 0: this.#frameUniform, 1: this.#limitUniform, 4: texture.createView({ dimension: 'cube' }), 5: this.#sampler })
  }

  #reportStatus() {
    if (!this.#tree || !this.#domain) return
    const { faceCount, complete, proof, imprecise, type, guess, outline } = this.#domain
    this.onstatus?.({
      edges: this.#tree.edges,
      truncated: this.#tree.truncated,
      faces: faceCount,
      discrete: complete,
      outlined: outline.byteLength > 0,
      proof,
      imprecise,
      type,
      guess,
    })
  }

  #destroyTargets() {
    const t = this.#targets
    for (const texture of t ? [t.color, t.depth, t.front, t.back] : []) texture.destroy()
    t?.cover.buffer.destroy()
    this.#targets = undefined
  }

  // The textures drawn to, all the size of the canvas. The limit set uses the top
  // left of its own, so that its resolution can change without remaking them.
  #getTargets() {
    if (this.#targets) return this.#targets
    const { width, height } = this.#canvas
    const texture = (format: GPUTextureFormat, usage: number, sampleCount: number) =>
      this.#device.createTexture({
        size: [width, height],
        format,
        sampleCount,
        usage: usage | GPUTextureUsage.RENDER_ATTACHMENT,
      })
    const [front, back] = [0, 1].map(() => texture(LIMIT_FORMAT, GPUTextureUsage.TEXTURE_BINDING, 1))
    const side = (view: GPUTexture, look: GPUBuffer) =>
      this.#bind(this.#spherePipeline, [this.#frameUniform, view.createView(), this.#sampler, look])
    const cover = this.#storage(4 * TILES.reduce((sum, tile) => sum + Math.ceil(width / tile) * Math.ceil(height / tile), 0))
    return (this.#targets = {
      cover: {
        buffer: cover,
        find: this.#bind(this.#coverLayouts.find, [this.#frameUniform, front.createView(), this.#lookUniforms.front, cover, this.#sampler]),
        use: this.#bind(this.#coverLayouts.use, [cover]),
      },
      color: texture(navigator.gpu.getPreferredCanvasFormat(), 0, SAMPLES),
      depth: texture(DEPTH_FORMAT, 0, SAMPLES),
      front,
      back,
      sides: { back: side(back, this.#lookUniforms.back), front: side(front, this.#lookUniforms.front) },
    })
  }

  // If given a store, the limit set is drawn from there.
  #writeUniforms(look: Look, scale: number, off = this.#quality.off, stored?: number) {
    const queue = this.#device.queue
    const { width, height } = this.#canvas
    const { right, up, forward, position, distance, height: above } = this.camera
    const pixel = (2 * TAN_HALF_FOV) / height

    const f = new Float32Array(FRAME_FLOATS)
    const set = (at: number, v: Vec3 | RGB, w: number) => f.set(Array.isArray(v) ? [...v, w] : [v.x, v.y, v.z, w], at)
    f.set(viewProjection(right, up, forward, distance, width / height, above), 0)
    f.set(lorentz(this.#transform), 16)
    set(32, position, pixel)
    set(36, right, above * (2 + above))
    set(40, up, this.#density)
    set(44, forward, distance)
    set(48, look.background, 0.7)
    set(52, look.foreground, 0.013)
    f.set([width, height, off, this.#held], 56)
    this.#tree?.generators.forEach((g, i) => set(60 + 4 * i, look.generators[g.label] ?? look.foreground, look.shown[g.label >> 1] ? g.length : -1))
    // The marks are for only the first, only the second, only the vertex at the origin, and everything.
    f[76] = look.shown.every(x => x) ? 8 : look.shown.some(x => x) ? 1 << look.shown.indexOf(true) : 4
    queue.writeBuffer(this.#frameUniform, 0, f)

    const domain = this.#domain
    if (!domain) return
    const toDomain = mmul(this.#transform, this.#base)
    this.#writeLimit(this.#limitUniform, look, domain, stored === undefined ? toDomain : mmul(this.#transform, minv(this.#storeMoves[stored])), scale)

    if (look.domainStyle !== 'none') {
      const colored = look.domainStyle === 'colored'
      const lines = colored ? look.foreground.map(x => 0.6 * x + 0.2) : look.domain
      queue.writeBuffer(this.#domainUniform, 0, new Float32Array([...lorentz(toDomain), ...lines, colored ? COLORED_OPACITY : DOMAIN_OPACITY, ...UNFINISHED_COLOR, domain.unfinished]))
    }

    // A limit set covering the whole sphere has no gaps to see the tree through,
    // so it is made fainter.
    // If something is dragged behind one, it has to be possible to see it.
    const through = look.limitSetVisibility === 'partial' || (this.handles.dragging && (domain.full || this.#dense))
    const [back, front] = !through ? [1, 1] : domain.full ? [0.5, 0.15] : [0.6, 0.4]
    queue.writeBuffer(this.#lookUniforms.back, 0, new Float32Array([back, 0, scale]))
    queue.writeBuffer(this.#lookUniforms.front, 0, new Float32Array([front, 1, scale]))
  }

  // The change of base point: the domain is moved by this to fit the group.
  get #base(): CMat {
    return unpackMatrix(this.#domain!.base)
  }

  // Given the isometry taking the domain, or the store, to where it is drawn.
  #writeLimit(buffer: GPUBuffer, look: Look, domain: DomainResult, moved: CMat, scale: number) {
    const l = new Float32Array(LIMIT_FLOATS)
    const u = new Uint32Array(l.buffer)
    l.set(packMatrix(minv(moved)), 0)
    for (let i = 0; i < 4; i++) l.set(logLight(look.letters[i] ?? look.foreground), 8 + 4 * i)
    const pointCount = domain.points.byteLength / 16
    u[24] = domain.steps.byteLength / 64
    u[25] = domain.faceCount
    u[26] = look.limitSetVisibility === 'none' ? 0 : this.#dense ? 1 : pointCount
    u[27] = look.limitSetColor === 'generator' ? 1 : 0
    l[28] = scale
    // One or two limit points would be easy to miss at the usual width.
    l[29] = pointCount <= 2 ? 3 : 1
    u[30] = domain.full ? 1 : 0
    // Groups that look infinite are drawn just like the finite ones close to them.
    u[31] = domain.complete || domain.guess ? 96 : 24
    this.#device.queue.writeBuffer(buffer, 0, l)
  }

  // Texels along each side of a face of the store.
  get #storeSize() {
    const { width, height } = this.#canvas
    return Math.min(this.#quality.storeSize, 256 * Math.ceil(Math.min(width, height) / 256))
  }

  #clearStored() {
    for (const store of this.#stores) if (store) store.strips = 0
    this.#batches = 0
    this.#points = 0
  }

  // Whether the limit set takes too long to work out for every frame.
  get #slow(): boolean {
    return this.#scale < 1 || this.#exactTime > SLOW_FRAME
  }

  // Which store to carry on filling, if any.
  #storeWanted(): number | undefined {
    if (!this.#slow || this.#dense || !this.#storeBindings || this.#look!.limitSetVisibility === 'none') return undefined
    // The group may be about to change again.
    if (performance.now() - this.#lastDomain <= SETTLE_MS) return undefined
    const strips = this.#storeMoves.map((_, i) => this.#stores[i]?.strips ?? 0)
    const unfinished = [...strips.keys()].filter(i => strips[i] < STORE_STRIPS)
    // One that is started, or else the next that the animation comes to.
    return unfinished.find(i => strips[i] > 0)
      ?? unfinished.find(i => i >= this.#progress * (this.#storeMoves.length - 1))
      ?? unfinished[0]
  }

  // The store that needs the least magnifying, if it is sharper than the limit set would be
  // if it was worked out in the time there is. The animation only magnifies small parts of it
  // much, and does without that while the other stores are filled, to keep moving smoothly.
  #bestStore(): number | undefined {
    if (!this.#slow) return undefined
    const ready = [...this.#storeMoves.keys()].filter(i => this.#stores[i]?.strips === STORE_STRIPS)
    const stretches = this.#storeMoves.map(move => stretch(mmul(this.#transform, minv(move))))
    const best = ready.sort((i, j) => stretches[i] - stretches[j])[0]
    if (best === undefined) return undefined
    const pixel = ((2 * TAN_HALF_FOV) / this.#canvas.height) * this.camera.height
    const magnified = ready.length < this.#storeMoves.length || stretches[best] <= MAX_STRETCH ? 1 : stretches[best]
    // At the lowest resolution it can still be too slow, so then the store can be less sharp.
    const { minScale } = this.#quality
    const least = this.#scale > minScale ? this.#scale : minScale / 2
    return (pixel * this.#stores[best]!.texture.width) / 2 / magnified >= least ? best : undefined
  }

  #fillStore(encoder: GPUCommandEncoder, strips: number) {
    const index = this.#storeWanted()!
    const size = this.#storeSize
    let store = this.#stores[index]
    if (store?.texture.width !== size) {
      store?.texture.destroy()
      const texture = this.#cubeMap(size)
      const view = this.#bindCube(this.#limitPipelines.stored, texture)
      store = this.#stores[index] = { texture, view, strips: 0 }
    }
    if (store.strips === 0) this.#writeLimit(this.#storeUniform, this.#look!, this.#domain!, mmul(this.#storeMoves[index], this.#base), 1)
    const end = Math.min(store.strips + strips, STORE_STRIPS)
    for (; store.strips < end; store.strips++) {
      const face = Math.floor(store.strips / FACE_STRIPS)
      const strip = store.strips % FACE_STRIPS
      const [top, bottom] = [strip, strip + 1].map(i => Math.round((size * i) / FACE_STRIPS))
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: faceView(store.texture, face),
          loadOp: strip === 0 ? 'clear' : 'load',
          storeOp: 'store',
        }],
      })
      pass.setScissorRect(0, top, size, bottom - top)
      pass.setPipeline(this.#storePipeline)
      pass.setBindGroup(0, this.#storeBindings!)
      pass.draw(3, 1, 0, face)
      pass.end()
    }
  }

  // Draws the limit set to its textures, at `scale` times the size of the canvas.
  // If given a strip, draws only that part and keeps the rest.
  #drawLimit(encoder: GPUCommandEncoder, scale: number, source: Source = 'exact', strip?: number) {
    const { front, back } = this.#getTargets()
    const pass = encoder.beginRenderPass({
      colorAttachments: [front, back].map(t => ({
        view: t.createView(),
        loadOp: strip === undefined ? 'clear' as const : 'load' as const,
        storeOp: 'store' as const,
      })),
    })
    if (this.#limitBindings && this.#look!.limitSetVisibility !== 'none') {
      const [width, height] = [front.width, front.height].map(n => Math.ceil(n * scale))
      pass.setViewport(0, 0, width, height, 0, 1)
      if (strip !== undefined) {
        const [top, bottom] = [strip, strip + 1].map(i => Math.round((height * i) / STRIPS))
        pass.setScissorRect(0, top, width, bottom - top)
      }
      const bindings = {
        exact: this.#limitBindings,
        stored: this.#stores[this.#bestStore() ?? 0]?.view,
        density: this.#densityMap?.view,
      }[source]
      pass.setPipeline(this.#limitPipelines[source])
      pass.setBindGroup(0, bindings!)
      pass.draw(3)
    }
    pass.end()
  }

  #drawStrip(strip: number) {
    if (strip === 0) this.#writeUniforms(this.#look!, 1)
    const encoder = this.#device.createCommandEncoder()
    this.#drawLimit(encoder, 1, 'exact', strip)
    this.#submit(encoder)
  }

  // Submits commands, and calls ondone with how long they took on the GPU.
  #submit(encoder: GPUCommandEncoder, ondone?: (time: number) => void) {
    const start = performance.now()
    this.#device.queue.submit([encoder.finish()])
    this.#inFlight++
    this.#prompt()
    this.#device.queue.onSubmittedWorkDone().then(() => {
      this.#inFlight--
      // Not counting the wait for the frame before.
      const now = performance.now()
      const time = now - Math.max(start, this.#lastDone)
      this.#lastDone = now
      if (!this.#disposed) ondone?.(time)
    })
  }

  // Firefox only checks for finished work ten times a second, unless it is given more. Without this, frames
  // seem to take up to that long, and wait for each other.
  #prompt() {
    if (this.#prompting) return
    this.#prompting = true
    const timer = setInterval(() => {
      if (this.#inFlight > 0 && !this.#disposed) return this.#device.queue.submit([])
      clearInterval(timer)
      this.#prompting = false
    }, PROMPT_MS)
  }

  // Draws a frame, with the limit set at the given resolution. It is worked out
  // exactly, or taken from the store or the density map, or its textures are ready and already
  // hold it. In that case nothing is moving, so every edge is drawn, unless there are more to
  // come: then they are all added at once.
  #draw(scale: number, source: Source | 'ready' = 'exact') {
    const look = this.#look!
    const targets = this.#getTargets()
    this.#drawnScale = source === 'stored' ? 0 : scale
    // Also if it is only adding to the density map.
    const still = source === 'ready' || this.#lastFrame - this.#lastMotion > SETTLE_MS
    const off = still && !this.#settling ? this.#quality.off : this.#off
    this.#writeUniforms(look, scale, off, source === 'stored' ? this.#bestStore() : undefined)
    const encoder = this.#device.createCommandEncoder()

    const all = this.#tree?.edges ?? 0
    const edges = still && !this.#settling ? all : Math.min(all, this.#edgeLimit)
    this.#edgesRough = edges < all || off > this.#quality.off
    // Nothing is moving if this frame is only to add to the density map.
    const moving = this.#lastMotion === this.#lastFrame
    let groups = 0
    if (source === 'density' && this.#points < this.#allPoints && look.limitSetVisibility !== 'none') {
      groups = moving ? this.#walkGroups : this.#quality.walkGroups
      this.#fillDensity(encoder, groups)
    }
    if (source !== 'ready') this.#drawLimit(encoder, scale, source)
    // After the limit set is drawn, to leave out what it hides.
    this.#cull(encoder, edges)
    let strips = 0
    if ((source === 'stored' || (source === 'exact' && this.#quality.storeMoving)) && this.#storeWanted() !== undefined) {
      strips = source === 'stored' ? this.#storeRate : this.#animated ? ANIMATED_STORE_RATE : MOVING_STORE_RATE
      this.#fillStore(encoder, strips)
    }

    const [r, g, b] = look.background
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: targets.color.createView(),
        resolveTarget: this.#context.getCurrentTexture().createView(),
        clearValue: { r, g, b, a: 1 },
        loadOp: 'clear',
        storeOp: 'discard',
      }],
      depthStencilAttachment: {
        view: targets.depth.createView(),
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'discard',
      },
    })
    pass.setPipeline(this.#spherePipeline)
    pass.setBindGroup(0, targets.sides.back)
    pass.draw(3)
    pass.setPipeline(this.#axisPipeline)
    pass.setBindGroup(0, this.#axisBindings.frame)
    pass.setBindGroup(1, this.#axisBindings.axes)
    pass.draw(4, 3)
    if (this.#treeBindings) {
      for (const [i, pipeline] of [...this.#edgePipelines, this.#nodePipeline].entries()) {
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, this.#treeBindings.draw[i])
        pass.drawIndirect(this.#draws, 16 * i)
      }
    }
    if (look.domainStyle !== 'none') this.#drawDomain(pass, look)
    pass.setPipeline(this.#spherePipeline)
    pass.setBindGroup(0, targets.sides.front)
    pass.draw(3)
    pass.end()

    this.#submit(encoder, time => {
      if (source === 'stored' && strips > 0) return this.#adaptStore(time, strips)
      const current = this.#tree?.edges === all && edges === Math.min(all, this.#edgeLimit) && off === this.#off && (groups === 0 || groups === this.#walkGroups)
      if (source !== 'ready' && current && (source !== 'exact' || scale === this.#scale)) this.#adapt(time, edges, all, source === 'exact', groups)
    })
  }

  // Picks the edges and vertices to draw, from this many of the edges.
  #cull(encoder: GPUCommandEncoder, edges: number) {
    if (!this.#tree || !this.#treeBindings) return
    const { cover } = this.#getTargets()
    const draws = [...LEVELS.map(([segments, pieces]) => pieces * (2 * segments + (pieces === 1 ? 2 : 4))), NODE_CORNERS].flatMap(count => [count, 0, 0, 0])
    this.#device.queue.writeBuffer(this.#draws, 0, new Uint32Array(draws))
    const pass = encoder.beginComputePass()
    pass.setBindGroup(0, cover.find)
    for (const [i, pipeline] of this.#coverPipelines.entries()) {
      pass.setPipeline(pipeline)
      const [x, y] = [this.#canvas.width, this.#canvas.height].map(n => Math.ceil(Math.ceil(n / TILES[i]) / 8))
      pass.dispatchWorkgroups(x, y)
    }
    pass.setBindGroup(0, this.#treeBindings.cull)
    pass.setBindGroup(1, cover.use)
    if (edges > 0) {
      pass.setPipeline(this.#cullEdges)
      pass.dispatchWorkgroups(Math.ceil(edges / 64))
    }
    const { edges: all, vertices } = this.#tree
    pass.setPipeline(this.#cullNodes)
    pass.dispatchWorkgroups(Math.ceil((vertices * (all > 0 ? edges / all : 1)) / 64))
    pass.end()
  }

  #drawDomain(pass: GPURenderPassEncoder, look: Look) {
    const pieces = (this.#domain?.outline.byteLength ?? 0) / 64
    if (!this.#domain || pieces === 0) return
    const { bindings, symbols, open } = this.#paint ?? this.#paintDomain(this.#domain, look)
    const { lines, faces, symbols: symbolPipelines, openings } = this.#domainPipelines
    const draw = (pipeline: GPURenderPipeline, vertices: number, instances = 1) => {
      pass.setPipeline(pipeline)
      pass.draw(vertices, instances)
    }
    pass.setBindGroup(0, bindings)
    if (open) draw(openings[0], 3)
    draw(lines, 4, pieces)
    for (const i of [0, 1]) {
      draw(faces[i], 2 * (DOMAIN_RINGS + 1), pieces)
      if (symbols > 0) draw(symbolPipelines[i], SYMBOL_VERTICES, symbols)
    }
    if (open) draw(openings[1], 3)
  }

  // Changes how fast the stores are filled, from the time taken by a frame with this many strips.
  #adaptStore(time: number, strips: number) {
    if (strips !== this.#storeRate) return
    if (time > SLOW_FRAME) this.#storeRate = Math.max(1, Math.floor((strips * TARGET_FRAME) / time))
    else if (time < FAST_FRAME) this.#storeRate = Math.min(MAX_STORE_RATE, strips + 1)
  }

  // Changes how much is drawn while moving, from the time taken by a frame with this many of
  // all the edges. The resolution only matters if the limit set was worked out for it.
  #adapt(time: number, edges: number, all: number, exact: boolean, groups: number) {
    if (exact) this.#exactTime = time
    const average = (this.#frameTime = 0.85 * this.#frameTime + 0.15 * time)
    const { minScale, walkGroups, minWalkGroups, minEdges } = this.#quality
    let [scale, off, limit, walks] = [this.#scale, this.#off, this.#edgeLimit, this.#walkGroups]
    if (time > SLOW_FRAME * 1.5 || average > SLOW_FRAME) {
      // If it is far too slow, go straight to about the right amount.
      const change = time > 1.5 * SLOW_FRAME ? TARGET_FRAME / time : 0.64
      const most = MAX_OFF * Math.max(1, this.#canvas.height / MAX_OFF_HEIGHT)
      if (groups > minWalkGroups) walks = Math.max(minWalkGroups, Math.floor(groups * change))
      else if (off < most && edges > minEdges) off = Math.min(most, off / change)
      else if (exact && scale > minScale) scale = Math.max(minScale, scale * Math.sqrt(change))
      else if (average > CUT_FRAME && edges > minEdges) limit = Math.max(minEdges, Math.floor((edges * CUT_FRAME) / 2 / average))
    } else if (edges < all) {
      limit = Math.ceil(edges * 1.25)
    } else if (average < FAST_FRAME) {
      if (exact && scale < 1) scale = Math.min(1, scale * 1.25)
      else if (off > this.#quality.off) off = Math.max(this.#quality.off, off / 1.25)
      else if (groups > 0 && walks < walkGroups) walks = Math.min(walkGroups, Math.ceil(walks * 1.25))
    }
    if (scale === this.#scale && off === this.#off && limit === this.#edgeLimit && walks === this.#walkGroups) return
    this.#scale = scale
    this.#off = off
    this.#edgeLimit = limit
    this.#walkGroups = walks
    // Starting between the two limits, so it takes several frames to change again.
    this.#frameTime = TARGET_FRAME
  }
}

// The most that a determinant 1 matrix magnifies any part of the sphere: e^d if it moves the
// centre of the ball by d.
function stretch(m: CMat): number {
  const cosh = Math.max(1, m.reduce((sum, z) => sum + cnormsq(z), 0) / 2)
  return cosh + Math.sqrt(cosh * cosh - 1)
}

// How much room there is for the edges at each level of detail, as in cull.wgsl. Each has to
// start at a multiple of 256 bytes.
function roomFor(edges: number): number {
  return 64 * Math.ceil(edges / 64)
}

function equalBytes(a: ArrayBuffer, b: ArrayBuffer): boolean {
  const [x, y] = [new Uint8Array(a), new Uint8Array(b)]
  return x.length === y.length && x.every((byte, i) => byte === y[i])
}

function faceView(cube: GPUTexture, face: number): GPUTextureView {
  return cube.createView({ dimension: '2d', baseArrayLayer: face, arrayLayerCount: 1 })
}

// Column-major, with depth from 0 to 1.
function viewProjection(right: Vec3, up: Vec3, forward: Vec3, distance: number, aspect: number, above: number): number[] {
  const near = 0.5 * above
  const far = distance + 1.1
  const k = far / (far - near)
  const [sx, sy] = [1 / (TAN_HALF_FOV * aspect), 1 / TAN_HALF_FOV]
  // The eye is at -distance * forward, so only depth has an offset.
  return [
    ...(['x', 'y', 'z'] as const).flatMap(i => [sx * right[i], sy * up[i], k * forward[i], forward[i]]),
    0, 0, k * (distance - near), distance,
  ]
}
