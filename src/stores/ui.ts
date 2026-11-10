import { defineStore } from 'pinia'
import { DEFAULT_LOCALE, SUPPORT_LOCALES, type SupportLocale } from '../i18n'
import { resetLabelColorSlots, setLabelSlotChangeListener } from '../utils/format'

/**
 * UI preferences persisted to localStorage.
 * Everything under one key so it can be exported/imported atomically.
 */

const STORAGE_KEY = 'transmission-web-ui'

export interface ColumnConfig {
  /** Column keys in display order */
  order: string[]
  /** Hidden column keys */
  hidden: string[]
  /** Column widths by key */
  widths: Record<string, number>
}

export interface UiPrefs {
  locale: SupportLocale
  autoRefresh: boolean
  refreshIntervalMs: number
  pageSize: number
  columns: ColumnConfig
  /** Folder dictionary for auto-match-data-folder */
  folderDictionary: string[]
  /** Preset label tags for add/set label autocomplete */
  presetLabels: string[]
  /** Persistent label -> color slot index mapping */
  labelColorSlots: Record<string, number>
  /** Download directories explicitly hidden/removed from autocomplete suggestions */
  hiddenDownloadDirs: string[]
  sidebarCollapsed: boolean
  /** Opt-in: query ipwho.is & load flagcdn.com icons in Peers tab (default false for privacy) */
  showPeerFlags: boolean
}

const DEFAULT_COLUMNS: ColumnConfig = {
  order: [
    'name',
    'total_size',
    'percent_done',
    'eta',
    'upload_ratio',
    'status',
    'seeds',
    'peers',
    'rate_download',
    'rate_upload',
    'downloaded',
    'uploaded_ever',
    'added_date',
    'id',
    'queue_position',
    'trackers',
    'download_dir',
    'activity_date',
    'labels',
    'done_date',
  ],
  hidden: ['id', 'queue_position', 'download_dir', 'activity_date', 'done_date'],
  widths: {},
}

/** Primary column: always present in the order and never hidden. */
export const PINNED_COLUMN = 'name'

/**
 * Sanitize a (possibly persisted/imported) column config into a fresh object.
 * The pinned column can no longer be toggled from the UI, so a config that
 * hides or omits it must be repaired here — otherwise it would stay hidden
 * forever. Fresh arrays also keep DEFAULT_COLUMNS from being mutated via state.
 */
export function normalizeColumns(cfg?: Partial<ColumnConfig> | null): ColumnConfig {
  const strings = (v: unknown, fallback: string[]): string[] =>
    Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [...fallback]
  const order = strings(cfg?.order, DEFAULT_COLUMNS.order)
  if (!order.includes(PINNED_COLUMN)) order.unshift(PINNED_COLUMN)
  for (const col of DEFAULT_COLUMNS.order) {
    if (!order.includes(col)) order.push(col)
  }
  const hidden = strings(cfg?.hidden, DEFAULT_COLUMNS.hidden).filter((k) => k !== PINNED_COLUMN)
  const widths: Record<string, number> = {}
  if (cfg?.widths && typeof cfg.widths === 'object' && !Array.isArray(cfg.widths)) {
    for (const [k, w] of Object.entries(cfg.widths)) {
      if (typeof w === 'number' && Number.isFinite(w) && w > 0) widths[k] = w
    }
  }
  return { order, hidden, widths }
}

const DEFAULT_PRESET_LABELS = ['Movies', 'TV', 'Music', 'Software', 'Games']

function defaultLabelColorSlots(
  presets: readonly string[] = DEFAULT_PRESET_LABELS,
): Record<string, number> {
  const out: Record<string, number> = {}
  let idx = 0
  for (const raw of presets) {
    const k = raw.trim()
    if (k && !(k in out)) {
      out[k] = idx++
    }
  }
  return out
}

