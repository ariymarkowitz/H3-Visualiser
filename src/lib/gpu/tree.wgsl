// Draws edges as shaded tubes along geodesics and vertices as spheres. Both are
// flat shapes facing the camera, with normals worked out per pixel.

@group(0) @binding(1) var<storage, read> vertices: array<vec4f>;
@group(0) @binding(2) var<storage, read> edges: array<vec2u>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;

override SEGMENTS: u32 = 1;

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
  let u = f32(vi >> 1u) / f32(SEGMENTS);
  let k = 1.0 / sinh(d);
  let x = (sinh((1.0 - u) * d) * a + sinh(u * d) * b) * k;
  let dx = (cosh(u * d) * b - cosh((1.0 - u) * d) * a) * k;
  let p = toBall(x);
  let tangent = dx.xyz - p * dx.w;

  let toEye = normalize(frame.eye - p);
  let side = normalize(cross(tangent, toEye));
  // Thin tubes are drawn at a minimum width, but fainter.
  let least = 0.6 * frame.density * pixelAt(p);
  let true_radius = tubeRadius(p);
  let radius = max(true_radius, least);
  let s = f32(vi & 1u) * 2.0 - 1.0;
  let q = p + side * (s * radius);

  var out: Varying;
  out.position = frame.viewProj * vec4f(q, 1.0);
  out.color = generator.rgb;
  out.across = vec2f(s, 0.0);
  out.x = side;
  out.y = vec3f(0.0);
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
  let radius = 1.7 * tubeRadius(p);
  // Lifted towards the eye so the tubes don't cut into it.
  let q = p + radius * (x * corner.x + y * corner.y + toEye);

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
  let normal = normalize(in.x * s + normalize(frame.eye - in.p) * sqrt(1.0 - s * s));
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
  return AxisVarying(frame.viewProj * vec4f(q, 1.0), axes.colors[axis].rgb, p);
}

@fragment
fn axisFragment(in: AxisVarying) -> @location(0) vec4f {
  return vec4f(fog(in.color, in.p, 1.0), 1.0);
}
