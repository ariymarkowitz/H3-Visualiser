import { packMatrix, unpackMatrix, type CMat, type Complex } from '../math/math'
import type { Parts } from './wasm'

export type TreeRequest = {
  kind: 'tree'
  matrices: Float64Array
  // What is known from the domain of this group, or of a similar one: whether the group is discrete, and the
  // words of the faces.
  discrete: boolean
  faces: ArrayBuffer
  // The shortest edges to look for, by their length in the ball.
  minSize: number
  maxVertices: number
}

// Moves the last tree that the same worker found to fit other matrices. It keeps its words, so
// this is much quicker than finding another, but it is only right if they are close.
export type MoveRequest = {
  kind: 'move'
  matrices: Float64Array
  // Whether to return the edges even if they are the same as last time.
  edges: boolean
}

export type DomainRequest = {
  kind: 'domain'
  matrices: Float64Array
  // Whether to also work out what is needed to draw the quotient from inside.
  inside: boolean
}

// The order matches build_path in wasm/src/lib.rs.
export const ACTIONS = ['pinch', 'simplify', 'drop'] as const
export type Action = typeof ACTIONS[number]

// Finds how to change the matrices to do something to the group.
export type ActionRequest = {
  kind: 'action'
  action: Action
  matrices: Float64Array
}

// Finds which values of one entry give a discrete group.
export type PlotRequest = {
  kind: 'plot'
  matrices: Float64Array
  // The number of the entry, counting through both matrices.
  entry: number
  // The values to try, as pairs of real and imaginary parts.
  points: Float64Array
}

// Looks for a geometrically infinite group while changing one entry in a line, from a discrete group to one that
// isn't.
export type EdgeRequest = {
  kind: 'edge'
  matrices: Float64Array
  entry: number
  to: Complex
  // Whether it can be close to a new cusp.
  any: boolean
}

export type Request = TreeRequest | MoveRequest | DomainRequest | ActionRequest | PlotRequest | EdgeRequest

// The buffers hold GPU data; see wasm/src/tree.rs and wasm/src/domain.rs.
export interface TreeResult {
  kind: 'tree'
  vertices: ArrayBuffer
  edges: ArrayBuffer
  // The label is 2 * (index of the matrix), plus 1 for its inverse.
  generators: { label: number; length: number }[]
  truncated: boolean
}

// If a tree was moved. The edges are left out if they haven't changed.
export type MoveResult = Omit<TreeResult, 'kind' | 'edges'> & {
  kind: 'move'
  // False if the matrices give different generators, so the tree couldn't be moved.
  fits: boolean
  edges: ArrayBuffer | undefined
}

export interface ActionResult {
  kind: 'action'
  // What it is for.
  action: Action
  matrices: Float64Array
  // What to change the matrices to at each step, starting with those of the request. Empty if there is
  // nothing to do. If there are only two, one isn't close to the other.
  path: Float64Array
}

export interface PlotResult {
  kind: 'plot'
  // 1 for each value where a Dirichlet domain was found.
  discrete: Uint8Array
}

export interface EdgeResult {
  kind: 'edge'
  // The value of the entry, if it found one.
  value?: Complex
  // If it is close to a new cusp, so it didn't look any further.
  cusp: boolean
}

export type Result = TreeResult | MoveResult | DomainResult | ActionResult | PlotResult | EdgeResult

// What is needed to draw the quotient from inside. The buffers hold GPU data, except for `walls`, `scene` and
// `other`; see wasm/src/inside.rs.
export type InsideResult = Parts<'inside', ArrayBuffer>

export interface DomainResult {
  kind: 'domain'
  // What it is for.
  matrices: Float64Array
  steps: ArrayBuffer
  // The words of the steps.
  words: ArrayBuffer
  // How much the words of each pair of faces cancel.
  cancellations: ArrayBuffer
  // Which steps to try where.
  grid: ArrayBuffer
  points: ArrayBuffer
  // If the group isn't discrete, what to follow random words in to find the limit set.
  letters: ArrayBuffer
  // If the domain isn't complete, this is for a polyhedron containing it. Empty if
  // the group isn't discrete, or no good base point was found.
  outline: ArrayBuffer
  // Where that polyhedron meets the sphere, and which of those places are unfinished.
  openings: ArrayBuffer
  // How many of those are unfinished. They come first.
  unfinished: number
  // Planes that would cut it next.
  cuts: ArrayBuffer
  // How the faces are glued together; see readFaces.
  faces: ArrayBuffer
  // The words of what glues them, for finding the tree.
  faceWords: ArrayBuffer
  // If it was asked for.
  inside: InsideResult | undefined
  base: number[]
  faceCount: number
  // Whether a Dirichlet domain was found, so the group is discrete.
  complete: boolean
  // Proof that the group isn't discrete, if one was found: a pair of elements that
  // breaks Jørgensen's inequality, or a rotation of infinite order.
  proof: 'jorgensen' | 'rotation' | 'translations' | 'fixed point' | undefined
  // Whether there is too much rounding error to say anything about the group.
  imprecise: boolean
  // What kind of group it is, if a domain was found: the rough type, and the labels and
  // values of finer details.
  type: { name: string; details: [string, string][] } | undefined
  // What kind of group it looks like, if there is neither a domain nor a proof.
  guess: 'finite' | 'singly' | 'doubly' | 'full' | 'part' | 'infinite' | 'one end' | undefined
  // Whether the limit set is the whole sphere.
  full: boolean
}

export function packMatrices(gens: CMat[]): Float64Array {
  return Float64Array.from(gens.flatMap(packMatrix))
}

export function unpackMatrices(data: Float64Array): CMat[] {
  return Array.from({ length: data.length / 8 }, (_, i) => unpackMatrix(data, 8 * i))
}

// Runs requests in a worker, one at a time. A request made while another is
// running replaces any that is still waiting, so during fast changes the results
// keep coming and the last one is always for the latest request. The worker is started for the
// first request.
export class CoreWorker<Q extends Request, R extends Result> {
  #worker: Worker | undefined
  #onresult: (result: R) => void
  #busy = false
  #waiting: Q | undefined

  constructor(onresult: (result: R) => void) {
    this.#onresult = onresult
  }

  #start(): Worker {
    const worker = new Worker(new URL('./core.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<R>) => {
      this.#busy = false
      const next = this.#waiting
      this.#waiting = undefined
      if (next) this.request(next)
      this.#onresult(data)
    }
    return worker
  }

  request(request: Q) {
    if (this.#busy) {
      this.#waiting = request
      return
    }
    this.#busy = true
    this.#worker ??= this.#start()
    this.#worker.postMessage(request)
  }

  dispose() {
    this.#worker?.terminate()
  }
}
