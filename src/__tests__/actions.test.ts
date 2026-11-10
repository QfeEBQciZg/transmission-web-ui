import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { TorrentStatus, type Torrent } from '../api/types'
import {
  TORRENT_LIST_FIELDS,
  sessionStats,
  torrentAction,
  torrentGet,
  torrentRemove,
  torrentRenamePath,
  torrentSet,
  torrentSetLocation,
} from '../api/rpc'
import {
  __resetPollingForTests,
  computeActionStates,
  computeLabelUpdates,
  useTorrentsStore,
} from '../stores/torrents'
import { makeStats, makeTorrent } from './helpers'

vi.mock('../api/rpc', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/rpc')>()
  return {
    ...actual,
    torrentGet: vi.fn(),
    sessionStats: vi.fn(),
    torrentAction: vi.fn(),
    torrentRemove: vi.fn(),
    torrentSet: vi.fn(),
    torrentSetLocation: vi.fn(),
    torrentRenamePath: vi.fn(),
  }
})

const torrentGetMock = vi.mocked(torrentGet)
const sessionStatsMock = vi.mocked(sessionStats)
const torrentActionMock = vi.mocked(torrentAction)
const torrentRemoveMock = vi.mocked(torrentRemove)
const torrentSetMock = vi.mocked(torrentSet)
const torrentSetLocationMock = vi.mocked(torrentSetLocation)
const torrentRenamePathMock = vi.mocked(torrentRenamePath)

beforeEach(() => {
  setActivePinia(createPinia())
  __resetPollingForTests()
  vi.clearAllMocks()
  torrentGetMock.mockResolvedValue({ torrents: [] })
  sessionStatsMock.mockResolvedValue(makeStats(0))
})

/** Seed the store with an initial full fetch. */
async function seed(torrents: Torrent[]) {
  const store = useTorrentsStore()
  torrentGetMock.mockResolvedValueOnce({ torrents })
  sessionStatsMock.mockResolvedValue(makeStats(torrents.length))
  await store.refresh()
  return store
}

describe('computeActionStates', () => {
  it('disables everything with no selection', () => {
    const s = computeActionStates([])
    expect(Object.values(s).every((v) => v === false)).toBe(true)
  })

  it('single stopped torrent: start/verify only', () => {
    const s = computeActionStates([makeTorrent({ status: TorrentStatus.stopped })])
    expect(s.start).toBe(true)
    expect(s.verify).toBe(true)
    expect(s.stop).toBe(false)
    expect(s.reannounce).toBe(false)
    expect(s.rename).toBe(true)
    expect(s.queue).toBe(true)
  })

  it('single downloading torrent: stop/reannounce only', () => {
    const s = computeActionStates([makeTorrent({ status: TorrentStatus.download })])
    expect(s.start).toBe(false)
    expect(s.verify).toBe(false)
    expect(s.stop).toBe(true)
    expect(s.reannounce).toBe(true)
  })

  it('single checking torrent: nothing status-related', () => {
    const s = computeActionStates([makeTorrent({ status: TorrentStatus.check })])
    expect(s.start).toBe(false)
    expect(s.stop).toBe(false)
    expect(s.verify).toBe(false)
    expect(s.reannounce).toBe(false)
  })

  it('multi-select disables rename/reannounce/queue, enables the rest', () => {
    const s = computeActionStates([makeTorrent({ id: 1 }), makeTorrent({ id: 2 })])
    expect(s.start).toBe(true)
    expect(s.stop).toBe(true)
    expect(s.verify).toBe(true)
    expect(s.remove).toBe(true)
    expect(s.changeDir).toBe(true)
    expect(s.speedLimit).toBe(true)
    expect(s.rename).toBe(false)
    expect(s.reannounce).toBe(false)
    expect(s.queue).toBe(false)
  })
})

