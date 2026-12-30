// Matches Frame in renderer.ts.
struct Frame {
  viewProj: mat4x4f,
  // The animation's isometry, acting on hyperboloid points (v, t).
  isometry: mat4x4f,
  eye: vec3f,
  // Size of a pixel at distance 1 along the view direction.
  pixel: f32,
  right: vec3f,
  // |eye|² - 1
  outside: f32,
  up: vec3f,
  // Device pixels per CSS pixel.
  density: f32,
  forward: vec3f,
  distance: f32,
  background: vec3f,
  // How far the far side of the ball fades into the background.
  fade: f32,
  foreground: vec3f,
  // Radius of the tree's tubes at the centre of the ball.
  tube: f32,
  viewport: vec2f,
  // How far from its place an edge can be drawn, in pixels.
  off: f32,
  // The generator whose vertex next to the origin is held, from 1. Negative if it is its edge.
  held: f32,
  // Color, and hyperbolic length of edges, for each generator. The length is negative if they are hidden.
  generators: array<vec4f, 4>,
  // The mark on the vertices to show. See mark in wasm/src/tree.rs.
  shown: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;

// Fades colors by depth through the ball, by up to `strength` times the usual amount.
fn fog(color: vec3f, p: vec3f, strength: f32) -> vec3f {
  let depth = dot(p - frame.eye, frame.forward);
  let amount = clamp((depth - frame.distance + 1.0) / 2.0, 0.0, 1.0) * frame.fade * strength;
  return mix(color, frame.background, amount);
}

// The hyperboloid point (v, t), moved by the animation.
fn moved(v: vec3f) -> vec4f {
  return frame.isometry * vec4f(v, sqrt(1.0 + dot(v, v)));
}

fn toBall(x: vec4f) -> vec3f {
  return x.xyz / (x.w + 1.0);
}

// World size of a pixel at p.
fn pixelAt(p: vec3f) -> f32 {
  return frame.pixel * max(dot(p - frame.eye, frame.forward), 1e-4);
}

// Radius at p of a tube with constant hyperbolic radius.
fn tubeRadius(p: vec3f) -> f32 {
  return frame.tube * max(1.0 - dot(p, p), 0.0);
}

// Whether a vertex isn't hidden, along with the edges to it. The mark comes after its place.
fn isShown(vertex: vec4f) -> bool {
  return (u32(vertex.w) & u32(frame.shown)) != 0u;
}

// Whether a vertex at p is big enough to draw.
fn nodeShown(p: vec3f) -> bool {
  return tubeRadius(p) >= 0.6 * pixelAt(p) * frame.density;
}

// Whether a vertex is held. Those next to the origin come after it, in the order of the generators.
fn nodeHeld(vertex: u32) -> bool {
  return vertex > 0u && frame.held == f32(vertex);
}

// Where a clip position is on screen, in pixels from the middle.
fn onScreen(p: vec4f) -> vec2f {
  return p.xy / max(p.w, 1e-6) * frame.viewport / 2.0;
}

// Thin tubes are drawn at least this many pixels wide from the middle to the side.
fn leastRadius() -> f32 {
  return 0.6 * frame.density;
}

// Pixels along each side of the smallest and largest tiles in cover.wgsl.
const TILE = 8.0;
const LARGEST_TILE = 128.0;

fn tileCount(size: f32) -> vec2u {
  return vec2u(ceil(frame.viewport / size));
}
