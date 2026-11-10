import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { pickPrefs, sanitizePrefs, useUiStore } from '../stores/ui'
import { labelHue } from '../utils/format'

/** In-memory localStorage stub (tests run in the node environment). */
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
})

describe('ui store config export/import/reset', () => {
  it('export → reset → import restores the preferences including showPeerFlags', () => {
    const ui = useUiStore()
    expect(ui.showPeerFlags).toBe(false)

    ui.setLocale('en')
    ui.setPageSize(100)
    ui.setFolderDictionary(['/data/movies', '/data/tv'])
    ui.setShowPeerFlags(true)

    const exported = ui.exportConfig()
    expect(JSON.parse(exported).app).toBe('transmission-web-ui')

    ui.resetToDefaults()
    expect(ui.locale).toBe('zh-CN')
    expect(ui.pageSize).toBe(50)
    expect(ui.folderDictionary).toEqual([])
    expect(ui.showPeerFlags).toBe(false)

    expect(ui.importConfig(exported)).toBe('')
    expect(ui.locale).toBe('en')
    expect(ui.pageSize).toBe(100)
    expect(ui.folderDictionary).toEqual(['/data/movies', '/data/tv'])
    expect(ui.showPeerFlags).toBe(true)
  })

  it('rejects invalid JSON and missing prefs', () => {
    const ui = useUiStore()
    expect(ui.importConfig('not json')).toBe('invalid JSON')
    expect(ui.importConfig('{"foo":1}')).toBe('missing "prefs" object')
  })

  it('ignores invalid values while importing', () => {
    const ui = useUiStore()
    const err = ui.importConfig(
      JSON.stringify({
        app: 'transmission-web-ui',
        version: 1,
        prefs: { locale: 'fr', pageSize: -5, refreshIntervalMs: 100, autoRefresh: false },
      }),
    )
    expect(err).toBe('')
    // Invalid values are skipped, valid ones applied.
    expect(ui.locale).toBe('zh-CN')
    expect(ui.pageSize).toBe(50)
    expect(ui.refreshIntervalMs).toBe(5000)
    expect(ui.autoRefresh).toBe(false)
  })

  it('sanitizes malformed localStorage payloads and strips unknown keys', () => {
    localStorage.setItem(
      'transmission-web-ui',
      JSON.stringify({
        locale: 'de',
        refreshIntervalMs: 0,
        pageSize: 25.8,
        folderDictionary: ['/ok', 123, null],
        presetLabels: 'not-an-array',
        hiddenDownloadDirs: [42, '/hidden'],
        showPeerFlags: 'yes',
        injectedUnknownKey: 'evil',
      }),
    )
    const ui = useUiStore()
    expect(ui.locale).toBe('zh-CN')
    expect(ui.refreshIntervalMs).toBe(5000)
    expect(ui.pageSize).toBe(25)
    expect(ui.folderDictionary).toEqual(['/ok'])
    expect(ui.presetLabels).toEqual(['Movies', 'TV', 'Music', 'Software', 'Games'])
    expect(ui.hiddenDownloadDirs).toEqual(['/hidden'])
    expect(ui.showPeerFlags).toBe(false)
    expect('injectedUnknownKey' in pickPrefs(ui.$state)).toBe(false)
    expect(
      'injectedUnknownKey' in
        sanitizePrefs({ injectedUnknownKey: 1, refreshIntervalMs: Number.POSITIVE_INFINITY }),
    ).toBe(false)
  })

  it('survives localStorage quota errors without throwing', () => {
    const ui = useUiStore()
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    })
    expect(() => ui.setPageSize(200)).not.toThrow()
    expect(ui.pageSize).toBe(200)
  })

  it('reactively updates and persists labelColorSlots when labelHue allocates a new label', () => {
    const ui = useUiStore()
    expect(ui.labelColorSlots.CustomTag).toBeUndefined()
    labelHue('CustomTag')
    expect(typeof ui.labelColorSlots.CustomTag).toBe('number')
    const persisted = JSON.parse(localStorage.getItem('transmission-web-ui') as string)
    expect(persisted.labelColorSlots.CustomTag).toBe(ui.labelColorSlots.CustomTag)
  })

  it('persists changes to localStorage under one key', () => {
    const ui = useUiStore()
    ui.setPageSize(20)
    const raw = localStorage.getItem('transmission-web-ui')
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw as string).pageSize).toBe(20)
  })

  it('manages hidden and removed known directories correctly', () => {
    const ui = useUiStore()
    ui.setFolderDictionary(['/data/movies', '/data/tv'])
    expect(ui.folderDictionary).toEqual(['/data/movies', '/data/tv'])
    expect(ui.hiddenDownloadDirs).toEqual([])

    // Remove a dir in folderDictionary -> removed from dict and added to hidden list
    ui.removeKnownDir('/data/movies')
    expect(ui.folderDictionary).toEqual(['/data/tv'])
    expect(ui.hiddenDownloadDirs).toEqual(['/data/movies'])

    // Remove a dir from torrents/session that was not in dict -> added to hidden list
    ui.removeKnownDir('/downloads/temp')
    expect(ui.hiddenDownloadDirs).toEqual(['/data/movies', '/downloads/temp'])

    // Unhiding a single directory
    ui.unhideDownloadDir('/downloads/temp')
    expect(ui.hiddenDownloadDirs).toEqual(['/data/movies'])

    // Re-adding a directory to folderDictionary automatically unhides it
    ui.setFolderDictionary(['/data/movies', '/data/tv'])
    expect(ui.hiddenDownloadDirs).toEqual([])

    // Restores all hidden dirs
    ui.removeKnownDir('/data/movies')
    ui.restoreKnownDirs()
    expect(ui.hiddenDownloadDirs).toEqual([])
  })

  it('prevents hiding the name column', () => {
    const ui = useUiStore()
    ui.setColumnHidden('name', true)
    expect(ui.columns.hidden).not.toContain('name')
  })

  it('repairs a persisted config that already hides or omits the name column', () => {
    // Configs saved before the name column was pinned can no longer be fixed
    // from the UI (the menu item is disabled), so load() must repair them.
    localStorage.setItem(
      'transmission-web-ui',
      JSON.stringify({ columns: { order: ['total_size', 'eta'], hidden: ['name', 'eta'] } }),
    )
    const ui = useUiStore()
    expect(ui.columns.order[0]).toBe('name')
    expect(ui.columns.hidden).toEqual(['eta'])
  })

  it('repairs an imported config that hides the name column', () => {
    const ui = useUiStore()
    const err = ui.importConfig(
      JSON.stringify({
        prefs: { columns: { order: ['name', 'eta'], hidden: ['name'], widths: { eta: 'x' } } },
      }),
    )
    expect(err).toBe('')
    expect(ui.columns.hidden).not.toContain('name')
    expect(ui.columns.widths).toEqual({})
  })

  it('does not mutate the shared defaults through state', () => {
    const ui = useUiStore()
    ui.setColumnWidth('eta', 123)
    ui.setColumnHidden('eta', true)
    setActivePinia(createPinia())
    localStorage.clear()
    const fresh = useUiStore()
    expect(fresh.columns.widths).toEqual({})
    expect(fresh.columns.hidden).not.toContain('eta')
  })

  it('clears custom column widths on resetToDefaults', () => {
    const ui = useUiStore()
    ui.setColumnWidth('name', 300)
    ui.setColumnWidth('eta', 150)
    expect(ui.columns.widths).toEqual({ name: 300, eta: 150 })
    ui.resetToDefaults()
    expect(ui.columns.widths).toEqual({})
  })

  it('clears custom column widths when importing a config without widths', () => {
    const ui = useUiStore()
    ui.setColumnWidth('name', 300)
    ui.setColumnWidth('eta', 150)
    expect(ui.columns.widths).toEqual({ name: 300, eta: 150 })
    const err = ui.importConfig(
      JSON.stringify({
        prefs: { columns: { order: ['name', 'eta'], hidden: [] } },
      }),
    )
    expect(err).toBe('')
    expect(ui.columns.widths).toEqual({})
  })

  it('backfills missing standard columns into order when loading or importing', () => {
    localStorage.setItem(
      'transmission-web-ui',
      JSON.stringify({ columns: { order: ['total_size', 'eta'], hidden: [] } }),
    )
    const ui = useUiStore()
    expect(ui.columns.order[0]).toBe('name')
    expect(ui.columns.order).toContain('total_size')
    expect(ui.columns.order).toContain('eta')
    expect(ui.columns.order).toContain('upload_ratio')
    expect(ui.columns.order).toContain('done_date')
  })
})
