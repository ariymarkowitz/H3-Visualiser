import { useEventListener } from 'runed'

type Point = {
  x: number
  y: number
}

type DragState<S> =
  | { dragging: false }
  | { dragging: true; pointer: number; mouse: Point; data: S }

export function useDrag<S>(opts: { onStart: (e: PointerEvent) => S }) {
  let state: DragState<S> = $state({ dragging: false })

  useEventListener(window, 'pointermove', (e: PointerEvent) => {
    if (!state.dragging || e.pointerId !== state.pointer) return
    state.mouse = { x: e.clientX, y: e.clientY }
  })
  useEventListener(window, ['pointerup', 'pointercancel'], (e: PointerEvent) => {
    if (state.dragging && e.pointerId === state.pointer) state = { dragging: false }
  })

  function start(e: PointerEvent) {
    if (state.dragging) return
    // This happens by itself with a mouse. With a finger, it also closes the keyboard.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    state = {
      dragging: true,
      pointer: e.pointerId,
      mouse: { x: e.clientX, y: e.clientY },
      data: opts.onStart(e),
    }
  }

  return {
    get state() { return state },
    start,
  }
}
