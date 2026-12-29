// Draws edges as shaded tubes along geodesics and vertices as spheres. Spheres
// are flat shapes facing the camera, as are thin tubes. Thick tubes are the half
// that faces it. Normals are worked out per pixel.

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;

override SEGMENTS: u32 = 1;
// Flat pieces around the half of a tube.
override PIECES: u32 = 1;

// Radius of a vertex, in tube radii.
const NODE = 1.7;

struct Varying {
  @builtin(position) position: vec4f,
  @location(0) color: vec3f,
  // Position across the shape, from -1 to 1.
  @location(1) across: vec2f,
  @location(2) x: vec3f,
  @location(3) y: vec3f,
  @location(4) p: vec3f,
  @location(5) alpha: f32,
}

@vertex
fn edgeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Varying {
  let edge = edges[visible[ii]];
  let generator = frame.generators[edge.y >> 28u];
  let a = moved(vertices[edge.x].xyz);
  let b = moved(vertices[edge.y & 0x0fffffffu].xyz);

  // The geodesic is where the plane through a, b and 0 meets the hyperboloid.
  // u runs along it at constant hyperbolic speed.
  let d = max(generator.w, 1e-3);
  // It stops where the tube meets the sphere at each end. The tube's radius is
  // constant in hyperbolic length, so that is at a fixed distance.
  let inset = min(sqrt(NODE * NODE - 1.0) * 2.0 * frame.tube / d, 0.49);
  let start = select(0.0, inset, nodeShown(toBall(a)));
  let end = 1.0 - select(0.0, inset, nodeShown(toBall(b)));
  // One strip goes along each piece in turn, repeating points in between.
  let n = 2u * SEGMENTS + 4u;
  let i = u32(clamp(i32(vi % n) - 1, 0, i32(n) - 3));
  let u = mix(start, end, f32(i >> 1u) / f32(SEGMENTS));
  let k = 1.0 / sinh(d);
  let x = (sinh((1.0 - u) * d) * a + sinh(u * d) * b) * k;
  let dx = (cosh(u * d) * b - cosh((1.0 - u) * d) * a) * k;
  let p = toBall(x);
  let tangent = dx.xyz - p * dx.w;

  let toEye = normalize(frame.eye - p);
  let side = normalize(cross(tangent, toEye));
  let front = normalize(cross(side, tangent));
  // Thin tubes are drawn at a minimum width, but fainter.
  let least = 0.6 * frame.density * pixelAt(p);
  let true_radius = tubeRadius(p);
  let radius = max(true_radius, least);
  let angle = 3.14159265 * (f32(vi / n + (i & 1u)) / f32(PIECES) - 0.5);
  let s = sin(angle);
  let q = p + (side * s + front * cos(angle)) * radius;

  var out: Varying;
  out.position = frame.viewProj * vec4f(q, 1.0);
  out.color = generator.rgb;
  out.across = vec2f(s, 0.0);
  out.x = side;
  out.y = front;
  out.p = p;
  out.alpha = clamp(true_radius / least, 0.0, 1.0) * 0.55 + 0.45;
  return out;
}

@vertex
fn nodeVertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Varying {
  let p = toBall(moved(vertices[visible[ii]].xyz));
  let toEye = normalize(frame.eye - p);
  let x = normalize(cross(frame.up, toEye));
  let y = cross(toEye, x);
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let q = p + NODE * tubeRadius(p) * (x * corner.x + y * corner.y);

  var out: Varying;
  out.position = frame.viewProj * vec4f(q, 1.0);
  out.color = frame.foreground;
  out.across = corner;
  out.x = x;
  out.y = y;
  out.p = p;
  out.alpha = 1.0;
  return out;
}

fn shade(color: vec3f, normal: vec3f, p: vec3f) -> vec3f {
  let toEye = normalize(frame.eye - p);
  let light = normalize(-frame.forward + 0.5 * frame.up - 0.4 * frame.right);
  let diffuse = 0.62 + 0.38 * max(dot(normal, light), 0.0);
  let shine = pow(max(dot(normal, normalize(light + toEye)), 0.0), 40.0) * 0.25;
  return fog(color * diffuse + shine, p, 1.0);
}

@fragment
fn edgeFragment(in: Varying) -> @location(0) vec4f {
  let s = clamp(in.across.x, -1.0, 1.0);
  let normal = normalize(in.x * s + in.y * sqrt(1.0 - s * s));
  return vec4f(shade(in.color, normal, in.p), in.alpha);
}

@fragment
fn nodeFragment(in: Varying) -> @location(0) vec4f {
  let r = length(in.across);
  let edge = fwidth(r);
  let z = sqrt(max(1.0 - r * r, 0.0));
  let normal = normalize(in.x * in.across.x + in.y * in.across.y + normalize(frame.eye - in.p) * z);
  return vec4f(shade(in.color, normal, in.p), clamp((1.0 - r) / edge + 0.5, 0.0, 1.0));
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
