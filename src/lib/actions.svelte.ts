import { CoreWorker, packMatrices, unpackMatrices, type Action, type ActionRequest, type ActionResult } from './core/core'
import { cequal, type CMat } from './math/math'
import { useAnimationTimer } from './utils/useAnimationTimer.svelte'

// How long a whole path takes, in milliseconds, and how many steps it has.
const DURATION = 7000
const STEPS = 480
// The most to move by at once, so that it doesn't jump if the page was hidden.
const MAX_FRAME = 100

const FAILED: Record<Action, string> = {
  pinch: 'No tubes to pinch',
  simplify: 'Already as short as possible',
  drop: 'Can’t get to one from here',
  'twist 1': 'Can’t twist along that',
  'twist 2': 'Can’t twist along that',
}

const same = (a: CMat[], b: CMat[]) => a.length === b.length && a.every((m, i) => m.every((z, j) => cequal(z, b[i][j])))

// Moves the matrices along a path found in Rust, and back again. It stops if they are changed by anything else.
export function useActions(read: () => CMat[], write: (gens: CMat[]) => void) {
  let worker: CoreWorker<ActionRequest, ActionResult> | undefined
  // The groups passed through by each action done so far, for going back.
  let history: CMat[][][] = $state.raw([])
  // The path being followed, and how far along it is, with a fraction.
  let path: CMat[][] = []
  let at = 0
  let state: 'still' | 'finding' | 'doing' | 'undoing' = $state('still')
  // What the worker was asked about, and if there was nothing to do, why.
  let asked: { action: Action; gens: CMat[] } | undefined
  let failed: { gens: CMat[]; message: string } | undefined = $state.raw()

  const isAt = (gens: CMat[] | undefined) => gens !== undefined && same(gens, read())
  const canUndo = $derived(isAt(history.at(-1)?.at(-1)))

  const timer = useAnimationTimer(time => {
    // In between two groups, a cusp would open up.
    if (!isAt(path[Math.round(at)])) return finish()
    const end = state === 'undoing' ? 0 : path.length - 1
    const move = STEPS * Math.min(time, MAX_FRAME) / DURATION
    at = state === 'undoing' ? Math.max(at - move, end) : Math.min(at + move, end)
    write(path[Math.round(at)])
    if (at === end) finish()
  })

  // What was passed through can be undone, even if it stopped on the way.
  function finish() {
    timer.stop()
    const done = path.slice(0, Math.round(at) + 1)
    if (state !== 'finding' && done.length > 1) history = [...history, done]
    state = 'still'
  }

  function follow(next: 'doing' | 'undoing', groups: CMat[][]) {
    path = groups
    at = next === 'undoing' ? path.length - 1 : 0
    state = next
    if (path.length > 2) return timer.start()
    at = next === 'undoing' ? 0 : 1
    write(path[at])
    finish()
  }

  function start(action: Action) {
    if (state !== 'still') return
    worker ??= new CoreWorker(({ action, matrices, path: data }) => {
      // It could have been stopped, and then asked about something else.
      if (state !== 'finding' || !asked || action !== asked.action || !same(unpackMatrices(matrices), asked.gens)) return
      state = 'still'
      if (!isAt(asked.gens)) return
      const all = unpackMatrices(data)
      const count = asked.gens.length
      if (all.length === 0) failed = { gens: asked.gens, message: FAILED[asked.action] }
      else follow('doing', Array.from({ length: all.length / count }, (_, i) => all.slice(count * i, count * (i + 1))))
    })
    asked = { action, gens: $state.snapshot(read()) as CMat[] }
    failed = undefined
    state = 'finding'
    worker.request({ kind: 'action', action, matrices: packMatrices(asked.gens) })
  }

  function undo() {
    const last = history.at(-1)
    if (state !== 'still' || !canUndo || !last) return
    history = history.slice(0, -1)
    follow('undoing', last)
  }

  // Remembers a change made some other way, so that it can be undone.
  function record(before: CMat[]) {
    if (!isAt(before)) history = [...history, [before, $state.snapshot(read()) as CMat[]]]
  }

  $effect(() => () => worker?.dispose())

  return {
    start,
    undo,
    record,
    stop: finish,
    get running() { return state !== 'still' },
    get canUndo() { return canUndo },
    // To show instead of the prompt.
    get message() {
      if (state === 'finding') return 'Finding the way…'
      return failed && isAt(failed.gens) ? failed.message : undefined
    },
  }
}
