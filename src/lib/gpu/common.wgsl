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

// The corners of a triangle that covers everything being drawn to.
fn screenCorner(i: u32) -> vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

@vertex
fn screenVertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return screenCorner(i);
}

struct CubeVarying {
  @builtin(position) position: vec4f,
  // From -1 to 1 each way, with v going down.
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) face: u32,
}

// For drawing to a face of a cube map.
@vertex
fn cubeVertex(@builtin(vertex_index) i: u32, @builtin(instance_index) face: u32) -> CubeVarying {
  let p = screenCorner(i);
  return CubeVarying(p, vec2f(p.x, -p.y), face);
}

// Matches the look uniforms in renderer.ts.
struct Look {
  opacity: f32,
  outline: f32,
  // The part of the texture drawn to, along each side.
  scale: f32,
}

// Radius of a vertex, in tube radii.
const NODE = 1.7;

fn cmul(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

// The color with these logs of the amounts of light.
fn fromLogs(logs: vec3f) -> vec3f {
  let light = exp(logs);
  return select(1.055 * pow(light, vec3f(1.0 / 2.4)) - 0.055, 12.92 * light, light <= vec3f(0.0031308));
}

// The view ray through a place on the canvas, going a distance of 1 along the view direction.
fn viewRay(position: vec2f) -> vec3f {
  let offset = (position - frame.viewport / 2.0) * frame.pixel;
  return frame.forward + offset.x * frame.right - offset.y * frame.up;
}

// Where a view ray meets the sphere.
struct Hits {
  // Distances along the view direction, which are negative behind the eye, or if it misses.
  near: f32,
  far: f32,
  // The places on the near and far side, which mean nothing if those are negative.
  front: vec3f,
  back: vec3f,
  // Cosine of the angle between the ray and the sphere's normal.
  facing: f32,
}

fn castRay(position: vec2f) -> Hits {
  let ray = viewRay(position);
  let a = dot(ray, ray);
  let b = dot(ray, frame.eye);
  let disc = b * b - a * frame.outside;
  if (disc <= 0.0) { return Hits(-1.0, -1.0, vec3f(0.0), vec3f(0.0), 0.0); }
  let root = sqrt(disc);
  // Avoids cancellation when the eye is close to the sphere.
  let near = frame.outside / (root - b);
  let far = (root - b) / a;
  return Hits(near, far, normalize(frame.eye + near * ray), normalize(frame.eye + far * ray), root / sqrt(a));
}

// How much of the background's color there is at p. It depends on the depth through the ball.
fn fogAt(p: vec3f) -> f32 {
  let depth = dot(p - frame.eye, frame.forward);
  return clamp((depth - frame.distance + 1.0) / 2.0, 0.0, 1.0) * frame.fade;
}

// Fades a color into the background, by up to `strength` times the usual amount.
fn fog(color: vec3f, p: vec3f, strength: f32) -> vec3f {
  return mix(color, frame.background, fogAt(p) * strength);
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
