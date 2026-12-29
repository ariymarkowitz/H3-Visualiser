// Sorts the edges into levels of detail by their size on screen, leaving out
// the ones that can't be seen, and picks the vertices big enough to draw.

struct Draw {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
}

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
// Four levels of detail, then the vertices.
@group(0) @binding(3) var<storage, read_write> draws: array<Draw, 5>;
@group(0) @binding(4) var<storage, read_write> coarse: array<u32>;
@group(0) @binding(5) var<storage, read_write> medium: array<u32>;
@group(0) @binding(6) var<storage, read_write> fine: array<u32>;
@group(0) @binding(7) var<storage, read_write> thick: array<u32>;
@group(0) @binding(8) var<storage, read_write> nodes: array<u32>;

const INDEX_MASK = 0x0fffffffu;

// Clip coordinates are compared with a margin, as edges curve.
fn offScreen(a: vec4f, b: vec4f) -> bool {
  let m = 1.2;
  return (a.x > m * a.w && b.x > m * b.w) || (a.x < -m * a.w && b.x < -m * b.w)
    || (a.y > m * a.w && b.y > m * b.w) || (a.y < -m * a.w && b.y < -m * b.w)
    || (a.w <= 0.0 && b.w <= 0.0);
}

@compute @workgroup_size(64)
fn cullEdges(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&edges)) { return; }
  let edge = edges[i];
  let a = toBall(moved(vertices[edge.x].xyz));
  let b = toBall(moved(vertices[edge.y & INDEX_MASK].xyz));
  if (offScreen(frame.viewProj * vec4f(a, 1.0), frame.viewProj * vec4f(b, 1.0))) { return; }

  let size = distance(a, b) / pixelAt((a + b) / 2.0);
  if (size < 0.5) { return; }
  // Thick enough for the shape of its ends to show, and long enough to see
  // between its vertices.
  let radius = max(tubeRadius(a) / pixelAt(a), tubeRadius(b) / pixelAt(b));
  if (radius > 2.0 * frame.density && size > 5.0 * radius) {
    thick[atomicAdd(&draws[3].instanceCount, 1u)] = i;
  } else if (size < 6.0) {
    coarse[atomicAdd(&draws[0].instanceCount, 1u)] = i;
  } else if (size < 60.0) {
    medium[atomicAdd(&draws[1].instanceCount, 1u)] = i;
  } else {
    fine[atomicAdd(&draws[2].instanceCount, 1u)] = i;
  }
}

@compute @workgroup_size(64)
fn cullNodes(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&vertices)) { return; }
  let p = toBall(moved(vertices[i].xyz));
  let clip = frame.viewProj * vec4f(p, 1.0);
  if (offScreen(clip, clip)) { return; }
  if (!nodeShown(p)) { return; }
  nodes[atomicAdd(&draws[4].instanceCount, 1u)] = i;
}
