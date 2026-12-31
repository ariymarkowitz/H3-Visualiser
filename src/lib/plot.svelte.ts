import { CoreWorker, packMatrices, type EdgeRequest, type EdgeResult, type PlotRequest, type PlotResult, type Result } from './core/core'
import { cequal, type CMat, type Complex } from './math/math'

// The plot goes from -RANGE to RANGE both ways.
export const RANGE = 3
// It is a grid with this many squares each way, and points at their corners.
const SIZE = 128
// It starts with a grid this many times coarser.
const FIRST = 8
// How many points a worker is given at once.
const CHUNK = 6
const MOST_WORKERS = 8
const ROW = SIZE + 1
const UNKNOWN = 2
// How many edges to look at for a geometrically infinite group, and of those that are close to a new cusp.
const MOST_EDGES = 100
// Those that are closer together than this are likely to be next to the same cusp, so they are left for later.
const SPREAD = 0.12
const MOST_CUSPS = 16
// How many steps there are on the way there.
const STEPS = 240

export interface Entry {
  matrices: CMat[]
  id: number
  elt: number
}

// Which values of an entry give a discrete group, as far as it could tell, by rows from the top left.
export interface Plot {
  row: number
  discrete: Uint8Array
}

const valueAt = (place: number): Complex => ({
  re: (2 * (place % ROW) / SIZE - 1) * RANGE,
  im: (1 - 2 * Math.floor(place / ROW) / SIZE) * RANGE,
})

// What it depends on, which is everything but the entry itself.
const keyOf = ({ matrices, id, elt }: Entry) => JSON.stringify([id, elt, matrices.map((m, i) => m.map(({ re, im }, j) => i === id && j === elt ? 0 : [re, im]))])

class Pool {
  #workers: { ask: <Q extends PlotRequest | EdgeRequest>(request: Q) => Promise<Extract<Result, { kind: Q['kind'] }>>; dispose: () => void }[]
  #matrices: CMat[]
  #entry: number

