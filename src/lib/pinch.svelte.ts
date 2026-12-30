import { CoreWorker, packMatrices, unpackMatrices, type PinchRequest, type PinchResult } from './core/core'
import { cequal, type CMat } from './math/math'
import { useAnimationTimer } from './utils/useAnimationTimer.svelte'

// How long it takes, in milliseconds.
const DURATION = 7000
// The most to move by at once, so that it doesn't jump if the page was hidden.
const MAX_FRAME = 100

const same = (a: CMat[], b: CMat[]) => a.length === b.length && a.every((m, i) => m.every((z, j) => cequal(z, b[i][j])))

// Pinches the tubes of the quotient down to cusps, by moving the matrices along a path found in Rust, or back again.
// It gives up if they are changed by anything else.
export function usePinch(read: () => CMat[], write: (gens: CMat[]) => void) {
  let worker: CoreWorker<PinchRequest, PinchResult> | undefined
  // The groups on the way. If there is only one, there is nothing to pinch.
  let path: CMat[][] = $state.raw([])
  let state: 'still' | 'finding' | 'pinching' | 'undoing' = $state('still')
  // Which of those it is at, with a fraction.
  let at = 0
  let shown: CMat[] = []
  // What the worker was asked about.
  let asked: CMat[] = []

  const isAt = (gens: CMat[] | undefined) => gens !== undefined && same(gens, read())
  const pinched = $derived(path.length > 1 && isAt(path[path.length - 1]))
  const nothing = $derived(path.length === 1 && isAt(path[0]))

  const timer = useAnimationTimer(time => {
    if (!isAt(shown)) return stop()
    const last = path.length - 1
    at = Math.min(Math.max(at + (state === 'undoing' ? -1 : 1) * last * Math.min(time, MAX_FRAME) / DURATION, 0), last)
    // In between two of them, a cusp would open up.
    shown = path[Math.round(at)]
    write(shown)
    if (at === (state === 'undoing' ? 0 : last)) stop()
  })

  function stop() {
    timer.stop()
    state = 'still'
  }

  function start(from: number, next: 'pinching' | 'undoing') {
    at = from
    shown = path[from]
    state = next
    timer.start()
  }

  function toggle() {
    if (state !== 'still') return stop()
    if (pinched) return start(path.length - 1, 'undoing')
    // If it was stopped on the way, it goes on from there.
    const index = path.length > 1 ? path.findIndex(isAt) : -1
    if (index >= 0) return start(index, 'pinching')
    worker ??= new CoreWorker(({ matrices, path: data }) => {
      // It could have been stopped, and then asked about something else.
      if (state !== 'finding' || !same(unpackMatrices(matrices), asked)) return
      state = 'still'
      const all = unpackMatrices(data)
      const count = asked.length
      path = all.length > 0 ? Array.from({ length: all.length / count }, (_, i) => all.slice(count * i, count * (i + 1))) : [asked]
      if (all.length > 0 && isAt(asked)) start(0, 'pinching')
    })
    asked = $state.snapshot(read()) as CMat[]
    state = 'finding'
    worker.request({ kind: 'pinch', matrices: packMatrices(asked) })
  }

  $effect(() => () => worker?.dispose())

  return {
    toggle,
    get label() {
      if (state === 'finding') return 'Finding tubes…'
      if (state !== 'still') return 'Stop'
      return pinched ? 'Undo pinch' : nothing ? 'No tubes to pinch' : 'Pinch tubes to cusps'
    },
    get nothing() { return nothing },
  }
}
