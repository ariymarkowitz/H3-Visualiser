// Draws the limit set on the sphere, by working out how far each pixel is from it.
//
// A pixel's boundary point z is moved into the Dirichlet domain D of the group
// by repeatedly applying whichever face element shrinks it most (that is, has
// the largest derivative at z). If z is in the domain of discontinuity this ends
// after a few steps. If z is a limit point it never does, and the derivative of
// the product γ of the steps grows without bound.
//
// Known limit points L near D are then pulled back: γ⁻¹L is a limit point close to
// z, and the distance to the nearest of them is the pixel's distance to the limit
// set. It is exact for that limit point, however far in the view is zoomed. The points
// L are chosen in wasm/src/domain.rs so that one of them is about the nearest there is.
//
// Points are spinors: a unit vector (z, w) in ℂ² for the boundary point z / w.

// Matches Step in wasm/src/domain.rs.
struct Step {
  row: vec4f,
  ab: vec4f,
  cd: vec4f,
  // The word of the inverse: where its first letters are in `words`, and those of its
  // own inverse; its length; and how many letters are stored of each, 16 bits each.
  word: vec4u,
}

// Matches the limit uniforms in renderer.ts.
struct Limit {
  // The element applied before any steps: undoes the animation and moves the
  // base point to the origin.
  startAB: vec4f,
  startCD: vec4f,
  // Colors for g₁, g₁⁻¹, g₂, g₂⁻¹, as the logs of the amounts of light.
  letters: array<vec4f, 4>,
  // The faces of D come first in the steps, then the shortcuts.
  stepCount: u32,
  faceCount: u32,
  pointCount: u32,
  // Whether to color by the first letters of the address.
  colored: u32,
  // Resolution relative to the canvas.
  scale: f32,
  // Half the width of the drawn line, in CSS pixels.
  lineWidth: f32,
  // Whether the limit set is the whole sphere.
  full: u32,
  // The most steps to take before giving up on reaching D.
  maxSteps: u32,
}

@group(0) @binding(1) var<uniform> limit: Limit;
@group(0) @binding(2) var<storage, read> steps: array<Step>;
@group(0) @binding(3) var<storage, read> points: array<vec4f>;
@group(0) @binding(6) var<storage, read> words: array<u32>;
// How many letters cancel between the words of each pair of faces, 16 bits each.
@group(0) @binding(7) var<storage, read> cancellations: array<u32>;
// Which steps to try in each cell of a grid on the sphere. See `grid` in domain.rs.
@group(0) @binding(8) var<storage, read> grid: array<u32>;

