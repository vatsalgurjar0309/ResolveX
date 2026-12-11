import { deflateSync } from 'node:zlib'

function crc32(buf: Buffer): number {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

let cachedLogoPng: Buffer | null = null

/** Generate a crisp 80x80 RGBA PNG of the ResolveX crest for inline CID email headers. */
export function getResolvexLogoPng(): Buffer {
  if (cachedLogoPng) return cachedLogoPng

  const size = 80
  const stride = size * 4 + 1
  const raw = Buffer.alloc(stride * size)

  const navy: [number, number, number, number] = [19, 38, 56, 255] // #132638
  const border: [number, number, number, number] = [54, 78, 102, 255]
  const cream: [number, number, number, number] = [247, 243, 235, 255] // #f7f3eb
  const copper: [number, number, number, number] = [212, 137, 92, 255] // #d4895c
  const transparent: [number, number, number, number] = [0, 0, 0, 0]

  const setPixel = (x: number, y: number, rgba: [number, number, number, number]) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return
    const off = y * stride + 1 + x * 4
    raw[off] = rgba[0]
    raw[off + 1] = rgba[1]
    raw[off + 2] = rgba[2]
    raw[off + 3] = rgba[3]
  }

  // Rounded badge background (radius 18)
  const radius = 18
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0 // filter type 0
    for (let x = 0; x < size; x++) {
      const dx = x < radius ? radius - x : x >= size - radius ? x - (size - radius - 1) : 0
      const dy = y < radius ? radius - y : y >= size - radius ? y - (size - radius - 1) : 0
      const dist = Math.hypot(dx, dy)
      if (dist > radius + 0.5) {
        setPixel(x, y, transparent)
      } else if (dist > radius - 1.5 || x === 1 || x === size - 2 || y === 1 || y === size - 2) {
        setPixel(x, y, border)
      } else {
        setPixel(x, y, navy)
      }
    }
  }

  // Draw crisp copper 4-point spark diamond near top center (cx=40, cy=21)
  const cx = 40
  const cy = 20
  for (let y = 10; y <= 30; y++) {
    for (let x = 30; x <= 50; x++) {
      const adx = Math.abs(x - cx)
      const ady = Math.abs(y - cy)
      if ((adx <= 2 && ady <= 9) || (ady <= 2 && adx <= 9) || adx + ady <= 5) {
        setPixel(x, y, copper)
      }
    }
  }

  // Draw open book / accountability ledger shape in cream (y: 32..60, x: 20..60)
  for (let y = 33; y <= 59; y++) {
    for (let x = 20; x <= 60; x++) {
      const spineSlope = Math.round(Math.abs(x - 40) * 0.14)
      const topEdge = 36 - spineSlope
      const botEdge = 57 - spineSlope
      const onLeft = x === 20 && y >= topEdge && y <= botEdge
      const onRight = x === 60 && y >= topEdge && y <= botEdge
      const onTop = y >= topEdge - 1 && y <= topEdge + 1 && x >= 20 && x <= 60
      const onBottom = y >= botEdge - 1 && y <= botEdge + 1 && x >= 20 && x <= 60
      const onSpine = x >= 39 && x <= 41 && y >= 35 && y <= 57
      const pageLines =
        (y === 43 || y === 49) && ((x >= 25 && x <= 35) || (x >= 45 && x <= 55))
      if (onLeft || onRight || onTop || onBottom || onSpine || pageLines) {
        setPixel(x, y, cream)
      }
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const idat = deflateSync(raw)
  cachedLogoPng = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
  return cachedLogoPng
}
