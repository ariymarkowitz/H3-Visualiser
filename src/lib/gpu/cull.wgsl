// Sorts the edges into levels of detail by how curved they look on screen, leaving
// out the ones that can't be seen, and picks the vertices big enough to draw.

struct Draw {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
}

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
// Each level of detail, then the small vertices and the large ones.
@group(0) @binding(3) var<storage, read_write> draws: array<Draw>;
// The edges at each level in turn. There is room for all of them at every level.
@group(0) @binding(4) var<storage, read_write> visible: array<u32>;
// The small vertices from the start, and the large ones from the end.
@group(0) @binding(5) var<storage, read_write> nodes: array<u32>;
// How opaque the limit set is in front of each part of the canvas. See cover.wgsl.
@group(1) @binding(0) var<storage, read> cover: array<f32>;

const INDEX_MASK = 0x0fffffffu;
// Anything that shows through the limit set less than this is left out.
const BARELY_SEEN = 0.02;
// The same as frame.off, for an edge that is only just seen.
const MOST_OFF = 2.0;

// Clip coordinates are compared with a margin, as edges curve.
fn offScreen(a: vec4f, b: vec4f) -> bool {
  let m = 1.2;
  return (a.x > m * a.w && b.x > m * b.w) || (a.x < -m * a.w && b.x < -m * b.w)
    || (a.y > m * a.w && b.y > m * b.w) || (a.y < -m * a.w && b.y < -m * b.w)
    || (a.w <= 0.0 && b.w <= 0.0);
}

// How wide a tube is drawn at p, in pixels from its middle to its side.
fn drawnRadius(p: vec3f) -> f32 {
  return max(tubeRadius(p) / pixelAt(p), leastRadius());
}

// The lowest opacity of the limit set in front of this rectangle, in pixels from the middle
// of the canvas. Only a few tiles are checked, so it isn't known for a very large one.
fn covered(low: vec2f, high: vec2f) -> f32 {
  let size = max(high.x - low.x, high.y - low.y);
  var tile = TILE;
  var tiles = tileCount(tile);
  var start = 0u;
  while (size > 3.0 * tile) {
    start += tiles.x * tiles.y;
    tile *= 4.0;
    tiles = tileCount(tile);
    if (tile > LARGEST_TILE) { return 0.0; }
  }
  // Upside down, as the tiles go down from the top.
  let corner = vec2f(low.x, -high.y) + frame.viewport / 2.0;
  let first = vec2u(clamp(corner / tile, vec2f(0.0), vec2f(tiles - 1u)));
  let last = vec2u(clamp((corner + high - low) / tile, vec2f(0.0), vec2f(tiles - 1u)));
  var least = 1.0;
  for (var y = first.y; y <= last.y; y++) {
    for (var x = first.x; x <= last.x; x++) {
      least = min(least, cover[start + y * tiles.x + x]);
    }
  }
  return least;
}

@compute @workgroup_size(64)
fn cullEdges(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&edges)) { return; }
  let edge = edges[i];
  let first = vertices[edge.x];
  let second = vertices[edge.y & INDEX_MASK];
  if (!isShown(first) || !isShown(second) || frame.generators[edge.y >> 28u].w < 0.0) { return; }
  let x = moved(first.xyz);
  let y = moved(second.xyz);
  let a = toBall(x);
  let b = toBall(y);
  let clipA = frame.viewProj * vec4f(a, 1.0);
  let clipB = frame.viewProj * vec4f(b, 1.0);
  if (offScreen(clipA, clipB)) { return; }

  let size = distance(a, b) / pixelAt((a + b) / 2.0);
  if (size < 0.5) { return; }

  // How far a straight line between the ends would be from the middle of the edge, or
  // from its sides, in pixels.
  let sum = x + y;
  let middle = toBall(sum / sqrt(max(sum.w * sum.w - dot(sum.xyz, sum.xyz), 1e-12)));
  let start = onScreen(clipA);
  let along = onScreen(clipB) - start;
  let across = onScreen(frame.viewProj * vec4f(middle, 1.0)) - start;
  let bend = length(across - along * clamp(dot(across, along) / max(dot(along, along), 1e-6), 0.0, 1.0));
  let bulge = abs(drawnRadius(middle) - (drawnRadius(a) + drawnRadius(b)) / 2.0);
  // The pieces of a long edge are longer than the rest near its middle.
  let quarter = max(frame.generators[edge.y >> 28u].w, 1e-3) / 4.0;
  let uneven = quarter / tanh(quarter);
  let curve = max(bend, bulge) * uneven * uneven;

  let radius = max(tubeRadius(a) / pixelAt(a), tubeRadius(b) / pixelAt(b));
  let margin = max(radius, leastRadius()) + bend + 1.0;
  let ends = array(onScreen(clipA), onScreen(clipB));
  let seen = 1.0 - covered(min(ends[0], ends[1]) - margin, max(ends[0], ends[1]) + margin);
  if (seen < BARELY_SEEN) { return; }

  // Cutting an edge into n pieces leaves it 1/n² as far out. That is kept to a part of a
  // pixel, or more for an edge that is only just seen through the limit set.
  let tolerance = min(frame.off / seen, max(frame.off, MOST_OFF));
  let pieces = sqrt(curve / tolerance);
  var level = 0u;
  if (radius * min(4.0 * seen, 1.0) > 2.0 * frame.density && size > 5.0 * radius) {
    // Thick enough for the shape of its ends to show, and long enough to see between its
    // vertices.
    // The rounder the ends have to be, the more pieces there are around them too. With n of
    // them they are 1 - cos(π / 2n) too narrow, as a part of the radius.
    let roundness = radius / tolerance;
    if (roundness < 7.5) {
      level = 6u + u32(pieces > 1.0) + u32(pieces > 2.0) + u32(pieces > 4.0);
    } else if (roundness < 30.0) {
      level = 10u + u32(pieces > 3.0) + u32(pieces > 8.0);
    } else {
      level = 13u;
    }
  } else {
    level = u32(pieces > 1.0) + u32(pieces > 2.0) + u32(pieces > 3.0) + u32(pieces > 5.0) + u32(pieces > 9.0);
  }
  let room = (arrayLength(&edges) + 63u) & ~63u;
  visible[level * room + atomicAdd(&draws[level].instanceCount, 1u)] = i;
}

@compute @workgroup_size(64)
fn cullNodes(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&vertices) || !isShown(vertices[i])) { return; }
  let p = toBall(moved(vertices[i].xyz));
  let clip = frame.viewProj * vec4f(p, 1.0);
  if (offScreen(clip, clip)) { return; }
  let held = nodeHeld(i);
  if (!nodeShown(p) && !held) { return; }
  let radius = NODE * drawnRadius(p);
  let seen = 1.0 - covered(onScreen(clip) - radius - 1.0, onScreen(clip) + radius + 1.0);
  if (seen < BARELY_SEEN && !held) { return; }
  let last = arrayLength(&draws) - 1u;
  // How far the sides of an octagon are from the circle around it.
  if (!held && 0.076 * radius < min(frame.off / seen, max(frame.off, MOST_OFF))) {
    nodes[atomicAdd(&draws[last - 1u].instanceCount, 1u)] = i;
  } else {
    nodes[arrayLength(&nodes) - 1u - atomicAdd(&draws[last].instanceCount, 1u)] = i;
  }
}
