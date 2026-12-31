import { views, type Core } from './wasm'

// Works out what can be seen from places inside the quotient. It is needed for each picture, so this is
// for the main thread.
export class Camera {
  #core: Core

  constructor(core: Core) {
    this.#core = core
  }

  #input(data: ArrayLike<number>) {
    const at = this.#core.camera_input(data.length)
    new Float64Array(this.#core.memory.buffer, at, data.length).set(data)
  }

  // Takes the scene from an InsideResult.
  load(scene: ArrayBuffer) {
    this.#input(new Float64Array(scene))
    this.#core.camera_load()
  }

  // Moves it to a place, as a real matrix by columns. These are the start of the buffers for the frames, the
  // exits, the steps and the lists of what is nearby. More of those go at `start`. They are only valid
  // until the next time.
  move(place: number[]) {
    this.#input(place)
    return { start: this.#core.camera_move(), ...views(this.#core, 'camera') }
  }
}
