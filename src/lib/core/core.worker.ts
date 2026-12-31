import { ACTIONS, type InsideResult, type Request, type Result } from './core'
import { loadCore, type Core } from './wasm'

const core = loadCore()

const STEP_BYTES = 64
const RIM_BYTES = 64
const FACE_BYTES = 144
const OPENING_BYTES = 48
const LETTER_BYTES = 64
// The parts given by inside_ptr, in order.
const INSIDE_PARTS = ['frames', 'pieces', 'neighbors', 'exits', 'steps', 'nearby', 'sky', 'ruler', 'signs', 'walls', 'scene', 'other'] as const

function run(core: Core, request: Request): Result {
  // Memory can move when it grows, so views are always made fresh.
  const read = (ptr: number, bytes: number) => core.memory.buffer.slice(ptr, ptr + bytes) as ArrayBuffer

  new Float64Array(core.memory.buffer, core.input_ptr(), request.matrices.length).set(request.matrices)
  const count = request.matrices.length / 8
  const start = performance.now()

  if (request.kind === 'action') {
    core.build_path(count, ACTIONS.indexOf(request.action))
    return { kind: 'action', action: request.action, matrices: request.matrices, path: new Float64Array(read(core.path_ptr(), 8 * core.path_len())) }
  }

  if (request.kind === 'plot') {
    const { entry, points } = request
    const discrete = Uint8Array.from({ length: points.length / 2 }, (_, i) => {
      new Float64Array(core.memory.buffer, core.input_ptr(), request.matrices.length).set(points.subarray(2 * i, 2 * i + 2), 2 * entry)
      return +!!core.is_discrete(count)
    })
    return { kind: 'plot', discrete }
  }

  if (request.kind === 'edge') {
    const found = core.cross_edge(count, request.entry, request.to.re, request.to.im, request.any)
    const [re, im] = new Float64Array(read(core.path_ptr(), 8 * core.path_len()))
    return { kind: 'edge', cusp: found === 1, value: found === 2 ? { re, im } : undefined }
  }

  if (request.kind !== 'domain') {
    let moved = 0
    if (request.kind === 'tree') core.build_tree(count, request.depth, request.minSize, request.maxVertices)
    else moved = core.move_tree(count)
    const time = performance.now() - start
    const pairs = new Float32Array(read(core.generators_ptr(), 8 * core.generator_count()))
    const tree = {
      time,
      vertices: read(core.vertices_ptr(), 16 * core.vertex_count()),
      generators: Array.from({ length: pairs.length / 2 }, (_, i) => ({ label: pairs[2 * i], length: pairs[2 * i + 1] })),
      truncated: !!core.tree_truncated(),
    }
    const edges = () => read(core.edges_ptr(), 8 * core.edge_count())
    if (request.kind === 'tree') return { kind: 'tree', ...tree, edges: edges() }
    return { kind: 'move', ...tree, fits: moved > 0, edges: request.edges || moved === 2 ? edges() : undefined }
  }

  core.build_domain(count, request.inside)
  const openings = read(core.openings_ptr(), OPENING_BYTES * core.opening_count())
  const [name, ...details] = new TextDecoder().decode(read(core.class_ptr(), core.class_len())).split('\n')
  return {
    kind: 'domain',
    matrices: request.matrices,
    time: performance.now() - start,
    steps: read(core.steps_ptr(), STEP_BYTES * core.step_count()),
    words: read(core.words_ptr(), 4 * core.word_count()),
    cancellations: read(core.cancellations_ptr(), 4 * core.cancellation_count()),
    grid: read(core.grid_ptr(), 4 * core.grid_count()),
    points: read(core.points_ptr(), 16 * core.point_count()),
    letters: read(core.letters_ptr(), LETTER_BYTES * core.letter_count()),
    outline: read(core.outline_ptr(), RIM_BYTES * core.outline_count()),
    openings,
    unfinished: new Float32Array(openings).filter((x, i) => i % (OPENING_BYTES / 4) === 8 && x > 0).length,
    cuts: read(core.cuts_ptr(), 16 * core.cut_count()),
    faces: read(core.faces_ptr(), FACE_BYTES * core.faces_len()),
    inside: core.inside_len(0) > 0
      ? Object.fromEntries(INSIDE_PARTS.map((name, i) => [name, read(core.inside_ptr(i), core.inside_len(i))])) as unknown as InsideResult
      : undefined,
    base: Array.from(new Float32Array(read(core.base_ptr(), 32))),
    faceCount: core.face_count(),
    complete: !!core.domain_complete(),
    proof: ([undefined, 'jorgensen', 'rotation', 'translations', 'fixed point'] as const)[core.indiscrete_proof()],
    imprecise: !!core.domain_imprecise(),
    type: name ? { name, details: details.map(d => d.split('\t') as [string, string]) } : undefined,
    guess: ([undefined, 'finite', 'singly', 'doubly', 'full', 'part', 'infinite', 'one end'] as const)[core.group_guess()],
    full: !!core.limit_set_full(),
  }
}

function buffers(result: Result): ArrayBuffer[] {
  if (result.kind === 'action') return [result.path.buffer as ArrayBuffer]
  if (result.kind === 'plot') return [result.discrete.buffer as ArrayBuffer]
  if (result.kind === 'edge') return []
  if (result.kind !== 'domain') return [result.vertices, ...(result.edges ? [result.edges] : [])]
  return [result.steps, result.words, result.cancellations, result.grid, result.points, result.letters, result.outline, result.openings, result.cuts, result.faces, ...Object.values(result.inside ?? {})]
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const result = run(await core, data)
  self.postMessage(result, { transfer: buffers(result) })
}
