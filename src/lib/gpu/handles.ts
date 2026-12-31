import { ballImage, rotationBetween, rotationAbout, translationTo } from '../math/h3-math'
import { complex, mequal, minv, mmul, mnormalize, vadd, vcross, vdot, vnorm, vnormalize, vrmul, type CMat, type Vec3 } from '../math/math'
import { gap, TAN_HALF_FOV, type OrbitCamera, type Point } from './camera'

// A vertex next to the one at the origin, or the edge between them. The vertex is where this
// isometry, or its inverse, takes the origin.
interface Handle {
  isometry: number
  inverse: boolean
  // Dragging the vertex moves it, and dragging the edge rolls it.
  part: 'vertex' | 'edge'
}

interface Drag {
  pointer: number
  // Where it is now, on the page.
  at: Point
  handle: Handle
  // What it was at the start.
  gens: CMat[]
  start: Point
  // The isometry that takes the origin to the vertex, and the vertex.
  m: CMat
  vertex: Vec3
  // For an edge, the way across it on screen, and which way that rolls it.
  across: Point
  way: number
  // The last matrix it was changed to, if it has been.
  last?: CMat
}

// How close the pointer has to be, in CSS pixels, with a mouse and with a finger.
const REACH = { vertex: [11, 24], edge: [6, 14] }
// The edges all meet at the origin, so they can't be picked up this near to it.
const NEAR_ORIGIN = 16
// How far it has to move first, so that a click doesn't change anything.
const LEAST_MOVE = 3
// How far to drag to roll an edge by one radian.
const ROLL = 60
// How close to the origin and to the sphere a vertex can be dragged. If it went into the origin,
// there would be nothing left to drag.
const NEAREST = 0.05
const FURTHEST = 0.98
const DECIMALS = 1e4

const CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize']

const round = (x: number) => Math.round(x * DECIMALS) / DECIMALS || 0
const rounded = (m: CMat) => m.map(z => complex(round(z.re), round(z.im))) as CMat
const copy = (m: CMat) => m.map(({ re, im }) => complex(re, im)) as CMat

// Changes the generators by dragging the vertices next to the origin, and the edges to them.
//
// A generator is fixed by where it takes the origin (3 numbers), the direction from the origin to
// where its inverse does (2), and how the edge is rolled (1). So this reaches all of them, except
// those that fix the origin.
export class Handles {
  // What the pointer is over, or is dragging.
  held: Handle | undefined
  // Whether the edges of each isometry are there to drag.
  shown: boolean[] = []
  onchange: ((gens: CMat[]) => void) | undefined
  // Called after a drag that changed something, with what the generators were before.
  ondone: ((before: CMat[]) => void) | undefined

  #element: HTMLElement
  #camera: OrbitCamera
  #canGrab: () => boolean
  #redraw: () => void
  #gens: CMat[] = []
  #drag: Drag | undefined
  // Where the mouse is, if it is over the picture with no buttons held.
  #hover: Point | undefined
  #abort = new AbortController()

  // It has to be able to take events before the camera does, so it listens on the way down.
  constructor(element: HTMLElement, camera: OrbitCamera, canGrab: () => boolean, redraw: () => void) {
    this.#element = element
    this.#camera = camera
    this.#canGrab = canGrab
    this.#redraw = redraw
    const options = { signal: this.#abort.signal, capture: true }
    element.addEventListener('pointerdown', this.#down, options)
    element.addEventListener('pointermove', this.#move, options)
    element.addEventListener('pointerup', this.#release, options)
    element.addEventListener('pointercancel', this.#release, options)
    element.addEventListener('pointerleave', () => {
      this.#hover = undefined
      this.update()
    }, options)
  }

  get dragging(): boolean {
    return this.#drag !== undefined
  }

  dispose() {
    this.#abort.abort()
  }

  set gens(gens: CMat[]) {
    this.#gens = gens.map(copy)
    // Something else changed it.
    const drag = this.#drag
    if (drag && !(gens.length === drag.gens.length && mequal(gens[drag.handle.isometry], drag.last ?? drag.gens[drag.handle.isometry]))) {
      this.#drag = undefined
    }
  }

  // Finds what is under the mouse again, after something has moved.
  update() {
    if (this.#drag) return
    const held = this.#hover && this.#pick(this.#hover, false)
    if (JSON.stringify(held) === JSON.stringify(this.held)) return
    this.#hold(held)
  }

  #hold(handle: Handle | undefined) {
    this.held = handle
    this.#element.style.cursor = !handle ? '' : handle.part === 'vertex' ? 'grab' : this.#edgeCursor(handle)
    this.#redraw()
  }

  #edgeCursor(handle: Handle): string {
    const { x, y } = this.#across(this.#vertex(handle))
    return CURSORS[((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 4) + 4) % 4]
  }

  #matrix({ isometry, inverse }: Handle): CMat {
    const m = mnormalize(this.#gens[isometry])
    return inverse ? minv(m) : m
  }

  #vertex(handle: Handle): Vec3 {
    return ballImage(this.#matrix(handle))
  }

  // Size of a CSS pixel at distance 1 along the view direction.
  get #pixel(): number {
    return (2 * TAN_HALF_FOV) / this.#element.clientHeight
  }

  #at(e: PointerEvent): Point {
    const box = this.#element.getBoundingClientRect()
    return { x: e.clientX - box.x - box.width / 2, y: e.clientY - box.y - box.height / 2 }
  }

  // Where a point in the ball is on screen, from the middle.
  #project(p: Vec3): Point {
    const { right, up, forward, distance } = this.#camera
    const size = (vdot(p, forward) + distance) * this.#pixel
    return { x: vdot(p, right) / size, y: -vdot(p, up) / size }
  }

  // The way across an edge on screen.
  #across(vertex: Vec3): Point {
    const p = this.#project(vertex)
    const length = Math.hypot(p.x, p.y)
    return { x: -p.y / length, y: p.x / length }
  }