fn cmul(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

struct Mat { ab: vec4f, cd: vec4f }

fn apply(m: Mat, s: vec4f) -> vec4f {
  return vec4f(cmul(m.ab.xy, s.xy) + cmul(m.ab.zw, s.zw), cmul(m.cd.xy, s.xy) + cmul(m.cd.zw, s.zw));
}

fn mul(m: Mat, n: Mat) -> Mat {
  let left = apply(m, vec4f(n.ab.xy, n.cd.xy));
  let right = apply(m, vec4f(n.ab.zw, n.cd.zw));
  return Mat(vec4f(left.xy, right.xy), vec4f(left.zw, right.zw));
}

fn inverse(m: Mat) -> Mat {
  return Mat(vec4f(m.cd.zw, -m.ab.zw), vec4f(-m.cd.xy, m.ab.xy));
}

fn fromSphere(n: vec3f) -> vec4f {
  if (n.z < 0.0) {
    let w = sqrt((1.0 - n.z) / 2.0);
    return vec4f(n.x, -n.y, 2.0 * w * w, 0.0) / (2.0 * w);
  }
  let z = sqrt((1.0 + n.z) / 2.0);
  return vec4f(2.0 * z * z, 0.0, n.x, n.y) / (2.0 * z);
}

fn toSphere(s: vec4f) -> vec3f {
  let z = cmul(s.xy, vec2f(s.z, -s.w));
  return vec3f(2.0 * z.x, -2.0 * z.y, dot(s.xy, s.xy) - dot(s.zw, s.zw));
}

// Sixteen letters of a stored word, from the i-th on, at two bits each.
fn lettersAt(word: u32, i: u32) -> u32 {
  let k = word + (i >> 4u);
  let shift = 2u * (i & 15u);
  if (shift == 0u) { return words[k]; }
  return (words[k] >> shift) | (words[k + 1u] << (32u - shift));
}

// How many letters are the same, of `most` from the i-th of a and the j-th of b.
fn matching(a: u32, i: u32, b: u32, j: u32, most: u32) -> u32 {
  for (var n = 0u; n < most; n += 16u) {
    let differ = lettersAt(a, i + n) ^ lettersAt(b, j + n);
    if (differ != 0u) { return min(most, n + (countTrailingZeros(differ) >> 1u)); }
  }
  return most;
}

// The letters `start` to `end` of the word of a step.
struct Piece { step: u32, start: u32, end: u32 }

// The words of the steps can be very long, and mostly cancel each other. So their
// product, freely reduced, is kept as the pieces of them that are left.
const MAX_PIECES = 24u;
struct Product {
  pieces: array<Piece, MAX_PIECES>,
  count: u32,
  // Set once it can't be followed. It is left alone after that, as its first letters
  // are unlikely to change.
  frozen: bool,
}

fn append(product: ptr<function, Product>, step: u32) {
  if ((*product).frozen) { return; }
  let next = steps[step].word;
  // How many letters of it have cancelled.
  var start = 0u;
  var count = (*product).count;
  var end = 0u;
  while (count > 0u) {
    let last = (*product).pieces[count - 1u];
    end = last.end;
    if (start == next.z) { break; }
    // The end of the last piece cancels where its inverse matches the new word.
    let before = steps[last.step].word;
    let gone = before.z - last.end;
    let most = min(last.end - last.start, next.z - start);
    let known = min(most, min(max(before.w >> 16u, gone) - gone, max(next.w & 0xffffu, start) - start));
    var n = 0u;
    if (gone == 0u && start == 0u && last.step < limit.faceCount && step < limit.faceCount) {
      let pair = last.step * limit.faceCount + step;
      n = min(known, (cancellations[pair >> 1u] >> (16u * (pair & 1u))) & 0xffffu);
    } else {
      n = matching(before.y, gone, next.x, start, known);
    }
    if (n == known && known < most) {
      (*product).frozen = true;
      return;
    }
    start += n;
    end -= n;
    if (end > last.start) { break; }
    count--;
  }
  if (start < next.z && count == MAX_PIECES) {
    (*product).frozen = true;
    return;
  }
  if (count > 0u) { (*product).pieces[count - 1u].end = end; }
  if (start < next.z) {
    (*product).pieces[count] = Piece(step, start, next.z);
    count++;
  }
  (*product).count = count;
}

// The first letter sets the color, and later ones shift it by less and less. They mix
// roughly as paints do, by multiplying the amounts of light: averaging the logs.
fn productColor(product: ptr<function, Product>) -> vec3f {
  var weights = array<f32, 3>(1.0, 0.2, 0.08);
  var color = vec3f(0.0);
  var found = 0u;
  for (var k = 0u; k < (*product).count && found < 3u; k++) {
    let piece = (*product).pieces[k];
    let word = steps[piece.step].word;
    for (var i = piece.start; i < min(piece.end, word.w & 0xffffu) && found < 3u; i++) {
      color = mix(color, limit.letters[lettersAt(word.x, i) & 3u].rgb, weights[found]);
      found++;
    }
  }
  if (found == 0u) { return frame.foreground; }
  let light = exp(color);
  return select(1.055 * pow(light, vec3f(1.0 / 2.4)) - 0.055, 12.92 * light, light <= vec3f(0.0031308));
}

// The cell of the grid that a point of the sphere is in. Matches `grid` in domain.rs.
const GRID = 16.0;
fn gridCell(v: vec3f) -> u32 {
  let a = abs(v);
  var side = 4u;
  var p = v.xyz;
  if (a.x >= a.y && a.x >= a.z) { side = 0u; p = v.yzx; } else if (a.y >= a.z) { side = 2u; p = v.zxy; }
  let xy = vec2u(clamp((p.xy / abs(p.z) + 1.0) * (GRID / 2.0), vec2f(0.0), vec2f(GRID - 1.0)));
  return ((side + select(0u, 1u, p.z < 0.0)) * u32(GRID) + xy.y) * u32(GRID) + xy.x;
}

struct Address {
  // Chordal distance to the limit set.
  distance: f32,
  // From the first letters of the word taking D to the copy of it that the point is in.
  color: vec3f,
}

fn locate(u: vec3f, footprint: f32) -> Address {
  var moved = Mat(limit.startAB, limit.startCD);
  var s = apply(moved, fromSphere(u));
  var out: Address;
  var product: Product;
  // |γs|², which is one over the derivative of γ.
  var shrink = 1.0;
  // If every point is a limit point, only the start of the address is needed.
  let enough = select(0.02 * footprint, 1e-3, limit.full != 0u);
  for (var k = 0u; ; k++) {
    let l = dot(s, s);
    shrink *= l;
    s /= sqrt(l);
    if (shrink < enough || k == limit.maxSteps) { break; }

    let v = vec4f(1.0, toSphere(s));
    var best = 0.9999;
    var index = -1;
    let cell = 2u * gridCell(v.yzw);
    for (var k = grid[cell]; k < grid[cell + 1u]; k++) {
      let i = i32(grid[k]);
      let l = dot(steps[i].row, v);
      if (l < best) {
        best = l;
        index = i;
      }
    }
    if (index < 0) { break; }
    // Slow progress means the point is close to the fixed point of a (nearly)
    // parabolic element, which is what the shortcuts are for.
    if (best > 0.8) {
      for (var k = grid[cell + 1u]; k < grid[cell + 2u]; k++) {
        let i = i32(grid[k]);
        let l = dot(steps[i].row, v);
        if (l < best) {
          best = l;
          index = i;
        }
      }
    }
    let m = Mat(steps[index].ab, steps[index].cd);
    s = apply(m, s);
    moved = mul(m, moved);
    if (limit.colored != 0u) { append(&product, u32(index)); }
  }

  out.color = productColor(&product);
  if (limit.full != 0u) { return out; }

  // The chordal distance between spinors s and t is 2 |s ∧ t| / (|s| |t|), and
  // the wedge product is unchanged by γ.
  let back = inverse(moved);
  // The squared distance, before scaling, at which a pixel is certainly on the limit
  // set.
  let covered = 0.01 * footprint * footprint / shrink;
  var nearest = 1e9;
  for (var i = 0u; i < limit.pointCount; i++) {
    let t = points[i];
    let wedge = cmul(s.xy, t.zw) - cmul(s.zw, t.xy);
    let pulled = apply(back, t);
    nearest = min(nearest, dot(wedge, wedge) / dot(pulled, pulled));
    if (nearest < covered) { break; }
  }
  out.distance = 2.0 * sqrt(nearest * shrink);
  return out;
}

// Premultiplied color of the sphere at a point u, at depth `depth`.
fn surface(u: vec3f, depth: f32, facing: f32) -> vec4f {
  let pixel = frame.pixel * depth / limit.scale;
  let address = locate(u, pixel);
  return line(address.color, address.distance / pixel, u, facing);
}

// Colors a point u whose distance from the limit set is d pixels.
fn line(color: vec3f, d: f32, u: vec3f, facing: f32) -> vec4f {
  let half = limit.lineWidth * frame.density * limit.scale;
  // Seen at a slant, a pixel covers more of the sphere.
  let alpha = 1.0 - smoothstep(half - 0.6, half + 0.6, d * sqrt(max(facing, 0.04)));
  return vec4f(fog(color, u, 0.5) * alpha, alpha);
}

@vertex
fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

struct Sides {
  @location(0) front: vec4f,
  @location(1) back: vec4f,
}

// Where the view ray through a pixel meets the sphere.
struct Hits {
  // Distances along the view direction, which are negative behind the eye.
  near: f32,
  far: f32,
  ray: vec3f,
  // Cosine of the angle between the ray and the sphere's normal.
  facing: f32,
}

fn castRay(position: vec2f) -> Hits {
  var out = Hits(-1.0, -1.0, vec3f(0.0), 0.0);
  let offset = (position / limit.scale - frame.viewport / 2.0) * frame.pixel;
  let ray = frame.forward + offset.x * frame.right - offset.y * frame.up;
  let a = dot(ray, ray);
  let b = dot(ray, frame.eye);
  let disc = b * b - a * frame.outside;
  if (disc <= 0.0 || limit.pointCount == 0u) { return out; }
  let root = sqrt(disc);
  // Avoids cancellation when the eye is close to the sphere.
  return Hits(frame.outside / (root - b), (root - b) / a, ray, root / sqrt(a));
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let hits = castRay(position.xy);
  if (hits.near > 0.0) { out.front = surface(normalize(frame.eye + hits.near * hits.ray), hits.near, hits.facing); }
  if (hits.far > 0.0) { out.back = surface(normalize(frame.eye + hits.far * hits.ray), hits.far, hits.facing); }
  return out;
}

// The limit set can also be stored on a cube map, which is quicker to draw from
// when only the camera moves, or for the animation. Each texel has the color of its point, and its
// distance from the limit set in units of this many texels.
const STORED_RANGE = 24.0;

@group(0) @binding(4) var stored: texture_cube<f32>;
@group(0) @binding(5) var stored_sampler: sampler;

struct FaceVarying {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) face: u32,
}

