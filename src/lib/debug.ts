import type { CMat } from './math/math'
import type { Place } from './gpu/renderer'

export interface View {
  settings: Record<string, unknown> & { matrices: [CMat, CMat] }
  place: Place | undefined
}

// How often to look for changes (ms).
const INTERVAL = 250
// How long to wait for the group to be worked out before going to a place in it (ms).
const LOAD_TIME = 1500

declare global {
  interface Window {
    loadView?: (view: View) => Promise<void>
  }
}

// While developing, keeps .claude/view-state.json up to date with what is on the screen, so that it
// can be looked at from outside the browser. window.loadView goes to one of the views in there. This
// does nothing in the built app. Returns what stops it.
export function shareView(read: () => View, setSettings: (settings: View['settings']) => void, setPlace: (place: Place) => void) {
  const hot = import.meta.hot
  if (!hot) return
  const tab = (sessionStorage.viewTab ??= Math.random().toString(36).slice(2, 8))
  let last = ''
  const timer = setInterval(() => {
    const view = read()
    const text = JSON.stringify(view)
    if (text === last || document.hidden) return
    last = text
    hot.send('view-state', {
      tab,
      view: { ...view, size: [innerWidth, innerHeight], pixelRatio: devicePixelRatio, browser: navigator.userAgent },
    })
  }, INTERVAL)
  window.loadView = async ({ settings, place }) => {
    setSettings(settings)
    await new Promise(resolve => setTimeout(resolve, LOAD_TIME))
    if (place) setPlace(place)
  }
  return () => clearInterval(timer)
}