  #pick(at: Point, finger: boolean): Handle | undefined {
    if (!this.#canGrab()) return undefined
    const vertices = this.#gens.flatMap((_, isometry) => (this.shown[isometry] ? [false, true] : []).map(inverse => {
      const handle: Handle = { isometry, inverse, part: 'vertex' }
      return { handle, p: this.#vertex(handle) }
    })).filter(({ p }) => vnorm(p) > 1e-3).map(({ handle, p }) => ({ handle, end: this.#project(p) }))
    // If an isometry is its own inverse, they share a vertex, and the first is used.
    const nearest = (all: { handle: Handle; distance: number }[], reach: number) =>
      all.filter(h => h.distance <= reach).sort((a, b) => a.distance - b.distance)[0]?.handle

    const vertex = nearest(vertices.map(({ handle, end }) => ({ handle, distance: gap(end, at) })), REACH.vertex[+finger])
    if (vertex || Math.hypot(at.x, at.y) < NEAR_ORIGIN) return vertex
    // An edge from the origin is straight.
    const edges = vertices.map(({ handle, end }) => {
      const t = (at.x * end.x + at.y * end.y) / (end.x ** 2 + end.y ** 2)
      const distance = t > 0 && t < 1 ? gap({ x: t * end.x, y: t * end.y }, at) : Infinity
      return { handle: { ...handle, part: 'edge' as const }, distance }
    })
    return nearest(edges, REACH.edge[+finger])
  }

  #down = (e: PointerEvent) => {
    if (this.#drag) return this.#giveUp(this.#drag)
    // The same if the first one is already turning the ball.
    if (e.button !== 0 || this.#camera.busy) return
    const start = this.#at(e)
    const handle = this.#pick(start, e.pointerType === 'touch')
    if (!handle) return
    e.stopImmediatePropagation()
    this.#camera.stop()
    this.#element.setPointerCapture(e.pointerId)
    const m = this.#matrix(handle)
    const vertex = ballImage(m)
    const { right, up, forward } = this.#camera
    const across = this.#across(vertex)
    // The near side of the edge follows the pointer.
    const turn = vcross(vertex, vrmul(forward, -1))
    const way = Math.sign(vdot(turn, vadd(vrmul(right, across.x), vrmul(up, -across.y)))) || 1
    this.#drag = { pointer: e.pointerId, at: { x: e.clientX, y: e.clientY }, handle, gens: this.#gens, start, m, vertex, across, way }
    this.#hold(handle)
    if (handle.part === 'vertex') this.#element.style.cursor = 'grabbing'
  }

  // With a second finger it is a pinch, so the first one belongs to the camera as well.
  #giveUp(drag: Drag) {
    this.#drag = undefined
    if (drag.last) this.onchange?.(drag.gens)
    this.#camera.take(drag.pointer, drag.at)
    this.#hold(undefined)
  }

  #move = (e: PointerEvent) => {
    const drag = this.#drag
    const now = this.#at(e)
    if (!drag) {
      this.#hover = e.buttons === 0 && e.pointerType !== 'touch' ? now : undefined
      return this.update()
    }
    if (e.pointerId !== drag.pointer) return
    e.stopImmediatePropagation()
    drag.at = { x: e.clientX, y: e.clientY }
    const { handle, start } = drag
    if (!drag.last && gap(start, now) < LEAST_MOVE) return
    const m = mmul(handle.part === 'vertex' ? this.#shift(drag, now) : this.#roll(drag, now), drag.m)
    drag.last = rounded(handle.inverse ? minv(m) : m)
    this.onchange?.(this.#gens.map((g, i) => i === handle.isometry ? drag.last! : g))
  }

  #release = (e: PointerEvent) => {
    const drag = this.#drag
    if (e.pointerId !== drag?.pointer) return
    e.stopImmediatePropagation()
    this.#drag = undefined
    this.#hover = e.pointerType === 'touch' ? undefined : this.#at(e)
    if (drag.last) this.ondone?.(drag.gens)
    this.#hold(this.#hover && this.#pick(this.#hover, false))
  }

  // Moves the vertex parallel to the screen. The other one, for the inverse, stays in the same
  // direction from the origin, at the same distance as this one.
  #shift({ start, vertex }: Drag, now: Point): CMat {
    const { right, up, forward, distance } = this.#camera
    const along = vdot(vertex, forward)
    const size = (along + distance) * this.#pixel
    let flat = vadd(vadd(vertex, vrmul(forward, -along)), vadd(vrmul(right, (now.x - start.x) * size), vrmul(up, (start.y - now.y) * size)))
    const furthest = Math.max(FURTHEST, vnorm(vertex))
    const room = Math.sqrt(Math.max(furthest ** 2 - along ** 2, 0))
    if (vnorm(flat) > room) flat = vrmul(vnormalize(flat), room)
    let to = vadd(flat, vrmul(forward, along))
    const nearest = Math.min(NEAREST, vnorm(vertex))
    if (vnorm(to) < nearest) to = vrmul(vnorm(to) > 1e-9 ? vnormalize(to) : vnormalize(vertex), nearest)
    return mmul(translationTo(to), mmul(rotationBetween(vertex, to, forward), minv(translationTo(vertex))))
  }

  // Turns everything past the vertex around the edge.
  #roll({ start, vertex, across, way }: Drag, now: Point): CMat {
    const moved = (now.x - start.x) * across.x + (now.y - start.y) * across.y
    return rotationAbout(vertex, way * moved / ROLL)
  }
}
