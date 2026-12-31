import wasmUrl from './h3_core.wasm?url'

// The exports of wasm/src/lib.rs.
export type Core = { memory: WebAssembly.Memory } & {
  build_tree(count: number, depth: number, minSize: number, maxVertices: number): void
  move_tree(count: number): number
  build_domain(count: number, inside: boolean): void
  build_path(count: number, action: number): void
  is_discrete(count: number): number
  cross_edge(count: number, entry: number, re: number, im: number, any: boolean): number
  inside_ptr(part: number): number
  inside_len(part: number): number
  camera_input(count: number): number
  camera_load(): void
  camera_move(): number
  camera_ptr(part: number): number
  camera_len(part: number): number
} & Record<
  | 'input_ptr'
  | 'vertices_ptr' | 'vertex_count' | 'edges_ptr' | 'edge_count' | 'generators_ptr' | 'generator_count' | 'tree_truncated'
  | 'steps_ptr' | 'step_count' | 'face_count' | 'words_ptr' | 'word_count' | 'cancellations_ptr' | 'cancellation_count' | 'grid_ptr' | 'grid_count' | 'points_ptr' | 'point_count' | 'letters_ptr' | 'letter_count' | 'outline_ptr' | 'outline_count' | 'openings_ptr' | 'opening_count' | 'cuts_ptr' | 'cut_count' | 'faces_ptr' | 'faces_len' | 'path_ptr' | 'path_len' | 'base_ptr' | 'domain_complete' | 'limit_set_full' | 'indiscrete_proof' | 'domain_imprecise' | 'class_ptr' | 'class_len' | 'group_guess',
  () => number
>

export async function loadCore(): Promise<Core> {
  const bytes = await (await fetch(wasmUrl)).arrayBuffer()
  const { instance } = await WebAssembly.instantiate(bytes)
  return instance.exports as unknown as Core
}
