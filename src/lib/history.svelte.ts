import { allEqual, type CMat } from './math/math'
import { useAnimationTimer } from './utils/useAnimationTimer.svelte'

// The matrices, along with whatever else a change to them also set.
interface Snapshot {
  matrices: CMat[]
  depth?: number
  showIso?: boolean[]
}

export type Control = 'pause' | 'resume' | 'reverse' | 'play'

// How long it takes to go through this many steps of a path, in milliseconds.
const DURATION = 5000
const STEPS = 480
// The most to move by at once, so that it doesn't jump if the page was hidden.
const MAX_FRAME = 100
// Changes are one step until there are none for this long (ms).
const QUIET_MS = 400

interface Step {
  before: Snapshot
  after: Snapshot
  // What is in between, if it is animated, along with both ends.
  path?: Snapshot[]
}

// A step that is part of the way through. It isn't in either list until it gets to an end.
interface Playing {
  step: Step & { path: Snapshot[] }
  way: 1 | -1
  paused: boolean
}

// Remembers every change to the matrices, whatever made it, for going back and forward again. A change can also
// follow a path smoothly, which can be paused, and played again in either direction. `isEntering` is whether they
// are still being typed in.
export function useHistory(read: () => CMat[], write: (to: Snapshot) => void, isEntering: () => boolean) {
  const now = () => $state.snapshot(read()) as CMat[]
  let done: Step[] = $state.raw([])
  let undone: Step[] = $state.raw([])
  // The matrices after the last change remembered.
  let settled: CMat[] = $state.raw(now())
  const changed = $derived(!allEqual(read(), settled))
  // Whether the last move was backwards.
  let backwards = $state(false)

  let playing: Playing | undefined = $state.raw()
  // How far along it is, with a fraction.
  let at = 0
  let pressed = false
  const running = $derived(playing !== undefined && !playing.paused)

  // What can be played from here. After going back, that is forwards if possible, and otherwise the other way round.
  const next = $derived.by((): { step: Playing['step']; way: 1 | -1 } | undefined => {
    if (playing || changed) return undefined
    const [last, first] = [done.at(-1), undone.at(-1)]
    const back = last?.path && { step: { ...last, path: last.path }, way: -1 as const }
    const forward = first?.path && { step: { ...first, path: first.path }, way: 1 as const }
    return backwards ? forward ?? back : back ?? forward
  })

  const timer = useAnimationTimer(time => {
    if (!playing) return timer.stop()
    // It stops if something else changed the matrices.
    if (changed) return leave()
    const { step, way } = playing
    const end = step.path.length - 1
    at = Math.min(Math.max(at + way * STEPS * Math.min(time, MAX_FRAME) / DURATION, 0), end)
    // In between two groups, a cusp would open up.
    jump(step.path[Math.round(at)])
    if (at === (way === 1 ? end : 0)) finish(way)
  })

  function jump(to: Snapshot) {
    write(to)
    settled = to.matrices
  }

  // Takes the next step in one direction off its list, and puts one that is finished on the other.
  function take(way: 1 | -1) {
    if (way === 1) undone = undone.slice(0, -1)
    else done = done.slice(0, -1)
  }

  function put(step: Step, way: 1 | -1) {
    backwards = way === -1
    if (way === 1) done = [...done, step]
    else undone = [...undone, step]
  }

  function remember(step: Step) {
    done = [...done, step]
    undone = []
  }

  // Puts the step that is playing where it belongs at one of its ends.
  function finish(way: 1 | -1) {
    if (!playing) return
    const { step } = playing
    timer.stop()
    playing = undefined
    put(step, way)
  }

  // Something else is about to change, or already has. What was passed through can still be undone.
  function leave() {
    if (!playing) return
    const { step: { before, path } } = playing
    timer.stop()
    playing = undefined
    const middle = Math.round(at)
    undone = []
    if (middle > 0) remember({ before, after: path[middle], path: path.slice(0, middle + 1) })
  }

  // Remembers what has changed since the last time as one step.
  function settle() {
    if (running || !changed) return
    leave()
    const after = now()
    remember({ before: { matrices: settled }, after: { matrices: after } })
    settled = after
  }

  // Makes a change all at once.
  function change(step: Step) {
    leave()
    settle()
    remember(step)
    jump(step.after)
  }

  function play(step: Playing['step'], way: 1 | -1) {
    at = way === 1 ? 0 : step.path.length - 1
    playing = { step, way, paused: false }
    timer.start()
  }

  // Follows a path smoothly.
  function follow(path: Snapshot[]) {
    leave()
    settle()
    undone = []
    play({ before: path[0], after: path[path.length - 1], path }, 1)
  }

  // Pauses or carries on, or else plays what was just played in the other direction.
  function toggle() {
    if (playing) {
      if (playing.paused) timer.start()
      else timer.stop()
      playing = { ...playing, paused: !playing.paused }
    } else if (next) {
      const { step, way } = next
      take(way)
      play(step, way)
    }
  }

  // Goes back or forward by a step, or to one of the ends of the one it is part of the way through.
  function go(way: 1 | -1) {
    settle()
    const step = playing?.step ?? (way === 1 ? undone : done).at(-1)
    if (!step) return
    if (playing) {
      finish(way)
    } else {
      take(way)
      put(step, way)
    }
    jump(way === 1 ? step.after : step.before)
  }

  $effect(() => {
    if (running || !changed) return
    // Reads all of the matrices, so that any change starts the wait again.
    now()
    let wait: ReturnType<typeof setTimeout>
    const later = () => {
      wait = setTimeout(() => (pressed || isEntering() ? later() : settle()), QUIET_MS)
    }
    later()
    return () => clearTimeout(wait)
  })

  $effect(() => {
    const abort = new AbortController()
    const options = { capture: true, signal: abort.signal }
    addEventListener('pointerdown', () => pressed = true, options)
    for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => pressed = false, options)
    return () => abort.abort()
  })

  return {
    change,
    follow,
    undo: () => go(-1),
    redo: () => go(1),
    toggle,
    settle,
    // Whether it is following a path.
    get running() { return running },
    // What `toggle` does.
    get control(): Control | undefined {
      if (playing) return playing.paused ? 'resume' : 'pause'
      return next && (next.way === 1 ? 'play' : 'reverse')
    },
    get canUndo() { return playing !== undefined || changed || done.length > 0 },
    get canRedo() { return !changed && (playing !== undefined || undone.length > 0) },
  }
}
