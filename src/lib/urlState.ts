import { mId, type CMat } from './math/math'

const KEYS = [{ m: 'a', show: 'showa' }, { m: 'b', show: 'showb' }] as const

export const MIN_DEPTH = 1
export const MAX_DEPTH = 20
export const DEFAULT_DEPTH = 10

export interface UrlState {
  depth: number
  matrices: [CMat, CMat]
  // Whether to show the edges of each.
  showIso: boolean[]
}

function parseMatrixParam(raw: string | null): CMat | undefined {
  if (!raw) return undefined
  const list = raw.split(' ').map(Number)
  if (list.length !== 8 || !list.every(Number.isFinite)) return undefined
  return Array.from({length: 4}, (_, i) => ({re: list[2*i], im: list[2*i+1]})) as CMat
}

export function parseInitialState(): UrlState {
  const params = new URLSearchParams(window.location.search)
  const d = Number(params.get('d'))
  const matrices: [CMat, CMat] = [mId(), mId()]
  // serializeState always writes 'd', so without it both isometries start shown.
  const hasState = params.has('d')
  const showIso = [!hasState, !hasState]
  for (let i = 0; i < 2; i++) {
    const m = parseMatrixParam(params.get(KEYS[i].m))
    if (m) {
      matrices[i] = m
      showIso[i] = params.get(KEYS[i].show) === '1'
    }
  }
  return {
    depth: Number.isInteger(d) && d >= MIN_DEPTH && d <= MAX_DEPTH ? d : DEFAULT_DEPTH,
    matrices,
    showIso,
  }
}

export function serializeState(state: UrlState): string {
  const params = new URLSearchParams()
  params.append('d', state.depth.toString())
  for (let i = 0; i < 2; i++) {
    params.append(KEYS[i].m, state.matrices[i].flatMap(z => [z.re, z.im]).join(' '))
    params.append(KEYS[i].show, state.showIso[i] ? '1' : '0')
  }
  const url = new URL(window.location.href)
  return `${url.origin}${url.pathname}?${params}`
}
