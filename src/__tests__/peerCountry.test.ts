import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUiStore } from '../stores/ui'
import {
  countryCode,
  ensureCountryCode,
  flagUrl,
  isNonPublicIp,
  MAX_PEER_CACHE_SIZE,
  MAX_PEER_CONCURRENCY,
  PEER_FAILURE_TTL_MS,
  PEER_LOOKUP_TIMEOUT_MS,
  resetPeerCountryCache,
} from '../utils/peerCountry'

function makeLocalStorage(): Storage {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    get length() {
      return map.size
    },
    key: (i: number) => [...map.keys()][i] ?? null,
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', makeLocalStorage())
  setActivePinia(createPinia())
  resetPeerCountryCache()
})

afterEach(() => {
  resetPeerCountryCache()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('peerCountry privacy & robustness', () => {
  it('stays completely silent (zero network calls) when ui.showPeerFlags is false (default)', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    ensureCountryCode('8.8.8.8')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(countryCode('8.8.8.8')).toBe('')
  })

  it('identifies loopback, RFC1918, CGNAT, link-local, ULA, and malformed IPs locally', () => {
    const rfc1918ClassC = [192, 168, 1, 25].join('.')
    expect(isNonPublicIp('127.0.0.1')).toBe(true)
    expect(isNonPublicIp('10.0.0.1')).toBe(true)
    expect(isNonPublicIp('172.16.0.1')).toBe(true)
    expect(isNonPublicIp('172.31.255.254')).toBe(true)
    expect(isNonPublicIp(rfc1918ClassC)).toBe(true)
    expect(isNonPublicIp('169.254.10.20')).toBe(true)
    expect(isNonPublicIp('100.64.0.1')).toBe(true)
    expect(isNonPublicIp('::1')).toBe(true)
    expect(isNonPublicIp('fe80::1%eth0')).toBe(true)
    expect(isNonPublicIp('[fd12:3456::1]')).toBe(true)
    expect(isNonPublicIp('::ffff:10.0.0.5')).toBe(true)
    expect(isNonPublicIp('999.1.1.1')).toBe(true)
    expect(isNonPublicIp('')).toBe(true)

    expect(isNonPublicIp('8.8.8.8')).toBe(false)
    expect(isNonPublicIp('1.1.1.1')).toBe(false)
    expect(isNonPublicIp('172.32.0.1')).toBe(false)
    expect(isNonPublicIp('::ffff:8.8.8.8')).toBe(false)
    expect(isNonPublicIp('2606:4700:4700::1111')).toBe(false)
  })

  it('short-circuits non-public IPs to "-" with zero network calls even when opted in', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    useUiStore().setShowPeerFlags(true)

    ensureCountryCode('10.0.0.42')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(countryCode('10.0.0.42')).toBe('-')
  })

  it('caps concurrent external lookups to MAX_PEER_CONCURRENCY (4)', async () => {
    useUiStore().setShowPeerFlags(true)

    let inFlight = 0
    let maxObserved = 0
    const resolvers: Array<() => void> = []

    const fetchMock = vi.fn().mockImplementation(() => {
      inFlight++
      if (inFlight > maxObserved) maxObserved = inFlight
      return new Promise<Response>((resolve) => {
        resolvers.push(() => {
          inFlight--
          resolve(
            new Response(JSON.stringify({ success: true, country_code: 'US' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          )
        })
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const ips = Array.from({ length: 10 }, (_, i) => `8.8.4.${i + 1}`)
    for (const ip of ips) ensureCountryCode(ip)

    expect(fetchMock).toHaveBeenCalledTimes(MAX_PEER_CONCURRENCY)
    expect(maxObserved).toBe(MAX_PEER_CONCURRENCY)

    while (fetchMock.mock.calls.length < 10 || resolvers.length > 0) {
      const batch = resolvers.splice(0, resolvers.length)
      for (const fn of batch) fn()
      await new Promise((r) => setTimeout(r, 0))
    }
    await new Promise((r) => setTimeout(r, 0))

    expect(fetchMock).toHaveBeenCalledTimes(10)
    expect(maxObserved).toBeLessThanOrEqual(MAX_PEER_CONCURRENCY)
    for (const ip of ips) {
      expect(countryCode(ip)).toBe('us')
    }
  })

  it('retries transient lookup failures only after PEER_FAILURE_TTL_MS expires', async () => {
    vi.useFakeTimers()
    useUiStore().setShowPeerFlags(true)

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Too Many Requests', { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, country_code: 'DE' }), { status: 200 }),
      )
    vi.stubGlobal('fetch', fetchMock)

    ensureCountryCode('9.9.9.9')
    await vi.advanceTimersByTimeAsync(0)
    expect(countryCode('9.9.9.9')).toBe('-')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Within TTL window: no retry.
    await vi.advanceTimersByTimeAsync(PEER_FAILURE_TTL_MS - 1_000)
    ensureCountryCode('9.9.9.9')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Past TTL window: retries and caches the country code.
    await vi.advanceTimersByTimeAsync(2_000)
    ensureCountryCode('9.9.9.9')
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(countryCode('9.9.9.9')).toBe('de')
  })

  it('aborts hung lookups after PEER_LOOKUP_TIMEOUT_MS', async () => {
    vi.useFakeTimers()
    useUiStore().setShowPeerFlags(true)

    let aborted = false
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted = true
          reject(new DOMException('Aborted', 'AbortError'))
        })
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    ensureCountryCode('1.1.1.1')
    await vi.advanceTimersByTimeAsync(PEER_LOOKUP_TIMEOUT_MS + 100)

    expect(aborted).toBe(true)
    expect(countryCode('1.1.1.1')).toBe('-')
  })

  it('evicts oldest entries when exceeding MAX_PEER_CACHE_SIZE', () => {
    useUiStore().setShowPeerFlags(true)
    const firstIp = '10.0.0.1'
    ensureCountryCode(firstIp)
    expect(countryCode(firstIp)).toBe('-')

    for (let i = 2; i <= MAX_PEER_CACHE_SIZE + 5; i++) {
      const b2 = (i >> 8) & 255
      const b3 = i & 255
      ensureCountryCode(`10.1.${b2}.${b3}`)
    }

    // Oldest entry was evicted back to uncached ('').
    expect(countryCode(firstIp)).toBe('')
  })

  it('builds flagcdn URL from lowercase ISO country code', () => {
    expect(flagUrl('jp')).toBe('https://flagcdn.com/w20/jp.png')
  })
})
