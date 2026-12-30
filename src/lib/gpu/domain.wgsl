// Draws the Dirichlet domain: its faces as tinted glass, and its edges, along
// with the curves where it meets the boundary sphere, as lines. There can be
// symbols on the faces, to show how they are glued together.
//
// The faces are flat in the Klein model, where they are divided up, and curve
// when their points are moved to the Poincaré ball.

struct Domain {
  // Undoes the change of base point, then applies the animation.
  isometry: mat4x4f,
  // The color of the lines.
  color: vec3f,
  // Of the faces.
  opacity: f32,
  // Of what is unfinished.
  unfinished: vec3f,
  // How many of the openings are unfinished.
  unfinishedCount: f32,
}

// Matches Rim in wasm/src/domain.rs.
struct Rim {
  p: vec4f,
  q: vec4f,
  centre: vec4f,
  plane: vec4f,
}

// A circle where a face meets the sphere, and an arc of it that is on the edge of an
// opening in the domain. Matches Opening in wasm/src/openings.rs.
struct Opening {
  plane: vec4f,
  // The direction of its middle from that of the circle, and the cosine of half its angle.
  arc: vec4f,
  unfinished: vec4f,
}

// Shows how a face is glued to its pair.
struct Symbol {
  // A hyperboloid point on the face, and unit tangents there.
  middle: vec4f,
  right: vec4f,
  up: vec4f,
  // The last entry is which shape it is.
  color: vec4f,
  // From the middle to each side, as tanh of the distance.
  size: f32,
  mirrored: f32,
}

@group(0) @binding(1) var<uniform> domain: Domain;
@group(0) @binding(2) var<storage, read> rims: array<Rim>;
// The color of the face that each rim belongs to, and 1 if any of the cuts reach the piece of it there.
@group(0) @binding(3) var<storage, read> colors: array<vec4f>;
@group(0) @binding(4) var<storage, read> symbols: array<Symbol>;
@group(0) @binding(5) var shapes: texture_2d_array<f32>;
@group(0) @binding(6) var shapeSampler: sampler;
@group(0) @binding(7) var<storage, read> openings: array<Opening>;
// Planes n·x = off that would cut the domain next, given as (n, off).
@group(0) @binding(8) var<storage, read> cuts: array<vec4f>;

override RINGS: u32 = 12;

const UNFINISHED_OPACITY = 0.85;
// The openings are often tiny, so there is a border around them, this many CSS pixels wide.
const UNFINISHED_BORDER = 2.5;

// The ball point for a Klein point k, where m = 1 - |k|². It is given separately
// because it can't be found accurately from k near the sphere.
fn place(k: vec3f, m: f32) -> vec3f {
  let x = domain.isometry * vec4f(k, 1.0);
  return x.xyz / (x.w + sqrt(max(m, 0.0)));
}

struct FaceVarying {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) color: vec4f,
  // The Klein point.
  @location(3) k: vec3f,
}

// A strip from the centre of the face out to a piece of its outline.
@vertex
fn faceVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceVarying {
  let rim = rims[ii];
  let end = select(rim.p, rim.q, (vi & 1u) == 1u);
  // Closer together near the outline, which may be on the sphere.
  let s = 1.0 - f32(vi >> 1u) / f32(RINGS);
  let g = s * s;
  let inward = end.xyz - rim.centre.xyz;
  let m = end.w + 2.0 * g * dot(end.xyz, inward) - g * g * dot(inward, inward);
  let p = place(end.xyz - g * inward, m);

  // In the ball the face is part of a sphere, or a plane through the origin.
  let plane = domain.isometry * rim.plane;
  return FaceVarying(frame.viewProj * vec4f(p, 1.0), p, plane.xyz - plane.w * p, colors[ii], end.xyz - g * inward);
}

@fragment
fn faceFragment(in: FaceVarying) -> @location(0) vec4f {
  let facing = abs(dot(normalize(in.normal), normalize(frame.eye - in.p)));
  // Denser at a slant, like glass.
  var alpha = domain.opacity * mix(2.2, 1.0, facing);
  var color = in.color.rgb;
  if (in.color.a > 0.0) {
    var past = -1.0;
    for (var i = 0u; i < arrayLength(&cuts); i++) { past = max(past, dot(cuts[i].xyz, in.k) - cuts[i].w); }
    // The buffer is never empty, but a plane of zeros cuts nothing.
    if (past > 1e-5) {
      color = domain.unfinished;
      alpha = UNFINISHED_OPACITY;
    }
  }
  return vec4f(fog(color * mix(0.75, 1.0, facing), in.p, 0.5) * alpha, alpha);
}

struct LineVarying {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
}

