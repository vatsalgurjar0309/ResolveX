import crypto from 'node:crypto'

export const EVIDENCE_IMAGE_MAX_BYTES = 2 * 1024 * 1024 // 2 MB
export const EVIDENCE_IMAGE_MIN_BYTES = 64
export const EVIDENCE_IMAGE_MIN_DIMENSION = 16
export const EVIDENCE_IMAGE_MAX_DIMENSION = 8192
export const EVIDENCE_IMAGE_MAX_PIXELS = 36_000_000

export type SupportedEvidenceMime = 'image/jpeg' | 'image/png' | 'image/webp'

export interface ValidatedEvidenceImage {
  mimeType: SupportedEvidenceMime
  rawBytes: Buffer
  strippedBytes: Buffer
  strippedBase64: string
  imageHash: string
  width: number
  height: number
}

export class InvalidEvidenceImageError extends Error {
  code: string
  status: number

  constructor(message: string, code = 'INVALID_IMAGE', status = 400) {
    super(message)
    this.name = 'InvalidEvidenceImageError'
    this.code = code
    this.status = status
  }
}

const DATA_URL_RE = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i

function assertDimensions(width: number, height: number) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < EVIDENCE_IMAGE_MIN_DIMENSION ||
    height < EVIDENCE_IMAGE_MIN_DIMENSION ||
    width > EVIDENCE_IMAGE_MAX_DIMENSION ||
    height > EVIDENCE_IMAGE_MAX_DIMENSION ||
    width * height > EVIDENCE_IMAGE_MAX_PIXELS
  ) {
    throw new InvalidEvidenceImageError(
      `Image dimensions (${width}×${height}) are outside allowed bounds (${EVIDENCE_IMAGE_MIN_DIMENSION}–${EVIDENCE_IMAGE_MAX_DIMENSION}px).`,
    )
  }
}

function parseAndStripPng(buf: Buffer): { width: number; height: number; stripped: Buffer } {
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  if (buf.length < 29 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    throw new InvalidEvidenceImageError('Invalid PNG file signature.')
  }

  let offset = 8
  let width = 0
  let height = 0
  let sawIhdr = false
  let sawIdat = false
  let sawIend = false

  // Keep only structural + essential rendering chunks; strip all text/EXIF/time metadata chunks.
  const keepChunkTypes = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'bKGD'])
  const keptChunks: Buffer[] = [PNG_SIG]

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii')
    const totalChunkLen = 12 + length
    if (length > 0x7fffffff || offset + totalChunkLen > buf.length) {
      throw new InvalidEvidenceImageError('Malformed PNG chunk structure.')
    }

    const dataStart = offset + 8
    const dataEnd = dataStart + length

    if (!sawIhdr) {
      if (type !== 'IHDR' || length !== 13) {
        throw new InvalidEvidenceImageError('PNG is missing a valid IHDR header.')
      }
      width = buf.readUInt32BE(dataStart)
      height = buf.readUInt32BE(dataStart + 4)
      assertDimensions(width, height)
      sawIhdr = true
    }

    if (type === 'IDAT') sawIdat = true
    if (keepChunkTypes.has(type)) {
      keptChunks.push(buf.subarray(offset, offset + totalChunkLen))
    }

    offset += totalChunkLen
    if (type === 'IEND') {
      sawIend = true
      break
    }
  }

  if (!sawIhdr || !sawIdat || !sawIend) {
    throw new InvalidEvidenceImageError('Incomplete or corrupted PNG image.')
  }

  return { width, height, stripped: Buffer.concat(keptChunks) }
}

function isSofMarker(marker: number): boolean {
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  )
}

