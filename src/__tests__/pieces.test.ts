import { afterEach, describe, expect, it, vi } from 'vitest'
import { TorrentStatus } from '../api/types'
import { copyTextToClipboard, getErrorMessage } from '../utils/error'
import { computePieceBuckets, decodePieces } from '../utils/pieces'
import { getTorrentVisualState } from '../utils/torrentVisual'

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i])
  }
  return btoa(bin)
}

function referenceBuckets(bytes: Uint8Array, pieceCount: number, bucketCount: number): number[] {
  const n = Math.min(pieceCount, bucketCount)
  const out: number[] = []
  for (let b = 0; b < n; b++) {
    const start = Math.floor((b * pieceCount) / n)
    const end = Math.floor(((b + 1) * pieceCount) / n)
    let have = 0
    for (let i = start; i < end; i++) {
      const byte = bytes[i >> 3] ?? 0
      if ((byte & (0x80 >> (i & 7))) !== 0) have++
    }
    out.push(end > start ? have / (end - start) : 0)
  }
  return out
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('decodePieces & computePieceBuckets', () => {
  it('handles empty, zero, non-finite, and malformed base64 safely', () => {
    expect(decodePieces(undefined, 100)).toEqual({ bytes: new Uint8Array(0), have: 0 })
    expect(decodePieces('', 100)).toEqual({ bytes: new Uint8Array(0), have: 0 })
    expect(decodePieces('////', 0)).toEqual({ bytes: new Uint8Array(0), have: 0 })
    expect(decodePieces('////', Number.NaN)).toEqual({ bytes: new Uint8Array(0), have: 0 })
    expect(decodePieces('%%%not-base64%%%', 16)).toEqual({ bytes: new Uint8Array(0), have: 0 })

    expect(computePieceBuckets(new Uint8Array(0), 0, 64)).toEqual(new Float32Array(0))
    expect(computePieceBuckets(new Uint8Array([0xff]), 8, 0)).toEqual(new Float32Array(0))
  })

  it('counts exact byte-aligned pieces and masks spare low bits on non-aligned pieceCount', () => {
    const aligned = decodePieces(bytesToBase64(new Uint8Array([0b10101010, 0b11110000])), 16)
    expect(aligned.have).toBe(8)

    // 10 pieces in 2 bytes where all 16 raw bits are 1 -> trailing 6 spare bits MUST be masked off.
    const unaligned = decodePieces(bytesToBase64(new Uint8Array([0xff, 0xff])), 10)
    expect(unaligned.have).toBe(10)
    expect(unaligned.bytes[1]).toBe(0b11000000)
  })

  it('returns per-piece 0/1 ratios when bucketCount >= pieceCount', () => {
    const { bytes } = decodePieces(bytesToBase64(new Uint8Array([0b10110000])), 5)
    const buckets = computePieceBuckets(bytes, 5, 64)
    expect([...buckets]).toEqual([1, 0, 1, 1, 0])
  })

  it('matches bit-by-bit reference across multi-byte unaligned bucket spans and scales to 100k pieces', () => {
    const pieceCount = 137
    const raw = new Uint8Array(Math.ceil(pieceCount / 8))
    for (let i = 0; i < raw.length; i++) raw[i] = (i * 73 + 19) & 0xff
    const { bytes } = decodePieces(bytesToBase64(raw), pieceCount)

    const buckets = computePieceBuckets(bytes, pieceCount, 16)
    const expected = referenceBuckets(bytes, pieceCount, 16)
    expect(buckets.length).toBe(16)
    for (let i = 0; i < 16; i++) {
      expect(buckets[i]).toBeCloseTo(expected[i], 6)
    }

    // Large bitfield smoke test (100,000 pieces -> 512 buckets)
    const largeCount = 100_000
    const largeRaw = new Uint8Array(Math.ceil(largeCount / 8)).fill(0x55)
    const decodedLarge = decodePieces(bytesToBase64(largeRaw), largeCount)
    expect(decodedLarge.have).toBe(50_000)
    const largeBuckets = computePieceBuckets(decodedLarge.bytes, largeCount, 512)
    expect(largeBuckets.length).toBe(512)
    expect(largeBuckets[0]).toBeCloseTo(0.5, 2)
  })
})

describe('error & clipboard helpers', () => {
  it('extracts clean messages from Error instances, strings, nullish, and arbitrary values', () => {
    expect(getErrorMessage(new Error('disk full'))).toBe('disk full')
    expect(getErrorMessage('plain failure')).toBe('plain failure')
    expect(getErrorMessage(null)).toBe('')
    expect(getErrorMessage(undefined)).toBe('')
    expect(getErrorMessage(404)).toBe('404')
    expect(getErrorMessage(Object.create(null))).toBe('[object Object]')
  })

  it('uses navigator.clipboard.writeText when available and falls back cleanly on failure', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    expect(await copyTextToClipboard('magnet:?xt=urn:btih:abc')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('magnet:?xt=urn:btih:abc')

    // Rejecting clipboard without DOM returns false cleanly.
    writeText.mockRejectedValueOnce(new Error('NotAllowedError'))
    expect(await copyTextToClipboard('fallback')).toBe(false)
  })
})

describe('getTorrentVisualState', () => {
  it('enforces error > warning > checking > seeding > stopped > downloading precedence', () => {
    expect(
      getTorrentVisualState({ status: TorrentStatus.seed, isError: true, warning: true }),
    ).toBe('error')
    expect(
      getTorrentVisualState({ status: TorrentStatus.seed, isError: false, warning: true }),
    ).toBe('warning')
    expect(
      getTorrentVisualState({ status: TorrentStatus.check_wait, isError: false, warning: false }),
    ).toBe('checking')
    expect(
      getTorrentVisualState({ status: TorrentStatus.seed, isError: false, warning: false }),
    ).toBe('seeding')
    expect(
      getTorrentVisualState({ status: TorrentStatus.stopped, isError: false, warning: false }),
    ).toBe('stopped')
    expect(
      getTorrentVisualState({ status: TorrentStatus.download, isError: false, warning: false }),
    ).toBe('downloading')
  })
})
