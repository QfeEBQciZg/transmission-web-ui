import { reactive } from 'vue'
import { useUiStore } from '../stores/ui'

/**
 * Opt-in Peer IP → country code lookup for the Peers tab flags.
 * - Disabled by default (`ui.showPeerFlags === false`); zero network calls until enabled.
 * - Non-public addresses (loopback, RFC1918, CGNAT, link-local, IPv6 ULA) are skipped locally.
 * - Bounded in-memory cache (2000 entries), max 4 concurrent requests, 8s timeout,
 *   and 5-minute failure TTL so transient rate-limit failures can recover.
 */

export const MAX_PEER_CONCURRENCY = 4
export const PEER_LOOKUP_TIMEOUT_MS = 8_000
export const MAX_PEER_CACHE_SIZE = 2000
export const PEER_FAILURE_TTL_MS = 5 * 60_000

const codes = reactive<Record<string, string>>({})
const cacheOrder = new Set<string>()
const retryAfter = new Map<string, number>()
const pending = new Set<string>()
const queued = new Set<string>()
const queue: string[] = []
let activeCount = 0

function isFlagsEnabled(): boolean {
  try {
    return useUiStore().showPeerFlags
  } catch {
    return false
  }
}

function setCachedCode(ip: string, code: string, isTransientFailure = false): void {
  if (!cacheOrder.has(ip) && cacheOrder.size >= MAX_PEER_CACHE_SIZE) {
    const oldest = cacheOrder.values().next().value
    if (oldest !== undefined) {
      cacheOrder.delete(oldest)
      retryAfter.delete(oldest)
      delete codes[oldest]
    }
  }
  cacheOrder.delete(ip)
  cacheOrder.add(ip)
  codes[ip] = code
  if (isTransientFailure) {
    retryAfter.set(ip, Date.now() + PEER_FAILURE_TTL_MS)
  } else {
    retryAfter.delete(ip)
  }
}

/** Strip optional `[...]` IPv6 brackets and `%zone` interface suffix. */
function normalizeIp(raw: string): string {
  let s = raw.trim()
  if (s.startsWith('[') && s.endsWith(']')) {
    s = s.slice(1, -1)
  }
  const zoneIdx = s.indexOf('%')
  if (zoneIdx !== -1) {
    s = s.slice(0, zoneIdx)
  }
  return s
}

function isNonPublicIpv4(ip: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip)
  if (!m) return false
  const a = Number(m[1])
  const b = Number(m[2])
  const c = Number(m[3])
  const d = Number(m[4])
  if (a > 255 || b > 255 || c > 255 || d > 255) return true
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true
  if (a === 198 && (b === 18 || b === 19)) return true
  if (a >= 224) return true
  return false
}

/** True when `ip` is loopback, private/RFC1918, link-local, CGNAT, ULA, or malformed. */
export function isNonPublicIp(rawIp: string): boolean {
  const s = normalizeIp(rawIp).toLowerCase()
  if (!s) return true

  // IPv4-mapped IPv6 address (e.g. ::ffff:a.b.c.d)
  if (s.startsWith('::ffff:')) {
    const v4 = s.slice(7)
    if (v4.includes('.')) return isNonPublicIpv4(v4)
  }

  if (s.includes('.')) {
    return isNonPublicIpv4(s)
  }

  if (!s.includes(':')) return true
  if (s === '::' || s === '::1') return true

  const firstPart = s.split(':')[0]
  if (firstPart) {
    const first = Number.parseInt(firstPart, 16)
    if (Number.isNaN(first)) return true
    // fc00::/7 Unique Local, fe80::/10 Link-Local, ff00::/8 Multicast, 2001:db8::/32 Documentation
    if ((first & 0xfe00) === 0xfc00) return true
    if ((first & 0xffc0) === 0xfe80) return true
    if ((first & 0xff00) === 0xff00) return true
    if (s.startsWith('2001:db8:') || s.startsWith('2001:0db8:')) return true
  }
  return false
}

async function runLookup(ip: string): Promise<void> {
  const cleanIp = normalizeIp(ip)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PEER_LOOKUP_TIMEOUT_MS)
  try {
    const resp = await fetch(
      `https://ipwho.is/${encodeURIComponent(cleanIp)}?fields=country_code,success`,
      { signal: controller.signal },
    )
    if (!resp.ok) {
      setCachedCode(ip, '-', true)
      return
    }
    const d = (await resp.json()) as { success?: boolean; country_code?: string }
    if (d && d.success && typeof d.country_code === 'string' && d.country_code.length === 2) {
      setCachedCode(ip, d.country_code.toLowerCase(), false)
    } else {
      setCachedCode(ip, '-', true)
    }
  } catch {
    setCachedCode(ip, '-', true)
  } finally {
    clearTimeout(timer)
  }
}

function pumpQueue(): void {
  while (activeCount < MAX_PEER_CONCURRENCY && queue.length > 0) {
    const ip = queue.shift()!
    queued.delete(ip)
    if (!isFlagsEnabled()) continue
    pending.add(ip)
    activeCount++
    void runLookup(ip).finally(() => {
      activeCount--
      pending.delete(ip)
      pumpQueue()
    })
  }
}

/** Kick off a lookup for `ip` when `ui.showPeerFlags` is enabled. Reactive via `codes`. */
export function ensureCountryCode(ip: string): void {
  if (!ip || !isFlagsEnabled()) return

  const existing = codes[ip]
  if (existing !== undefined) {
    if (existing !== '-') return
    const until = retryAfter.get(ip)
    // Non-public IPs have no retryAfter entry and stay '-' permanently; transient failures expire.
    if (until === undefined || Date.now() < until) return
    retryAfter.delete(ip)
  }

  if (pending.has(ip) || queued.has(ip)) return

  if (isNonPublicIp(ip)) {
    setCachedCode(ip, '-', false)
    return
  }

  queued.add(ip)
  queue.push(ip)
  pumpQueue()
}

/** Current country code for `ip` ('' while loading/disabled, '-' on failure/private IP). */
export function countryCode(ip: string): string {
  if (!isFlagsEnabled()) return ''
  return codes[ip] ?? ''
}

/** flagcdn image URL for a lowercase ISO country code. */
export function flagUrl(cc: string): string {
  return `https://flagcdn.com/w20/${cc}.png`
}

/** Clear all cached country lookups and pending queue state (used by tests). */
export function resetPeerCountryCache(): void {
  for (const k of Object.keys(codes)) delete codes[k]
  cacheOrder.clear()
  retryAfter.clear()
  pending.clear()
  queued.clear()
  queue.length = 0
  activeCount = 0
}

export const __resetPeerCountryForTests = resetPeerCountryCache
