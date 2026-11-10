import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { freeSpace, getHandshakeRpcVersion, sessionGet, sessionSet, sessionStats } from '../api/rpc'
import { useSessionStore } from '../stores/session'
import { makeSessionConfig, makeStats } from './helpers'

vi.mock('../api/rpc', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/rpc')>()
  return {
    ...actual,
    sessionGet: vi.fn(),
    sessionSet: vi.fn(),
    sessionStats: vi.fn(),
    freeSpace: vi.fn(),
    getHandshakeRpcVersion: vi.fn(),
  }
})

const sessionGetMock = vi.mocked(sessionGet)
const sessionSetMock = vi.mocked(sessionSet)
const sessionStatsMock = vi.mocked(sessionStats)
const freeSpaceMock = vi.mocked(freeSpace)
const getHandshakeRpcVersionMock = vi.mocked(getHandshakeRpcVersion)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  sessionGetMock.mockResolvedValue(makeSessionConfig())
  sessionSetMock.mockResolvedValue({})
  sessionStatsMock.mockResolvedValue(makeStats(4))
  freeSpaceMock.mockResolvedValue({ path: '/downloads', size_bytes: 50_000, total_size: 100_000 })
  getHandshakeRpcVersionMock.mockReturnValue('')
})

describe('session store', () => {
  it('initializes session, verifies supported >= 6.0.0, and loads stats + free_space', async () => {
    const store = useSessionStore()
    await store.init()

    expect(store.connected).toBe(true)
    expect(store.supported).toBe(true)
    expect(store.lastError).toBe('')
    expect(store.daemonVersion).toBe('4.1.0 (abc123)')
    expect(store.downloadDir).toBe('/downloads')
    expect(store.altSpeedEnabled).toBe(false)
    expect(sessionStatsMock).toHaveBeenCalledTimes(1)
    expect(freeSpaceMock).toHaveBeenCalledWith('/downloads')
    expect(store.freeSpace?.size_bytes).toBe(50_000)
  })

  it('falls back to handshake header version and skips stats/free_space when unsupported (< 6.0.0)', async () => {
    sessionGetMock.mockResolvedValueOnce(makeSessionConfig({ rpc_version_semver: '' }))
    getHandshakeRpcVersionMock.mockReturnValue('5.4.0')

    const store = useSessionStore()
    await store.init()

    expect(store.connected).toBe(true)
    expect(store.rpcVersionSemver).toBe('5.4.0')
    expect(store.supported).toBe(false)
    expect(sessionStatsMock).not.toHaveBeenCalled()
    expect(freeSpaceMock).not.toHaveBeenCalled()
  })

  it('records lastError and marks connected=false when init fails', async () => {
    sessionGetMock.mockRejectedValueOnce(new Error('HTTP 401 Unauthorized'))
    const store = useSessionStore()

    await expect(store.init()).rejects.toThrow('HTTP 401 Unauthorized')
    expect(store.connected).toBe(false)
    expect(store.lastError).toBe('HTTP 401 Unauthorized')
  })

  it('saveSession sends only changed fields and skips RPC when nothing changed', async () => {
    const store = useSessionStore()
    await store.init()
    sessionGetMock.mockClear()

    // Unchanged values + undefined values -> no RPC call.
    await store.saveSession({
      download_dir: '/downloads',
      peer_port: 51413,
      default_trackers: undefined,
    })
    expect(sessionSetMock).not.toHaveBeenCalled()
    expect(sessionGetMock).not.toHaveBeenCalled()

    // Changed values -> only diff is sent, followed by session refresh.
    sessionGetMock.mockResolvedValueOnce(
      makeSessionConfig({ peer_port: 60000, dht_enabled: false }),
    )
    await store.saveSession({
      download_dir: '/downloads',
      peer_port: 60000,
      dht_enabled: false,
    })
    expect(sessionSetMock).toHaveBeenCalledWith({ peer_port: 60000, dht_enabled: false })
    expect(sessionGetMock).toHaveBeenCalledTimes(1)
    expect(store.session?.peer_port).toBe(60000)
  })

  it('toggleAltSpeed flips alt_speed_enabled and refreshes session', async () => {
    const store = useSessionStore()
    await store.init()
    sessionGetMock.mockResolvedValueOnce(makeSessionConfig({ alt_speed_enabled: true }))

    await store.toggleAltSpeed()
    expect(sessionSetMock).toHaveBeenCalledWith({ alt_speed_enabled: true })
    expect(store.altSpeedEnabled).toBe(true)
  })

  it('refreshFreeSpace clears freeSpace on error and no-ops when download_dir is empty', async () => {
    const store = useSessionStore()
    await store.init()
    expect(store.freeSpace).not.toBeNull()

    freeSpaceMock.mockRejectedValueOnce(new Error('ENOSYS'))
    await store.refreshFreeSpace()
    expect(store.freeSpace).toBeNull()

    freeSpaceMock.mockClear()
    store.session = makeSessionConfig({ download_dir: '' })
    await store.refreshFreeSpace()
    expect(freeSpaceMock).not.toHaveBeenCalled()
  })
})