describe('selection-driven actions', () => {
  it('start/stop/verify/reannounce act on the checked ids', async () => {
    const store = await seed([makeTorrent({ id: 1 }), makeTorrent({ id: 2 })])
    store.setSelection([1, 2])

    await store.start()
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_start', [1, 2])
    await store.stop()
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_stop', [1, 2])
    await store.verify()
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_verify', [1, 2])
    await store.reannounce()
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_reannounce', [1, 2])
  })

  it('does nothing with an empty selection', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    await store.start()
    expect(torrentActionMock).not.toHaveBeenCalled()
  })

  it('startAll/stopAll omit ids (applies to all torrents)', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    await store.startAll()
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_start')
    await store.stopAll()
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_stop')
  })

  it('queueMove maps the direction to the RPC method', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    store.setSelection([1])
    await store.queueMove('top')
    expect(torrentActionMock).toHaveBeenCalledWith('queue_move_top', [1])
    await store.queueMove('bottom')
    expect(torrentActionMock).toHaveBeenCalledWith('queue_move_bottom', [1])
  })

  it('remove deletes and forces a full refetch', async () => {
    const store = await seed([makeTorrent({ id: 1 }), makeTorrent({ id: 2 })])
    store.setSelection([1])
    torrentGetMock.mockClear()

    await store.remove([1], true)
    expect(torrentRemoveMock).toHaveBeenCalledWith([1], true)
    // Full refetch: torrent_get without an ids argument.
    expect(torrentGetMock).toHaveBeenCalledWith(TORRENT_LIST_FIELDS)
  })

  it('rename uses the current name as the path', async () => {
    const store = await seed([makeTorrent({ id: 1, name: 'old name' })])
    await store.rename(1, 'new name')
    expect(torrentRenamePathMock).toHaveBeenCalledWith(1, 'old name', 'new name')
  })

  it('changeLocation moves and optionally verifies afterwards', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    await store.changeLocation([1], '/new/dir', true, true)
    expect(torrentSetLocationMock).toHaveBeenCalledWith([1], '/new/dir', true)
    expect(torrentActionMock).toHaveBeenCalledWith('torrent_verify', [1])

    torrentActionMock.mockClear()
    await store.changeLocation([1], '/new/dir', false, false)
    expect(torrentActionMock).not.toHaveBeenCalled()
  })

  it('setSpeedLimits forwards KB/s limits and omits disabled limit values when not provided', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    await store.setSpeedLimits([1, 2], {
      download_limited: true,
      download_limit: 512,
      upload_limited: false,
    })
    expect(torrentSetMock).toHaveBeenCalledWith([1, 2], {
      download_limited: true,
      download_limit: 512,
      upload_limited: false,
    })
  })

  it('setLabels replaces the labels array and forces a full refetch', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    torrentGetMock.mockClear()
    await store.setLabels([1, 2], ['hd', 'movies'])
    expect(torrentSetMock).toHaveBeenCalledWith([1, 2], { labels: ['hd', 'movies'] })
    expect(torrentGetMock).toHaveBeenCalledWith(TORRENT_LIST_FIELDS)
  })

  it('updateLabels preserves non-common labels across multiple torrents and batches identical results', async () => {
    expect(
      computeLabelUpdates(
        [
          { id: 1, labels: ['x', 'y'] },
          { id: 2, labels: ['x', 'z'] },
          { id: 3, labels: ['x', 'y'] },
        ],
        ['x'],
        ['w'],
      ),
    ).toEqual([
      { ids: [1, 3], labels: ['y', 'w'] },
      { ids: [2], labels: ['z', 'w'] },
    ])

    const store = await seed([
      makeTorrent({ id: 1, labels: ['x', 'y'] }),
      makeTorrent({ id: 2, labels: ['x', 'z'] }),
    ])
    torrentGetMock.mockClear()
    await store.updateLabels([1, 2], ['x'], ['x', 'w'])
    expect(torrentSetMock).toHaveBeenNthCalledWith(1, [1], { labels: ['x', 'y', 'w'] })
    expect(torrentSetMock).toHaveBeenNthCalledWith(2, [2], { labels: ['x', 'z', 'w'] })
    expect(torrentGetMock).toHaveBeenCalledWith(TORRENT_LIST_FIELDS)
  })

  it('updateLabels skips unchanged torrents and makes zero RPC calls when nothing changed', async () => {
    expect(
      computeLabelUpdates(
        [
          { id: 1, labels: ['x', 'w'] },
          { id: 2, labels: ['x'] },
        ],
        ['x'],
        ['x', 'w'],
      ),
    ).toEqual([{ ids: [2], labels: ['x', 'w'] }])

    const store = await seed([
      makeTorrent({ id: 1, labels: ['x', 'y'] }),
      makeTorrent({ id: 2, labels: ['x', 'z'] }),
    ])
    torrentGetMock.mockClear()
    await store.updateLabels([1, 2], ['x'], ['x'])
    expect(torrentSetMock).not.toHaveBeenCalled()
    expect(torrentGetMock).not.toHaveBeenCalled()
  })
})