function parseAndStripJpeg(buf: Buffer): { width: number; height: number; stripped: Buffer } {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new InvalidEvidenceImageError('Invalid JPEG file signature.')
  }

  const out: Buffer[] = [buf.subarray(0, 2)]
  let offset = 2
  let width = 0
  let height = 0
  let sawSof = false
  let sawSos = false

  while (offset < buf.length) {
    if (buf[offset] !== 0xff) {
      throw new InvalidEvidenceImageError('Malformed JPEG marker stream.')
    }
    while (offset < buf.length && buf[offset] === 0xff) {
      offset += 1
    }
    if (offset >= buf.length) break

    const marker = buf[offset]
    offset += 1

    // Standalone markers
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      out.push(Buffer.from([0xff, marker]))
      continue
    }

    // End of Image
    if (marker === 0xd9) {
      out.push(Buffer.from([0xff, 0xd9]))
      break
    }

    if (offset + 2 > buf.length) {
      throw new InvalidEvidenceImageError('Truncated JPEG segment.')
    }
    const segLen = buf.readUInt16BE(offset)
    if (segLen < 2 || offset + segLen > buf.length) {
      throw new InvalidEvidenceImageError('Invalid JPEG segment length.')
    }

    const segDataStart = offset + 2
    const segEnd = offset + segLen

    if (isSofMarker(marker)) {
      if (segLen < 7) {
        throw new InvalidEvidenceImageError('Malformed JPEG frame header.')
      }
      height = buf.readUInt16BE(segDataStart + 1)
      width = buf.readUInt16BE(segDataStart + 3)
      assertDimensions(width, height)
      sawSof = true
    }

    // Strip APP1..APP13, APP15 (EXIF, GPS, XMP, IPTC, ICC/MPF) and COM (comments)
    const isMetadataSegment =
      (marker >= 0xe1 && marker <= 0xed) || marker === 0xef || marker === 0xfe

    if (marker === 0xda) {
      // SOS: keep SOS header + rest of entropy stream up to EOI
      out.push(Buffer.from([0xff, marker]))
      out.push(buf.subarray(offset, buf.length))
      sawSos = true
      break
    }

    if (!isMetadataSegment) {
      out.push(Buffer.from([0xff, marker]))
      out.push(buf.subarray(offset, segEnd))
    }

    offset = segEnd
  }

  if (!sawSof || !sawSos) {
    throw new InvalidEvidenceImageError('Incomplete or corrupted JPEG image.')
  }

  return { width, height, stripped: Buffer.concat(out) }
}

function parseAndStripWebp(buf: Buffer): { width: number; height: number; stripped: Buffer } {
  if (
    buf.length < 20 ||
    buf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    buf.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    throw new InvalidEvidenceImageError('Invalid WebP file signature.')
  }

  const riffSize = buf.readUInt32LE(4)
  if (riffSize < 12 || 8 + riffSize > buf.length) {
    throw new InvalidEvidenceImageError('Malformed WebP RIFF container.')
  }

  const containerEnd = 8 + riffSize
  let offset = 12
  let width = 0
  let height = 0
  let sawImageBitstream = false
  const keptChunks: Buffer[] = []

  while (offset + 8 <= containerEnd) {
    const fourCC = buf.subarray(offset, offset + 4).toString('ascii')
    const chunkSize = buf.readUInt32LE(offset + 4)
    const dataStart = offset + 8
    const dataEnd = dataStart + chunkSize
    const paddedEnd = dataEnd + (chunkSize % 2)

    if (dataEnd > containerEnd) {
      throw new InvalidEvidenceImageError('Malformed WebP chunk bounds.')
    }

    if (fourCC === 'VP8 ' && chunkSize >= 10) {
      // Lossy VP8 frame header: keyframe start code 9D 01 2A at bytes 3..5
      if (buf[dataStart + 3] === 0x9d && buf[dataStart + 4] === 0x01 && buf[dataStart + 5] === 0x2a) {
        width = buf.readUInt16LE(dataStart + 6) & 0x3fff
        height = buf.readUInt16LE(dataStart + 8) & 0x3fff
        sawImageBitstream = true
      }
    } else if (fourCC === 'VP8L' && chunkSize >= 5) {
      if (buf[dataStart] !== 0x2f) {
        throw new InvalidEvidenceImageError('Malformed WebP lossless stream.')
      }
      const bits = buf.readUInt32LE(dataStart + 1)
      width = (bits & 0x3fff) + 1
      height = ((bits >> 14) & 0x3fff) + 1
      sawImageBitstream = true
    } else if (fourCC === 'VP8X' && chunkSize >= 10) {
      width = 1 + (buf[dataStart + 4] | (buf[dataStart + 5] << 8) | (buf[dataStart + 6] << 16))
      height = 1 + (buf[dataStart + 7] | (buf[dataStart + 8] << 8) | (buf[dataStart + 9] << 16))
    }

    // Strip EXIF and XMP metadata chunks
    if (fourCC === 'EXIF' || fourCC === 'XMP ') {
      offset = paddedEnd
      continue
    }

    if (fourCC === 'ANMF') {
      sawImageBitstream = true
    }

    const chunkSlice = Buffer.from(buf.subarray(offset, Math.min(paddedEnd, containerEnd)))
    if (fourCC === 'VP8X' && chunkSlice.length >= 12) {
      // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) flags in VP8X feature byte
      chunkSlice[8] = chunkSlice[8] & ~0x0c
    }
    if (chunkSize % 2 === 1 && chunkSlice.length === 8 + chunkSize) {
      keptChunks.push(Buffer.concat([chunkSlice, Buffer.from([0x00])]))
    } else {
      keptChunks.push(chunkSlice)
    }

    offset = paddedEnd
  }

  if (!sawImageBitstream || width === 0 || height === 0) {
    throw new InvalidEvidenceImageError('Incomplete or corrupted WebP image.')
  }
  assertDimensions(width, height)

  const body = Buffer.concat(keptChunks)
  const header = Buffer.alloc(12)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(4 + body.length, 4)
  header.write('WEBP', 8, 'ascii')

  return { width, height, stripped: Buffer.concat([header, body]) }
}

