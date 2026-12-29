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
// set. It is exact for that limit point, however far in the view is zoomed.
//
// Points are spinors: a unit vector (z, w) in ℂ² for the boundary point z / w.

// Matches Step in wasm/src/domain.rs.
struct Step {
  row: vec4f,
  ab: vec4f,
  cd: vec4f,
  word: vec4u,
}

// Matches the limit uniforms in renderer.ts.
struct Limit {
  // The element applied before any steps: undoes the animation and moves the
  // base point to the origin.
  startAB: vec4f,
  startCD: vec4f,
  // Colors for g₁, g₁⁻¹, g₂, g₂⁻¹.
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
  glow: f32,
  // Whether the limit set is the whole sphere.
  full: u32,
  // The most steps to take before giving up on reaching D.
  maxSteps: u32,
}

@group(0) @binding(1) var<uniform> limit: Limit;
@group(0) @binding(2) var<storage, read> steps: array<Step>;
@group(0) @binding(3) var<storage, read> points: array<vec4f>;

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

// A freely reduced word, two bits per letter.
struct Word {
  bits: vec2u,
  length: u32,
  // Set once the word outgrows the storage. It is left alone after that.
  frozen: bool,
}

fn letterAt(bits: vec2u, i: u32) -> u32 {
  return (bits[i >> 4u] >> (2u * (i & 15u))) & 3u;
}

fn append(word: Word, more: vec4u) -> Word {
  var out = word;
  if (out.frozen) { return out; }
  for (var i = 0u; i < more.z; i++) {
    let x = letterAt(more.xy, i);
    if (out.length > 0u && letterAt(out.bits, out.length - 1u) == (x ^ 1u)) {
      out.length--;
    } else if (out.length < 32u) {
      let shift = 2u * (out.length & 15u);
      let k = out.length >> 4u;
      out.bits[k] = (out.bits[k] & ~(3u << shift)) | (x << shift);
      out.length++;
    } else {
      out.frozen = true;
      return out;
    }
  }
  out.frozen = more.w != 0u;
  return out;
}

struct Address {
  // Chordal distance to the limit set.
  distance: f32,
  // The word taking D to the copy of it that the point is in.
  word: Word,
}

fn locate(u: vec3f, footprint: f32) -> Address {
  var product = Mat(limit.startAB, limit.startCD);
  var s = apply(product, fromSphere(u));
  var out: Address;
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
    for (var i = 0; i < i32(limit.faceCount); i++) {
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
      for (var i = i32(limit.faceCount); i < i32(limit.stepCount); i++) {
        let l = dot(steps[i].row, v);
        if (l < best) {
          best = l;
          index = i;
        }
      }
    }
    let m = Mat(steps[index].ab, steps[index].cd);
    s = apply(m, s);
    product = mul(m, product);
    if (limit.colored != 0u) { out.word = append(out.word, steps[index].word); }
  }

  if (limit.full != 0u) { return out; }

  // The chordal distance between spinors s and t is 2 |s ∧ t| / (|s| |t|), and
  // the wedge product is unchanged by γ.
  let back = inverse(product);
  // Squared distances, before scaling, at which a pixel is certainly on the limit
  // set, and at which it is too far from it to matter.
  let unit = footprint * footprint / (4.0 * shrink);
  let covered = 0.04 * unit;
  let remote = 1.6e5 * unit;
  var nearest = 1e9;
  for (var i = 0u; i < limit.pointCount; i++) {
    let t = points[i];
    let wedge = cmul(s.xy, t.zw) - cmul(s.zw, t.xy);
    let pulled = apply(back, t);
    nearest = min(nearest, dot(wedge, wedge) / dot(pulled, pulled));
    // The points are ordered so that any first few of them are well spread.
    if (nearest < covered || (i == 15u && nearest > remote)) { break; }
  }
  out.distance = 2.0 * sqrt(nearest * shrink);
  return out;
}

fn addressColor(word: Word) -> vec3f {
  if (limit.colored == 0u || word.length == 0u) { return frame.foreground; }
  // The first letter sets the color, and later ones shift it by less and less.
  var color = limit.letters[letterAt(word.bits, 0u)].rgb;
  if (word.length > 1u) { color = mix(color, limit.letters[letterAt(word.bits, 1u)].rgb, 0.2); }
  if (word.length > 2u) { color = mix(color, limit.letters[letterAt(word.bits, 2u)].rgb, 0.08); }
  return color;
}

// Premultiplied color of the sphere at a point u, at depth `depth`.
fn surface(u: vec3f, depth: f32, facing: f32) -> vec4f {
  let pixel = frame.pixel * depth / limit.scale;
  let address = locate(u, pixel);
  // Seen at a slant, a pixel covers more of the sphere.
  let d = address.distance / pixel * sqrt(max(facing, 0.04));
  let half = limit.lineWidth * frame.density * limit.scale;
  let core = 1.0 - smoothstep(half - 0.6, half + 0.6, d);
  let halo = limit.glow * exp(-d / (7.0 * frame.density * limit.scale));
  let alpha = max(core, halo);
  return vec4f(fog(addressColor(address.word), u, 0.5) * alpha, alpha);
}

@vertex
fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

struct Sides {
  @location(0) front: vec4f,
  @location(1) back: vec4f,
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> Sides {
  var out: Sides;
  let offset = (position.xy / limit.scale - frame.viewport / 2.0) * frame.pixel;
  let ray = frame.forward + offset.x * frame.right - offset.y * frame.up;
  let a = dot(ray, ray);
  let b = dot(ray, frame.eye);
  let disc = b * b - a * frame.outside;
  if (disc <= 0.0 || limit.pointCount == 0u) { return out; }
  let root = sqrt(disc);
  let far = (root - b) / a;
  // Avoids cancellation when the eye is close to the sphere.
  let near = frame.outside / (root - b);
  let facing = root / sqrt(a);
  if (near > 0.0) { out.front = surface(normalize(frame.eye + near * ray), near, facing); }
  if (far > 0.0) { out.back = surface(normalize(frame.eye + far * ray), far, facing); }
  return out;
}