describe('selection & full-refresh bookkeeping', () => {
  it('records consecutive poll failures and resets on recovery', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    expect(store.consecutivePollFailures).toBe(0)

    torrentGetMock.mockRejectedValueOnce(new Error('Failed to fetch'))
    await expect(store.refresh()).rejects.toThrow('Failed to fetch')
    expect(store.lastPollError).toBe('Failed to fetch')
    expect(store.consecutivePollFailures).toBe(1)

    torrentGetMock.mockRejectedValueOnce(new Error('Timeout'))
    await expect(store.refresh()).rejects.toThrow('Timeout')
    expect(store.lastPollError).toBe('Timeout')
    expect(store.consecutivePollFailures).toBe(2)

    torrentGetMock.mockResolvedValueOnce({ torrents: [makeTorrent({ id: 1 })] })
    await store.refresh()
    expect(store.lastPollError).toBe('')
    expect(store.consecutivePollFailures).toBe(0)
  })

  it('clears checked selection when switching to a different filter, keeping selection on identical filter', async () => {
    const store = await seed([makeTorrent({ id: 1 }), makeTorrent({ id: 2 })])
    store.setFilter({ type: 'folder', value: '/downloads' })
    store.setSelection([1, 2])

    // Re-applying the exact same filter keeps selection intact.
    store.setFilter({ type: 'folder', value: '/downloads' })
    expect(store.selectedIds).toEqual([1, 2])

    // Switching value or type clears invisible selection.
    store.setFilter({ type: 'folder', value: '/movies' })
    expect(store.selectedIds).toEqual([])

    store.setSelection([1])
    store.setFilter({ type: 'seeding' })
    expect(store.selectedIds).toEqual([])
  })

  it('prunes checked ids and selectedId that disappear from the daemon', async () => {
    const store = await seed([makeTorrent({ id: 1 }), makeTorrent({ id: 2 })])
    store.setSelection([1, 2])
    store.select(2)
    torrentGetMock.mockResolvedValueOnce({ torrents: [], removed: [2] })
    await store.refresh()
    expect(store.selectedIds).toEqual([1])
    expect(store.selectedId).toBeNull()
  })

  it('refreshOne merges into an existing torrent and ignores removed torrents', async () => {
    const store = await seed([makeTorrent({ id: 1, name: 'ubuntu.iso' })])
    torrentGetMock.mockResolvedValueOnce({
      torrents: [{ id: 1, comment: 'official' } as Torrent],
    })
    await store.refreshOne(1, ['comment'])
    expect(store.all[1]?.name).toBe('ubuntu.iso')
    expect(store.all[1]?.comment).toBe('official')

    // Torrent 99 does not exist in store.all (e.g. deleted while detail fetch was in flight).
    torrentGetMock.mockResolvedValueOnce({
      torrents: [{ id: 99, comment: 'stale' } as Torrent],
    })
    await store.refreshOne(99, ['comment'])
    expect(store.all[99]).toBeUndefined()
  })

  it('preserves previously loaded detail fields across a subsequent full refresh', async () => {
    const store = await seed([makeTorrent({ id: 1, name: 'ubuntu.iso' })])
    torrentGetMock.mockResolvedValueOnce({
      torrents: [{ id: 1, comment: 'official-iso', pieces: 'AAAA' } as Torrent],
    })
    await store.refreshOne(1, ['comment', 'pieces'])
    expect(store.all[1]?.comment).toBe('official-iso')

    store.needFullRefresh = true
    torrentGetMock.mockResolvedValueOnce({
      torrents: [makeTorrent({ id: 1, name: 'ubuntu.iso', rate_upload: 42 })],
    })
    await store.refresh()
    expect(store.all[1]?.rate_upload).toBe(42)
    expect(store.all[1]?.comment).toBe('official-iso')
    expect(store.all[1]?.pieces).toBe('AAAA')
  })

  it('forces a full refetch when the daemon torrent count changes', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    torrentGetMock.mockClear()
    sessionStatsMock.mockResolvedValue(makeStats(3))
    torrentGetMock.mockResolvedValueOnce({
      torrents: [makeTorrent({ id: 1 }), makeTorrent({ id: 2 }), makeTorrent({ id: 3 })],
    })
    await store.refresh()
    expect(torrentGetMock).toHaveBeenCalledWith(TORRENT_LIST_FIELDS)
    expect(Object.keys(store.all)).toHaveLength(3)
  })

  it('does not fail a succeeded mutation when the post-action refresh fails', async () => {
    const store = await seed([makeTorrent({ id: 1 })])
    torrentGetMock.mockRejectedValueOnce(new Error('poll timeout'))
    await expect(store.remove([1], false)).resolves.toBeUndefined()
    expect(torrentRemoveMock).toHaveBeenCalledWith([1], false)
    expect(store.lastPollError).toBe('poll timeout')
  })

  it('queues a follow-up refresh when refresh is requested while another is in flight', async () => {
    const store = await seed([makeTorrent({ id: 1, rate_download: 0 })])
    let resolveInFlight!: (val: { torrents: Torrent[] }) => void
    torrentGetMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInFlight = resolve
        }),
    )
    torrentGetMock.mockResolvedValueOnce({
      torrents: [makeTorrent({ id: 1, rate_download: 500 })],
    })

    // Start an in-flight refresh and wait until torrentGet is reached.
    const first = store.refresh()
    await Promise.resolve()
    await Promise.resolve()

    // Trigger an action while the poll refresh is in flight.
    await store.start([1])

    // Finish the first refresh; the queued follow-up refresh must run automatically.
    resolveInFlight({ torrents: [makeTorrent({ id: 1, rate_download: 100 })] })
    await first

    expect(store.all[1].rate_download).toBe(500)
  })

  it('preserves needFullRefresh when requestRefresh(true) arrives during an in-flight full poll', async () => {
    const store = useTorrentsStore()
    sessionStatsMock.mockResolvedValue(makeStats(2))

    let resolveInitialFull!: (val: { torrents: Torrent[] }) => void
    torrentGetMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInitialFull = resolve
        }),
    )
    // Follow-up full poll after torrent 2 was removed mid-flight.
    torrentGetMock.mockResolvedValueOnce({
      torrents: [makeTorrent({ id: 1 })],
    })

    const initial = store.refresh()
    await Promise.resolve()
    await Promise.resolve()

    // Remove torrent 2 while the first full fetch is still in flight.
    await store.remove([2], false)
    sessionStatsMock.mockResolvedValue(makeStats(1))

    resolveInitialFull({
      torrents: [makeTorrent({ id: 1 }), makeTorrent({ id: 2 })],
    })
    await initial

    expect(torrentGetMock).toHaveBeenNthCalledWith(1, TORRENT_LIST_FIELDS)
    expect(torrentGetMock).toHaveBeenNthCalledWith(2, TORRENT_LIST_FIELDS)
    expect(Object.keys(store.all)).toEqual(['1'])
  })
})
