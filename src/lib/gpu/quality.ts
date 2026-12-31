export type QualityName = 'high' | 'low'

// How much work to put into the picture.
export interface Quality {
  // The most pixels to draw for each CSS pixel, along each side.
  density: number
  // The shortest edges to look for, by their length in the ball.
  minEdgeSize: number
  // The most vertices to look for at first, and then in the background.
  firstVertices: number
  maxVertices: number
  // With no more edges than this, all of them are drawn as well as they can be, however long it takes.
  minEdges: number
  // How far from its place an edge can be drawn, in pixels, when there is time.
  off: number
  // The lowest resolution while something is moving, as part of the full one.
  minScale: number
  // The most texels along each side of a stored limit set.
  storeSize: number
  // Whether to fill it while something is moving, and not only after.
  storeMoving: boolean
  // For the density map: texels along each side of a face, and the most and fewest groups of walks in a batch.
  densitySize: number
  walkGroups: number
  minWalkGroups: number
  // Rays along each side of a pixel in the inside view, when it is still.
  samples: number
  // Whether the inside view leaves out details far away, even for small domains.
  plain: boolean
}

export const QUALITIES: Record<QualityName, Quality> = {
  high: {
    density: Infinity,
    minEdgeSize: 0.005,
    firstVertices: 100_000,
    maxVertices: 600_000,
    minEdges: 60_000,
    off: 0.3,
    minScale: 0.35,
    storeSize: 1536,
    storeMoving: true,
    densitySize: 512,
    walkGroups: 512,
    minWalkGroups: 256,
    samples: 3,
    plain: false,
  },
  // For phones.
  low: {
    density: 1.5,
    minEdgeSize: 0.015,
    firstVertices: 15_000,
    maxVertices: 15_000,
    minEdges: 5_000,
    // The pixels are larger, so it would be easier to see.
    off: 0.1,
    minScale: 0.25,
    storeSize: 512,
    storeMoving: false,
    densitySize: 256,
    walkGroups: 64,
    minWalkGroups: 16,
    samples: 1,
    plain: true,
  },
}

// Whether this looks like a phone: it is small, and used with a finger.
export const isPhone = () => matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 600px)').matches
