import { computed, markRaw, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import {
  AnnounceState,
  TorrentStatus,
  type Torrent,
  type TorrentSetParams,
  type TrackerStat,
} from '../api/types'
import {
  TORRENT_DETAIL_FIELDS,
  TORRENT_LIST_FIELDS,
  torrentAction,
  torrentGet,
  torrentRemove,
  torrentRenamePath,
  torrentSet,
  torrentSetLocation,
  type TorrentActionMethod,
} from '../api/rpc'
import { getErrorMessage } from '../utils/error'
import { useSessionStore } from './session'

/** Derived per-torrent fields computed client-side. */
export interface TorrentDerived {
  /** Σ tracker_stats.seeder_count (negatives clamped) */
  seederCount: number
  /** Σ tracker_stats.leecher_count (negatives clamped) */
  leecherCount: number
  /** True when every tracker is actively failing (failed && not inactive) */
  warning: boolean
  /** max(0, total_size - left_until_done) */
  completeSize: number
  /** Tracker display names (full domain via trackerDisplayName), joined */
  trackerNames: string
  /** Virtual status used by the UI: error/warning flags + status code */
  isError: boolean
  isActively: boolean
}

export type TorrentRow = Torrent & TorrentDerived

/** Sidebar filter selection. */
export interface NavFilter {
  /** e.g. 'all' | 'downloading' | 'paused' | 'seeding' | 'checking' | 'actively' | 'error' | 'warning'
   *  | 'search' | 'tracker' | 'folder' | 'label' | 'statistics' */
  type: string
  value?: string
}

export const DEFAULT_FILTER: NavFilter = { type: 'all' }

/** Get tracker display name from host (stripping www./tracker./announce. prefix). */
export function trackerDisplayName(ts: TrackerStat): string {
  if (ts.host) return ts.host.replace(/^(www\.|tracker\.|announce\.)/, '')
  return ts.sitename
}

export function deriveTorrent(t: Torrent): TorrentDerived {
  let seederCount = 0
  let leecherCount = 0
  const names: string[] = []
  const stats = t.tracker_stats ?? []
  // Warning rule: a torrent warns only when EVERY tracker is actively failing —
  // last announce failed AND the tracker is not inactive. Inactive trackers
  // (stopped torrent, backup tier) never count, so paused torrents and
  // mixed tracker sets stay warning-free.
  let failedCount = 0
  for (const ts of stats) {
    seederCount += Math.max(0, ts.seeder_count)
    leecherCount += Math.max(0, ts.leecher_count)
    const name = trackerDisplayName(ts)
    if (name && !names.includes(name)) names.push(name)
    if (!ts.last_announce_succeeded && ts.announce_state !== AnnounceState.inactive) {
      failedCount++
    }
  }
  const warning = stats.length > 0 && failedCount === stats.length
  return {
    seederCount,
    leecherCount,
    warning: t.error === 0 && warning,
    completeSize: Math.max(0, t.total_size - t.left_until_done),
    trackerNames: names.join('; '),
    isError: t.error !== 0,
    isActively: t.rate_download > 0 || t.rate_upload > 0,
  }
}

export function matchFilter(t: TorrentRow, filter: NavFilter, searchText = ''): boolean {
  switch (filter.type) {
    case 'all':
      return true
    case 'downloading':
      return t.status === TorrentStatus.download || t.status === TorrentStatus.download_wait
    case 'paused':
      return t.status === TorrentStatus.stopped
    case 'seeding':
      return t.status === TorrentStatus.seed || t.status === TorrentStatus.seed_wait
    case 'checking':
      return t.status === TorrentStatus.check || t.status === TorrentStatus.check_wait
    case 'actively':
      return t.isActively
    case 'error':
      return t.isError
    case 'warning':
      return t.warning
    case 'search': {
      if (searchText === '') return true
      // Name first, then the fields users commonly search by.
      const q = searchText.toLowerCase()
      return (
        t.name.toLowerCase().includes(q) ||
        t.download_dir.toLowerCase().includes(q) ||
        (t.labels ?? []).some((l) => l.toLowerCase().includes(q)) ||
        (t.tracker_stats ?? []).some((ts) => ts.host.toLowerCase().includes(q))
      )
    }
    case 'tracker':
      return (t.tracker_stats ?? []).some(
        (ts) => trackerDisplayName(ts) === filter.value || ts.host === filter.value,
      )
    case 'folder': {
      // Hierarchical tree: a node covers its own dir and all descendants.
      const dir = filter.value ?? ''
      if (t.download_dir === dir) return true
      const sep = dir.includes('\\') ? '\\' : '/'
      return t.download_dir.startsWith(dir.endsWith(sep) ? dir : dir + sep)
    }
    case 'label':
      return (t.labels ?? []).includes(filter.value ?? '')
    default:
      return true
  }
}

export interface FolderNode {
  name: string
  path: string
  count: number
  children: FolderNode[]
}

/** Enable/disable state of every selection-driven toolbar & context-menu action. */
export interface TorrentActionStates {
  start: boolean
  stop: boolean
  verify: boolean
  reannounce: boolean
  rename: boolean
  remove: boolean
  changeDir: boolean
  speedLimit: boolean
  copyPath: boolean
  copyMagnet: boolean
  queue: boolean
  labels: boolean
  autoMatch: boolean
}

const NO_ACTIONS: TorrentActionStates = {
  start: false,
  stop: false,
  verify: false,
  reannounce: false,
  rename: false,
  remove: false,
  changeDir: false,
  speedLimit: false,
  copyPath: false,
  copyMagnet: false,
  queue: false,
  labels: false,
  autoMatch: false,
}

export function computeActionStates(rows: Torrent[]): TorrentActionStates {
  if (rows.length === 0) return { ...NO_ACTIONS }
  if (rows.length > 1) {
    // Multi-select: everything except rename / reannounce / queue.
    return {
      ...NO_ACTIONS,
      start: true,
      stop: true,
      verify: true,
      remove: true,
      changeDir: true,
      speedLimit: true,
      copyPath: true,
      labels: true,
      autoMatch: true,
    }
  }
  const t = rows[0]
  const stopped = t.status === TorrentStatus.stopped
  const checking = t.status === TorrentStatus.check || t.status === TorrentStatus.check_wait
  return {
    start: stopped,
    stop: !stopped && !checking,
    verify: stopped,
    reannounce: !stopped && !checking,
    rename: true,
    remove: true,
    changeDir: true,
    speedLimit: true,
    copyPath: true,
    copyMagnet: true,
    queue: true,
    labels: true,
    autoMatch: true,
  }
}

/** Build a hierarchical folder tree from all download_dir values. */
export function buildFolderTree(dirs: Array<{ dir: string; count: number }>): FolderNode[] {
  const roots: FolderNode[] = []
  const nodeByPath = new Map<string, FolderNode>()
  for (const { dir, count } of dirs) {
    const sep = dir.includes('\\') ? '\\' : '/'
    const parts = dir.split(sep).filter((p) => p !== '')
    let prefix = dir.startsWith(sep) ? sep : ''
    let siblings = roots
    for (const part of parts) {
      prefix = prefix === sep ? prefix + part : prefix ? prefix + sep + part : part
      let node = nodeByPath.get(prefix)
      if (!node) {
        node = { name: part, path: prefix, count: 0, children: [] }
        nodeByPath.set(prefix, node)
        siblings.push(node)
        siblings.sort((a, b) => a.name.localeCompare(b.name))
      }
      siblings = node.children
    }
    const leaf = nodeByPath.get(prefix)
    if (leaf) leaf.count += count
  }
  return roots
}

/**
 * Compute per-torrent label updates from the diff between initial common
 * labels and final labels, preserving each torrent's non-shared labels,
 * skipping unchanged torrents, and grouping identical target label arrays.
 */
export function computeLabelUpdates(
  torrents: ReadonlyArray<Pick<Torrent, 'id' | 'labels'>>,
  initialCommon: readonly string[],
  finalLabels: readonly string[],
): Array<{ ids: number[]; labels: string[] }> {
  const initialSet = new Set(initialCommon)
  const finalSet = new Set(finalLabels)
  const added = finalLabels.filter((l) => !initialSet.has(l))
  const removed = new Set(initialCommon.filter((l) => !finalSet.has(l)))

  const groups = new Map<string, { ids: number[]; labels: string[] }>()
  for (const t of torrents) {
    const prev = t.labels ?? []
    const next: string[] = []
    const seen = new Set<string>()
    for (const l of prev) {
      if (!removed.has(l) && !seen.has(l)) {
        seen.add(l)
        next.push(l)
      }
    }
    for (const l of added) {
      if (!seen.has(l)) {
        seen.add(l)
        next.push(l)
      }
    }
    if (next.length === prev.length && next.every((l, i) => l === prev[i])) {
      continue
    }
    const key = JSON.stringify(next)
    const group = groups.get(key)
    if (group) {
      group.ids.push(t.id)
    } else {
      groups.set(key, { ids: [t.id], labels: next })
    }
  }
  return [...groups.values()]
}

const FREE_SPACE_INTERVAL_MS = 30_000
const rowCache = new WeakMap<Torrent, TorrentRow>()

function normalizeTorrent(raw: Torrent, prev?: Torrent): Torrent {
  const merged: Torrent = prev ? { ...prev, ...raw } : { ...raw }
  if (!Array.isArray(merged.labels)) {
    merged.labels = prev?.labels ?? []
  }
  return markRaw(merged)
}

function toTorrentRow(t: Torrent): TorrentRow {
  let cached = rowCache.get(t)
  if (!cached) {
    cached = markRaw({ ...t, ...deriveTorrent(t) })
    rowCache.set(t, cached)
  }
  return cached
}

let pollTimer: ReturnType<typeof setTimeout> | null = null
let pollGen = 0
let refreshInFlight = false
let pendingRefresh = false
let lastFreeSpaceAt = 0

export const useTorrentsStore = defineStore('torrents', () => {
  const session = useSessionStore()
  const all = shallowRef<Record<number, Torrent>>({})
  const loaded = ref(false)
  const needFullRefresh = ref(true)
  const filter = ref<NavFilter>(DEFAULT_FILTER)
  const searchText = ref('')
  const selectedId = ref<number | null>(null)
  const selectedIds = ref<number[]>([])
  const polling = ref(false)
  const lastPollError = ref('')
  const consecutivePollFailures = ref(0)
  const lastRefreshAt = ref(0)

  /** Merged list with memoized derived fields attached. */
  const rows = computed<TorrentRow[]>(() => Object.values(all.value).map(toTorrentRow))

  const filteredRows = computed<TorrentRow[]>(() => {
    const list = rows.value
    const curFilter = filter.value
    if (curFilter.type === 'search') {
      const q = searchText.value
      return list.filter((t) => matchFilter(t, curFilter, q))
    }
    return list.filter((t) => matchFilter(t, curFilter))
  })

  const countByStatus = computed<Record<string, number>>(() => {
    const c: Record<string, number> = {
      all: 0,
      downloading: 0,
      paused: 0,
      seeding: 0,
      checking: 0,
      actively: 0,
      error: 0,
      warning: 0,
    }
    for (const t of rows.value) {
      c.all++
      if (t.status === TorrentStatus.download || t.status === TorrentStatus.download_wait)
        c.downloading++
      if (t.status === TorrentStatus.stopped) c.paused++
      if (t.status === TorrentStatus.seed || t.status === TorrentStatus.seed_wait) c.seeding++
      if (t.status === TorrentStatus.check || t.status === TorrentStatus.check_wait) c.checking++
      if (t.isActively) c.actively++
      if (t.isError) c.error++
      if (t.warning) c.warning++
    }
    return c
  })

  /** Tracker name → torrent count (sidebar "Trackers" section). */
  const trackerCounts = computed<Array<{ name: string; count: number }>>(() => {
    const map = new Map<string, number>()
    for (const t of rows.value) {
      const seen = new Set<string>()
      for (const ts of t.tracker_stats ?? []) {
        const name = trackerDisplayName(ts)
        if (!name || seen.has(name)) continue
        seen.add(name)
        map.set(name, (map.get(name) ?? 0) + 1)
      }
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })

  /** download_dir → count (sidebar "Folders" section, hierarchical). */
  const folderTree = computed<FolderNode[]>(() => {
    const map = new Map<string, number>()
    for (const t of Object.values(all.value)) {
      map.set(t.download_dir, (map.get(t.download_dir) ?? 0) + 1)
    }
    return buildFolderTree([...map.entries()].map(([dir, count]) => ({ dir, count })))
  })

  /** Union of all native labels with counts. */
  const labelCounts = computed<Array<{ name: string; count: number }>>(() => {
    const map = new Map<string, number>()
    for (const t of Object.values(all.value)) {
      for (const label of new Set(t.labels ?? [])) {
        map.set(label, (map.get(label) ?? 0) + 1)
      }
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })

  /** Unique download dirs, sorted (used by add/change-dir dialogs). */
  const downloadDirs = computed<string[]>(() => {
    const set = new Set<string>()
    for (const t of Object.values(all.value)) set.add(t.download_dir)
    return [...set].sort()
  })

  const selectedTorrent = computed<Torrent | null>(() =>
    selectedId.value != null ? (all.value[selectedId.value] ?? null) : null,
  )

  /** Checked torrents in selection order (toolbar / context menu). */
  const selectedTorrents = computed<Torrent[]>(() => {
    const out: Torrent[] = []
    const dict = all.value
    for (const id of selectedIds.value) {
      const t = dict[id]
      if (t) out.push(t)
    }
    return out
  })

  /**
   * One poll cycle: session_stats first (a torrent-count change forces a
   * full refetch), then full fetch on first run / when forced, otherwise
   * recently-active incremental; prunes removed ids; back-fills any
   * unknown ids with a full field set; drops stale checked ids.
   */
  async function refresh(): Promise<void> {
    if (refreshInFlight) {
      pendingRefresh = true
      return
    }
    refreshInFlight = true
    try {
      do {
        pendingRefresh = false
        try {
          await session.refreshStats()
          if (session.stats && session.stats.torrent_count !== Object.keys(all.value).length) {
            needFullRefresh.value = true
          }
        } catch {
          // A stats failure must not block the torrent refresh.
        }

        if (needFullRefresh.value) {
          // Clear before awaiting so a concurrent `requestRefresh(true)` queued while
          // `torrentGet` is in flight stays true for the follow-up pass.
          needFullRefresh.value = false
          try {
            const resp = await torrentGet(TORRENT_LIST_FIELDS)
            const prevAll = all.value
            const next: Record<number, Torrent> = {}
            for (const t of resp.torrents) {
              next[t.id] = normalizeTorrent(t, prevAll[t.id])
            }
            all.value = next
            loaded.value = true
            lastFreeSpaceAt = Date.now()
            void session.refreshFreeSpace()
          } catch (err) {
            needFullRefresh.value = true
            throw err
          }
        } else {
          const resp = await torrentGet(TORRENT_LIST_FIELDS, 'recently_active')
          const removed = resp.removed ?? []
          const removedSet = new Set(removed)
          const snapshotBeforeBackfill = all.value
          const newIds: number[] = []
          for (const t of resp.torrents) {
            if (!(t.id in snapshotBeforeBackfill) && !removedSet.has(t.id)) {
              newIds.push(t.id)
            }
          }
          const backfilled =
            newIds.length > 0 ? (await torrentGet(TORRENT_LIST_FIELDS, newIds)).torrents : []

          // Rebase onto latest `all.value` after all awaits so concurrent `refreshOne`
          // detail merges that resolved mid-flight are never clobbered.
          const latestAll = all.value
          const next: Record<number, Torrent> = { ...latestAll }
          let changed = false

          for (const id of removed) {
            if (id in next) {
              delete next[id]
              changed = true
            }
          }
          for (const t of resp.torrents) {
            if (removedSet.has(t.id)) continue
            if (next[t.id]) {
              next[t.id] = normalizeTorrent(t, next[t.id])
              changed = true
            }
          }
          for (const t of backfilled) {
            if (removedSet.has(t.id)) continue
            next[t.id] = normalizeTorrent(t, next[t.id])
            changed = true
          }
          if (changed) {
            all.value = next
          }
          const now = Date.now()
          const hasDownloadActivity =
            removed.length > 0 || resp.torrents.some((t) => t.rate_download > 0)
          if (hasDownloadActivity && now - lastFreeSpaceAt >= FREE_SPACE_INTERVAL_MS) {
            lastFreeSpaceAt = now
            void session.refreshFreeSpace()
          }
        }

        // Drop checked/selected ids that no longer exist on the daemon.
        const currentAll = all.value
        if (selectedIds.value.some((id) => !(id in currentAll))) {
          selectedIds.value = selectedIds.value.filter((id) => id in currentAll)
        }
        if (selectedId.value != null && !(selectedId.value in currentAll)) {
          selectedId.value = null
        }
        lastPollError.value = ''
        consecutivePollFailures.value = 0
        lastRefreshAt.value = Date.now()
      } while (pendingRefresh)
    } catch (e) {
      lastPollError.value = getErrorMessage(e)
      consecutivePollFailures.value++
      throw e
    } finally {
      refreshInFlight = false
      pendingRefresh = false
    }
  }

  /** Trigger a post-mutation refresh without failing the mutation if the refresh itself errors. */
  async function requestRefresh(full = false): Promise<void> {
    if (full) needFullRefresh.value = true
    try {
      await refresh()
    } catch {
      // Refresh failure is surfaced via lastPollError; do not fail a succeeded mutation.
    }
  }

  /** Start the polling loop. */
  function startPolling(intervalMs = 5000): void {
    stopPolling()
    polling.value = true
    const gen = ++pollGen
    const tick = async () => {
      if (gen !== pollGen) return
      try {
        await refresh()
      } catch (e) {
        console.error('[rpc] poll failed', e)
      }
      if (gen === pollGen) pollTimer = setTimeout(tick, intervalMs)
    }
    void tick()
  }

  function stopPolling(): void {
    pollGen++
    polling.value = false
    if (pollTimer) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  function setFilter(next: NavFilter): void {
    const prev = filter.value
    if (prev.type !== next.type || (prev.value ?? '') !== (next.value ?? '')) {
      selectedIds.value = []
    }
    filter.value = next
  }

  function setSearch(text: string): void {
    searchText.value = text
    if (text) setFilter({ type: 'search' })
    else if (filter.value.type === 'search') setFilter(DEFAULT_FILTER)
  }

  function select(id: number | null): void {
    selectedId.value = id
  }

  /** Replace the checked ids (table selection). */
  function setSelection(ids: number[]): void {
    selectedIds.value = ids
  }

  function clearSelection(): void {
    selectedIds.value = []
  }

  /** Re-fetch a single torrent with extra fields (detail panel / dialogs). */
  async function refreshOne(
    id: number,
    fields: readonly string[] = TORRENT_DETAIL_FIELDS,
  ): Promise<void> {
    const resp = await torrentGet(fields, [id])
    const t = resp.torrents[0]
    const cur = all.value[id]
    if (!t || !cur) return
    all.value = {
      ...all.value,
      [id]: normalizeTorrent(t, cur),
    }
  }

  // ------------------------------------------------------------------
  // Selection-driven mutations (toolbar / context menu)
  // ------------------------------------------------------------------

  async function runSelectionAction(method: TorrentActionMethod, ids?: number[]): Promise<void> {
    const targets = ids ?? selectedIds.value
    if (targets.length === 0) return
    await torrentAction(method, targets)
    await requestRefresh()
  }

  function start(ids?: number[]): Promise<void> {
    return runSelectionAction('torrent_start', ids)
  }

  function stop(ids?: number[]): Promise<void> {
    return runSelectionAction('torrent_stop', ids)
  }

  function verify(ids?: number[]): Promise<void> {
    return runSelectionAction('torrent_verify', ids)
  }

  function reannounce(ids?: number[]): Promise<void> {
    return runSelectionAction('torrent_reannounce', ids)
  }

  function queueMove(direction: 'top' | 'up' | 'down' | 'bottom', ids?: number[]): Promise<void> {
    return runSelectionAction(`queue_move_${direction}`, ids)
  }

  async function startAll(): Promise<void> {
    await torrentAction('torrent_start')
    await requestRefresh()
  }

  async function stopAll(): Promise<void> {
    await torrentAction('torrent_stop')
    await requestRefresh()
  }

  async function remove(ids: number[], deleteLocalData: boolean): Promise<void> {
    if (ids.length === 0) return
    await torrentRemove(ids, deleteLocalData)
    await requestRefresh(true)
  }

  /** Rename a torrent's root path (path = current name). */
  async function rename(id: number, newName: string): Promise<void> {
    const t = all.value[id]
    if (!t) return
    await torrentRenamePath(id, t.name, newName)
    await requestRefresh()
  }

  /** torrent_set_location (+ optional verify afterwards). */
  async function changeLocation(
    ids: number[],
    dir: string,
    move: boolean,
    verifyAfter: boolean,
  ): Promise<void> {
    if (ids.length === 0 || !dir) return
    await torrentSetLocation(ids, dir, move)
    if (verifyAfter) await torrentAction('torrent_verify', ids)
    await requestRefresh(true)
  }

  /** Batch speed limits; limits are in KB/s, *Limited=false means unlimited. */
  async function setSpeedLimits(
    ids: number[],
    limits: {
      download_limited: boolean
      download_limit?: number
      upload_limited: boolean
      upload_limit?: number
    },
  ): Promise<void> {
    if (ids.length === 0) return
    const payload: TorrentSetParams = {
      download_limited: limits.download_limited,
      upload_limited: limits.upload_limited,
    }
    if (limits.download_limit !== undefined) payload.download_limit = limits.download_limit
    if (limits.upload_limit !== undefined) payload.upload_limit = limits.upload_limit
    await torrentSet(ids, payload)
    await requestRefresh()
  }

  /** Replace the native labels of the given torrents (whole-array write). */
  async function setLabels(ids: number[], labels: string[]): Promise<void> {
    if (ids.length === 0) return
    await torrentSet(ids, { labels })
    await requestRefresh(true)
  }

  /** Apply differential label changes across selected torrents, preserving non-shared labels. */
  async function updateLabels(
    ids: number[],
    initialCommon: readonly string[],
    finalLabels: readonly string[],
  ): Promise<void> {
    const dict = all.value
    const targets = ids.map((id) => dict[id]).filter((t): t is Torrent => Boolean(t))
    if (targets.length === 0) return
    const batches = computeLabelUpdates(targets, initialCommon, finalLabels)
    if (batches.length === 0) return
    for (const batch of batches) {
      await torrentSet(batch.ids, { labels: batch.labels })
    }
    await requestRefresh(true)
  }

  return {
    all,
    loaded,
    needFullRefresh,
    filter,
    searchText,
    selectedId,
    selectedIds,
    polling,
    lastPollError,
    consecutivePollFailures,
    lastRefreshAt,
    rows,
    filteredRows,
    countByStatus,
    trackerCounts,
    folderTree,
    labelCounts,
    downloadDirs,
    selectedTorrent,
    selectedTorrents,
    refresh,
    requestRefresh,
    startPolling,
    stopPolling,
    setFilter,
    setSearch,
    select,
    setSelection,
    clearSelection,
    refreshOne,
    start,
    stop,
    verify,
    reannounce,
    queueMove,
    startAll,
    stopAll,
    remove,
    rename,
    changeLocation,
    setSpeedLimits,
    setLabels,
    updateLabels,
  }
})

// Test-only helper: reset the module-level poll guard.
export function __resetPollingForTests(): void {
  pollGen++
  refreshInFlight = false
  pendingRefresh = false
  lastFreeSpaceAt = 0
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}
