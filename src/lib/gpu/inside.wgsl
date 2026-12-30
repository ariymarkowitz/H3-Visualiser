// Draws the quotient of hyperbolic space by the group, as seen from inside it.
//
// Each pixel's line of sight is followed through the Dirichlet domain. Where it leaves through
// a face, it comes back in through the face paired with that one, and carries on. Points are on
// the hyperboloid (x, y, z, t) with t² - x² - y² - z² = 1.
//
// The ray from P in the direction D (a unit tangent there) goes from F = P - D to E = P + D at
// infinity. After a distance s it is at (E e^s + F e^-s) / 2, or at ((2 - w) E + w F) / 2 without the
// scale, where 1 - w is tanh s. So it meets a plane where a linear function of w is 0, and w is
// still accurate when it is far away.
//
// E and F are kept as pairs of complex numbers, which isometries act on as complex matrices. The
// rounding error from moving a ray by a distance d is then e^d times that of a number. For points,
// it would be e^2d times.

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
  // How many of the openings are unfinished. They come first.
  unfinishedCount: u32,
  // cosh of how far from the middle an unfinished opening is walled off, or 0 if the domain is
  // finished.
  reach: f32,
  // Where to find the lists of the other openings that could be nearest, in nearby.
  arcLists: u32,
}

// Matches Opening in wasm/src/openings.rs.
struct Opening {
  plane: vec4f,
  arc: vec4f,
  unfinished: vec4f,
}

// Somewhere to measure positions from: the camera, or a point on a face. Numbers stay small near it,
// so rounding errors do too. A long face has several of these. Gluing two faces takes the frame of one to
// the frame of the other, so going through a face doesn't change a position in its frame.
struct Frame {
  // Isometries are complex matrices, with a row in each column of these.
  toDomain: mat2x4f,
  // The rest is for a face, seen from its frame.
  // The product of the plane with a point is sinh of the distance outside the face.
  plane: vec4f,
  // The color shared with the paired face, and sin²(θ/2) if going through it is a rotation by θ.
  color: vec4f,
  // That rotation.
  turn: mat2x4f,
  // Where the planes that meet it start and end in the list of neighbors. The other frames of the face
  // come after them, and then a cusp if it leads into one, with the ends of those here too.
  neighbors: vec4f,
  // The frame to carry on in from the other side.
  next: f32,
}

struct Step {
  toFace: mat2x4f,
  // The nearest frame of that face, or -1 if there is no way through.
  face: f32,
}

// A piece of a loop, or an edge or axis, inside the domain.
struct Piece {
  // The ends at infinity of the line through it, as pairs of complex numbers. If one point on it is P,
  // with the unit tangent D, these are for P + D and P - D.
  ahead: vec4f,
  behind: vec4f,
  // The last entry is the radius.
  color: vec4f,
  // Where it ends each way, as tanh of the distance from P, and then cosh of how close it gets to the
  // middle of the domain, and how far.
  ends: vec4f,
}

@group(0) @binding(0) var<uniform> inside: Inside;
// The camera's comes first.
@group(0) @binding(1) var<storage, read> frames: array<Frame>;
// The loops, and then the edges of the domain, starting with those that go furthest from the middle.
@group(0) @binding(2) var<storage, read> pieces: array<Piece>;
// Colors for each part of the sphere at infinity, on an octahedral map.
@group(0) @binding(3) var<storage, read> sky: array<u32>;

@group(0) @binding(6) var<storage, read> openings: array<Opening>;
// For each frame, the planes that meet its face near there. Then for each of the face's other frames,
// nearest first, where it is, with t negated, the matrix taking this frame to it, and its number. Then
// the cusp: see skipWalls.
@group(0) @binding(7) var<storage, read> neighbors: array<vec4f>;
// For each frame, all of the planes, by how close they get to it. So those too far away for a ray
// can be skipped.
@group(0) @binding(8) var<storage, read> exits: array<vec4f>;
// What takes the frame to that of each of those.
@group(0) @binding(9) var<storage, read> steps: array<Step>;
// For each frame and each cell of the directions from it, the start and end of a list in here of
// the planes that a ray going there could leave by. Then the same for the pieces it could meet.
@group(0) @binding(10) var<storage, read> nearby: array<u32>;