  constructor({ matrices, id, elt }: Entry) {
    this.#matrices = matrices
    this.#entry = 4 * id + elt
    const count = Math.min(Math.max((navigator.hardwareConcurrency || 4) - 1, 1), MOST_WORKERS)
    this.#workers = Array.from({ length: count }, () => {
      let answer: (result: any) => void
      const worker = new CoreWorker<PlotRequest | EdgeRequest, PlotResult | EdgeResult>(result => answer(result))
      return {
        ask: request => new Promise(resolve => {
          answer = resolve
          worker.request(request)
        }),
        dispose: () => worker.dispose(),
      }
    })
  }

  // Finds the values at these places on the grid. It never finishes if the pool is disposed of.
  async test(places: number[], values: Uint8Array) {
    const matrices = packMatrices(this.#matrices)
    let next = 0
    await Promise.all(this.#workers.map(async worker => {
      while (next < places.length) {
        const some = places.slice(next, next += CHUNK)
        const points = Float64Array.from(some.flatMap(place => {
          const { re, im } = valueAt(place)
          return [re, im]
        }))
        const { discrete } = await worker.ask({ kind: 'plot', matrices, entry: this.#entry, points })
        some.forEach((place, i) => values[place] = discrete[i])
      }
    }))
  }

  // Goes through edges, each from a place that is discrete to one that isn't, for the first with a geometrically
  // infinite group, and gives the value there.
  async land(edges: [number, number][], any = false): Promise<Complex | undefined> {
    const cusps: number[] = []
    const looking = new Set<number>()
    let next = 0
    let first = edges.length
    let value: Complex | undefined
    // The rest can be left as soon as there is nothing before it to wait for.
    await new Promise<void>(resolve => {
      const check = () => { if (next >= first && ![...looking].some(i => i < first)) resolve() }
      check()
      for (const worker of this.#workers) (async () => {
        while (next < first) {
          const i = next++
          looking.add(i)
          const [from, to] = edges[i].map(valueAt)
          const matrices = packMatrices(this.#matrices)
          matrices.set([from.re, from.im], 2 * this.#entry)
          const found = await worker.ask({ kind: 'edge', matrices, entry: this.#entry, to, any })
          looking.delete(i)
          if (found.cusp) cusps.push(i)
          if (found.value && i < first) [first, value] = [i, found.value]
          check()
        }
      })()
    })
    if (value || any) return value
    // Those that are close to a new cusp are only used if there is nothing else.
    return this.land(cusps.sort((a, b) => a - b).slice(0, MOST_CUSPS).map(i => edges[i]), true)
  }

  dispose() {
    for (const worker of this.#workers) worker.dispose()
  }
}

// Tests a coarse grid, then only what is next to a change, on finer and finer ones. Each is given to `show`.
async function find(pool: Pool, show: (plot: Plot) => void): Promise<Uint8Array> {
  const values = new Uint8Array(ROW * ROW).fill(UNKNOWN)
  const lattice = (step: number, end = SIZE) => {
    const line = Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step)
    return line.flatMap(y => line.map(x => y * ROW + x))
  }
  const display = (step: number) => show({
    row: ROW,
    discrete: values.map((_, i) => values[Math.round(Math.floor(i / ROW) / step) * step * ROW + Math.round((i % ROW) / step) * step]),
  })
  await pool.test(lattice(FIRST), values)
  display(FIRST)
  for (let big = FIRST; big > 1; big /= 2) {
    const half = big / 2
    const around = [0, half, big].flatMap(y => [0, half, big].map(x => y * ROW + x))
    let cells = lattice(big, SIZE - big)
    // Finding a change on the side of a square shows that the one next to it has one too.
    while (true) {
      const isMixed = (cell: number) => new Set(around.map(i => values[cell + i]).filter(v => v !== UNKNOWN)).size > 1
      const mixed = cells.filter(isMixed)
      if (mixed.length === 0) break
      const rest = new Set(mixed)
      cells = cells.filter(cell => !rest.has(cell))
      const wanted = new Set(mixed.flatMap(cell => around.map(i => cell + i)).filter(i => values[i] === UNKNOWN))
      await pool.test([...wanted], values)
    }
    for (const cell of cells) for (const i of around) values[cell + i] = values[cell]
    display(half)
  }
  return values
}

// The edges of the grid with only one end discrete, from the closest to a value. Those that are spread out come first.
function edgesFrom(from: Complex, values: Uint8Array) {
  const edges: { edge: [number, number]; middle: Complex; distance: number }[] = []
  const distance = (p: Complex, q: Complex) => Math.hypot(p.re - q.re, p.im - q.im)
  for (let a = 0; a < values.length; a++) {
    for (const [b, fits] of [[a + 1, a % ROW < SIZE], [a + ROW, a < SIZE * ROW]] as const) {
      if (!fits || values[a] === values[b]) continue
      const [p, q] = [valueAt(a), valueAt(b)]
      const middle = { re: (p.re + q.re) / 2, im: (p.im + q.im) / 2 }
      edges.push({ edge: values[a] ? [a, b] : [b, a], middle, distance: distance(middle, from) })
    }
  }
  edges.sort((a, b) => a.distance - b.distance)
  const first: typeof edges = []
  const rest: typeof edges = []
  for (const e of edges) (first.some(f => distance(f.middle, e.middle) < SPREAD) ? rest : first).push(e)
  return [first, rest].flatMap(some => some.slice(0, MOST_EDGES / 2)).map(e => e.edge)
}

// Plots which values of an entry give a discrete group. It is only shown while it is right. It can also find the way
// to a geometrically infinite group at the edge, which it gives to `follow`.
export function usePlot(read: () => Entry | undefined, follow: (path: CMat[][]) => void) {
  let key: string | undefined = $state()
  let plot: Plot | undefined = $state.raw()
  let pool: Pool | undefined = $state.raw()
  let landing: Pool | undefined
  const current = $derived.by(() => {
    if (key === undefined) return false
    const entry = read()
    return entry !== undefined && keyOf(entry) === key
  })

  let finished: Promise<Uint8Array> | undefined
  // The value it is looking for a way from, and why there was none from another.
  let from: Complex | undefined = $state.raw()
  let result: { at: Complex; message: string } | undefined = $state.raw()
  const value = $derived.by(() => {
    const entry = read()
    return entry?.matrices[entry.id][entry.elt]
  })
  const isAt = (z: Complex | undefined) => current && z !== undefined && value !== undefined && cequal(z, value)
  const moving = $derived(isAt(from))

  function stop() {
    pool?.dispose()
    pool = undefined
  }

  function start() {
    const entry = read()
    if (!entry) return
    stop()
    plot = undefined
    key = keyOf(entry)
    const mine = pool = new Pool(entry)
    finished = find(mine, next => plot = next)
    finished.then(stop)
  }

  // The plot carries on.
  function cancel() {
    from = undefined
    landing?.dispose()
    landing = undefined
  }

  async function move(isInfinite: boolean) {
    if (moving) return
    if (!current) start()
    const entry = $state.snapshot(read()) as Entry | undefined
    if (!entry) return
    const { matrices, id, elt } = entry
    const mine = matrices[id][elt]
    result = isInfinite ? { at: mine, message: 'Already on the boundary' } : undefined
    if (isInfinite) return
    from = mine
    const values = await finished!
    if (from !== mine || !moving) return
    landing = new Pool(entry)
    const to = await landing.land(edgesFrom(mine, values))
    if (from !== mine || !moving) return
    cancel()
    if (!to) {
      result = { at: mine, message: 'No boundary to move to' }
      return
    }
    follow(Array.from({ length: STEPS + 1 }, (_, k) => {
      const t = k / STEPS
      const s = t * t * (3 - 2 * t)
      const z = k === STEPS ? to : { re: mine.re + (to.re - mine.re) * s, im: mine.im + (to.im - mine.im) * s }
      return matrices.map((m, i) => i === id ? m.map((w, j) => j === elt ? z : w) as CMat : m)
    }))
  }

  function hide() {
    stop()
    plot = undefined
    key = undefined
    cancel()
  }

  // There is no point in finishing one that isn't right any more.
  $effect(() => {
    if (pool && !current) hide()
  })
  $effect(() => {
    if (from && !moving) cancel()
  })
  $effect(() => () => {
    stop()
    cancel()
  })

  return {
    start,
    hide,
    move,
    cancel,
    // Whether it is looking for where to move to.
    get moving() { return moving },
    // What it is doing, or why it didn't move.
    get message() { return moving ? 'Finding the boundary…' : isAt(result?.at) ? result?.message : undefined },
    get shown() { return current ? plot : undefined },
    get on() { return current },
  }
}
