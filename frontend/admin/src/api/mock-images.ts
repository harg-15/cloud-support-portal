// Tiny PNG encoder (uncompressed deflate) for the mock attachments, so the
// preview and download flow can be exercised without real files.

let crcTable: Uint32Array | undefined

function crc32(bytes: Uint8Array) {
  if (!crcTable) {
    crcTable = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTable[n] = c >>> 0
    }
  }
  const table = crcTable
  let crc = 0xffffffff
  for (const byte of bytes) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array) {
  let a = 1
  let b = 0
  for (const byte of bytes) {
    a = (a + byte) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

const MAX_BLOCK = 65535

export function pngSize(width: number, height: number) {
  const raw = height * (1 + width * 3)
  const zlib = 2 + raw + 5 * Math.ceil(raw / MAX_BLOCK) + 4
  return 8 + (12 + 13) + (12 + zlib) + 12
}

function encodePng(width: number, height: number, pixels: Uint8Array) {
  const raw = new Uint8Array(height * (1 + width * 3))
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 3)
    raw.set(pixels.subarray(y * width * 3, (y + 1) * width * 3), row + 1)
  }

  const blocks = Math.ceil(raw.length / MAX_BLOCK)
  const zlib = new Uint8Array(2 + raw.length + 5 * blocks + 4)
  const zv = new DataView(zlib.buffer)
  zlib[0] = 0x78
  zlib[1] = 0x01
  let at = 2
  for (let i = 0; i < blocks; i++) {
    const chunk = raw.subarray(i * MAX_BLOCK, (i + 1) * MAX_BLOCK)
    zlib[at] = i === blocks - 1 ? 1 : 0
    zv.setUint16(at + 1, chunk.length, true)
    zv.setUint16(at + 3, ~chunk.length & 0xffff, true)
    zlib.set(chunk, at + 5)
    at += 5 + chunk.length
  }
  zv.setUint32(at, adler32(raw))

  const ihdr = new Uint8Array(13)
  const hv = new DataView(ihdr.buffer)
  hv.setUint32(0, width)
  hv.setUint32(4, height)
  ihdr.set([8, 2, 0, 0, 0], 8)

  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]
  const chunks: [string, Uint8Array][] = [['IHDR', ihdr], ['IDAT', zlib], ['IEND', new Uint8Array()]]
  for (const [type, data] of chunks) {
    const chunk = new Uint8Array(12 + data.length)
    const cv = new DataView(chunk.buffer)
    cv.setUint32(0, data.length)
    chunk.set([...type].map((c) => c.charCodeAt(0)), 4)
    chunk.set(data, 8)
    cv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)))
    parts.push(chunk)
  }
  return parts
}

/** A plausible-looking screenshot: title bar, sidebar, text lines and a bar chart. */
export type Rgb = [number, number, number]

export function drawScreenshot(width: number, height: number, accent: Rgb, seed: number) {
  const pixels = new Uint8Array(width * height * 3)
  const fill = (x0: number, y0: number, w: number, h: number, [r, g, b]: Rgb) => {
    for (let y = Math.max(0, y0); y < Math.min(height, y0 + h); y++) {
      for (let x = Math.max(0, x0); x < Math.min(width, x0 + w); x++) {
        const i = (y * width + x) * 3
        pixels[i] = r
        pixels[i + 1] = g
        pixels[i + 2] = b
      }
    }
  }

  fill(0, 0, width, height, [246, 247, 250])
  fill(0, 0, width, 22, accent)
  fill(0, 22, Math.round(width * 0.18), height - 22, [229, 232, 238])
  const left = Math.round(width * 0.18) + 16
  for (let line = 0; line < 4; line++) {
    const length = ((seed * (line + 3)) % 40) + 35
    fill(left, 38 + line * 16, Math.round(((width - left - 16) * length) / 100), 7, [203, 207, 215])
  }
  const chartTop = 110
  const bars = 8
  const barWidth = Math.floor((width - left - 16) / bars) - 6
  for (let i = 0; i < bars; i++) {
    const barHeight = 20 + ((seed * 7 + i * 13) % (height - chartTop - 30))
    fill(left + i * (barWidth + 6), height - 16 - barHeight, barWidth, barHeight, accent)
  }
  return encodePng(width, height, pixels)
}
