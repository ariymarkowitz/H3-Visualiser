// The limit set of a group that isn't discrete, as a map of how often random words lead to
// each place. The counts are kept for the texels of a cube map, and more words are
// followed for as long as nothing changes, which smooths out the noise.
//
// A letter takes a limit point to another. So a walk that starts from a limit point, and
// puts one letter after another in front of the word, gives a limit point at every step.
// As long as no two letters cancel, rounding errors shrink along the way.

// Matches Letter in wasm/src/walk.rs.
struct Letter {
  ab: vec4f,
  cd: vec4f,
  inverse: u32,
  label: u32,
  start: vec4f,
}

// Matches the density uniforms in renderer.ts.
struct Density {
  // Colors for g₁, g₁⁻¹, g₂, g₂⁻¹, as the logs of the amounts of light.
  colors: array<vec4f, 4>,
  // Texels along each side of a face.
  size: u32,
  // How many times the walks have been run before.
  batch: u32,
  // How many points have been counted, including this time.
  total: f32,
  colored: u32,
  foreground: vec3f,
}

// How often a texel was reached, and the sum of the colors.
struct Texel {
  count: atomic<u32>,
  r: atomic<u32>,
  g: atomic<u32>,
  b: atomic<u32>,
}

@group(0) @binding(1) var<uniform> density: Density;
@group(0) @binding(2) var<storage, read> letters: array<Letter>;
@group(0) @binding(3) var<storage, read_write> texels: array<Texel>;

// The logs of the amounts of light are from -4 to 0. They are added up in units of this.
const COLOR_UNIT = 1.0 / 64.0;
// Only the colors of this many points are added up for a texel, so as not to overflow.
const MAX_COLORS = 1u << 22u;

fn cmul(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

fn random(state: ptr<function, u32>) -> f32 {
  *state = *state * 747796405u + 2891336453u;
  let x = ((*state >> ((*state >> 28u) + 4u)) ^ *state) * 277803737u;
  return f32(((x >> 22u) ^ x) >> 8u) / 16777216.0;
}

// The texel that a point of the sphere is in. The faces are laid out as in a cube texture.
fn texelAt(p: vec3f) -> u32 {
  let a = abs(p);
  var face = 0u;
  var uv = vec2f(0.0);
  if (a.x >= a.y && a.x >= a.z) {
    face = select(1u, 0u, p.x > 0.0);
    uv = vec2f(select(p.z, -p.z, p.x > 0.0), -p.y) / a.x;
  } else if (a.y >= a.z) {
    face = select(3u, 2u, p.y > 0.0);
    uv = vec2f(p.x, select(-p.z, p.z, p.y > 0.0)) / a.y;
  } else {
    face = select(5u, 4u, p.z > 0.0);
    uv = vec2f(select(-p.x, p.x, p.z > 0.0), -p.y) / a.z;
  }
  let at = min(vec2u((uv + 1.0) / 2.0 * f32(density.size)), vec2u(density.size - 1u));
  return (face * density.size + at.y) * density.size + at.x;
}

override WALKS: u32 = 64;
override STEPS: u32 = 160;
// The first steps only spread the walks out.
override SKIPPED: u32 = 32;

@compute @workgroup_size(WALKS)
fn walk(@builtin(global_invocation_id) id: vec3u) {
  // The same walks each time, so that the noise stays still as the group changes.
  var state = (id.x + density.batch * 65536u) * 2654435769u + 12345u;
  random(&state);
  let count = arrayLength(&letters);
  var last = id.x % count;
  var s = letters[last].start;
  var color = vec3f(0.0);
  var before = vec2u(0u);

  for (var k = 0u; k < STEPS; k++) {
    // A letter is picked in proportion to how much it shrinks areas here. Words that lead
    // to small places are then followed less, in the way that they are drawn smaller for a
    // discrete group.
    var next: array<vec4f, 4>;
    var weights: array<f32, 4>;
    var sum = 0.0;
    for (var i = 0u; i < count; i++) {
      weights[i] = 0.0;
      if (letters[last].inverse == i) { continue; }
      let ab = letters[i].ab;
      let cd = letters[i].cd;
      let t = vec4f(cmul(ab.xy, s.xy) + cmul(ab.zw, s.zw), cmul(cd.xy, s.xy) + cmul(cd.zw, s.zw));
      let size = dot(t, t);
      next[i] = t / sqrt(size);
      weights[i] = 1.0 / (size * size);
      sum += weights[i];
    }
    var left = random(&state) * sum;
    var pick = 0u;
    for (var i = 0u; i < count; i++) {
      if (weights[i] == 0.0) { continue; }
      pick = i;
      left -= weights[i];
      if (left < 0.0) { break; }
    }
    s = next[pick];
    last = pick;
    let label = letters[pick].label;
    if (k >= SKIPPED) {
      // Mixed as in limit.wgsl.
      color = mix(mix(density.colors[label].rgb, density.colors[before.x].rgb, 0.2), density.colors[before.y].rgb, 0.08);
      let w = cmul(s.xy, vec2f(s.z, -s.w));
      let texel = texelAt(vec3f(2.0 * w.x, -2.0 * w.y, dot(s.xy, s.xy) - dot(s.zw, s.zw)));
      let c = vec3u(-color / COLOR_UNIT + 0.5);
      let found = atomicAdd(&texels[texel].count, 1u);
      if (density.colored != 0u && found < MAX_COLORS) {
        atomicAdd(&texels[texel].r, c.r);
        atomicAdd(&texels[texel].g, c.g);
        atomicAdd(&texels[texel].b, c.b);
      }
    }
    before = vec2u(label, before.x);
  }
}

// Turns the counts into a cube texture, with colors multiplied by opacity.

struct Counted { count: u32, r: u32, g: u32, b: u32 }
@group(0) @binding(3) var<storage, read> counted: array<Counted>;

struct FaceVarying {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) face: u32,
}