@vertex
fn lineVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> LineVarying {
  let rim = rims[ii];
  let a = place(rim.p.xyz, rim.p.w);
  let b = place(rim.q.xyz, rim.q.w);
  let p = select(a, b, vi > 1u);
  let side = normalize(cross(b - a, frame.eye - p) + 1e-12 * frame.right);
  let radius = max(0.5 * tubeRadius(p), 0.8 * frame.density * pixelAt(p));
  let q = p + side * (f32(vi & 1u) * 2.0 - 1.0) * radius;
  return LineVarying(frame.viewProj * vec4f(q, 1.0), p);
}

@fragment
fn lineFragment(in: LineVarying) -> @location(0) vec4f {
  return vec4f(fog(domain.color, in.p, 0.8), 1.0);
}

// Along each side of a symbol.
const SYMBOL_CELLS = 8u;

struct SymbolVarying {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
  @location(1) at: vec2f,
  @location(2) @interpolate(flat) color: vec4f,
}

// A square in the plane of the face, divided up as it is curved in the ball.
@vertex
fn symbolVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SymbolVarying {
  let symbol = symbols[ii];
  var corners = array(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(0u, 1u), vec2u(0u, 1u), vec2u(1u, 0u), vec2u(1u, 1u));
  var corner = corners[vi % 6u];
  // Keeps the front on the outside of the domain.
  if (symbol.mirrored > 0.0) { corner = corner.yx; }
  let cell = vi / 6u;
  let at = vec2f(vec2u(cell % SYMBOL_CELLS, cell / SYMBOL_CELLS) + corner) / f32(SYMBOL_CELLS) * 2.0 - 1.0;
  let k = at * symbol.size;
  let x = domain.isometry * (symbol.middle + k.x * symbol.right + k.y * symbol.up);
  let p = x.xyz / (x.w + sqrt(max(1.0 - dot(k, k), 0.0)));
  return SymbolVarying(frame.viewProj * vec4f(p, 1.0), p, vec2f(at.x, -at.y) * 0.5 + 0.5, symbol.color);
}

@fragment
fn symbolFragment(in: SymbolVarying) -> @location(0) vec4f {
  let alpha = 0.9 * textureSample(shapes, shapeSampler, in.at, u32(in.color.w)).r;
  return vec4f(fog(in.color.rgb, in.p, 0.8) * alpha, alpha);
}

// Whether to draw the far side of the sphere, or the near side.
override FAR: f32 = 0.0;

@vertex
fn openingVertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

// How far a point of the sphere is outside a circle, if the nearest point of the circle is in
// this arc of it. Otherwise it is further than anything can be.
fn arcDistance(opening: Opening, v: vec3f) -> f32 {
  let height = clamp(dot(opening.plane.xyz, v), -1.0, 1.0);
  let side = v - height * opening.plane.xyz;
  if (dot(side, opening.arc.xyz) < opening.arc.w * length(side)) { return 4.0; }
  return acos(height) - acos(opening.plane.w);
}

// Fills the openings of the domain that would change if more faces were found.
@fragment
fn openingFragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let offset = (position.xy - frame.viewport / 2.0) * frame.pixel;
  let ray = frame.forward + offset.x * frame.right - offset.y * frame.up;
  let a = dot(ray, ray);
  let b = dot(ray, frame.eye);
  let disc = b * b - a * frame.outside;
  if (disc <= 0.0) { discard; }
  let root = sqrt(disc);
  let depth = select(frame.outside / (root - b), (root - b) / a, FAR > 0.0);
  if (depth <= 0.0) { discard; }
  let u = normalize(frame.eye + depth * ray);

  // Undoes the isometry. Its inverse is its transpose, but for some signs.
  let moved = vec4f(u, -1.0) * domain.isometry;
  let v = normalize(moved.xyz);
  // Here the sphere is stretched by this much from where it is in the domain.
  let stretch = length(moved.xyz);
  let border = UNFINISHED_BORDER * frame.density * frame.pixel * depth * stretch;
  // The unfinished ones come first, as there are few of them, and most pixels aren't near any.
  let count = u32(domain.unfinishedCount);
  var nearest = 4.0;
  var edge = 4.0;
  var filled = true;
  for (var i = 0u; i < count; i++) {
    let away = arcDistance(openings[i], v);
    if (dot(openings[i].plane.xyz, v) >= openings[i].plane.w) { filled = false; }
    nearest = min(nearest, away);
    edge = min(edge, abs(away));
  }
  // The nearest arc is on the edge of the same opening, so there can't be a nearer finished one.
  for (var i = count; filled && i < arrayLength(&openings); i++) {
    if (dot(openings[i].plane.xyz, v) >= openings[i].plane.w || arcDistance(openings[i], v) < nearest) { filled = false; }
  }
  let alpha = UNFINISHED_OPACITY * select(1.0 - smoothstep(0.6 * border, border, edge), 1.0, filled);
  if (alpha == 0.0) { discard; }
  return vec4f(fog(domain.unfinished, u, 0.5) * alpha, alpha);
}
