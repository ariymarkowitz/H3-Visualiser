import wasmUrl from './h3_core.wasm?url'

// The results that part_ptr and part_len are for, in order. Matches `part` in wasm/src/lib.rs.
const PARTS = {
  tree: ['vertices', 'edges', 'generators'],
  domain: ['steps', 'words', 'cancellations', 'grid', 'points', 'letters', 'outline', 'openings', 'cuts', 'faces', 'class', 'base', 'faceWords'],
  inside: ['frames', 'pieces', 'neighbors', 'exits', 'steps', 'nearby', 'sky', 'ruler', 'signs', 'walls', 'scene', 'other'],
  path: ['path'],
  camera: ['frame', 'exits', 'steps', 'ranges', 'lists'],
} as const
type Group = keyof typeof PARTS
export type Parts<G extends Group, T> = Record<typeof PARTS[G][number], T>

// The exports of wasm/src/lib.rs.
export type Core = { memory: WebAssembly.Memory } & {
  faces_input(length: number): number
  build_tree(count: number, discrete: boolean, minSize: number, maxVertices: number): void
  move_tree(count: number): number
  build_domain(count: number, inside: boolean): void
  build_path(count: number, action: number): void
  is_discrete(count: number): number
  cross_edge(count: number, entry: number, re: number, im: number, any: boolean): number
  camera_input(count: number): number
  camera_load(): void
  camera_move(): number
  part_ptr(group: number, part: number): number
  part_len(group: number, part: number): number
} & Record<
  'input_ptr' | 'tree_truncated' | 'face_count' | 'domain_complete' | 'domain_imprecise' | 'limit_set_full' | 'indiscrete_proof' | 'group_guess',
  () => number
>

export async function loadCore(): Promise<Core> {
  const bytes = await (await fetch(wasmUrl)).arrayBuffer()
  const { instance } = await WebAssembly.instantiate(bytes)
  return instance.exports as unknown as Core
}

// Views of the last results. They are only valid until something else is called, as memory can move when it grows.
export function views<G extends Group>(core: Core, group: G): Parts<G, Uint8Array<ArrayBuffer>> {
  const g = Object.keys(PARTS).indexOf(group)
  return Object.fromEntries(PARTS[group].map((name, i) => (
    [name, new Uint8Array(core.memory.buffer, core.part_ptr(g, i), core.part_len(g, i))]
  ))) as Parts<G, Uint8Array<ArrayBuffer>>
}

export function copies<G extends Group>(core: Core, group: G): Parts<G, ArrayBuffer> {
  return Object.fromEntries(Object.entries<Uint8Array>(views(core, group)).map(([name, view]) => [name, view.slice().buffer])) as Parts<G, ArrayBuffer>
}
