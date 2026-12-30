// Draws the quotient of hyperbolic space by the group, as seen from inside it.
//
// Each pixel's line of sight is followed through the Dirichlet domain. Where it leaves through
// a face, it comes back in through the face paired with that one, and carries on. Points are on
// the hyperboloid (x, y, z, t) with t² - x² - y² - z² = 1. From P in the direction D (a unit
// tangent there), the ray is at (P + uD) / √(1 - u²) after a distance of atanh(u), so it meets
// a plane where a linear function of u is 0, and reaches the sphere at infinity at u = 1.

// Matches the uniforms in inside.ts.
struct Inside {
  background: vec3f,
  // Size of a pixel at distance 1 along the view direction.
  pixel: f32,
  foreground: vec3f,
  // How many planes a ray can leave by: the faces, and the walls in front of unfinished parts.
  planeCount: u32,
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

// Somewhere to measure positions from: the camera, or a point on a face. Numbers stay small near it,
// so rounding errors do too. Gluing two faces takes the frame of one to the frame of the other, so
// going through a face doesn't change a position in its frame.
struct Frame {
  toDomain: mat4x4f,
  // The rest is for a face, seen from its frame.
  // The product of the plane with a point is sinh of the distance outside the face.
  plane: vec4f,
  // The color shared with the paired face, and sin²(θ/2) if going through it is a rotation by θ.
  color: vec4f,
  // That rotation.
  turn: mat4x4f,
  // Where the planes that meet it start and end in the list of neighbors.
  neighbors: vec2f,
  // The frame to carry on in from the other side.
  next: f32,
}

struct Step {
  toFace: mat4x4f,
  // The frame of that face, or -1 if there is no way through.
  face: f32,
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
// The camera's comes first.
@group(0) @binding(1) var<storage, read> frames: array<Frame>;
// The loops are in order of how close they get to the middle of the domain, and so are the edges.
@group(0) @binding(2) var<storage, read> pieces: array<Piece>;
// Colors for each part of the sphere at infinity, on an octahedral map.
@group(0) @binding(3) var<storage, read> sky: array<u32>;

@group(0) @binding(6) var<storage, read> openings: array<Opening>;
// The planes that meet each face, in its frame.
@group(0) @binding(7) var<storage, read> neighbors: array<vec4f>;
// For each frame, all of the planes, by how close they get to it. So those too far away for a ray
// can be skipped.
@group(0) @binding(8) var<storage, read> exits: array<vec4f>;
// What takes the frame to that of each of those.
@group(0) @binding(9) var<storage, read> steps: array<Step>;
// For each frame and each cell of the directions from it, the start and end of a list in here of
// the planes that a ray going there could leave by.
@group(0) @binding(10) var<storage, read> nearby: array<u32>;

const SKY_SIZE = 96.0;
// These match frames.ts.
const GRID = 3;
const CELLS = 6 * GRID * GRID;
const MAX_CROSSINGS = 64;
const EDGE_RADIUS = 0.022;
const BAND = 0.07;
// Edges further than this many faces away are only drawn as strips on the faces.
const ROUND_CROSSINGS = 4;
// Or in an unfinished domain, which has many small faces, those further than this distance.
const ROUND_DISTANCE = 1.5;
const SKY_EDGE = 0.008;
const SKY_BAND = 0.045;
const VERTEX_RADIUS = 0.075;
// How far you can see. It is less in an unfinished domain, as there are so many faces in the way.
const VISIBILITY = 4.2;
const VISIBILITY_UNFINISHED = 4.2;
// How much of the light each face stops. In an unfinished domain, it goes up to the second of these
// far away, so that a ray doesn't go through too many.
const GLASS = 0.09;
const GLASS_FAR = 0.22;
// Rays fade out, and stop when they are this faint. An unfinished domain has so many faces that they
// stop sooner.
const FAINT = 0.02;
const FAINT_UNFINISHED = 0.05;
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

fn fog(distance: f32) -> f32 {
  let x = distance / select(VISIBILITY, VISIBILITY_UNFINISHED, inside.reach > 0.0);
  return exp(-x * x);
}

// How much something shows at this distance. It fades out by where the ray would stop, so that
// there isn't an edge there.
fn clearness(distance: f32, through: f32, faint: f32) -> f32 {
  let clear = fog(distance);
  return clear * smoothstep(faint, 3.0 * faint, through * clear);
}

// How far a point of the sphere is outside a circle, if the nearest point of the circle is in
// this arc of it. Otherwise it is further than anything can be.
fn arcDistance(opening: Opening, v: vec3f) -> f32 {
  let height = clamp(dot(opening.plane.xyz, v), -1.0, 1.0);
  let side = v - height * opening.plane.xyz;
  if (dot(side, opening.arc.xyz) < opening.arc.w * length(side)) { return 4.0; }
  return acos(height) - acos(opening.plane.w);
}

// Whether a point of the domain is towards an unfinished opening, given its direction from the middle
// and coth of the distance. Near the edge of the opening, the direction can be a little outside.
fn isUnfinished(v: vec3f, coth: f32) -> bool {
  var nearest = 4.0;
  for (var i = 0u; i < inside.unfinishedCount; i++) {
    if (dot(openings[i].plane.xyz, v) >= coth * openings[i].plane.w) { return false; }
    nearest = min(nearest, arcDistance(openings[i], v));
  }
  if (nearest == 4.0) { return false; }
  // The nearest arc is on the edge of the same opening.
  for (var i = inside.unfinishedCount; i < arrayLength(&openings); i++) {
    if (dot(openings[i].plane.xyz, v) >= coth * openings[i].plane.w || arcDistance(openings[i], v) < nearest) { return false; }
  }
  return true;
}

// Which cell of a grid on the sides of a cube this direction is in.
fn cellOf(v: vec3f) -> i32 {
  let a = abs(v);
  var side = 0;
  var p = v;
  if (a.y > a.x && a.y >= a.z) {
    side = 2;
    p = v.yzx;
  } else if (a.z > a.x) {
    side = 4;
    p = v.zxy;
  }
  if (p.x < 0.0) { side++; }
  let at = vec2i(clamp((p.yz / abs(p.x) * 0.5 + 0.5) * f32(GRID), vec2f(0.0), vec2f(f32(GRID) - 1.0)));
  return (side * GRID + at.y) * GRID + at.x;
}

// How far from the origin planes can be reached, as sinh, from cosh of the distance there. It has room
// for rounding errors.
fn planeReach(reached: f32) -> f32 {
  return sqrt(max(1.001 * reached * reached - 0.999, 0.0));
}

fn wall(facing: f32) -> vec3f {
  return WALL_COLOR * (0.4 + 0.6 * clamp(facing, 0.0, 1.0));
}

fn look(offset: vec2f) -> vec3f {
  // The ray in the current frame, which starts as the camera's.
  var frame = 0;
  var P = vec4f(0.0, 0.0, 0.0, 1.0);
  var D = vec4f(normalize(vec3f(offset, -1.0)), 0.0);
  var travelled = 0.0;
  var color = vec3f(0.0);
  // How much light gets through what is in front.
  var through = 1.0;
  let count = i32(inside.planeCount);
  let faint = select(FAINT, FAINT_UNFINISHED, inside.reach > 0.0);

  for (var n = 0; n < MAX_CROSSINGS; n++) {
    let row = frame * count;
    var u = 1.0;
    var hit = -1;
    var past = 0.0;
    // How far from the frame it gets by u, which is furthest at one of its ends.
    var limit = 1e9;
    let list = 2 * (frame * CELLS + cellOf(P.xyz + D.xyz));
    for (var k = nearby[list]; k < nearby[list + 1]; k++) {
      let i = i32(nearby[k]);
      let plane = exits[row + i];
      if (-plane.w > limit) { break; }
      let speed = dot(plane, D);
      let out = dot(plane, P);
      past = max(past, out);
      // This is false if it is moving away from the plane.
      if (max(-out, 0.0) < u * speed) {
        u = max(-out, 0.0) / speed;
        hit = i;
        limit = planeReach(max(P.w, (P.w + u * D.w) * inverseSqrt(max(1.0 - u * u, 1e-12))));
      }
    }

    // If the domain is unfinished, going through a face can lead out of it, or past a wall.
    if (inside.reach > 0.0 && n > 0 && past > 2e-3 * P.w) {
      return color + through * mix(inside.background, wall(0.5), clearness(travelled, through, faint));
    }
    // The ray in the domain.
    let Q = frames[frame].toDomain * P;
    let E = frames[frame].toDomain * D;
    // Where it gets far enough from the middle, Q.w + uE.w = reach √(1 - u²).
    var far = false;
    if (inside.unfinishedCount > 0u && Q.w < inside.reach) {
      let square = inside.reach * inside.reach;
      let A = E.w * E.w + square;
      let B = Q.w * E.w;
      let at = (sqrt(B * B - A * (Q.w * Q.w - square)) - B) / A;
      if (at < u && isUnfinished(normalize(Q.xyz + at * E.xyz), inside.reach / sqrt(square - 1.0))) {
        u = at;
        far = true;
      }
    }

    // The loops and the vertex, which are solid.
    var solid = vec3f(0.0);
    var facing = -1.0;
    let hasRound = select((n < ROUND_CROSSINGS), (travelled < ROUND_DISTANCE), (inside.reach > 0.0));
    let pieceCount = select(inside.loopCount, inside.pieceCount, hasRound);
    let reached = 1.001 * max(Q.w, (Q.w + u * E.w) * inverseSqrt(max(1.0 - u * u, 1e-12)));
    for (var i = 0u; i < pieceCount; i++) {
      let piece = pieces[i];
      if (piece.ends.z > reached) {
        // Skip the rest of the loops, or of the edges.
        if (i >= inside.loopCount) { break; }
        i = inside.loopCount - 1;
        continue;
      }
      let radius = piece.color.w;
      let tube = cosh(radius) * cosh(radius);
      let a = vec2f(-dot(Q, piece.start), dot(Q, piece.along));
      let b = vec2f(-dot(E, piece.start), dot(E, piece.along));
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
      let V = E + at * Q;
      let inward = c.x * dot(V, piece.start) + c.y * dot(V, piece.along);
      facing = inward / sqrt((c.x * c.x - c.y * c.y) * (1.0 - at * at)) / sinh(radius);
    }
    let ball = cosh(VERTEX_RADIUS) * cosh(VERTEX_RADIUS);
    let a = -dot(Q, inside.vertex);
    let b = -dot(E, inside.vertex);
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
      return color + through * mix(inside.background, shaded, clearness(travelled, through, faint));
    }

    if (far) {
      let X = (Q + u * E) * inverseSqrt(1.0 - u * u);
      let V = (E + u * Q) * inverseSqrt(1.0 - u * u);
      return color + through * mix(inside.background, wall(V.w / length(X.xyz)), clearness(travelled + atanh(u), through, faint));
    }

    if (hit < 0) {
      // Out to infinity. The parts of the sphere there are outlined where they meet a face, and
      // so are all the copies of them, which gather at the limit set.
      let end = Q + E;
      let v = normalize(end.xyz);
      if (inside.unfinishedCount > 0u && isUnfinished(v, 1.0)) {
        return color + through * mix(inside.background, wall(1.0), clearness(travelled, through, faint));
      }
      var edge = -1e9;
      var nearest = 0;
      for (var i = 0; i < count; i++) {
        let out = dot(exits[row + i], P + D);
        if (out > edge) {
          edge = out;
          nearest = i;
        }
      }
      edge /= end.w;
      let width = inside.pixel / f32(inside.samples) * exp(travelled) / end.w;
      var paint = skyColor(v);
      let face = i32(steps[row + nearest].face);
      if (face >= 0) { paint = mix(paint, frames[face].color.rgb, 0.8 * covered(edge, SKY_BAND, width)); }
      paint = mix(paint, mix(inside.foreground, vec3f(0.5), 0.3), covered(edge, SKY_EDGE, width));
      return color + through * mix(inside.background, paint, clearness(travelled, through, faint));
    }

    let scale = inverseSqrt(max(1.0 - u * u, 1e-12));
    var X = (P + u * D) * scale;
    var V = (D + u * P) * scale;
    travelled += atanh(min(u, 0.999999));
    let clear = clearness(travelled, through, faint);
    // The width of the ray, for each unit of distance across it.
    let thickness = inside.pixel / f32(inside.samples) * sinh(travelled);
    let line = mix(inside.foreground, vec3f(0.5), 0.3);

    let next = i32(steps[row + hit].face);
    if (next < 0) {
      let plane = exits[row + hit];
      var edge = -1e9;
      for (var i = 0; i < count; i++) {
        if (i == hit) { continue; }
        // These are dot products of planes, so they need the sign of the last entry.
        let other = exits[row + i];
        let cosine = lorentz(plane, other);
        let sine = 1.0 - cosine * cosine;
        if (sine > 1e-6) { edge = max(edge, dot(other, X) * inverseSqrt(sine)); }
      }
      let away = dot(plane, V);
      let core = covered(asinh(max(-edge, 0.0)), EDGE_RADIUS, thickness / clamp(away, 0.15, 1.0));
      return color + through * mix(inside.background, mix(wall(away), line, core), clear);
    }

    // On in the frame of the face, without letting rounding errors build up.
    let toFace = steps[row + hit].toFace;
    X = toFace * X;
    V = toFace * V;
    X.w = sqrt(1.0 + dot(X.xyz, X.xyz));
    V += lorentz(V, X) * X;
    V *= inverseSqrt(max(lorentz(V, V), 1e-12));
    let plane = frames[next].plane;
    let paired = frames[next].color;

    // How far it is to the nearest edge of the face, as sinh of the distance.
    var edge = -1e9;
    let between = vec2u(frames[next].neighbors);
    for (var j = between.x; j < between.y; j++) {
      let other = neighbors[j];
      let cosine = lorentz(plane, other);
      let sine = 1.0 - cosine * cosine;
      if (sine > 1e-6) { edge = max(edge, dot(other, X) * inverseSqrt(sine)); }
    }
    edge = asinh(max(-edge, 0.0));
    let width = thickness / clamp(dot(plane, V), 0.15, 1.0);
    let round = sqrt(max(1.0 - pow(edge / EDGE_RADIUS, 2.0), 0.0));
    let core = covered(edge, EDGE_RADIUS, width);
    let band = covered(edge, BAND, width);
    var paint = mix(paired.rgb, mix(inside.foreground, vec3f(0.5), 0.55 - 0.3 * round), core);
    var alpha = max(core, 0.6 * band);
    if (paired.w > 0.0) {
      let Y = frames[next].turn * X;
      let away = sqrt(max(-lorentz(X, Y) - 1.0, 0.0) / (2.0 * paired.w));
      let axis = covered(away, 1.3 * EDGE_RADIUS, width);
      paint = mix(paint, AXIS_COLOR, axis);
      alpha = max(alpha, axis);
    }
    // The rest of the face is like tinted glass.
    let glass = select(GLASS, mix(GLASS_FAR, GLASS, fog(travelled)), inside.reach > 0.0);
    alpha = max(alpha, glass);
    color += through * alpha * mix(inside.background, paint, clear);
    through *= 1.0 - alpha;
    if (through * fog(travelled) < faint) { break; }

    P = X;
    D = V;
    frame = i32(frames[next].next);
    if (frame == next) {
      // It is glued to itself, so its frame does change.
      P = frames[next].turn * X;
      D = frames[next].turn * V;
    }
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
