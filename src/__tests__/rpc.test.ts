import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  compareSemver,
  DETAIL_FILES_LIVE_FIELDS,
  DETAIL_FILES_STATIC_FIELDS,
  DETAIL_GENERAL_LIVE_FIELDS,
  DETAIL_GENERAL_STATIC_FIELDS,
  DETAIL_OPTIONS_FIELDS,
  DETAIL_PEERS_FIELDS,
  DETAIL_TRACKERS_FIELDS,
  getHandshakeRpcVersion,
  resetHandshake,
  rpcCall,
  RpcError,
  TORRENT_DETAIL_FIELDS,
  TORRENT_LIST_FIELDS,
  torrentAction,
} from '../api/rpc'

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
}

function handshakeResponse(sessionId: string, rpcVersion?: string): Response {
  const headers: Record<string, string> = { 'X-Transmission-Session-Id': sessionId }
  if (rpcVersion) headers['X-Transmission-Rpc-Version'] = rpcVersion
  return new Response('Conflict', { status: 409, headers })
}

function lastCallHeaders(fetchMock: ReturnType<typeof vi.fn>, callIndex: number) {
  const init = fetchMock.mock.calls[callIndex][1] as { headers: Record<string, string> }
  return init.headers
}

describe('rpc client', () => {
  beforeEach(() => {
    resetHandshake()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('replays the request once after a 409 handshake and returns the result', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(handshakeResponse('sess-1', '6.0.0'))
      .mockResolvedValueOnce(jsonResponse({ jsonrpc: '2.0', result: { ok: true }, id: 1 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await rpcCall<{ ok: boolean }>('session_get')

    expect(result.ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(lastCallHeaders(fetchMock, 1)['X-Transmission-Session-Id']).toBe('sess-1')
    expect(getHandshakeRpcVersion()).toBe('6.0.0')
  })

  it('sends the captured session id on subsequent requests without re-handshaking', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(handshakeResponse('sess-2', '6.1.0'))
      .mockResolvedValueOnce(jsonResponse({ jsonrpc: '2.0', result: {}, id: 1 }))
      .mockResolvedValueOnce(jsonResponse({ jsonrpc: '2.0', result: {}, id: 2 }))
    vi.stubGlobal('fetch', fetchMock)

    await rpcCall('session_get')
    await rpcCall('session_stats')

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(lastCallHeaders(fetchMock, 2)['X-Transmission-Session-Id']).toBe('sess-2')
  })

  it('re-handshakes and replays when the daemon expires the token mid-session', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(handshakeResponse('sess-old', '6.0.0'))
      .mockResolvedValueOnce(jsonResponse({ jsonrpc: '2.0', result: {}, id: 1 }))
      .mockResolvedValueOnce(handshakeResponse('sess-new', '6.0.0'))
      .mockResolvedValueOnce(jsonResponse({ jsonrpc: '2.0', result: { ok: true }, id: 2 }))
    vi.stubGlobal('fetch', fetchMock)

    await rpcCall('session_get')
    const result = await rpcCall<{ ok: boolean }>('session_stats')

    expect(result.ok).toBe(true)
    expect(lastCallHeaders(fetchMock, 3)['X-Transmission-Session-Id']).toBe('sess-new')
  })

  it('throws RpcError with the detail message on JSON-RPC error objects', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        jsonrpc: '2.0',
        error: { code: 3, message: 'torrent not found', data: { error_string: 'no such id' } },
        id: 1,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const err = await rpcCall('torrent_get').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(RpcError)
    expect((err as RpcError).message).toBe('torrent not found (no such id)')
    expect((err as RpcError).code).toBe(3)
  })

  it('throws when the response has neither result nor error', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ jsonrpc: '2.0', id: 1 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(rpcCall('session_get')).rejects.toThrow('Malformed RPC response')
  })

  it('throws RpcError on non-409 HTTP errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('nope', { status: 401, statusText: 'Unauthorized' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(rpcCall('session_get')).rejects.toThrow('HTTP 401')
  })

  it('throws when the 409 response carries no session id header', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('Conflict', { status: 409 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(rpcCall('session_get')).rejects.toThrow('Handshake failed')
  })

  it('throws RpcError instead of recursing infinitely on repeated 409 responses', async () => {
    const fetchMock = vi.fn().mockImplementation(() => handshakeResponse('sess-loop', '6.0.0'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(rpcCall('session_get')).rejects.toThrow('Handshake failed: repeated 409')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('aborts hung requests after timeoutMs and throws RpcError', async () => {
    vi.useFakeTimers()
    let capturedSignal: AbortSignal | undefined
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined
      return new Promise<Response>((_resolve, reject) => {
        capturedSignal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'))
        })
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const promise = rpcCall('session_get', undefined, { timeoutMs: 50 }).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(60)
    const err = await promise

    expect(capturedSignal?.aborted).toBe(true)
    expect(err).toBeInstanceOf(RpcError)
    expect((err as RpcError).message).toBe('RPC request timed out after 50ms (session_get)')
  })

  it('forwards external AbortSignal cancellation to fetch', async () => {
    const ext = new AbortController()
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted by caller', 'AbortError'))
        })
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const p = rpcCall('torrent_get', undefined, { signal: ext.signal })
    ext.abort()
    await expect(p).rejects.toThrow('Aborted by caller')
  })

  it('compares semver strings accurately including pre-release suffixes', () => {
    expect(compareSemver('6.0.0', '6.0.0')).toBe(0)
    expect(compareSemver('6.0', '6.0.0')).toBe(0)
    expect(compareSemver('6.1.0', '6.0.9')).toBeGreaterThan(0)
    expect(compareSemver('5.9.9', '6.0.0')).toBeLessThan(0)
    expect(compareSemver('6.0.0-beta.1', '6.0.0')).toBe(0)
    expect(compareSemver('6.0-beta.5', '6.0.2')).toBeLessThan(0)
    expect(compareSemver('6.0-beta.5', '6.0.0')).toBe(0)
    expect(compareSemver('6.0.1+build.99', '6.0.2')).toBeLessThan(0)
  })

  it('keeps tracker_list out of list polls and partitions detail fields per tab', () => {
    expect(TORRENT_LIST_FIELDS).not.toContain('tracker_list')
    expect(DETAIL_TRACKERS_FIELDS).toContain('tracker_list')
    expect(TORRENT_DETAIL_FIELDS).toContain('tracker_list')
    expect(TORRENT_DETAIL_FIELDS).not.toContain('bandwidth_priority')
    expect(DETAIL_GENERAL_STATIC_FIELDS.length).toBeGreaterThan(0)
    expect(DETAIL_GENERAL_LIVE_FIELDS.length).toBeGreaterThan(0)
    expect(DETAIL_FILES_STATIC_FIELDS).toEqual(['files'])
    expect(DETAIL_FILES_LIVE_FIELDS).toEqual(['file_stats'])
    expect(DETAIL_PEERS_FIELDS).toEqual(['peers'])
    expect(DETAIL_OPTIONS_FIELDS).toContain('download_limited')
  })

  it('torrentAction omits empty ids and forwards non-empty ids', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => jsonResponse({ jsonrpc: '2.0', result: {}, id: 1 }))
    vi.stubGlobal('fetch', fetchMock)

    await torrentAction('torrent_start')
    await torrentAction('torrent_start', [])
    await torrentAction('torrent_stop', [3, 5])

    const bodies = fetchMock.mock.calls.map((c) => JSON.parse((c[1] as { body: string }).body))
    expect(bodies[0].params).toEqual({})
    expect(bodies[1].params).toEqual({})
    expect(bodies[2].params).toEqual({ ids: [3, 5] })
  })
})