function defaults(): UiPrefs {
  const presetLabels = [...DEFAULT_PRESET_LABELS]
  return {
    locale: DEFAULT_LOCALE,
    autoRefresh: true,
    refreshIntervalMs: 5000,
    pageSize: 50,
    columns: normalizeColumns(DEFAULT_COLUMNS),
    folderDictionary: [],
    presetLabels,
    labelColorSlots: defaultLabelColorSlots(presetLabels),
    hiddenDownloadDirs: [],
    sidebarCollapsed: false,
    showPeerFlags: false,
  }
}

function isSupportedLocale(v: unknown): v is SupportLocale {
  return typeof v === 'string' && (SUPPORT_LOCALES as readonly string[]).includes(v)
}

/** Extract a clean serializable `UiPrefs` snapshot (single source of truth for keys). */
export function pickPrefs(state: UiPrefs): UiPrefs {
  return {
    locale: state.locale,
    autoRefresh: state.autoRefresh,
    refreshIntervalMs: state.refreshIntervalMs,
    pageSize: state.pageSize,
    columns: {
      order: [...state.columns.order],
      hidden: [...state.columns.hidden],
      widths: { ...state.columns.widths },
    },
    folderDictionary: [...state.folderDictionary],
    presetLabels: [...state.presetLabels],
    labelColorSlots: { ...state.labelColorSlots },
    hiddenDownloadDirs: [...state.hiddenDownloadDirs],
    sidebarCollapsed: state.sidebarCollapsed,
    showPeerFlags: state.showPeerFlags,
  }
}

/**
 * Validate and normalize an untrusted preference object (from `localStorage` or JSON import).
 * Unknown keys and out-of-range/wrong-typed values are discarded safely.
 */
export function sanitizePrefs(raw: unknown): UiPrefs {
  const next = defaults()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    next.labelColorSlots = resetLabelColorSlots(next.labelColorSlots, next.presetLabels)
    return next
  }

  const p = raw as Record<string, unknown>
  if (isSupportedLocale(p.locale)) next.locale = p.locale
  if (typeof p.autoRefresh === 'boolean') next.autoRefresh = p.autoRefresh
  if (
    typeof p.refreshIntervalMs === 'number' &&
    Number.isFinite(p.refreshIntervalMs) &&
    p.refreshIntervalMs >= 3000
  ) {
    next.refreshIntervalMs = p.refreshIntervalMs
  }
  if (typeof p.pageSize === 'number' && Number.isFinite(p.pageSize) && p.pageSize >= 0) {
    next.pageSize = Math.floor(p.pageSize)
  }
  if (p.columns && typeof p.columns === 'object' && !Array.isArray(p.columns)) {
    next.columns = normalizeColumns(p.columns as Partial<ColumnConfig>)
  }
  if (Array.isArray(p.folderDictionary)) {
    next.folderDictionary = p.folderDictionary.filter((d): d is string => typeof d === 'string')
  }
  if (Array.isArray(p.presetLabels)) {
    next.presetLabels = p.presetLabels.filter((s): s is string => typeof s === 'string')
  }
  const rawSlots =
    p.labelColorSlots && typeof p.labelColorSlots === 'object' && !Array.isArray(p.labelColorSlots)
      ? (p.labelColorSlots as Record<string, number>)
      : null
  next.labelColorSlots = resetLabelColorSlots(rawSlots, next.presetLabels)
  if (Array.isArray(p.hiddenDownloadDirs)) {
    next.hiddenDownloadDirs = p.hiddenDownloadDirs.filter((d): d is string => typeof d === 'string')
  }
  if (typeof p.sidebarCollapsed === 'boolean') next.sidebarCollapsed = p.sidebarCollapsed
  if (typeof p.showPeerFlags === 'boolean') next.showPeerFlags = p.showPeerFlags
  return next
}

function load(): UiPrefs {
  try {
    const raw =
      typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function'
        ? localStorage.getItem(STORAGE_KEY)
        : null
    if (!raw) return sanitizePrefs(null)
    return sanitizePrefs(JSON.parse(raw))
  } catch {
    return sanitizePrefs(null)
  }
}