const SKY_SIZE = 96.0;
// These match frames.ts.
const GRID = 3;
const CELLS = 6 * GRID * GRID;
const HEADER = 4 * CELLS;
const ARC_GRID = 8;
const MAX_CROSSINGS = 64;
const EDGE_RADIUS = 0.022;
const BAND = 0.07;
// Edges further than this many faces away are only drawn as strips on the faces.
const ROUND_CROSSINGS = 4;
// Or in an unfinished domain, which has many small faces, those further than this distance. This
// matches inside.ts.
const ROUND_DISTANCE = 0.8;
const SKY_EDGE = 0.008;
const SKY_BAND = 0.045;
const VERTEX_RADIUS = 0.075;
// How far you can see. It is less in an unfinished domain, as there are so many faces in the way.
const VISIBILITY = 4.2;
const VISIBILITY_UNFINISHED = 6.0;
// How quickly the space behind a face tints the light, and the most that its lines can, for each unit of
// distance. So how far you can see doesn't depend on how many faces are in the way.
const TINT = 0.14;
const DENSITY = 20.0;
// Rays fade out, and stop when they are this faint. An unfinished domain has so many faces that they
// stop sooner.
const FAINT = 0.02;
const FAINT_UNFINISHED = 0.15;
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

fn times(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

// Moves a point at infinity, given as a pair of complex numbers.
fn act(m: mat2x4f, s: vec4f) -> vec4f {
  return vec4f(times(m[0].xy, s.xy) + times(m[0].zw, s.zw), times(m[1].xy, s.xy) + times(m[1].zw, s.zw));
}

// Minus the product of two such points. It is found without subtracting anything large, so it is
// accurate even if they are close together.
fn apart(a: vec4f, b: vec4f) -> f32 {
  let d = times(a.xy, b.zw) - times(a.zw, b.xy);
  return 0.5 * dot(d, d);
}

// Such a point as (x, y, z, t) with x² + y² + z² = t². See lorentz in h3-math.ts.
fn atInfinity(s: vec4f) -> vec4f {
  let a = dot(s.xy, s.xy);
  let b = dot(s.zw, s.zw);
  return vec4f(dot(s.xy, s.zw), s.x * s.w - s.y * s.z, 0.5 * (a - b), 0.5 * (a + b));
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
  return clear * smoothstep(faint, 2.0 * faint, through * clear);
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
  let list = i32(inside.arcLists) + 2 * cellOf(v, ARC_GRID);
  for (var k = nearby[list]; k < nearby[list + 1]; k++) {
    let i = nearby[k];
    if (dot(openings[i].plane.xyz, v) >= coth * openings[i].plane.w || arcDistance(openings[i], v) < nearest) { return false; }
  }
  return true;
}

// Which cell of a grid on the sides of a cube this direction is in.
fn cellOf(v: vec3f, grid: i32) -> i32 {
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
  let at = vec2i(clamp((p.yz / abs(p.x) * 0.5 + 0.5) * f32(grid), vec2f(0.0), vec2f(f32(grid) - 1.0)));
  return (side * grid + at.y) * grid + at.x;
}

// How far from the origin planes can be reached, as sinh, from cosh of the distance there. It has room
// for rounding errors.
fn planeReach(reached: f32) -> f32 {
  return sqrt(max(1.001 * reached * reached - 0.999, 0.0));
}

fn wall(facing: f32) -> vec3f {
  return WALL_COLOR * (0.4 + 0.6 * clamp(facing, 0.0, 1.0));
}

struct Ray {
  // The points at infinity as pairs of complex numbers, and what to scale them by to get E and F.
  ahead: vec4f,
  behind: vec4f,
  scale: vec2f,
  E: vec4f,
  F: vec4f,
}

// Moves a ray to this frame of a face, starting from where it meets the face.
fn seenAt(frame: i32, m: mat2x4f, ahead: vec4f, behind: vec4f) -> Ray {
  let a = normalize(act(m, ahead));
  let b = normalize(act(m, behind));
  let E = atInfinity(a);
  let F = atInfinity(b);
  let plane = frames[frame].plane;
  // Being on the face gives the ratio of the scales. Their product is from D being a unit tangent.
  let ratio = sqrt(max(abs(dot(plane, F)), 1e-9) / max(abs(dot(plane, E)), 1e-9));
  let size = 2.0 / max(length(times(a.xy, b.zw) - times(a.zw, b.xy)), 1e-9);
  let scale = size * vec2f(ratio, 1.0 / ratio);
  return Ray(a, b, scale, scale.x * E, scale.y * F);
}

// Close to some cusps, the only walls are two that touch at infinity, so rays cross the same ones many
// times. Going through each once is a parabolic element I + N, and doing that k times is I + k N. This
// finds how many times a ray going through a face can do that before it could meet anything else. The
// cusp has N, the point at infinity as a null vector V, the average color of the walls with the distance
// to the same wall again, and then each copy of the domain on the way.
//
// Dividing by the product with V makes distances the same as on a plane, and gives 1 / height. Here x is
// the distance past the face and r is e^s, where s is the distance along the ray.
fn skipWalls(cusp: u32, end: u32, plane: vec4f, E: vec4f, F: vec4f) -> f32 {
  let V = neighbors[cusp + 2u];
  let p = dot(V, E);
  let q = dot(V, F);
  // It has to start close enough to the cusp.
  if (p + q >= 2.0) { return 0.0; }
  let speed = dot(plane, E);
  let width = neighbors[cusp + 3u].w;
  // Where it is no longer close enough.
  var high = min((1.0 + sqrt(max(1.0 - p * q, 0.0))) / max(p, 1e-9), 1e4);
  if (speed * (high * high - 1.0) < width * (p * high * high + q)) { return 0.0; }
  if (inside.reach > 0.0) {
    // Where it could first be too far from the middle of a copy. It first gets closer to the cusp and then
    // further away, so it is found separately for each of those.
    let last = high;
    let top = clamp(sqrt(q / max(p, 1e-12)), 1.0, high);
    var low = 1.0;
    for (var i = 0; i < 10; i++) {
      var r = sqrt(low * high);
      if (i == 0) { r = top; }
      if (i == 1 && low == top) { r = last; }
      let height = 0.5 * (p * r + q / r);
      let x = 0.5 * speed * (r - 1.0 / r) / height;
      var out = false;
      for (var j = cusp + 4u; j < end; j += 2u) {
        // cosh of how far it is from the middle, if it was as far as it could be from it along x.
        let copy = neighbors[j + 1u];
        let away = x - copy.x;
        let far = 0.5 * (dot(neighbors[j], E) * r + dot(neighbors[j], F) / r) + height * copy.z * (copy.y - away * away);
        // It is at least half the ratio of their heights, which rules out going so far towards the cusp that
        // rounding errors spoil the sum above.
        out = out || far > inside.reach || height * inside.reach < copy.z;
      }
      if (out) { high = r; } else { low = r; }
      if (low >= high) { break; }
    }
    high = low;
  }
  // The last time isn't skipped, as the edges of the walls can start to show there.
  return max(floor(speed * (high * high - 1.0) / (p * high * high + q) / width) - 1.0, 0.0);
}

fn look(offset: vec2f) -> vec3f {
  // The ray in the current frame, which starts as the camera's. It looks along -z.
  var frame = 0;
  let d = normalize(vec3f(offset, -1.0));
  var E = vec4f(d, 1.0);
  var F = vec4f(-d, 1.0);
  // The same two points as pairs of complex numbers, and what to scale them by.
  var ahead = vec4f(d.x, -d.y, 1.0 - d.z, 0.0);
  var behind = vec4f(1.0 - d.z, 0.0, -d.x, -d.y);
  var scale = vec2f(1.0 / (1.0 - d.z));
  var travelled = 0.0;
  var color = vec3f(0.0);
  // How much light gets through what is in front.
  var through = 1.0;
  let count = i32(inside.planeCount);
  let faint = select(FAINT, FAINT_UNFINISHED, inside.reach > 0.0);

  for (var n = 0; n < MAX_CROSSINGS; n++) {
    let row = frame * count;
    // Where it leaves, which is at infinity if this is 0.
    var w = 0.0;
    var hit = -1;
    var past = 0.0;
    // How far from the frame it gets by there, which is furthest at one of its ends.
    var limit = 1e9;
    let list = frame * HEADER + 2 * cellOf(E.xyz, GRID);
    for (var k = nearby[list]; k < nearby[list + 1]; k++) {
      let i = i32(nearby[k]);
      let plane = exits[row + i];
      if (-plane.w > limit) { break; }
      let e = dot(plane, E);
      let f = dot(plane, F);
      past = max(past, 0.5 * (e + f));
      if (e > 0.0 && 2.0 * e > w * (e - f) && e > f) {
        w = min(2.0 * e / (e - f), 1.0);
        hit = i;
        let end = ((1.0 - 0.5 * w) * E.w + 0.5 * w * F.w) * inverseSqrt(w * (2.0 - w));
        limit = planeReach(max(0.5 * (E.w + F.w), end));
      }
    }

    // If the domain is unfinished, going through a face can lead out of it, or past a wall.
    if (inside.reach > 0.0 && n > 0 && past > 1e-3 * (E.w + F.w)) {
      return color + through * mix(inside.background, wall(0.5), clearness(travelled, through, faint));
    }

    // The ray in the domain, measured from where it is nearest to the middle. There P is (P0 + D0),
    // and it is in this piece of the ray between these distances along it.
    let toDomain = frames[frame].toDomain;
    var e0 = act(toDomain, ahead);
    var f0 = act(toDomain, behind);
    var E0 = scale.x * atInfinity(e0);
    var F0 = scale.y * atInfinity(f0);
    let begin = 0.5 * log(E0.w / F0.w);
    var end = 1e3;
    if (hit >= 0) { end = begin + 0.5 * log((2.0 - w) / w); }
    // cosh of how far it is from the middle there.
    let nearest = sqrt(E0.w * F0.w);
    let sky = E0;
    E0 *= nearest / E0.w;
    F0 *= nearest / F0.w;
    e0 = normalize(e0) * sqrt(2.0 * nearest);
    f0 = normalize(f0) * sqrt(2.0 * nearest);
    let P0 = 0.5 * (E0 + F0);
    let D0 = 0.5 * (E0 - F0);

    // The width of the ray on the sphere at infinity, and what to scale the outlines there by, as they
    // would look very thick from far out.
    let spot = inside.pixel / f32(inside.samples) * exp(travelled) / sky.w;
    let thin = min(1.0, 2.5 * exp(travelled) / sky.w);
    // How much of the outline around the sky is on the face. Without this half of it, there would be
    // specks of fog there, as rays that only just reach the face go very far. An unfinished domain has
    // so many faces that it is only worth it for the first.
    var rim = 0.0;
    if (hit >= 0 && end - begin > 1.5 && (n == 0 || inside.reach == 0.0)) {
      rim = smoothstep(1.5, 2.5, end - begin) * covered(dot(exits[row + hit], E) / sky.w, SKY_EDGE * thin, spot);
      // It is only around the sky if no other face, or unfinished part, is there.
      for (var k = nearby[list]; rim > 0.0 && k < nearby[list + 1]; k++) {
        if (i32(nearby[k]) != hit && dot(exits[row + i32(nearby[k])], E) > 0.0) { rim = 0.0; }
      }
    }

    // Whether it is unfinished where the ray gets as far as the domain goes, or where it ends. The
    // GPU is a lot slower if this is worked out in more than one place in the code.
    var far = false;
    var unfinished = false;
    if (inside.unfinishedCount > 0u) {
      // If it starts off further than that, it should have stopped at the last face, but rounding errors
      // can make it look closer on the other side.
      let limit = acosh(max(inside.reach / nearest, 1.0));
      let at = select(limit, begin, nearest >= inside.reach || abs(begin) > limit);
      let passes = at < end;
      var v = sky.xyz;
      var coth = select(1.0, 1.02, hit >= 0);
      if (passes) {
        v = E0.xyz * exp(at) + F0.xyz * exp(-at);
        // It is known to be in the domain, which is too narrow in a cusp to check it again like this.
        coth = 1e3;
      }
      unfinished = (passes || hit < 0 || rim > 0.0) && isUnfinished(normalize(v), coth);
      if (unfinished && passes) {
        end = at;
        far = true;
      }
      if (unfinished) { rim = 0.0; }
    }

    // The loops and the vertex, which are solid.
    var solid = vec3f(0.0);
    var facing = -1.0;
    // How near and far from the middle this piece of the ray gets.
    let reached = 1.001 * nearest * cosh(min(max(abs(begin), abs(end)), 40.0));
    let closest = 0.999 * nearest * cosh(clamp(0.0, begin, end));
    // Distances along it as tanh.
    let start = tanh(begin);
    var u = tanh(min(end, 40.0));
    // The same for how far the edges are round.
    var roundEnd = select(-1.0, 1.0, n < ROUND_CROSSINGS);
    if (inside.reach > 0.0) { roundEnd = tanh(begin + ROUND_DISTANCE - travelled); }
    for (var k = nearby[list + 2 * CELLS]; k < nearby[list + 2 * CELLS + 1]; k++) {
      let i = nearby[k];
      let isEdge = i >= inside.loopCount;
      if (isEdge && roundEnd <= start) { break; }
      let reach = pieces[i].ends;
      if (isEdge && reach.w < closest) { break; }
      if (reach.z > reached || reach.w < closest) { continue; }
      let piece = pieces[i];
      let radius = piece.color.w;
      let tube = cosh(radius) * cosh(radius);
      // Minus the products of P0 with each end of the line, and then of D0.
      let e = vec2f(apart(e0, piece.ahead), apart(e0, piece.behind));
      let f = vec2f(apart(f0, piece.ahead), apart(f0, piece.behind));
      let a = 0.5 * (e + f);
      let b = 0.5 * (e - f);
      let A = b.x * b.y + tube;
      let B = 0.5 * (a.x * b.y + a.y * b.x);
      let C = a.x * a.y - tube;
      let square = B * B - A * C;
      if (square <= 0.0) { continue; }
      let at = (-B - sqrt(square)) / A;
      if (at <= start || at >= u || (isEdge && at >= roundEnd)) { continue; }
      let c = a + at * b;
      let along = (c.y - c.x) / (c.y + c.x);
      if (along < piece.ends.x || along > piece.ends.y) { continue; }
      u = at;
      solid = piece.color.rgb;
      // From the nearest point on the middle of the tube.
      let v = b + at * a;
      facing = -0.5 * (c.x * v.y + c.y * v.x) / sqrt(c.x * c.y * (1.0 - at * at)) / sinh(radius);
    }
    let ball = cosh(VERTEX_RADIUS) * cosh(VERTEX_RADIUS);
    let a = -dot(P0, inside.vertex);
    let b = -dot(D0, inside.vertex);
    let square = a * a * b * b - (b * b + ball) * (a * a - ball);
    if (square > 0.0) {
      let at = (-a * b - sqrt(square)) / (b * b + ball);
      if (at > start && at < u) {
        u = at;
        solid = mix(inside.foreground, vec3f(0.5), 0.5);
        facing = -(b + at * a) / sqrt(1.0 - at * at) / sinh(VERTEX_RADIUS);
      }
    }
    if (facing >= 0.0) {
      travelled += atanh(u) - begin;
      let shaded = solid * (0.35 + 0.65 * min(facing, 1.0)) + 0.25 * pow(min(facing, 1.0), 24.0);
      return color + through * mix(inside.background, shaded, clearness(travelled, through, faint));
    }

    if (far) {
      let away = sinh(end) * nearest / sqrt(inside.reach * inside.reach - 1.0);
      return color + through * mix(inside.background, wall(away), clearness(travelled + end - begin, through, faint));
    }

    if (hit < 0) {
      // Out to infinity. The parts of the sphere there are outlined where they meet a face, and
      // so are all the copies of them, which gather at the limit set.
      let v = normalize(sky.xyz);
      if (unfinished) {
        return color + through * mix(inside.background, wall(1.0), clearness(travelled, through, faint));
      }
      var edge = -1e9;
      var second = -1e9;
      var closestFace = 0;
      for (var i = 0; i < count; i++) {
        let out = dot(exits[row + i], E);
        if (out > edge) {
          second = edge;
          edge = out;
          closestFace = i;
        } else {
          second = max(second, out);
        }
      }
      edge /= sky.w;
      second /= sky.w;
      // The outlines are left out where they would be too close together to see, as in a cusp.
      let detail = smoothstep(0.5, 3.0, -(edge + second) / spot);
      var paint = skyColor(v);
      let face = i32(steps[row + closestFace].face);
      if (face >= 0) { paint = mix(paint, frames[face].color.rgb, 0.8 * detail * covered(edge, SKY_BAND * thin, spot)); }
      paint = mix(paint, mix(inside.foreground, vec3f(0.5), 0.3), detail * covered(edge, SKY_EDGE * thin, spot));
      return color + through * mix(inside.background, paint, clearness(travelled, through, faint));
    }

    if (rim > 0.0) {
      color += through * rim * mix(inside.background, mix(inside.foreground, vec3f(0.5), 0.3), clearness(travelled, through, faint));
      through *= 1.0 - rim;
    }

    let passed = end - begin;
    travelled += passed;
    var clear = clearness(travelled, through, faint);
    // The width of the ray, for each unit of distance across it.
    var thickness = inside.pixel / f32(inside.samples) * sinh(travelled);
    let line = mix(inside.foreground, vec3f(0.5), 0.3);

    var next = i32(steps[row + hit].face);
    if (next < 0) {
      let plane = exits[row + hit];
      let size = inverseSqrt(w * (2.0 - w));
      let X = size * ((1.0 - 0.5 * w) * E + 0.5 * w * F);
      let V = size * ((1.0 - 0.5 * w) * E - 0.5 * w * F);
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

    // On in the frame of the face.
    var ray = seenAt(next, steps[row + hit].toFace, ahead, behind);
    let between = vec4u(frames[next].neighbors);
    var skipped = 0.0;
    if (between.w > between.z) {
      let times = skipWalls(between.z, between.w, frames[next].plane, ray.E, ray.F);
      if (times > 0.0) {
        let m = mat2x4f(neighbors[between.z], neighbors[between.z + 1u]) * times + mat2x4f(1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
        let size = act(m, ray.ahead);
        let before = ray.scale.x;
        ray = seenAt(next, m, ray.ahead, ray.behind);
        skipped = log(max(ray.scale.x / (before * dot(size, size)), 1.0));
      }
    }
    // The face can have another frame closer to there, which can't be more than twice as far from this
    // one as the ray is.
    var least = 0.5 * (ray.E.w + ray.F.w);
    let furthest = 2.0 * least * least - 1.0;
    var closer = 0u;
    for (var j = between.y; j < between.z && -neighbors[j].w < furthest; j += 4u) {
      let away = -0.5 * dot(neighbors[j], ray.E + ray.F);
      if (away < least) {
        least = away;
        closer = j;
      }
    }
    if (closer > 0u) {
      next = i32(neighbors[closer + 3u].x);
      ray = seenAt(next, mat2x4f(neighbors[closer + 1u], neighbors[closer + 2u]), ray.ahead, ray.behind);
    }
    ahead = ray.ahead;
    behind = ray.behind;
    scale = ray.scale;
    E = ray.E;
    F = ray.F;
    if (skipped > 0.0) {
      let tint = 1.0 - exp(-TINT * skipped);
      color += through * tint * mix(inside.background, neighbors[between.z + 3u].rgb, clearness(travelled + 0.5 * skipped, through, faint));
      through *= 1.0 - tint;
      travelled += skipped;
      clear = clearness(travelled, through, faint);
      thickness = inside.pixel / f32(inside.samples) * sinh(travelled);
    }
    let plane = frames[next].plane;
    let X = 0.5 * (E + F);
    let V = 0.5 * (E - F);
    let paired = frames[next].color;

    // How far it is to the nearest edge of the face, as sinh of the distance, and how fast the ray
    // goes towards that, along the face.
    var edge = -1e9;
    var across = 0.0;
    // The frame can have changed since.
    let near = vec2u(frames[next].neighbors.xy);
    for (var j = near.x; j < near.y; j++) {
      let other = neighbors[j];
      let cosine = lorentz(plane, other);
      let sine = 1.0 - cosine * cosine;
      if (sine > 1e-6) {
        let away = dot(other, X) * inverseSqrt(sine);
        if (away > edge) {
          edge = away;
          across = (dot(other, V) - cosine * dot(plane, V)) * inverseSqrt(sine);
        }
      }
    }
    edge = asinh(max(-edge, 0.0));
    let direct = abs(dot(plane, V));
    let width = thickness / clamp(direct, 0.15, 1.0);
    // How close the ray gets to the middle of the edge. So it looks like a rod from any side. After a
    // distance s along the ray, sinh² of that is (a tanh² s - 2 b tanh s + c) / (1 - tanh² s), where b² is
    // ac - d. This is the least it can be.
    let c = sinh(edge) * sinh(edge);
    let split = direct * direct + across * across - c;
    let d = direct * direct * c;
    let root = sqrt(split * split + 4.0 * d);
    let closestToEdge = asinh(sqrt(max(select(0.5 * (root - split), 2.0 * d / (root + split), split > 0.0), 0.0)));
    let round = sqrt(max(1.0 - pow(closestToEdge / EDGE_RADIUS, 2.0), 0.0));
    let core = covered(closestToEdge, EDGE_RADIUS, thickness);
    let band = covered(edge, BAND, width);
    var paint = mix(paired.rgb, mix(inside.foreground, vec3f(0.5), 0.55 - 0.3 * round), core);
    var alpha = max(core, 0.6 * band);
    if (paired.w > 0.0) {
      let turn = frames[next].turn;
      let Y = 0.5 * (scale.x * atInfinity(act(turn, ahead)) + scale.y * atInfinity(act(turn, behind)));
      let away = sqrt(max(-lorentz(X, Y) - 1.0, 0.0) / (2.0 * paired.w));
      let axis = covered(away, 1.3 * EDGE_RADIUS, width);
      paint = mix(paint, AXIS_COLOR, axis);
      alpha = max(alpha, axis);
    }
    if (n > 0) { alpha *= 1.0 - exp(-DENSITY * passed); }
    alpha = max(alpha, 1.0 - exp(-TINT * passed));
    color += through * alpha * mix(inside.background, paint, clear);
    through *= 1.0 - alpha;
    if (through * fog(travelled) < faint) { break; }

    frame = i32(frames[next].next);
    if (frame == next) {
      // It is glued to itself, so its frame does change.
      let turn = frames[next].turn;
      ahead = act(turn, ahead);
      behind = act(turn, behind);
      E = scale.x * atInfinity(ahead);
      F = scale.y * atInfinity(behind);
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
