import { ACTIONS, type Request, type Result } from './core'
import { copies, loadCore, views, type Core } from './wasm'

const core = loadCore()

const OPENING_FLOATS = 12

function run(core: Core, request: Request): Result {
  const { kind, matrices } = request
  const count = matrices.length / 8
  // Memory can move when it grows, so views are always made fresh.
  const write = (data: Float64Array, at = 0) => new Float64Array(core.memory.buffer, core.input_ptr(), matrices.length).set(data, at)
  write(matrices)

  switch (kind) {
    case 'action':
      core.build_path(count, ACTIONS.indexOf(request.action))
      return { kind, action: request.action, matrices, path: new Float64Array(copies(core, 'path').path) }

    case 'plot': {
      const { entry, points } = request
      const discrete = Uint8Array.from({ length: points.length / 2 }, (_, i) => {
        write(points.subarray(2 * i, 2 * i + 2), 2 * entry)
        return core.is_discrete(count)
      })
      return { kind, discrete }
    }

    case 'edge': {
      const found = core.cross_edge(count, request.entry, request.to.re, request.to.im, request.any)
      const [re, im] = new Float64Array(copies(core, 'path').path)
      return { kind, cusp: found === 1, value: found === 2 ? { re, im } : undefined }
    }

    case 'tree': {
      // Making room can replace the buffer, so that has to be done first.
      const room = core.faces_input(request.faces.byteLength)
      new Uint8Array(core.memory.buffer).set(new Uint8Array(request.faces), room)
      core.build_tree(count, request.discrete, request.minSize, request.maxVertices)
      return { kind, ...tree(core), edges: edges(core) }
    }

    case 'move': {
      const moved = core.move_tree(count)
      const wanted = request.edges || moved === 2 ? edges(core) : undefined
      return { kind, ...tree(core), fits: moved > 0, edges: wanted }
    }

    case 'domain': {
      core.build_domain(count, request.inside)
      const { class: text, base, ...parts } = copies(core, 'domain')
      const [name, ...details] = new TextDecoder().decode(text).split('\n')
      const inside = copies(core, 'inside')
      return {
        kind,
        matrices,
        ...parts,
        unfinished: new Float32Array(parts.openings).filter((x, i) => i % OPENING_FLOATS === 8 && x > 0).length,
        inside: inside.frames.byteLength > 0 ? inside : undefined,
        base: [...new Float32Array(base)],
        faceCount: core.face_count(),
        complete: !!core.domain_complete(),
        // The orders of these match Proof and Guess in wasm/src.
        proof: ([undefined, 'jorgensen', 'rotation', 'translations', 'fixed point'] as const)[core.indiscrete_proof()],
        imprecise: !!core.domain_imprecise(),
        type: name ? { name, details: details.map(d => d.split('\t') as [string, string]) } : undefined,
        guess: ([undefined, 'finite', 'singly', 'doubly', 'full', 'part', 'infinite', 'one end'] as const)[core.group_guess()],
        full: !!core.limit_set_full(),
      }
    }
  }
}

const edges = (core: Core) => views(core, 'tree').edges.slice().buffer

// All but the edges, which aren't always wanted.
function tree(core: Core) {
  const { vertices, generators } = views(core, 'tree')
  const pairs = new Float32Array(generators.slice().buffer)
  return {
    vertices: vertices.slice().buffer,
    generators: Array.from({ length: pairs.length / 2 }, (_, i) => ({ label: pairs[2 * i], length: pairs[2 * i + 1] })),
    truncated: !!core.tree_truncated(),
  }
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const result = run(await core, data)
  const inside = result.kind === 'domain' ? Object.values(result.inside ?? {}) : []
  self.postMessage(result, { transfer: [...Object.values(result), ...inside].filter(x => x instanceof ArrayBuffer) })
}