@vertex
fn faceVertex(@builtin(vertex_index) i: u32, @builtin(instance_index) face: u32) -> FaceVarying {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  return FaceVarying(vec4f(p, 0.0, 1.0), vec2f(p.x, -p.y), face);
}

// How dense it has to be to look mostly solid, where 1 would be evenly spread.
const SOLID = 0.03;

@fragment
fn faceFragment(in: FaceVarying) -> @location(0) vec4f {
  let at = vec2u(in.position.xy);
  // Averaged with the texels around it, so that thin strands are easier to see and there is
  // less noise.
  var count = 0.0;
  var colors = vec4f(0.0);
  var texels = 0.0;
  for (var y = max(at.y, 1u) - 1u; y <= min(at.y + 1u, density.size - 1u); y++) {
    for (var x = max(at.x, 1u) - 1u; x <= min(at.x + 1u, density.size - 1u); x++) {
      let texel = counted[(in.face * density.size + y) * density.size + x];
      count += f32(texel.count);
      colors += vec4f(f32(texel.r), f32(texel.g), f32(texel.b), f32(min(texel.count, MAX_COLORS)));
      texels += 1.0;
    }
  }
  if (count == 0.0) { return vec4f(0.0); }
  // The part of the sphere that a texel covers.
  let side = 2.0 / f32(density.size);
  let area = side * side * pow(1.0 + dot(in.uv, in.uv), -1.5) / 12.5663706;
  // The root shows the places that are rarely reached too, though faintly.
  let alpha = 1.0 - exp(-sqrt(count / (texels * density.total * area * SOLID)));
  var color = density.foreground;
  if (density.colored != 0u) {
    let light = exp(-colors.rgb / colors.a * COLOR_UNIT);
    color = select(1.055 * pow(light, vec3f(1.0 / 2.4)) - 0.055, 12.92 * light, light <= vec3f(0.0031308));
  }
  return vec4f(color * alpha, alpha);
}
