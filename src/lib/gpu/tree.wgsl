// Draws edges as shaded tubes along geodesics and vertices as spheres. Spheres
// are flat shapes facing the camera, as are thin tubes. Thick tubes are the half
// that faces it. Normals are worked out per pixel.
//
// For large trees most of the time goes to how many triangles there are, how much is passed
// along with them, and shading what ends up behind something else.

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;

override SEGMENTS: u32 = 1;
// Flat pieces around the half of a tube.
override PIECES: u32 = 1;

// Radius of a vertex, in tube radii.
const NODE = 1.7;
// How much larger the vertex and edge that can be dragged are.
const HELD_NODE = 1.6;
const HELD_EDGE = 1.7;
// The width of the thinnest tubes, as a part of leastRadius, and how strong their color is.
const THINNEST = 0.45;
const PALEST = 0.65;

struct EdgeVarying {
  @builtin(position) position: vec4f,
  // Position across the tube, from -1 to 1, then how much of the background's color to use.
  @location(0) across: vec2f,
  // How much of the light, and of the shine, comes from the side and from the front.
  @location(1) light: vec4f,
  @location(2) @interpolate(flat) generator: u32,
}

fn lightFrom() -> vec3f {
  return normalize(-frame.forward + 0.5 * frame.up - 0.4 * frame.right);
}

@vertex
fn edgeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> EdgeVarying {
  let edge = edges[visible[ii]];
  let generator = edge.y >> 28u;
  let a = moved(vertices[edge.x].xyz);
  let b = moved(vertices[edge.y & 0x0fffffffu].xyz);

  // The geodesic is where the plane through a, b and 0 meets the hyperboloid.
  // u runs along it at constant hyperbolic speed.
  let d = max(frame.generators[generator].w, 1e-3);
  // It stops where the tube meets the sphere at each end. The tube's radius is
  // constant in hyperbolic length, so that is at a fixed distance.
  let inset = min(sqrt(NODE * NODE - 1.0) * 2.0 * frame.tube / d, 0.49);
  let start = select(0.0, inset, nodeShown(toBall(a)));
  let end = 1.0 - select(0.0, inset, nodeShown(toBall(b)));
  // One strip goes along each piece in turn, repeating points in between.
  let repeats = select(1u, 0u, PIECES == 1u);
  let n = 2u * (SEGMENTS + 1u + repeats);
  let i = clamp(vi % n, repeats, 2u * SEGMENTS + 1u + repeats) - repeats;
  let u = mix(start, end, f32(i >> 1u) / f32(SEGMENTS));
  let k = 1.0 / sinh(d);
  let x = (sinh((1.0 - u) * d) * a + sinh(u * d) * b) * k;
  let dx = (cosh(u * d) * b - cosh((1.0 - u) * d) * a) * k;
  let p = toBall(x);
  let tangent = dx.xyz - p * dx.w;

  let toEye = normalize(frame.eye - p);
  let side = normalize(cross(tangent, toEye));
  let front = normalize(cross(side, tangent));
  // Below a pixel or so, tubes get narrower more slowly, and paler. They aren't transparent,
  // as then the GPU couldn't skip what is behind them, which is slower.
  let least = leastRadius() * pixelAt(p);
  // The edges at the origin start there, as it is the first vertex.
  let held = edge.x == 0u && frame.held == -f32(generator + 1u);
  let true_radius = tubeRadius(p) * select(1.0, HELD_EDGE, held);
  let thin = min(true_radius / least, 1.0);
  let radius = max(true_radius, least * mix(THINNEST, 1.0, thin));
  let angle = 3.14159265 * (f32(vi / n + (i & 1u)) / f32(PIECES) - 0.5);
  let s = sin(angle);
  let q = p + (side * s + front * cos(angle)) * radius;

  let light = lightFrom();
  let shine = normalize(light + toEye);
  let depth = dot(p - frame.eye, frame.forward);
  var out: EdgeVarying;
  out.position = frame.viewProj * vec4f(q, 1.0);
  let fogged = clamp((depth - frame.distance + 1.0) / 2.0, 0.0, 1.0) * frame.fade;
  out.across = vec2f(s, 1.0 - (1.0 - fogged) * mix(PALEST, 1.0, thin));
  out.light = vec4f(dot(side, light), dot(front, light), dot(side, shine), dot(front, shine));
  out.generator = generator;
  return out;
}

