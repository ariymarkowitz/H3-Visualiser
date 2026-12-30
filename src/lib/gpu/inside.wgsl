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
  // This keeps the next one in line.
  spare: u32,
  // The vertex of the tree, with t negated.
  vertex: vec4f,
  // How many of the openings are unfinished. They come first.
  unfinishedCount: u32,
  // cosh of how far from the middle an unfinished opening is walled off, or 0 if the domain is
  // finished.
  reach: f32,
  // Where to find the lists of the other openings that could be nearest, in nearby.
  arcLists: u32,
  signCount: u32,
  signs: array<Sign, 4>,
}

// A sign screwed to the wall in front of an unfinished part.
struct Sign {
  // Moves the place it is at to the origin, with the sign facing along z.
  toSign: mat2x4f,
  // Half of its width, and cosh of how close it gets to the middle of the domain. The rest of its shape is
  // in proportion to the width. Then tanh of the radius if the wall is a sphere, or 0 if it is flat.
  size: vec4f,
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
  // come after them, and then the cusps it leads into, with the ends of those here too.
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
// the cusps: see skipWalls.
@group(0) @binding(7) var<storage, read> neighbors: array<vec4f>;
// For each frame, all of the planes, by how close they get to it. So those too far away for a ray
// can be skipped.
@group(0) @binding(8) var<storage, read> exits: array<vec4f>;
// What takes the frame to that of each of those.
@group(0) @binding(9) var<storage, read> steps: array<Step>;
// For each frame and each cell of the directions from it, the start and end of a list in here of
// the planes that a ray going there could leave by. Then the same for the pieces it could meet.
@group(0) @binding(10) var<storage, read> nearby: array<u32>;
@group(0) @binding(11) var signPicture: texture_2d<f32>;
@group(0) @binding(12) var signSampler: sampler;

// There is a version of the shader for each of these, as that is a lot faster than checking them.
// How many rays there are along each side of a pixel.
override SAMPLES: u32 = 1;
// Whether the domain is unfinished.
override UNFINISHED: bool = false;
// Whether it has many small faces, as unfinished ones do.
override MANY_FACES: bool = false;

const SKY_SIZE = 96.0;
// Matches ruler.ts.
const RULER_SIZE = 65.0;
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
// Or in a domain with many small faces, those further than this distance. This matches inside.ts.
const ROUND_DISTANCE = 0.8;
const DISTANCE_STEPS = 256.0;
// Rays that miss the sky by less than this only just miss it, as an angle.
const GRAZES = 0.01;
// How far the color of a face goes on each side of the edge of the sky, for a length there of 1. It never
// looks wider than the other one, as an angle from the camera.
const SKY_REACH = 0.16;
const WIDEST_REACH = 0.225;
// Around the sky, this part of how far the color of a face goes is a solid band, and the rest fades out. These
// are how strong they are.
const SKY_BAND = 0.25;
const SKY_SOLID = 0.85;
const SKY_FADE = 0.35;
// The dark line between the bands is this part of how far they go, on each side.
const SKY_LINE = 0.03;
// Outlines blend together where they are only a few times further apart than this, as an angle. It is
// about a pixel while moving, and doesn't change for the sharper picture after that, so that they look
// the same.
const OUTLINE_GAP = 0.0027;
const VERTEX_RADIUS = 0.075;
// How far you can see. It is less in an unfinished domain, as there are so many faces in the way.
const VISIBILITY = 4.2;
const VISIBILITY_UNFINISHED = 6.0;
// How quickly the space behind a face tints the light, and the most that its lines can, for each unit of
// distance. So how far you can see doesn't depend on how many faces are in the way.
const TINT = 0.14;
const DENSITY = 20.0;
// Rays fade out, and stop when they are this faint. They stop sooner if there are many faces, and an
// unfinished domain has the most.
const FAINT = 0.02;
const FAINT_MANY = 0.1;
const FAINT_UNFINISHED = 0.15;
const AXIS_COLOR = vec3f(1.0, 0.72, 0.1);
// Matches UNFINISHED_COLOR in faces.ts.
const WALL_COLOR = vec3f(1.0, 0.05, 0.55);
// The shape of a sign, and how wide its picture is. These match signs.ts.
const SIGN_HEIGHT = 0.625;
const SIGN_PIXELS = 1024.0;
// Its parts, for a half width of 1: a board with a panel set into it, and screws at the corners. The first
// two are half sizes, with the radius of the corners, and the heights are above the wall.
const SIGN_BOARD = vec3f(1.0, SIGN_HEIGHT, 0.14);
const SIGN_PANEL = vec3f(0.83, 0.455, 0.06);
const BOARD_TOP = 0.08;
const PANEL_TOP = 0.045;
const SCREW_AT = vec2f(0.913, 0.538);
const SCREW_RADIUS = 0.046;
const SCREW_TOP = 0.103;
const METAL = vec3f(0.6, 0.62, 0.66);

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

// Where a direction is on the map of the sky, from 0 to 1.
fn onMap(v: vec3f) -> vec2f {
  var p = v.xy / (abs(v.x) + abs(v.y) + abs(v.z));
  if (v.z < 0.0) { p = (1.0 - abs(p.yx)) * select(vec2f(-1.0), vec2f(1.0), p >= vec2f(0.0)); }
  return p * 0.5 + 0.5;
}

fn skyColor(v: vec3f) -> vec3f {
  let texel = vec2u(clamp(onMap(v) * SKY_SIZE, vec2f(0.0), vec2f(SKY_SIZE - 1.0)));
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

// How long the same length is at each place in the sky, as an angle from the middle of the domain. See
// ruler.ts.
fn skyLength(v: vec3f) -> f32 {
  let place = onMap(v) * (RULER_SIZE - 1.0);
  let corner = clamp(floor(place), vec2f(0.0), vec2f(RULER_SIZE - 2.0));
  let part = place - corner;
  let at = u32(SKY_SIZE * SKY_SIZE + corner.y * RULER_SIZE + corner.x);
  let below = at + u32(RULER_SIZE);
  return mix(
    mix(bitcast<f32>(sky[at]), bitcast<f32>(sky[at + 1u]), part.x),
    mix(bitcast<f32>(sky[below]), bitcast<f32>(sky[below + 1u]), part.x),
    part.y);
}

// How much of the color of a face there is this far from the edge of the sky, on either side: a solid
// band, then a faint fade as far as it goes.
fn skyBand(away: f32, wide: f32, width: f32) -> f32 {
  let fade = clamp((wide - away) / (wide * (1.0 - SKY_BAND)), 0.0, 1.0);
  return mix(SKY_FADE * fade * fade, SKY_SOLID, covered(away, SKY_BAND * wide, width));
}

// The average of that between two faces this far apart.
fn averageBand(across: f32, wide: f32) -> f32 {
  let half = 0.5 * across;
  let band = SKY_BAND * wide;
  let rest = wide - band;
  let left = 1.0 - clamp((half - band) / rest, 0.0, 1.0);
  return (SKY_SOLID * min(half, band) + SKY_FADE * rest / 3.0 * (1.0 - left * left * left)) / half;
}

// How much of a pixel this wide, centred at d, is within r of 0.
fn covered(d: f32, r: f32, width: f32) -> f32 {
  return clamp((min(d + 0.5 * width, r) - max(d - 0.5 * width, -r)) / width, 0.0, 1.0);
}

fn fog(distance: f32) -> f32 {
  let x = distance / select(VISIBILITY, VISIBILITY_UNFINISHED, UNFINISHED);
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

struct SignHit {
  // How far along the ray it is.
  at: f32,
  color: vec3f,
  hit: bool,
  // What is left of the light on the wall where the ray ends, behind the signs.
  shadow: f32,
}

// The distance to a rectangle with round corners, given as in SIGN_BOARD.
fn roundRectangle(p: vec2f, shape: vec3f) -> f32 {
  let out = abs(p) - shape.xy + shape.z;
  return length(max(out, vec2f(0.0))) + min(max(out.x, out.y), 0.0) - shape.z;
}

// The distance to a slab with this outline and slightly round edges, from inside the wall up to `top`.
fn slab(outline: f32, z: f32, top: f32) -> f32 {
  let out = vec2f(outline, z - top) + 0.01;
  return length(max(out, vec2f(0.0))) + min(max(out.x, out.y), 0.0) - 0.01;
}

fn screwDistance(p: vec3f) -> f32 {
  // The top of a ball, cut off at the board.
  let q = vec3f(abs(p.xy) - SCREW_AT, p.z);
  let rise = SCREW_TOP - BOARD_TOP;
  let radius = (SCREW_RADIUS * SCREW_RADIUS + rise * rise) / (2.0 * rise);
  return max(length(q - vec3f(0.0, 0.0, SCREW_TOP - radius)) - radius, length(q.xy) - SCREW_RADIUS);
}

// How far a point is from a sign, both for a half width of 1 and with the wall at z = 0.
fn signDistance(p: vec3f) -> f32 {
  let panel = roundRectangle(p.xy, SIGN_PANEL);
  let board = slab(max(roundRectangle(p.xy, SIGN_BOARD), -panel), p.z, BOARD_TOP);
  return min(min(board, slab(panel, p.z, PANEL_TOP)), screwDistance(p));
}

// How far the wall comes out in front of the plane that touches it at the sign, given how far to the side
// squared. This is where the sphere is in the Klein model.
fn wallRise(curve: f32, aside: f32) -> f32 {
  let k = 1.0 + curve * curve;
  return (curve - sqrt(max(curve * curve - k * aside, 0.0))) / k;
}

// The first sign that a ray meets between two distances along it. The ray is as in `look`, with its points
// at infinity as pairs of complex numbers, and `reached` is cosh of the furthest it gets from the middle.
// `spread` is its width after a distance s, over sinh(s + ahead).
//
// Points are divided by t, as in the Klein model, so that rays are straight. The sign is small enough for
// distances there to be about right.
fn meetSigns(e0: vec4f, f0: vec4f, begin: f32, stop: f32, spread: f32, ahead: f32, reached: f32) -> SignHit {
  var found = SignHit(stop, vec3f(0.0), false, 1.0);
  for (var i = 0u; i < inside.signCount; i++) {
    if (reached < inside.signs[i].size.y) { continue; }
    let size = inside.signs[i].size.x;
    let curve = inside.signs[i].size.z;
    let e = act(inside.signs[i].toSign, e0);
    let f = act(inside.signs[i].toSign, f0);
    let a = 0.5 * dot(e, e);
    let b = 0.5 * dot(f, f);
    // cosh² of how close it gets to where the sign is.
    if (a * b > 1.0 + 2.0 * size * size) { continue; }
    // Measured from where it is closest, it is at P + u D, where u is tanh of the distance.
    let middle = 0.5 * log(b / a);
    let E = atInfinity(e) * sqrt(b / a);
    let F = atInfinity(f) * sqrt(a / b);
    let P = 0.5 * (E + F);
    let D = 0.5 * (E - F);
    let first = tanh(begin - middle);
    let last = tanh(found.at - middle);

    // The part of it in a box around the sign. This is how far it is outside each side, at P and for each
    // unit of u.
    let rise = wallRise(curve, size * size * dot(SIGN_BOARD.xy, SIGN_BOARD.xy));
    let high = vec3f(size * SIGN_BOARD.xy, size * SCREW_TOP + rise) + 0.01 * size;
    let low = vec3f(-size * SIGN_BOARD.xy, 0.0) - 0.01 * size;
    let high0 = P.xyz - high * P.w;
    let high1 = D.xyz - high * D.w;
    let low0 = low * P.w - P.xyz;
    let low1 = low * D.w - D.xyz;
    let highAt = -high0 / high1;
    let lowAt = -low0 / low1;
    let ins = max(select(vec3f(-2.0), highAt, high1 < vec3f(0.0)), select(vec3f(-2.0), lowAt, low1 < vec3f(0.0)));
    let outs = min(select(vec3f(2.0), highAt, high1 > vec3f(0.0)), select(vec3f(2.0), lowAt, low1 > vec3f(0.0)));
    let enter = max(first, max(ins.x, max(ins.y, ins.z)));
    let leave = min(last, min(outs.x, min(outs.y, outs.z)));

    if (enter < leave) {
      // Go along it by how far the sign is, with the sign flattened out if the wall is curved.
      let X0 = P + enter * D;
      let X1 = P + leave * D;
      let start = X0.xyz / (X0.w * size);
      let along = X1.xyz / (X1.w * size) - start;
      let long = length(along);
      var gone = 0.0;
      var q = start;
      var near = 1.0;
      for (var k = 0; k < 48 && gone < long; k++) {
        q = start + gone / long * along;
        q.z -= wallRise(curve, size * size * dot(q.xy, q.xy)) / size;
        near = signDistance(q);
        if (near < 0.0008) { break; }
        gone += 0.85 * near;
      }
      if (gone < long && near < 0.004) {
        let part = gone / long;
        let u = enter + (leave - enter) * part * X0.w / (X1.w + part * (X0.w - X1.w));
        let away = atanh(u) + middle;
        // How wide a pixel is there.
        let width = spread * sinh(away + ahead) / size;
        // The gradient, over at least a pixel, so that details too small to see don't flicker.
        let h = clamp(0.5 * width, 0.002, 0.03);
        let k = vec2f(h, -h);
        let n = normalize(k.xyy * signDistance(q + k.xyy) + k.yyx * signDistance(q + k.yyx)
          + k.yxy * signDistance(q + k.yxy) + k.xxx * signDistance(q + k.xxx));
        let view = -along / long;
        var color = vec3f(0.0);
        var shine = 0.12;
        let screw = abs(q.xy) - SCREW_AT;
        if (length(screw) < SCREW_RADIUS && q.z > BOARD_TOP) {
          // A cross to turn it with.
          let slot = max(min(abs(screw.x), abs(screw.y)) - 0.007, max(abs(screw.x), abs(screw.y)) - 0.028);
          color = METAL * mix(0.25, 1.0, smoothstep(-0.5 * width, 0.5 * width + 0.001, slot));
          shine = 0.5;
        } else {
          let level = log2(max(0.5 * SIGN_PIXELS * width / max(dot(n, view), 0.3), 1.0));
          let uv = vec2f(0.5, 0.5) + vec2f(0.5, -0.5 / SIGN_HEIGHT) * q.xy;
          color = textureSampleLevel(signPicture, signSampler, uv, level).rgb;
        }
        // Lit from above on the left. It is darker where something close by is in the way.
        let light = normalize(vec3f(-0.35, 0.6, 0.75));
        let open = clamp(signDistance(q + 0.06 * n) / 0.06, 0.0, 1.0);
        let lit = clamp(signDistance(q + 0.02 * n + 0.07 * light) / 0.05, 0.0, 1.0);
        color *= (0.42 + 0.78 * max(dot(n, light), 0.0) * (0.4 + 0.6 * lit)) * (0.6 + 0.4 * open);
        color += shine * pow(max(dot(n, normalize(light + view)), 0.0), 40.0);
        found = SignHit(away, color, true, 1.0);
        continue;
      }
    }
    if (!found.hit) {
      // Its shadow on the wall.
      let X = P + last * D;
      let p = X.xyz / X.w;
      if (abs(p.z - wallRise(curve, dot(p.xy, p.xy))) < 0.1 * size) {
        let away = roundRectangle(p.xy / size - vec2f(0.025, -0.045), SIGN_BOARD);
        found.shadow *= 1.0 - 0.5 * (1.0 - smoothstep(-0.03, 0.07, away));
      }
    }
  }
  return found;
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
// finds how many times a ray going through a face can do that before it could meet anything else.
//
// The entries for a cusp are how many entries it has, with which sides of the strip between the walls
// are unfinished, then N, the point at infinity as a null vector V, the average color of the walls with
// the distance to the same wall again, a plane that divides the sides, and then each copy of the domain
// on the way.
//
// It also stops where the ray could be drawn as the sky, as E is outside a wall by less than the first
// of `narrow`, or later the second.
//
// Dividing by the product with V makes distances the same as on a plane, and gives 1 / height. Here x is
// the distance past the face and r is e^s, where s is the distance along the ray.
//
// It returns that, and 1 if what comes after it is the sky.
fn skipWalls(cusp: u32, plane: vec4f, E: vec4f, F: vec4f, narrow: vec2f) -> vec2f {
  let end = cusp + u32(neighbors[cusp].x);
  let V = neighbors[cusp + 3u];
  let p = dot(V, E);
  let q = dot(V, F);
  let speed = dot(plane, E);
  let width = neighbors[cusp + 4u].w;
  // Where it is no longer close enough.
  var high = min((1.0 + sqrt(max(1.0 - p * q, 0.0))) / max(p, 1e-9), 1e4);
  // E is outside the wall there by speed (p + q) / (p r² + q).
  let misses = (speed * (p + q) / narrow - q) / max(p, 1e-12);
  let first = select(misses.y, misses.x, misses.x > 1.0);
  var sky = 0.0;
  if (first > 1.0 && first < high * high) {
    high = sqrt(first);
    sky = 1.0;
  }
  if (speed * (high * high - 1.0) < width * (p * high * high + q)) { return vec2f(0.0, sky); }
  let sides = neighbors[cusp].y;
  var low = 1.0;
  var last = high;
  if (sides == 1.0) {
    // The domain is only unfinished on one side, where a r² + b is more than 0.
    let W = neighbors[cusp + 5u];
    let a = dot(W, E) - neighbors[cusp].z * p;
    let b = dot(W, F) - neighbors[cusp].z * q;
    let starts = a + b > 0.0;
    let ends = a * high * high + b > 0.0;
    let between = clamp(sqrt(max(-b / a, 0.0)), 1.0, high);
    if (starts && !ends) { last = between; }
    if (!starts) { low = select(high, between, ends); }
  }
  if (sides > 0.0 && low < last) {
    // Where it could first be too far from the middle of a copy. It first gets closer to the cusp and then
    // further away, so it is found separately for each of those.
    let top = clamp(sqrt(q / max(p, 1e-12)), low, last);
    var out_by = last;
    for (var i = 0; i < 10; i++) {
      var r = sqrt(low * out_by);
      if (i == 0) { r = top; }
      if (i == 1 && low == top) { r = last; }
      let height = 0.5 * (p * r + q / r);
      let x = 0.5 * speed * (r - 1.0 / r) / height;
      var out = false;
      for (var j = cusp + 6u; j < end; j += 2u) {
        // cosh of how far it is from the middle, if it was as far as it could be from it along x.
        let copy = neighbors[j + 1u];
        let away = x - copy.x;
        let far = 0.5 * (dot(neighbors[j], E) * r + dot(neighbors[j], F) / r) + height * copy.z * (copy.y - away * away);
        // It is at least half the ratio of their heights, which rules out going so far towards the cusp that
        // rounding errors spoil the sum above.
        out = out || far > inside.reach || height * inside.reach < copy.z;
      }
      if (out) { out_by = r; } else { low = r; }
      if (low >= out_by) { break; }
    }
    if (low < last || out_by < last) {
      high = min(low, out_by);
      sky = 0.0;
    }
  }
  // The last time isn't skipped, as the edges of the walls can start to show there.
  return vec2f(max(floor(speed * (high * high - 1.0) / (p * high * high + q) / width) - 1.0, 0.0), sky);
}

// The color of something solid, where it faces the camera this much.
fn shade(color: vec3f, facing: f32) -> vec3f {
  return color * (0.35 + 0.65 * facing) + 0.25 * pow(facing, 24.0);
}

// The color of an edge this far away, which gets flatter. With many faces, this is the same for a round one
// as for one that is only a strip on a face, so that it doesn't show where one changes to the other.
fn edgeColor(facing: f32, distance: f32) -> vec3f {
  let flat = mix(inside.foreground, vec3f(0.5), 0.55 - 0.3 * facing);
  if (!MANY_FACES) { return flat; }
  return mix(shade(0.6 * inside.foreground + 0.2, facing), flat, smoothstep(0.5, 3.0, distance));
}

fn look(offset: vec2f) -> vec3f {
  // Rays end with a break instead of returning, as that is faster.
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
  // How many faces to draw the bands around the sky on. With many faces, the rest barely show.
  let rims = select(select(MAX_CROSSINGS, 3, MANY_FACES), 1, UNFINISHED);
  let faint = select(select(FAINT, FAINT_MANY, MANY_FACES), FAINT_UNFINISHED, UNFINISHED);

  // If it ends at a wall, how long the last piece of it is, how directly it meets the wall, and how much
  // of an outline is there.
  var wallAt = -1.0;
  var wallAway = 0.0;
  var wallLine = 0.0;
  // Whether it only just missed the sky.
  var grazed = false;
  // Whether it is going down a cusp to the sky.
  var toSky = false;

  for (var n = 0; n < MAX_CROSSINGS; n++) {
    let row = frame * count;
    // Where it leaves, which is at infinity if this is 0.
    var w = 0.0;
    var hit = -1;
    var past = 0.0;
    // How far from the frame it gets by there, which is furthest at one of its ends.
    var limit = 1e9;
    let list = frame * HEADER + 2 * cellOf(E.xyz, GRID);
    // It is faster to read these once.
    let exitsEnd = nearby[list + 1];
    for (var k = nearby[list]; k < exitsEnd; k++) {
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
    if (UNFINISHED && n > 0 && past > 1e-3 * (E.w + F.w)) {
      color += through * mix(inside.background, wall(0.5), clearness(travelled, through, faint));
      through = 0.0;
      break;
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
    let sample = inside.pixel / f32(SAMPLES);
    let spot = sample * exp(travelled) / sky.w;
    let gap = max(sample, OUTLINE_GAP) * exp(travelled) / sky.w;
    let thin = min(1.0, 2.5 * exp(travelled) / sky.w);
    let widest = WIDEST_REACH * exp(travelled) / sky.w;
    // How much of the band around the sky is on the face.
    var rim = 0.0;
    var rimLine = 0.0;
    var missed = false;
    if (hit >= 0) {
      let out = dot(exits[row + hit], E) / sky.w;
      grazed = MANY_FACES && !UNFINISHED && out < GRAZES * thin;
      // If it misses the sky by less than half its width, it is drawn as the sky. Otherwise it would go
      // very far to get past the face, and be a speck of fog. This isn't for where the ray is so wide that
      // whole faces are that close to the sky.
      // Where the outlines blend together it goes by the same width as they do, so that sharper pictures
      // don't have more fog.
      let misses = gap < 0.05 && out < 0.5 * gap;
      var wide = 0.0;
      if (n < rims && out < widest) {
        wide = clamp(SKY_REACH * skyLength(normalize(sky.xyz)), 1e-9, widest);
        if (out < wide) {
          rimLine = covered(out, SKY_LINE * wide, spot);
          rim = mix(skyBand(out, wide, spot), 1.0, rimLine);
        }
      }
      if (misses || rim > 0.0) {
        // It is only beside the sky if it is further inside every other face than it is outside this one.
        var second = -1e9;
        for (var k = nearby[list]; k < nearby[list + 1]; k++) {
          if (i32(nearby[k]) != hit) { second = max(second, dot(exits[row + i32(nearby[k])], E)); }
        }
        // The band also needs the ones that the ray doesn't go near.
        if (rim > 0.0 && second < 0.0) {
          for (var i = 0; i < count; i++) {
            if (i != hit) { second = max(second, dot(exits[row + i], E)); }
          }
        }
        second /= sky.w;
        // This half of it fades out where the sky is too narrow to see.
        rim *= smoothstep(0.5, 3.0, -second / max(gap, SKY_BAND * wide));
        let detail = smoothstep(0.5, 3.0, -(second + out) / gap);
        if (misses && second + out < 0.0 && out < 0.5 * mix(gap, spot, detail)) {
          hit = -1;
          end = 1e3;
          rim = 0.0;
          missed = true;
        }
      }
    }

    // Whether it is unfinished where the ray gets as far as the domain goes, or where it ends. The
    // GPU is a lot slower if this is worked out in more than one place in the code.
    var far = false;
    var unfinished = false;
    if (UNFINISHED) {
      // Deep in a cusp, it can start off further than that on the finished side. Then it depends on which
      // side it goes to, as where it starts can be too close to both.
      let limit = acosh(max(inside.reach / nearest, 1.0));
      let beyond = nearest >= inside.reach || begin > limit;
      let at = select(limit, begin, beyond);
      let passes = at < end;
      var v = sky.xyz;
      var coth = select(1.0, 1.02, hit >= 0 || missed);
      if (passes && (hit >= 0 || !beyond)) {
        let to = select(at, end, beyond);
        v = E0.xyz * exp(to) + F0.xyz * exp(-to);
        // It is known to be in the domain, which is too narrow in a cusp to check it again like this.
        coth = 1e3;
      }
      if (passes || hit < 0 || rim > 0.0) {
        // A ray that is on the finished side of a cusp there can still go across to the other side without
        // leaving the domain, so then it is checked again where it ends.
        for (var k = 0; k < 2; k++) {
          unfinished = isUnfinished(normalize(v), coth);
          if (unfinished || !passes || beyond || hit >= 0) {
            far = unfinished && passes && k == 0;
            break;
          }
          v = sky.xyz;
          coth = 1e3;
        }
        if (far) { end = at; }
      }
      if (unfinished) { rim = 0.0; }
    }

    // The loops and the vertex, which are solid.
    var solid = vec3f(0.0);
    var facing = -1.0;
    var roundEdge = false;
    // How near and far from the middle this piece of the ray gets.
    let reached = 1.001 * nearest * cosh(min(max(abs(begin), abs(end)), 40.0));
    let closest = 0.999 * nearest * cosh(clamp(0.0, begin, end));
    // Distances along it as tanh.
    let start = tanh(begin);
    var u = tanh(min(end, 40.0));
    // The same for how far the edges are round.
    var roundEnd = select(-1.0, 1.0, n < ROUND_CROSSINGS);
    if (MANY_FACES) { roundEnd = tanh(begin + ROUND_DISTANCE - travelled); }
    // How far from the frame it could meet one of those, and a loop.
    let furthestEdge = DISTANCE_STEPS * (acosh(max(0.5 * (E.w + F.w), 1.0)) + max(ROUND_DISTANCE - travelled, 0.0)) + 1.0;
    let furthestLoop = select(1e9, DISTANCE_STEPS * asinh(limit) + 1.0, hit >= 0);
    let piecesEnd = nearby[list + 2 * CELLS + 1];
    for (var k = nearby[list + 2 * CELLS]; k < piecesEnd; k++) {
      // The number of the piece, and above that, how far from the frame it is.
      let entry = nearby[k];
      let i = entry & 0xffffu;
      let away = f32(entry >> 16u);
      let isEdge = i >= inside.loopCount;
      if (isEdge && roundEnd <= start) { break; }
      if (isEdge && MANY_FACES && away > furthestEdge) { break; }
      if (!isEdge && away > furthestLoop) { continue; }
      let reach = pieces[i].ends;
      if (isEdge && !MANY_FACES && reach.w < closest) { break; }
      if (reach.z > reached || reach.w < closest) { continue; }
      let color = pieces[i].color;
      let radius = color.w;
      let to = pieces[i].ahead;
      let back = pieces[i].behind;
      // Minus the products of the ends of the ray with each end of the line. For z = exp 2s, at a distance s
      // along the ray, cosh² of how far it is from the line is (p z + q + r / z) / 4. These are all
      // positive, so this is still exact enough when the camera is far from the middle and close to the line.
      let e = vec2f(apart(e0, to), apart(e0, back));
      let f = vec2f(apart(f0, to), apart(f0, back));
      let r = f.x * f.y;
      let half = 2.0 * cosh(radius) * cosh(radius) - 0.5 * (e.x * f.y + e.y * f.x);
      let square = half * half - e.x * e.y * r;
      if (square <= 0.0 || half <= 0.0) { continue; }
      let root = sqrt(square);
      let z = r / (half + root);
      let at = (z - 1.0) / (z + 1.0);
      if (at <= start || at >= u || (isEdge && at >= roundEnd)) { continue; }
      let c = z * e + f;
      let along = (c.y - c.x) / (c.y + c.x);
      if (along < reach.x || along > reach.y) { continue; }
      u = at;
      solid = color.rgb;
      // How directly the ray meets the tube.
      facing = root / sinh(2.0 * radius);
      // The axes of rotations are thicker, and keep their color.
      roundEdge = isEdge && radius < 1.1 * EDGE_RADIUS;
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
        roundEdge = false;
        facing = -(b + at * a) / sqrt(1.0 - at * at) / sinh(VERTEX_RADIUS);
      }
    }
    if (facing >= 0.0) {
      travelled += atanh(u) - begin;
      var shaded = shade(solid, min(facing, 1.0));
      if (MANY_FACES && roundEdge) { shaded = edgeColor(min(facing, 1.0), travelled); }
      color += through * mix(inside.background, shaded, clearness(travelled, through, faint));
      through = 0.0;
      break;
    }

    if (far) {
      let away = sinh(end) * nearest / sqrt(inside.reach * inside.reach - 1.0);
      wallAt = end - begin;
      wallAway = away;
      break;
    }

    if (hit < 0) {
      // Out to infinity. The parts of the sphere there have bands in the colors of the faces around them, and
      // so do all the copies of them, which gather at the limit set. The dark line there is thin, so that it
      // doesn't look like an edge.
      let v = normalize(sky.xyz);
      if (unfinished) {
        color += through * mix(inside.background, wall(1.0), clearness(travelled, through, faint));
        through = 0.0;
        break;
      }
      var edge = -1e9;
      var second = -1e9;
      var closestFace = 0;
      var secondFace = 0;
      for (var i = 0; i < count; i++) {
        let out = dot(exits[row + i], E);
        if (out > edge) {
          second = edge;
          secondFace = closestFace;
          edge = out;
          closestFace = i;
        } else if (out > second) {
          second = out;
          secondFace = i;
        }
      }
      edge /= sky.w;
      second /= sky.w;
      // Where the faces are too close together to see it, as in a cusp, the colors blend into an even one,
      // which is the average between the faces.
      let across = max(-(edge + second), 1e-9);
      let detail = smoothstep(0.5, 3.0, across / gap);
      let wide = clamp(SKY_REACH * skyLength(v), 1e-9, widest);
      let band = mix(averageBand(across, wide), skyBand(-edge, wide, spot), detail);
      let line = mix(min(2.0 * SKY_LINE * wide / across, 1.0), covered(edge, SKY_LINE * wide, spot), detail);
      var paint = skyColor(v);
      let face = i32(steps[row + closestFace].face);
      let other = i32(steps[row + secondFace].face);
      if (face >= 0) {
        var color = frames[face].color.rgb;
        if (other >= 0) { color = mix(color, frames[other].color.rgb, 0.5 - 0.5 * detail); }
        paint = mix(paint, color, band);
      }
      paint = mix(paint, mix(inside.foreground, vec3f(0.5), 0.3), line);
      // A ray that only just gets past a face goes very far first, and would be a speck of fog. So this
      // isn't much further than the middle of this copy of the domain is.
      // Where the sky is too narrow to see, it is as far away as where the walls beside it seem to meet, so
      // that it matches the rays that go through those.
      let meet = 0.5 * (1.0 - detail) * max(-log(across * sky.w), 0.0);
      let away = min(travelled + meet, max(travelled - log(sky.w), 0.0) + 3.0);
      color += through * mix(inside.background, paint, clearness(away, through, faint));
      through = 0.0;
      break;
    }

    if (rim > 0.0) {
      let face = i32(steps[row + hit].face);
      if (face >= 0) {
        color += through * rim * mix(inside.background, mix(frames[face].color.rgb, mix(inside.foreground, vec3f(0.5), 0.3), rimLine), clearness(travelled, through, faint));
        through *= 1.0 - rim;
      }
    }

    let passed = end - begin;
    travelled += passed;
    var clear = clearness(travelled, through, faint);
    // The width of the ray, for each unit of distance across it.
    var thickness = inside.pixel / f32(SAMPLES) * sinh(travelled);
    let line = mix(inside.foreground, vec3f(0.5), 0.3);

    var next = i32(steps[row + hit].face);
    if (next < 0 && !UNFINISHED) {
      // The face it is paired with hasn't been found, but the group doesn't look geometrically infinite, so
      // this isn't a wall. It is only fog, as what is behind it isn't known.
      color += through * inside.background;
      through = 0.0;
      break;
    }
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
      travelled -= passed;
      wallAt = passed;
      wallAway = away;
      wallLine = core;
      break;
    }

    // On in the frame of the face.
    var ray = seenAt(next, steps[row + hit].toFace, ahead, behind);
    let between = vec4u(frames[next].neighbors);
    var skipped = 0.0;
    // It has to be close enough to a cusp.
    var cusp = between.z;
    while (cusp < between.w && dot(neighbors[cusp + 3u], ray.E + ray.F) >= 2.0) { cusp += u32(neighbors[cusp].x); }
    if (cusp < between.w) {
      let skip = skipWalls(cusp, frames[next].plane, ray.E, ray.F, 0.5 * exp(travelled) * vec2f(max(sample, OUTLINE_GAP), sample));
      let times = skip.x;
      toSky = skip.y > 0.0;
      if (times > 0.0) {
        let m = mat2x4f(neighbors[cusp + 1u], neighbors[cusp + 2u]) * times + mat2x4f(1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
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
      color += through * tint * mix(inside.background, neighbors[cusp + 4u].rgb, clearness(travelled + 0.5 * skipped, through, faint));
      through *= 1.0 - tint;
      travelled += skipped;
      clear = clearness(travelled, through, faint);
      thickness = inside.pixel / f32(SAMPLES) * sinh(travelled);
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
    // That can be behind where this piece of the ray starts, or far past the face, if the ray is almost
    // along the face.
    let lowest = sinh(closestToEdge);
    let nearestAt = atanh(clamp(sinh(edge) * across / max(direct * direct + across * across + lowest * lowest, 1e-12), -0.99999, 0.99999));
    let core = select(0.0, covered(closestToEdge, EDGE_RADIUS, thickness), nearestAt > -passed && nearestAt < 1.0);
    let band = covered(edge, BAND, width);
    // A round edge faces the camera less if the ray goes more along it.
    let slant = select(1.0, min(sqrt(direct * direct + across * across), 1.0), MANY_FACES);
    var paint = mix(paired.rgb, edgeColor(round * slant, travelled), core);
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
    // What is left has almost faded out a bit before then, so it can already stop. But the sky down a
    // cusp isn't drawn as being as far away as it is, so rays that get to it have to go on for longer.
    // It is the same for those that only just missed the sky, as they get to the sky past it.
    let nearer = max(travelled - log(E.w) - select(0.0, 1.0, grazed), 0.0);
    let seen = select(travelled, min(travelled, nearer), toSky || grazed);
    let early = select(1.35, 1.0, grazed || between.z < between.w);
    if (through * fog(seen) < early * faint) { break; }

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
  if (wallAt >= 0.0) {
    var paint = wall(wallAway);
    // Signs are only looked for here, as that is a lot faster than for each piece of the ray. It misses
    // the parts of them that are in front of something other than the wall, but they are nearly flat
    // against it.
    if (inside.signCount > 0u) {
      // The same as above.
      let toDomain = frames[frame].toDomain;
      let e0 = act(toDomain, ahead);
      let f0 = act(toDomain, behind);
      let e = scale.x * dot(e0, e0);
      let f = scale.y * dot(f0, f0);
      let nearest = 0.5 * sqrt(e * f);
      let begin = 0.5 * log(e / f);
      let end = begin + wallAt;
      let reached = 1.001 * nearest * cosh(min(max(abs(begin), abs(end)), 40.0));
      let size = sqrt(2.0 * nearest);
      let sign = meetSigns(normalize(e0) * size, normalize(f0) * size, begin, min(end, 40.0), inside.pixel / f32(SAMPLES), travelled - begin, reached);
      if (sign.hit) {
        return color + through * mix(inside.background, sign.color, clearness(travelled + sign.at - begin, through, faint));
      }
      paint *= sign.shadow;
    }
    paint = mix(paint, mix(inside.foreground, vec3f(0.5), 0.3), wallLine);
    return color + through * mix(inside.background, paint, clearness(travelled + wallAt, through, faint));
  }
  return color + through * inside.background;
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  var sum = vec3f(0.0);
  let n = f32(SAMPLES);
  for (var i = 0u; i < SAMPLES; i++) {
    for (var j = 0u; j < SAMPLES; j++) {
      let place = floor(position.xy) + (vec2f(f32(i), f32(j)) + 0.5) / n;
      let offset = (place - 0.5 * inside.viewport) * inside.pixel;
      sum += look(vec2f(offset.x, -offset.y));
    }
  }
  return vec4f(sum / (n * n), 1.0);
}
