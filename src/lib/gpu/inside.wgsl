// Draws the quotient of hyperbolic space by the group, as seen from inside it.
//
// Each pixel's line of sight is followed through the Dirichlet domain. Where it leaves through
// a face, it comes back in through the face paired with that one, and carries on. Points are on
// the hyperboloid (x, y, z, t) with t² - x² - y² - z² = 1. From P in the direction D (a unit
// tangent there), the ray is at (P + uD) / √(1 - u²) after a distance of atanh(u), so it meets
// a plane where a linear function of u is 0, and reaches the sphere at infinity at u = 1.

// Matches the uniforms in inside.ts.
struct Inside {
  // The camera's place, and unit tangents there.
  right: vec4f,
  up: vec4f,
  forward: vec4f,
  position: vec4f,
  background: vec3f,
  // Size of a pixel at distance 1 along the view direction.
  pixel: f32,
  foreground: vec3f,
  faceCount: u32,
  viewport: vec2f,
  loopCount: u32,
  // Along each side of a pixel.
  samples: u32,
  // The vertex of the tree, with t negated.
  vertex: vec4f,
  // The loops, and then the edges of the domain.
  pieceCount: u32,
  // How many of the openings are unfinished. They come first.
  unfinishedCount: u32,
  // cosh of how far from the middle an unfinished opening is walled off, or 0 if the domain is
  // finished.
  reach: f32,
}

// Matches Opening in wasm/src/openings.rs.
struct Opening {
  plane: vec4f,
  arc: vec4f,
  unfinished: vec4f,
}

struct Face {
  // Its product with a point is sinh of the distance outside the face.
  plane: vec4f,
  // The color shared with the paired face, and sin²(θ/2) if going through it is a rotation by θ.
  // It is -1 if this is a wall in front of an unfinished part of the domain.
  color: vec4f,
  // Takes this face to the one paired with it.
  pairing: mat4x4f,
  // Where the planes that meet it start and end in the list of neighbors.
  neighbors: vec2f,
}

// A piece of a loop, or an edge or axis, inside the domain.
struct Piece {
  // A point on it, and the unit tangent there, both with t negated.
  start: vec4f,
  along: vec4f,
  // The last entry is the radius.
  color: vec4f,
  // Where it ends each way, as tanh of the distance, and then cosh of how close it gets to the
  // middle of the domain.
  ends: vec4f,
}

@group(0) @binding(0) var<uniform> inside: Inside;
// By how close they get to the middle, so that those too far away for a ray can be skipped.
@group(0) @binding(1) var<storage, read> faces: array<Face>;
// The loops are in that order, and so are the edges.
@group(0) @binding(2) var<storage, read> pieces: array<Piece>;
// Colors for each part of the sphere at infinity, on an octahedral map.
@group(0) @binding(3) var<storage, read> sky: array<u32>;

@group(0) @binding(6) var<storage, read> openings: array<Opening>;
// The planes that meet each face.
@group(0) @binding(7) var<storage, read> neighbors: array<vec4f>;

const SKY_SIZE = 96.0;
const MAX_CROSSINGS = 64;
const EDGE_RADIUS = 0.022;
const BAND = 0.07;
// Edges further than this many faces away are only drawn as strips on the faces.
const ROUND_CROSSINGS = 4;
const SKY_EDGE = 0.008;
const SKY_BAND = 0.045;
const VERTEX_RADIUS = 0.075;
// How far you can see.
const VISIBILITY = 4.2;
const GLASS = 0.09;
// Rays stop when they are this faint. An unfinished domain has so many faces that they stop sooner
// while moving.
const FAINT = 0.02;
const FAINT_MOVING = 0.05;
const AXIS_COLOR = vec3f(1.0, 0.72, 0.1);
// Matches UNFINISHED_COLOR in faces.ts.
const WALL_COLOR = vec3f(1.0, 0.05, 0.55);

@vertex
fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

fn lorentz(a: vec4f, b: vec4f) -> f32 {
  return dot(a.xyz, b.xyz) - a.w * b.w;
}

