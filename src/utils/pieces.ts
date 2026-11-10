/**
 * Bitfield decoding and bucketed piece-completeness aggregation.
 * Transmission `pieces` is a base64-encoded MSB-first bitfield (bit 7 = first piece in byte).
 */

export interface DecodedPieces {
  bytes: Uint8Array
  have: number
}

/** 256-entry byte popcount lookup table. */
const POPCOUNT = (() => {
  const table = new Uint8Array(256)
  for (let i = 1; i < 256; i++) {
    table[i] = table[i >> 1] + (i & 1)
  }
  return table
})()

/**
 * Decode a base64 piece bitfield once and count completed pieces in O(N/8).
 * Spare low bits on the final byte (when `pieceCount % 8 !== 0`) are masked off.
 */
export function decodePieces(b64: string | undefined, pieceCount: number): DecodedPieces {
  if (!b64 || !Number.isFinite(pieceCount) || pieceCount <= 0) {
    return { bytes: new Uint8Array(0), have: 0 }
  }
  const count = Math.floor(pieceCount)
  if (count <= 0) return { bytes: new Uint8Array(0), have: 0 }

  let bin: string
  try {
    bin = atob(b64)
  } catch {
    return { bytes: new Uint8Array(0), have: 0 }
  }

  const neededBytes = Math.ceil(count / 8)
  const bytes = new Uint8Array(neededBytes)
  const copyLen = Math.min(bin.length, neededBytes)
  for (let i = 0; i < copyLen; i++) {
    bytes[i] = bin.charCodeAt(i) & 0xff
  }

  // Mask off trailing spare bits in the final byte (MSB-first layout).
  const rem = count & 7
  if (rem !== 0 && neededBytes > 0) {
    const mask = (0xff << (8 - rem)) & 0xff
    bytes[neededBytes - 1] &= mask
  }

  let have = 0
  for (let i = 0; i < neededBytes; i++) {
    have += POPCOUNT[bytes[i]]
  }
  return { bytes, have }
}

/** Count set bits in the MSB-first bit range `[start, end)` in O(bytes). */
function countBitsInRange(bytes: Uint8Array, start: number, end: number): number {
  const maxBits = bytes.length * 8
  const hi = Math.min(end, maxBits)
  if (start >= hi) return 0

  const firstByte = start >> 3
  const lastByte = (hi - 1) >> 3
  const leftMask = 0xff >> (start & 7)
  const rightMask = (0xff << (7 - ((hi - 1) & 7))) & 0xff

  if (firstByte === lastByte) {
    return POPCOUNT[bytes[firstByte] & leftMask & rightMask]
  }

  let sum = POPCOUNT[bytes[firstByte] & leftMask] + POPCOUNT[bytes[lastByte] & rightMask]
  for (let b = firstByte + 1; b < lastByte; b++) {
    sum += POPCOUNT[bytes[b]]
  }
  return sum
}

/**
 * Aggregate `pieceCount` pieces into at most `bucketCount` completion ratios in `[0, 1]`.
 * When `bucketCount >= pieceCount`, returns one bucket per piece (`0` or `1`).
 */
export function computePieceBuckets(
  bytes: Uint8Array,
  pieceCount: number,
  bucketCount: number,
): Float32Array {
  if (
    !Number.isFinite(pieceCount) ||
    !Number.isFinite(bucketCount) ||
    pieceCount <= 0 ||
    bucketCount <= 0
  ) {
    return new Float32Array(0)
  }
  const totalPieces = Math.floor(pieceCount)
  const n = Math.min(totalPieces, Math.floor(bucketCount))
  if (n <= 0) return new Float32Array(0)

  const out = new Float32Array(n)
  if (bytes.length === 0) return out

  for (let b = 0; b < n; b++) {
    const start = Math.floor((b * totalPieces) / n)
    const end = Math.floor(((b + 1) * totalPieces) / n)
    const span = end - start
    if (span > 0) {
      out[b] = countBitsInRange(bytes, start, end) / span
    }
  }
  return out
}
