import type { DomainStyle, LimitSetColor, LimitSetVisibility } from './gpu/renderer'
import { mId, packMatrix, unpackMatrix, type CMat } from './math/math'

const KEYS = [{ m: 'a', show: 'showa' }, { m: 'b', show: 'showb' }] as const

const COLORS: LimitSetColor[] = ['generator', 'plain']
const VISIBILITIES: LimitSetVisibility[] = ['partial', 'full', 'none']
const DOMAIN_STYLES: DomainStyle[] = ['none', 'plain', 'colored']

export interface UrlState {
  matrices: [CMat, CMat]
  // Whether to show the edges of each.
  showIso: boolean[]
  limitSetColor: LimitSetColor
  limitSetVisibility: LimitSetVisibility
  domainStyle: DomainStyle
  // Whether the view is from inside the quotient, and where from; see InsideView.
  inside: boolean
  insideView: number[] | undefined
}

function parseNumbers(raw: string | null, count: number): number[] | undefined {
  if (!raw) return undefined
  const list = raw.split(' ').map(Number)
  return list.length === count && list.every(Number.isFinite) ? list : undefined
}

function parseMatrixParam(raw: string | null): CMat | undefined {
  const list = parseNumbers(raw, 8)
  return list && unpackMatrix(list)
}

function parseOption<T extends string>(raw: string | null, options: T[], fallback = options[0]): T {
  return options.find(x => x === raw) ?? fallback
}

// The limit set is as given, unless the URL says otherwise.
export function parseInitialState(limitSetVisibility: LimitSetVisibility): UrlState {
  const params = new URLSearchParams(window.location.search)
  const matrices: [CMat, CMat] = [mId(), mId()]
  // serializeState always writes the matrices, so without them both isometries start shown.
  const hasState = params.has('a')
  const showIso = [!hasState, !hasState]
  for (let i = 0; i < 2; i++) {
    const m = parseMatrixParam(params.get(KEYS[i].m))
    if (m) {
      matrices[i] = m
      showIso[i] = params.get(KEYS[i].show) === '1'
    }
  }
  const camera = parseNumbers(params.get('camera'), 7)
  return {
    matrices,
    showIso,
    limitSetColor: parseOption(params.get('color'), COLORS),
    limitSetVisibility: parseOption(params.get('limit'), VISIBILITIES, limitSetVisibility),
    domainStyle: parseOption(params.get('domain'), DOMAIN_STYLES),
    inside: params.get('view') === 'inside',
    insideView: camera?.slice(3).some(x => x !== 0) ? camera : undefined,
  }
}

// This has the settings of the view that is open, but not those of the other one.
export function serializeState(state: UrlState): string {
  const params = new URLSearchParams()
  for (let i = 0; i < 2; i++) {
    params.append(KEYS[i].m, packMatrix(state.matrices[i]).join(' '))
    params.append(KEYS[i].show, state.showIso[i] ? '1' : '0')
  }
  if (state.inside) {
    params.append('view', 'inside')
    if (state.insideView) params.append('camera', state.insideView.map(x => +x.toFixed(6)).join(' '))
  } else {
    params.append('color', state.limitSetColor)
    params.append('limit', state.limitSetVisibility)
    params.append('domain', state.domainStyle)
  }
  const url = new URL(window.location.href)
  return `${url.origin}${url.pathname}?${params}`
}
