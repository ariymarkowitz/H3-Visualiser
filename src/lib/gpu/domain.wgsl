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
}

// Matches Rim in wasm/src/domain.rs.
struct Rim {
  p: vec4f,
  q: vec4f,
  centre: vec4f,
  plane: vec4f,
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
// The color of the face that each rim belongs to.
@group(0) @binding(3) var<storage, read> colors: array<vec4f>;
@group(0) @binding(4) var<storage, read> symbols: array<Symbol>;
@group(0) @binding(5) var shapes: texture_2d_array<f32>;
@group(0) @binding(6) var shapeSampler: sampler;

override RINGS: u32 = 12;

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
  @location(2) @interpolate(flat) color: vec3f,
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
  return FaceVarying(frame.viewProj * vec4f(p, 1.0), p, plane.xyz - plane.w * p, colors[ii].rgb);
}

@fragment
fn faceFragment(in: FaceVarying) -> @location(0) vec4f {
  let facing = abs(dot(normalize(in.normal), normalize(frame.eye - in.p)));
  // Denser at a slant, like glass.
  let alpha = domain.opacity * mix(2.2, 1.0, facing);
  return vec4f(fog(in.color * mix(0.75, 1.0, facing), in.p, 0.5) * alpha, alpha);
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