@fragment
fn edgeFragment(in: EdgeVarying) -> @location(0) vec4f {
  let s = clamp(in.across.x, -1.0, 1.0);
  let front = sqrt(1.0 - s * s);
  let color = lit(frame.generators[in.generator].rgb, in.light.x * s + in.light.y * front, in.light.z * s + in.light.w * front);
  return vec4f(mix(color, frame.background, in.across.y), 1.0);
}

fn lit(color: vec3f, light: f32, shine: f32) -> vec3f {
  return color * (0.62 + 0.38 * max(light, 0.0)) + pow(max(shine, 0.0), 40.0) * 0.25;
}

struct NodeVarying {
  @builtin(position) position: vec4f,
  @location(0) across: vec2f,
  @location(1) x: vec3f,
  @location(2) y: vec3f,
  @location(3) p: vec3f,
  @location(4) @interpolate(flat) color: vec3f,
}

// A vertex, as the shape with this corner of a square with sides from -1 to 1.
fn nodeCorner(vertex: u32, corner: vec2f) -> NodeVarying {
  let p = toBall(moved(vertices[vertex].xyz));
  let toEye = normalize(frame.eye - p);
  let x = normalize(cross(frame.up, toEye));
  let y = cross(toEye, x);
  let held = nodeHeld(vertex);
  let radius = NODE * select(tubeRadius(p), max(HELD_NODE * tubeRadius(p), 5.0 * frame.density * pixelAt(p)), held);
  let q = p + radius * (x * corner.x + y * corner.y);
  let color = select(frame.foreground, frame.generators[max(vertex, 1u) - 1u].rgb, held);
  return NodeVarying(frame.viewProj * vec4f(q, 1.0), corner, x, y, p, color);
}

// Small ones are octagons. With no soft edges, the GPU can skip those behind something else.
@vertex
fn smallNodeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> NodeVarying {
  // One strip, going from side to side.
  let turn = f32(select((vi + 1u) / 2u, 8u - vi / 2u, (vi & 1u) == 0u) % 8u);
  let angle = 3.14159265 * (turn + 0.5) / 4.0;
  return nodeCorner(visible[ii], vec2f(cos(angle), sin(angle)));
}

@vertex
fn nodeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> NodeVarying {
  return nodeCorner(visible[arrayLength(&visible) - 1u - ii], vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0);
}

fn nodeColor(in: NodeVarying) -> vec3f {
  let z = sqrt(max(1.0 - dot(in.across, in.across), 0.0));
  let toEye = normalize(frame.eye - in.p);
  let normal = normalize(in.x * in.across.x + in.y * in.across.y + toEye * z);
  let light = lightFrom();
  let color = lit(in.color, dot(normal, light), dot(normal, normalize(light + toEye)));
  return fog(color, in.p, 1.0);
}

@fragment
fn smallNodeFragment(in: NodeVarying) -> @location(0) vec4f {
  return vec4f(nodeColor(in), 1.0);
}

@fragment
fn nodeFragment(in: NodeVarying) -> @location(0) vec4f {
  let r = length(in.across);
  return vec4f(nodeColor(in), clamp((1.0 - r) / fwidth(r) + 0.5, 0.0, 1.0));
}

struct AxisVarying {
  @builtin(position) position: vec4f,
  @location(0) color: vec3f,
  @location(1) p: vec3f,
}

struct Axes { colors: array<vec4f, 3> }
@group(1) @binding(0) var<uniform> axes: Axes;

@vertex
fn axisVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) axis: u32) -> AxisVarying {
  var p = vec3f(0.0);
  p[axis] = f32(vi >> 1u);
  var tangent = vec3f(0.0);
  tangent[axis] = 1.0;
  let side = normalize(cross(tangent, frame.eye - p) + 1e-6 * frame.right);
  let q = p + side * (f32(vi & 1u) * 2.0 - 1.0) * 0.5 * frame.density * pixelAt(p);
  var position = frame.viewProj * vec4f(q, 1.0);
  // Set back in depth, so it comes out of the sphere at the origin, which is flat.
  let back = frame.viewProj * vec4f(q + normalize(q - frame.eye) * NODE * frame.tube, 1.0);
  position.z = back.z / back.w * position.w;
  return AxisVarying(position, axes.colors[axis].rgb, p);
}

@fragment
fn axisFragment(in: AxisVarying) -> @location(0) vec4f {
  return vec4f(fog(in.color, in.p, 1.0), 1.0);
}
