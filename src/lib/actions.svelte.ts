import { CoreWorker, packMatrices, unpackMatrices, type Action, type ActionRequest, type ActionResult } from './core/core'
import { cequal, type CMat } from './math/math'

const FAILED: Record<Action, string> = {
  pinch: 'No tubes to pinch',
  simplify: 'Already as short as possible',
  drop: 'Can’t get to one from here',
}

const same = (a: CMat[], b: CMat[]) => a.length === b.length && a.every((m, i) => m.every((z, j) => cequal(z, b[i][j])))

// Finds paths to move the generators along in Rust, and gives them to `follow`.
export function useActions(read: () => CMat[], follow: (path: CMat[][]) => void) {
  let worker: CoreWorker<ActionRequest, ActionResult> | undefined
  // What the worker was asked about, and if there was nothing to do, why.
  let asked: { action: Action; gens: CMat[] } | undefined = $state.raw()
  let failed: { gens: CMat[]; message: string } | undefined = $state.raw()

  function start(action: Action) {
    if (asked) return
    worker ??= new CoreWorker(({ action, matrices, path: data }) => {
      // It could have been stopped, and then asked about something else.
      if (!asked || action !== asked.action || !same(unpackMatrices(matrices), asked.gens)) return
      const { gens } = asked
      asked = undefined
      if (!same(gens, read())) return
      const all = unpackMatrices(data)
      const count = gens.length
      if (all.length === 0) failed = { gens, message: FAILED[action] }
      else follow(Array.from({ length: all.length / count }, (_, i) => all.slice(count * i, count * (i + 1))))
    })
    asked = { action, gens: $state.snapshot(read()) as CMat[] }
    failed = undefined
    worker.request({ kind: 'action', action, matrices: packMatrices(asked.gens) })
  }

  $effect(() => () => worker?.dispose())

  return {
    start,
    stop() { asked = undefined },
    // Whether it is looking for a path.
    get finding() { return asked !== undefined },
    // What it is doing, or why it couldn't.
    get message() {
      if (asked) return 'Finding a path…'
      return failed && same(failed.gens, read()) ? failed.message : undefined
    },
  }
}
