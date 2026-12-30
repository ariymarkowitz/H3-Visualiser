// The most signs there can be on the wall. Matches inside.wgsl and wasm/src/signs.rs.
export const MOST_SIGNS = 4
const HEIGHT = 0.625
const LEVELS = 8
const [WIDTH_PX, HEIGHT_PX] = [1024, 1024 * HEIGHT]

// A picture of the sign, at each size down to a few pixels.
export function signTexture(device: GPUDevice): GPUTexture {
  const canvas = new OffscreenCanvas(WIDTH_PX, HEIGHT_PX)
  const c = canvas.getContext('2d')!
  const [w, h] = [WIDTH_PX, HEIGHT_PX]
  const [black, yellow] = ['#1c1a17', '#ffc21a']
  // Around the middle, given half of the width and height, and the radius of the corners.
  const rectangle = (color: string, x: number, y: number, radius: number) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(((1 - x) * w) / 2, (h - y * w) / 2, x * w, y * w, (radius * w) / 2)
    c.fill()
  }
  // Stripes all over the board, then the panel, with a black edge.
  c.fillStyle = yellow
  c.fillRect(0, 0, w, h)
  c.fillStyle = black
  for (let x = -h; x < w; x += 136) {
    c.beginPath()
    c.moveTo(x, h)
    c.lineTo(x + 68, h)
    c.lineTo(x + 68 + h, 0)
    c.lineTo(x + h, 0)
    c.fill()
  }
  // These match the shape in inside.wgsl. The edge covers the sides of the hole that the panel is in.
  rectangle(black, 0.838, 0.463, 0.068)
  rectangle(yellow, 0.812, 0.437, 0.042)
  c.fillStyle = black
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const write = (text: string, y: number) => {
    c.font = '900 100px "Arial Black", "Helvetica Neue", Arial, sans-serif'
    const size = Math.min(165, (100 * 0.71 * w) / c.measureText(text).width)
    c.font = c.font.replace('100px', `${size}px`)
    c.fillText(text, w / 2, y)
  }
  write('UNDER', 0.375 * h)
  write('CONSTRUCTION', 0.635 * h)

  const texture = device.createTexture({
    size: [WIDTH_PX, HEIGHT_PX],
    mipLevelCount: LEVELS,
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  let data = c.getImageData(0, 0, w, h).data
  for (let level = 0; level < LEVELS; level++) {
    const [width, height] = [w >> level, h >> level]
    if (level > 0) {
      const last = data
      data = new Uint8ClampedArray(4 * width * height)
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let k = 0; k < 4; k++) {
        const at = 4 * (2 * y * 2 * width + 2 * x) + k
        data[4 * (y * width + x) + k] = (last[at] + last[at + 4] + last[at + 8 * width] + last[at + 8 * width + 4]) / 4
      }
    }
    device.queue.writeTexture({ texture, mipLevel: level }, data, { bytesPerRow: 4 * width }, [width, height])
  }
  return texture
}