fn skyColor(v: vec3f) -> vec3f {
  var p = v.xy / (abs(v.x) + abs(v.y) + abs(v.z));
  if (v.z < 0.0) { p = (1.0 - abs(p.yx)) * select(vec2f(-1.0), vec2f(1.0), p >= vec2f(0.0)); }
  let texel = vec2u(clamp((p * 0.5 + 0.5) * SKY_SIZE, vec2f(0.0), vec2f(SKY_SIZE - 1.0)));
  return unpack4x8unorm(sky[texel.y * u32(SKY_SIZE) + texel.x]).rgb;
}

// Lays the picture over the canvas. It uses the top left of its texture.
@group(0) @binding(4) var picture: texture_2d<f32>;
@group(0) @binding(5) var smooth_sampler: sampler;

@fragment
fn show(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(picture));
  let scale = inside.viewport.y / size.y;
  let texel = clamp(position.xy * scale, vec2f(0.5), inside.viewport - 0.5);
  return textureSampleLevel(picture, smooth_sampler, texel / size, 0.0);
}

// How much of a pixel this wide, centred at d, is within r of 0.
fn covered(d: f32, r: f32, width: f32) -> f32 {
  return clamp((min(d + 0.5 * width, r) - max(d - 0.5 * width, -r)) / width, 0.0, 1.0);
}

fn clearness(distance: f32) -> f32 {
  let x = distance / VISIBILITY;
  return exp(-x * x);
}

// How far a point of the sphere is outside a circle, if the nearest point of the circle is in
// this arc of it. Otherwise it is further than anything can be.
fn arcDistance(opening: Opening, v: vec3f) -> f32 {
  let height = clamp(dot(opening.plane.xyz, v), -1.0, 1.0);
  let side = v - height * opening.plane.xyz;
  if (dot(side, opening.arc.xyz) < opening.arc.w * length(side)) { return 4.0; }
  return acos(height) - acos(opening.plane.w);
}

// Whether a point of the sphere is in an unfinished opening of the domain.
fn isUnfinished(v: vec3f) -> bool {
  var nearest = 4.0;
  for (var i = 0u; i < inside.unfinishedCount; i++) {
    if (dot(openings[i].plane.xyz, v) >= openings[i].plane.w) { return false; }
    nearest = min(nearest, arcDistance(openings[i], v));
  }
  if (nearest == 4.0) { return false; }
  // The nearest arc is on the edge of the same opening.
  for (var i = inside.unfinishedCount; i < arrayLength(&openings); i++) {
    if (dot(openings[i].plane.xyz, v) >= openings[i].plane.w || arcDistance(openings[i], v) < nearest) { return false; }
  }
  return true;
}

// Whether a plane is further from the middle than anywhere with this cosh of its distance from it.
fn isBeyond(plane: vec4f, reached: f32) -> bool {
  return plane.w * plane.w > 1.001 * reached * reached - 0.999;
}

fn wall(facing: f32) -> vec3f {
  return WALL_COLOR * (0.4 + 0.6 * clamp(facing, 0.0, 1.0));
}

