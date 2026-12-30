import wasmUrl from './h3_core.wasm?url'
import type { Request, Result } from './core'

// The exports of wasm/src/lib.rs.
type Core = { memory: WebAssembly.Memory } & {
  build_tree(count: number, depth: number, minSize: number, maxVertices: number): void
  move_tree(count: number): number
  build_domain(count: number): void
} & Record<
  | 'input_ptr'
  | 'vertices_ptr' | 'vertex_count' | 'edges_ptr' | 'edge_count' | 'generators_ptr' | 'generator_count' | 'tree_truncated'
  | 'steps_ptr' | 'step_count' | 'face_count' | 'words_ptr' | 'word_count' | 'cancellations_ptr' | 'cancellation_count' | 'grid_ptr' | 'grid_count' | 'points_ptr' | 'point_count' | 'letters_ptr' | 'letter_count' | 'outline_ptr' | 'outline_count' | 'openings_ptr' | 'opening_count' | 'cuts_ptr' | 'cut_count' | 'elements_ptr' | 'base_ptr' | 'domain_complete' | 'limit_set_full' | 'indiscrete_proof' | 'domain_imprecise' | 'class_ptr' | 'class_len' | 'group_guess',
  () => number
>

const core: Promise<Core> = fetch(wasmUrl)
  .then(r => r.arrayBuffer())
  .then(bytes => WebAssembly.instantiate(bytes))
  .then(({ instance }) => instance.exports as unknown as Core)

const STEP_BYTES = 64
const RIM_BYTES = 64
const ELEMENT_BYTES = 64
const OPENING_BYTES = 48
const LETTER_BYTES = 64

function run(core: Core, request: Request): Result {
  // Memory can move when it grows, so views are always made fresh.
  const read = (ptr: number, bytes: number) => core.memory.buffer.slice(ptr, ptr + bytes) as ArrayBuffer

  new Float64Array(core.memory.buffer, core.input_ptr(), request.matrices.length).set(request.matrices)
  const count = request.matrices.length / 8
  const start = performance.now()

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

  core.build_domain(count)
  const openings = read(core.openings_ptr(), OPENING_BYTES * core.opening_count())
  const [name, ...details] = new TextDecoder().decode(read(core.class_ptr(), core.class_len())).split('\n')
  return {
    kind: 'domain',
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
    elements: read(core.elements_ptr(), ELEMENT_BYTES * core.face_count()),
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

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const result = run(await core, data)
  const buffers = result.kind !== 'domain' ? [result.vertices, ...(result.edges ? [result.edges] : [])] : [result.steps, result.words, result.cancellations, result.grid, result.points, result.letters, result.outline, result.openings, result.cuts, result.elements]
  self.postMessage(result, { transfer: buffers })
}