export const useUiStore = defineStore('ui', {
  state: (): UiPrefs => {
    const initial = load()
    setLabelSlotChangeListener((slots) => {
      try {
        const store = useUiStore()
        store.labelColorSlots = slots
        store.persist()
      } catch {
        // Ignore when no active Pinia instance exists (e.g. standalone unit tests).
      }
    })
    return initial
  },

  actions: {
    persist(): void {
      try {
        if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(pickPrefs(this.$state)))
        }
      } catch {
        // Ignore storage errors in non-browser, private-browsing, or quota-exceeded environments.
      }
    },

    setLocale(locale: SupportLocale): void {
      this.locale = locale
      this.persist()
    },

    setAutoRefresh(enabled: boolean, intervalMs?: number): void {
      this.autoRefresh = enabled
      if (intervalMs !== undefined && Number.isFinite(intervalMs) && intervalMs >= 3000) {
        this.refreshIntervalMs = intervalMs
      }
      this.persist()
    },

    setPageSize(size: number): void {
      this.pageSize = size
      this.persist()
    },

    setShowPeerFlags(enabled: boolean): void {
      this.showPeerFlags = enabled
      this.persist()
    },

    setColumnHidden(key: string, hidden: boolean): void {
      if (key === PINNED_COLUMN && hidden) return
      const set = new Set(this.columns.hidden)
      if (hidden) set.add(key)
      else set.delete(key)
      this.columns.hidden = [...set]
      this.persist()
    },

    setColumnWidth(key: string, width: number): void {
      this.columns.widths[key] = width
      this.persist()
    },

    setFolderDictionary(dirs: string[]): void {
      this.folderDictionary = dirs
      if (dirs.length > 0) {
        const dirSet = new Set(dirs)
        this.hiddenDownloadDirs = this.hiddenDownloadDirs.filter((d) => !dirSet.has(d))
      }
      this.persist()
    },

    setPresetLabels(labels: string[]): void {
      this.presetLabels = labels
      this.labelColorSlots = resetLabelColorSlots(this.labelColorSlots, this.presetLabels)
      this.persist()
    },

    removeKnownDir(dir: string): void {
      if (this.folderDictionary.includes(dir)) {
        this.folderDictionary = this.folderDictionary.filter((d) => d !== dir)
      }
      if (!this.hiddenDownloadDirs.includes(dir)) {
        this.hiddenDownloadDirs.push(dir)
      }
      this.persist()
    },

    restoreKnownDirs(): void {
      this.hiddenDownloadDirs = []
      this.persist()
    },

    unhideDownloadDir(dir: string): void {
      this.hiddenDownloadDirs = this.hiddenDownloadDirs.filter((d) => d !== dir)
      this.persist()
    },

    toggleSidebar(): void {
      this.sidebarCollapsed = !this.sidebarCollapsed
      this.persist()
    },

    /** Reset all UI preferences to defaults (settings dialog "Restore Defaults"). */
    resetToDefaults(): void {
      this.$state = sanitizePrefs(null)
      this.persist()
    },

    /** Export the UI preferences as a JSON string (config export). */
    exportConfig(): string {
      return JSON.stringify(
        {
          app: 'transmission-web-ui',
          version: 1,
          prefs: pickPrefs(this.$state),
        },
        null,
        2,
      )
    },

    /**
     * Import UI preferences from an exported JSON string.
     * Returns '' on success, otherwise an error message.
     */
    importConfig(json: string): string {
      let parsed: unknown
      try {
        parsed = JSON.parse(json)
      } catch {
        return 'invalid JSON'
      }
      const prefs = (parsed as { prefs?: unknown })?.prefs
      if (typeof prefs !== 'object' || prefs === null || Array.isArray(prefs)) {
        return 'missing "prefs" object'
      }
      this.$state = sanitizePrefs(prefs)
      this.persist()
      return ''
    },
  },
})