fn look(offset: vec2f) -> vec3f {
  var P = inside.position;
  var D = (inside.forward + offset.x * inside.right + offset.y * inside.up) / sqrt(1.0 + dot(offset, offset));
  var travelled = 0.0;
  var color = vec3f(0.0);
  // How much light gets through what is in front.
  var through = 1.0;
  let faint = select(FAINT, FAINT_MOVING, inside.reach > 0.0 && inside.samples == 1u);

  for (var n = 0; n < MAX_CROSSINGS; n++) {
    var u = 1.0;
    var hit = -1;
    var past = 0.0;
    // cosh of how far from the middle it gets by u, which is furthest at one of its ends.
    var reached = 1e9;
    for (var i = 0; i < i32(inside.faceCount); i++) {
      let plane = faces[i].plane;
      if (isBeyond(plane, reached)) { break; }
      let speed = dot(plane, D);
      let out = dot(plane, P);
      past = max(past, out);
      if (speed <= 0.0) { continue; }
      let at = max(-out, 0.0) / speed;
      if (at < u) {
        u = at;
        hit = i;
        reached = max(P.w, (P.w + u * D.w) * inverseSqrt(max(1.0 - u * u, 1e-12)));
      }
    }

    // If the domain is unfinished, going through a face can lead out of it, or past a wall.
    if (inside.reach > 0.0 && n > 0 && past > 2e-3 * P.w) {
      return color + through * mix(inside.background, wall(0.5), clearness(travelled));
    }
    // Where it gets far enough from the middle, P.w + uD.w = reach √(1 - u²).
    var far = false;
    if (inside.unfinishedCount > 0u && P.w < inside.reach) {
      let square = inside.reach * inside.reach;
      let A = D.w * D.w + square;
      let B = P.w * D.w;
      let at = (sqrt(B * B - A * (P.w * P.w - square)) - B) / A;
      if (at < u && isUnfinished(normalize(P.xyz + at * D.xyz))) {
        u = at;
        far = true;
      }
    }

    // The loops and the vertex, which are solid.
    var solid = vec3f(0.0);
    var facing = -1.0;
    let count = select(inside.loopCount, inside.pieceCount, n < ROUND_CROSSINGS);
    for (var i = 0u; i < count; i++) {
      let piece = pieces[i];
      if (piece.ends.z > 1.001 * reached) {
        // Skip the rest of the loops, or of the edges.
        if (i >= inside.loopCount) { break; }
        i = inside.loopCount - 1;
        continue;
      }
      let radius = piece.color.w;
      let tube = cosh(radius) * cosh(radius);
      let a = vec2f(-dot(P, piece.start), dot(P, piece.along));
      let b = vec2f(-dot(D, piece.start), dot(D, piece.along));
      let A = b.x * b.x - b.y * b.y + tube;
      let B = a.x * b.x - a.y * b.y;
      let C = a.x * a.x - a.y * a.y - tube;
      let square = B * B - A * C;
      if (square <= 0.0 || C < 0.0) { continue; }
      let at = (-B - sqrt(square)) / A;
      if (at <= 0.0 || at >= u) { continue; }
      let c = a + at * b;
      let along = c.y / c.x;
      if (along < piece.ends.x || along > piece.ends.y) { continue; }
      u = at;
      solid = piece.color.rgb;
      // From the nearest point on the middle of the tube.
      let V = D + at * P;
      let inward = c.x * dot(V, piece.start) + c.y * dot(V, piece.along);
      facing = inward / sqrt((c.x * c.x - c.y * c.y) * (1.0 - at * at)) / sinh(radius);
    }
    let ball = cosh(VERTEX_RADIUS) * cosh(VERTEX_RADIUS);
    let a = -dot(P, inside.vertex);
    let b = -dot(D, inside.vertex);
    let square = a * a * b * b - (b * b + ball) * (a * a - ball);
    if (square > 0.0 && a * a > ball) {
      let at = (-a * b - sqrt(square)) / (b * b + ball);
      if (at > 0.0 && at < u) {
        u = at;
        solid = mix(inside.foreground, vec3f(0.5), 0.5);
        facing = -(b + at * a) / sqrt(1.0 - at * at) / sinh(VERTEX_RADIUS);
      }
    }
    if (facing >= 0.0) {
      travelled += atanh(u);
      let shaded = solid * (0.35 + 0.65 * min(facing, 1.0)) + 0.25 * pow(min(facing, 1.0), 24.0);
      return color + through * mix(inside.background, shaded, clearness(travelled));
    }

    if (far) {
      let X = (P + u * D) * inverseSqrt(1.0 - u * u);
      let V = (D + u * P) * inverseSqrt(1.0 - u * u);
      return color + through * mix(inside.background, wall(V.w / length(X.xyz)), clearness(travelled + atanh(u)));
    }

    if (hit < 0) {
      // Out to infinity. The parts of the sphere there are outlined where they meet a face, and
      // so are all the copies of them, which gather at the limit set.
      let end = P + D;
      let v = vec4f(normalize(end.xyz), 1.0);
      if (inside.unfinishedCount > 0u && isUnfinished(v.xyz)) {
        return color + through * mix(inside.background, wall(1.0), clearness(travelled));
      }
      var edge = -1e9;
      var nearest = 0;
      for (var i = 0; i < i32(inside.faceCount); i++) {
        let out = dot(faces[i].plane, v);
        if (out > edge) {
          edge = out;
          nearest = i;
        }
      }
      let width = inside.pixel / f32(inside.samples) * exp(travelled) / end.w;
      var paint = skyColor(v.xyz);
      paint = mix(paint, faces[nearest].color.rgb, 0.8 * covered(edge, SKY_BAND, width));
      paint = mix(paint, mix(inside.foreground, vec3f(0.5), 0.3), covered(edge, SKY_EDGE, width));
      return color + through * mix(inside.background, paint, clearness(travelled));
    }

    let face = faces[hit];
    let scale = inverseSqrt(max(1.0 - u * u, 1e-12));
    let X = (P + u * D) * scale;
    let V = (D + u * P) * scale;
    travelled += atanh(min(u, 0.999999));
    let clear = clearness(travelled);

    // The width of the ray, where it meets the face.
    let width = inside.pixel / f32(inside.samples) * sinh(travelled) / clamp(dot(face.plane, V), 0.15, 1.0);
    // How far it is to the nearest edge of the face, as sinh of the distance.
    var edge = -1e9;
    for (var j = u32(face.neighbors.x); j < u32(face.neighbors.y); j++) {
      let plane = neighbors[j];
      let cosine = dot(face.plane.xyz, plane.xyz) - face.plane.w * plane.w;
      let sine = 1.0 - cosine * cosine;
      if (sine > 1e-6) { edge = max(edge, dot(plane, X) * inverseSqrt(sine)); }
    }
    edge = asinh(max(-edge, 0.0));
    if (face.color.w < 0.0) {
      let line = mix(inside.foreground, vec3f(0.5), 0.3);
      let paint = mix(wall(dot(face.plane, V)), line, covered(edge, EDGE_RADIUS, width));
      return color + through * mix(inside.background, paint, clear);
    }

    let Y = face.pairing * X;
    let round = sqrt(max(1.0 - pow(edge / EDGE_RADIUS, 2.0), 0.0));
    let core = covered(edge, EDGE_RADIUS, width);
    let band = covered(edge, BAND, width);
    var paint = mix(face.color.rgb, mix(inside.foreground, vec3f(0.5), 0.55 - 0.3 * round), core);
    var alpha = max(core, 0.6 * band);
    if (face.color.w > 0.0) {
      let away = sqrt(max(-lorentz(X, Y) - 1.0, 0.0) / (2.0 * face.color.w));
      let axis = covered(away, 1.3 * EDGE_RADIUS, width);
      paint = mix(paint, AXIS_COLOR, axis);
      alpha = max(alpha, axis);
    }
    // The rest of the face is like tinted glass.
    alpha = max(alpha, GLASS);
    color += through * alpha * mix(inside.background, paint, clear);
    through *= 1.0 - alpha;
    if (through * clear < faint) { break; }

    // On from the paired face, without letting rounding errors build up.
    P = vec4f(Y.xyz, sqrt(1.0 + dot(Y.xyz, Y.xyz)));
    D = face.pairing * V;
    D += lorentz(D, P) * P;
    D *= inverseSqrt(max(lorentz(D, D), 1e-12));
  }
  return color + through * inside.background;
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  var sum = vec3f(0.0);
  let n = f32(inside.samples);
  for (var i = 0u; i < inside.samples; i++) {
    for (var j = 0u; j < inside.samples; j++) {
      let place = floor(position.xy) + (vec2f(f32(i), f32(j)) + 0.5) / n;
      let offset = (place - 0.5 * inside.viewport) * inside.pixel;
      sum += look(vec2f(offset.x, -offset.y));
    }
  }
  return vec4f(sum / (n * n), 1.0);
}
