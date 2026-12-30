// Finds where the near side of the limit set hides everything behind it, so that the
// edges there needn't be drawn. The canvas is divided into square tiles, and each gets the
// lowest opacity in it. Then the same is done with tiles four times the size, twice.

struct Look {
  opacity: f32,
  outline: f32,
  // The part of the texture drawn to, along each side.
  scale: f32,
}

@group(0) @binding(1) var front: texture_2d<f32>;
@group(0) @binding(2) var<uniform> look: Look;
// The smallest tiles, row by row, and then each larger size.
@group(0) @binding(3) var<storage, read_write> cover: array<f32>;
@group(0) @binding(4) var smooth_sampler: sampler;

@compute @workgroup_size(8, 8)
fn smallest(@builtin(global_invocation_id) id: vec3u) {
  let tiles = tileCount(TILE);
  if (any(id.xy >= tiles)) { return; }
  let corner = vec2f(id.xy) * TILE;
  // The texels that are blended for any pixel of the tile.
  let end = vec2i(ceil(frame.viewport * look.scale)) - 1;
  let low = clamp(vec2i(floor(corner * look.scale - 0.5)), vec2i(0), end);
  let high = clamp(vec2i(ceil((corner + TILE) * look.scale + 0.5)), vec2i(0), end);
  var least = 1.0;
  // Four at a time.
  let size = vec2f(textureDimensions(front));
  for (var y = low.y; y <= high.y; y += 2) {
    for (var x = low.x; x <= high.x; x += 2) {
      let middle = vec2f(f32(x), f32(y)) + 1.0;
      // Nothing is drawn outside the ball, and its outline hides what is at the edge.
      let offset = (middle / look.scale - frame.viewport / 2.0) * frame.pixel;
      let ray = normalize(frame.forward + offset.x * frame.right - offset.y * frame.up);
      if (length(cross(frame.eye, ray)) > 1.0 - frame.pixel * frame.distance) { continue; }
      let found = textureGather(3, front, smooth_sampler, middle / size);
      least = min(least, min(min(found.x, found.y), min(found.z, found.w)));
    }
  }
  cover[id.y * tiles.x + id.x] = least * look.opacity;
}

override SIZE: f32 = 32.0;

@compute @workgroup_size(8, 8)
fn larger(@builtin(global_invocation_id) id: vec3u) {
  let tiles = tileCount(SIZE);
  if (any(id.xy >= tiles)) { return; }
  // Where the tiles that this is made from start.
  var first = 0u;
  for (var size = TILE; size * 4.0 < SIZE; size *= 4.0) {
    let before = tileCount(size);
    first += before.x * before.y;
  }
  let parts = tileCount(SIZE / 4.0);
  var least = 1.0;
  for (var y = 4u * id.y; y < min(4u * id.y + 4u, parts.y); y++) {
    for (var x = 4u * id.x; x < min(4u * id.x + 4u, parts.x); x++) {
      least = min(least, cover[first + y * parts.x + x]);
    }
  }
  cover[first + parts.x * parts.y + id.y * tiles.x + id.x] = least;
}