/**
 * Validates actual image bytes, MIME signature, and pixel dimensions for JPEG, PNG, and WebP,
 * and returns a metadata-stripped copy for AI analysis plus a SHA-256 hash of the validated bytes.
 */
export function validateAndPrepareEvidenceImage(imageDataUrl: unknown): ValidatedEvidenceImage {
  if (typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
    throw new InvalidEvidenceImageError('An image attachment is required.')
  }

  const match = DATA_URL_RE.exec(imageDataUrl.trim())
  if (!match) {
    throw new InvalidEvidenceImageError('Unsupported image format. Please upload a JPEG, PNG, or WebP photo.')
  }

  const declaredMimeRaw = match[1].toLowerCase()
  const declaredMime: SupportedEvidenceMime =
    declaredMimeRaw === 'image/jpg' ? 'image/jpeg' : (declaredMimeRaw as SupportedEvidenceMime)

  const cleanBase64 = match[2].replace(/\s+/g, '')
  const rawBytes = Buffer.from(cleanBase64, 'base64')

  if (rawBytes.length < EVIDENCE_IMAGE_MIN_BYTES) {
    throw new InvalidEvidenceImageError('Image file is empty or too small to inspect.')
  }
  if (rawBytes.length > EVIDENCE_IMAGE_MAX_BYTES) {
    throw new InvalidEvidenceImageError('Image exceeds the 2 MB maximum upload size.')
  }

  // Detect actual container magic bytes regardless of declared data URL header
  let parsed: { width: number; height: number; stripped: Buffer }
  let actualMime: SupportedEvidenceMime

  if (rawBytes[0] === 0x89 && rawBytes[1] === 0x50 && rawBytes[2] === 0x4e && rawBytes[3] === 0x47) {
    actualMime = 'image/png'
    parsed = parseAndStripPng(rawBytes)
  } else if (rawBytes[0] === 0xff && rawBytes[1] === 0xd8) {
    actualMime = 'image/jpeg'
    parsed = parseAndStripJpeg(rawBytes)
  } else if (
    rawBytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    rawBytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    actualMime = 'image/webp'
    parsed = parseAndStripWebp(rawBytes)
  } else {
    throw new InvalidEvidenceImageError('File bytes do not match a valid JPEG, PNG, or WebP image.')
  }

  if (actualMime !== declaredMime) {
    throw new InvalidEvidenceImageError('Image file content does not match the declared file type.')
  }

  const imageHash = crypto.createHash('sha256').update(rawBytes).digest('hex')

  return {
    mimeType: actualMime,
    rawBytes,
    strippedBytes: parsed.stripped,
    strippedBase64: parsed.stripped.toString('base64'),
    imageHash,
    width: parsed.width,
    height: parsed.height,
  }
}