@vertex
fn storeVertex(@builtin(vertex_index) i: u32, @builtin(instance_index) face: u32) -> FaceVarying {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  return FaceVarying(vec4f(p, 0.0, 1.0), vec2f(p.x, -p.y), face);
}

@fragment
fn storeFragment(in: FaceVarying) -> @location(0) vec4f {
  let texel = dpdx(in.uv.x);
  let u = in.uv.x;
  let v = in.uv.y;
  var p = vec3f(-u, -v, -1.0);
  switch in.face {
    case 0u: { p = vec3f(1.0, -v, -u); }
    case 1u: { p = vec3f(-1.0, -v, u); }
    case 2u: { p = vec3f(u, 1.0, v); }
    case 3u: { p = vec3f(u, -1.0, -v); }
    case 4u: { p = vec3f(u, -v, 1.0); }
    default: {}
  }
  // Texels cover less of the sphere towards the corners.
  let address = locate(normalize(p), texel * pow(dot(p, p), -0.75));
  return vec4f(address.color, address.distance / (STORED_RANGE * texel));
}

fn storedSurface(u: vec3f, depth: f32, facing: f32) -> vec4f {
  let s = apply(Mat(limit.startAB, limit.startCD), fromSphere(u));
  // How much the store is magnified here.
  let stretch = dot(s, s);
  let found = textureSampleLevel(stored, stored_sampler, toSphere(s / sqrt(stretch)), 0.0);
  // Too far away for its distance to be known.
  if (found.a > 0.995) { return vec4f(0.0); }
  let texel = 2.0 / f32(textureDimensions(stored).x);
  return line(found.rgb, found.a * STORED_RANGE * texel * stretch / (frame.pixel * depth), u, facing);
}

@fragment
fn storedFragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let hits = castRay(position.xy);
  if (hits.near > 0.0) { out.front = storedSurface(normalize(frame.eye + hits.near * hits.ray), hits.near, hits.facing); }
  if (hits.far > 0.0) { out.back = storedSurface(normalize(frame.eye + hits.far * hits.ray), hits.far, hits.facing); }
  return out;
}

// If the group isn't discrete, the cube map has how often random words lead to each place
// instead, as colors multiplied by opacity. See density.wgsl.
fn densitySurface(u: vec3f) -> vec4f {
  let s = apply(Mat(limit.startAB, limit.startCD), fromSphere(u));
  let found = textureSampleLevel(stored, stored_sampler, toSphere(s / length(s)), 0.0);
  if (found.a == 0.0) { return vec4f(0.0); }
  return vec4f(fog(found.rgb / found.a, u, 0.5) * found.a, found.a);
}

@fragment
fn densityFragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let hits = castRay(position.xy);
  if (hits.near > 0.0) { out.front = densitySurface(normalize(frame.eye + hits.near * hits.ray)); }
  if (hits.far > 0.0) { out.back = densitySurface(normalize(frame.eye + hits.far * hits.ray)); }
  return out;
}
