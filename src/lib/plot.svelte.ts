import { CoreWorker, packMatrices, type PlotRequest, type PlotResult } from './core/core'
import type { CMat, Complex } from './math/math'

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
  #workers: { ask: (request: PlotRequest) => Promise<PlotResult>; dispose: () => void }[]
  #matrices: CMat[]
  #entry: number

  constructor({ matrices, id, elt }: Entry) {
    this.#matrices = matrices
    this.#entry = 4 * id + elt
    const count = Math.min(Math.max((navigator.hardwareConcurrency || 4) - 1, 1), MOST_WORKERS)
    this.#workers = Array.from({ length: count }, () => {
      let answer: (result: PlotResult) => void
      const worker = new CoreWorker<PlotRequest, PlotResult>(result => answer(result))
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

  dispose() {
    for (const worker of this.#workers) worker.dispose()
  }
}

// Tests a coarse grid, then only what is next to a change, on finer and finer ones. Each is given to `show`.
async function find(pool: Pool, show: (plot: Plot) => void) {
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
}

// Plots which values of an entry give a discrete group. It is only shown while it is right.
export function usePlot(read: () => Entry | undefined) {
  let key: string | undefined = $state()
  let plot: Plot | undefined = $state.raw()
  let pool: Pool | undefined = $state.raw()
  const current = $derived.by(() => {
    if (key === undefined) return false
    const entry = read()
    return entry !== undefined && keyOf(entry) === key
  })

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
    find(mine, next => plot = next).then(stop)
  }

  function hide() {
    stop()
    plot = undefined
    key = undefined
  }

  // There is no point in finishing one that isn't right any more.
  $effect(() => {
    if (pool && !current) hide()
  })
  $effect(() => stop)

  return {
    start,
    hide,
    get shown() { return current ? plot : undefined },
    get on() { return current },
  }
}
