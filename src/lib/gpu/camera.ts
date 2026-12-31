import { vcross, vadd, vec3, vnormalize, vrmul, type Vec3 } from '../math/math'

// Vertical field of view, as the tangent of half the angle.
export const TAN_HALF_FOV = Math.tan(Math.PI / 8)

const MIN_HEIGHT = 0.005
const MAX_HEIGHT = 12
// Decay constant (ms) of the rotation after a drag is let go.
const GLIDE_MS = 110

export interface Point {
  x: number
  y: number
}

export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// How much closer together two fingers get when one of them moves.
export const pinched = (last: Point, now: Point, other: Point) => Math.max(gap(last, other), 1) / Math.max(gap(now, other), 1)

// The log of how much to zoom out by.
export function scrolled(e: WheelEvent): number {
  // Lines, for mice that report them, are about 16 pixels.
  const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 * e.deltaY : e.deltaY
  // Trackpad pinches arrive as small wheel events with ctrl set.
  return Math.min(Math.max(pixels, -120), 120) * (e.ctrlKey ? 0.01 : 0.002)
}

function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  // Rodrigues' formula, for v perpendicular to axis.
  return vadd(vrmul(v, Math.cos(angle)), vrmul(vcross(axis, v), Math.sin(angle)))
}

// A camera orbiting the unit ball. Dragging turns the ball and scrolling or
// pinching changes the height above its surface, so it can be brought up close.
export class OrbitCamera {
  forward = vec3(0, -1, 0)
  up = vec3(1, 0, 0)
  // Distance from the surface of the ball.
  height = 2
  enabled = true

  #element: HTMLElement
  #onchange: () => void
  #pointers = new Map<number, Point>()
  #velocity = { x: 0, y: 0 }
  #lastMove = 0
  #abort = new AbortController()

  constructor(element: HTMLElement, onchange: () => void) {
    this.#element = element
    this.#onchange = onchange
    const options = { signal: this.#abort.signal }
    element.addEventListener('pointerdown', this.#down, options)
    element.addEventListener('pointermove', this.#move, options)
    element.addEventListener('pointerup', this.#release, options)
    element.addEventListener('pointercancel', this.#release, options)
    element.addEventListener('wheel', this.#wheel, { ...options, passive: false })
  }

  get right(): Vec3 {
    return vcross(this.forward, this.up)
  }

  get distance(): number {
    return 1 + this.height
  }

  get position(): Vec3 {
    return vrmul(this.forward, -this.distance)
  }

  // Continues the rotation after a drag.
  update(dt: number) {
    const { x, y } = this.#velocity
    if (this.#pointers.size > 0 || Math.hypot(x, y) < 0.005) return
    const decay = Math.exp(-dt / GLIDE_MS)
    const distance = GLIDE_MS * (1 - decay)
    this.#turn(x * distance, y * distance)
    this.#velocity = { x: x * decay, y: y * decay }
  }

  // Stops it turning after a drag.
  stop() {
    this.#velocity = { x: 0, y: 0 }
  }

  // Whether it is following a pointer.
  get busy(): boolean {
    return this.#pointers.size > 0
  }

  // Follows a pointer that is already down.
  take(pointer: number, at: Point) {
    this.#pointers.set(pointer, at)
  }

  dispose() {
    this.#abort.abort()
  }

  // Turns by a drag in CSS pixels.
  #turn(dx: number, dy: number) {
    // Up close, the surface follows the pointer. From afar it turns faster.
    const pixel = (2 * TAN_HALF_FOV) / this.#element.clientHeight
    const speed = pixel * this.height * (1 + Math.min(this.height, 1))
    const right = this.right
    this.forward = vnormalize(rotate(this.forward, this.up, -dx * speed))
    this.up = vnormalize(rotate(this.up, right, -dy * speed))
    this.forward = vnormalize(vcross(this.up, this.right))
    this.#onchange()
  }

  #zoom(factor: number) {
    this.height = Math.min(Math.max(this.height * factor, MIN_HEIGHT), MAX_HEIGHT)
    this.#onchange()
  }

  #down = (e: PointerEvent) => {
    if (!this.enabled) return
    this.#element.setPointerCapture(e.pointerId)
    this.#pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.#velocity = { x: 0, y: 0 }
    this.#lastMove = e.timeStamp
  }

  #move = (e: PointerEvent) => {
    const last = this.#pointers.get(e.pointerId)
    if (!last) return
    const now = { x: e.clientX, y: e.clientY }
    const other = [...this.#pointers].find(([id]) => id !== e.pointerId)?.[1]
    this.#pointers.set(e.pointerId, now)
    if (other) return this.#zoom(pinched(last, now, other))
    const [dx, dy] = [now.x - last.x, now.y - last.y]
    const dt = Math.max(e.timeStamp - this.#lastMove, 1)
    this.#lastMove = e.timeStamp
    const mix = 1 - Math.exp(-dt / 40)
    this.#velocity.x += (dx / dt - this.#velocity.x) * mix
    this.#velocity.y += (dy / dt - this.#velocity.y) * mix
    this.#turn(dx, dy)
  }

  #release = (e: PointerEvent) => {
    this.#pointers.delete(e.pointerId)
    // Held still before letting go.
    if (e.timeStamp - this.#lastMove > 60) this.#velocity = { x: 0, y: 0 }
    this.#onchange()
  }

  #wheel = (e: WheelEvent) => {
    if (!this.enabled) return
    e.preventDefault()
    this.#zoom(Math.exp(scrolled(e)))
  }
}
