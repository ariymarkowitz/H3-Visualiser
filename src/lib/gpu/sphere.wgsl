// Lays the two sides of the sphere over the canvas: the far side before the tree
// is drawn, and the near side, with the outline, after it.

@group(0) @binding(1) var side: texture_2d<f32>;
@group(0) @binding(2) var smooth_sampler: sampler;

struct Look {
  opacity: f32,
  outline: f32,
  // The part of the texture drawn to, along each side.
  scale: f32,
}
@group(0) @binding(3) var<uniform> look: Look;

@vertex
fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

@fragment
fn fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  // Kept off the edge of the part drawn to, past which there is nothing to blend with.
  let texel = clamp(position.xy * look.scale, vec2f(0.5), ceil(frame.viewport * look.scale) - 0.5);
  let limit = textureSampleLevel(side, smooth_sampler, texel / frame.viewport, 0.0) * look.opacity;

  // Distance of the view ray from the origin gives the outline and rim shading.
  let offset = (position.xy - frame.viewport / 2.0) * frame.pixel;
  let ray = normalize(frame.forward + offset.x * frame.right - offset.y * frame.up);
  let miss = length(cross(frame.eye, ray));
  let pixel = fwidth(miss);
  let ring = clamp(1.3 * frame.density - abs(miss - 1.0) / pixel + 0.5, 0.0, 1.0);
  let rim = select(0.0, 0.1 * pow(miss, 6.0), miss < 1.0);
  let alpha = max(ring, rim) * look.outline;
  return vec4f(frame.foreground * alpha, alpha) + limit * (1.0 - alpha);
}
