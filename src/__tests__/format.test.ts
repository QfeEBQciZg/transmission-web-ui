import { beforeEach, describe, expect, it } from 'vitest'
import { STATUS_ACTIVELY, TorrentStatus } from '../api/types'
import {
  ETA_UNKNOWN,
  formatBytes,
  formatDuration,
  formatMinutesOfDay,
  formatRatio,
  formatSpeed,
  formatTimestamp,
  getLabelColorSlots,
  LABEL_PALETTE_HUES,
  labelColor,
  labelColorStyle,
  labelHue,
  labelTextLightness,
  resetLabelColorSlots,
  sortRatioValue,
  statusKey,
} from '../utils/format'

beforeEach(() => {
  resetLabelColorSlots()
})

describe('formatBytes', () => {
  it('formats sub-KB values as raw bytes', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
  })

  it('uses 1024-based units', () => {
    expect(formatBytes(1024)).toBe('1 KB')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1048576)).toBe('1 MB')
    expect(formatBytes(5 * 1024 ** 3)).toBe('5 GB')
    expect(formatBytes(123456789)).toBe('117.7 MB')
  })

  it('clamps negatives and survives non-finite input', () => {
    expect(formatBytes(-5)).toBe('0 B')
    expect(formatBytes(Number.NaN)).toBe('')
  })
})

describe('formatSpeed', () => {
  it('appends /s to the byte format', () => {
    expect(formatSpeed(0)).toBe('0 B/s')
    expect(formatSpeed(1024)).toBe('1 KB/s')
  })
})

describe('formatDuration', () => {
  it('renders ETA_UNKNOWN and absurd values as ∞', () => {
    expect(formatDuration(ETA_UNKNOWN)).toBe('∞')
    expect(formatDuration(-5)).toBe('∞')
    expect(formatDuration(4e9)).toBe('∞')
  })

  it('picks the two largest non-zero units', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(59)).toBe('59s')
    expect(formatDuration(61)).toBe('1m 1s')
    expect(formatDuration(3600)).toBe('1h 0m')
    expect(formatDuration(90000)).toBe('1d 1h')
  })
})

describe('formatTimestamp', () => {
  it('renders 0 as a placeholder and real times as local date-time', () => {
    expect(formatTimestamp(0)).toBe('-')
    expect(formatTimestamp(1700000000)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })
})

describe('formatRatio', () => {
  it('renders -1 as - and -2 as ∞ and otherwise two decimals', () => {
    expect(formatRatio(-1)).toBe('-')
    expect(formatRatio(-2)).toBe('∞')
    expect(formatRatio(1.234)).toBe('1.23')
  })
})

describe('sortRatioValue', () => {
  it('maps -2 to +Infinity, -1 to -1, and preserves positive ratios', () => {
    expect(sortRatioValue(-2)).toBe(Number.POSITIVE_INFINITY)
    expect(sortRatioValue(-1)).toBe(-1)
    expect(sortRatioValue(0)).toBe(0)
    expect(sortRatioValue(2.5)).toBe(2.5)

    const ratios = [2.5, -1, 0, -2, 10.0]
    // Ascending sort
    const asc = [...ratios].sort((a, b) => sortRatioValue(a) - sortRatioValue(b))
    expect(asc).toEqual([-1, 0, 2.5, 10.0, -2])

    // Descending sort
    const desc = [...ratios].sort((a, b) => sortRatioValue(b) - sortRatioValue(a))
    expect(desc).toEqual([-2, 10.0, 2.5, 0, -1])
  })
})

describe('statusKey', () => {
  it('maps every RPC status code to its i18n key', () => {
    expect(statusKey(TorrentStatus.stopped)).toBe('stopped')
    expect(statusKey(TorrentStatus.check_wait)).toBe('check_wait')
    expect(statusKey(TorrentStatus.check)).toBe('check')
    expect(statusKey(TorrentStatus.download_wait)).toBe('download_wait')
    expect(statusKey(TorrentStatus.download)).toBe('download')
    expect(statusKey(TorrentStatus.seed_wait)).toBe('seed_wait')
    expect(statusKey(TorrentStatus.seed)).toBe('seed')
  })

  it('maps unknown and virtual codes to "unknown"', () => {
    expect(statusKey(STATUS_ACTIVELY)).toBe('unknown')
    expect(statusKey(999)).toBe('unknown')
  })
})

describe('formatMinutesOfDay', () => {
  it('formats minutes-of-day as HH:mm', () => {
    expect(formatMinutesOfDay(0)).toBe('00:00')
    expect(formatMinutesOfDay(75)).toBe('01:15')
    expect(formatMinutesOfDay(1439)).toBe('23:59')
  })
})

describe('labelColor', () => {
  it('is deterministic for identical inputs, normalizes whitespace, and safely handles non-string/nullish/prototype-less values', () => {
    expect(labelColor('movies')).toBe(labelColor('movies'))
    expect(labelColor('  movies  ')).toBe(labelColor('movies'))
    expect(labelColor('   ')).toBe(labelColor(''))
    expect(labelColor('4K UHD')).toBe(labelColor('4K UHD'))
    expect(labelColor('动漫')).toBe(labelColor('动漫'))
    expect(labelColor('🏷️ 🚀')).toBe(labelColor('🏷️ 🚀'))
    expect(labelColor('')).toBe(labelColor(''))
    expect(labelColor(undefined as unknown as string)).toBe(labelColor(''))
    expect(labelColor(null as unknown as string)).toBe(labelColor(''))
    expect(labelColor(123 as unknown as string)).toBe(labelColor('123'))
    expect(labelColor(Object.create(null) as unknown as string)).toBe(labelColor(''))

    expect(labelHue('  movies  ')).toBe(labelHue('movies'))
    expect(labelHue('   ')).toBe(labelHue(''))
    expect(labelHue(undefined as unknown as string)).toBe(labelHue(''))
    expect(labelHue(null as unknown as string)).toBe(labelHue(''))
    expect(labelHue(Object.create(null) as unknown as string)).toBe(labelHue(''))
  })

  it('labelTextLightness correctly wraps circular hues, handles negative/out-of-range angles, and falls back on non-finite values', () => {
    expect(labelTextLightness(0)).toBe(labelTextLightness(360))
    expect(labelTextLightness(-360)).toBe(labelTextLightness(0))
    expect(labelTextLightness(-10)).toBe(labelTextLightness(350))
    expect(labelTextLightness(720)).toBe(labelTextLightness(0))
    expect(labelTextLightness(NaN)).toBe(30)
    expect(labelTextLightness(Infinity)).toBe(30)
    expect(labelTextLightness(-Infinity)).toBe(30)
  })

  it('returns standard CSS HSL color strings with valid ranges', () => {
    const samples = ['movies', 'tv', 'music', 'anime', 'games', '', '1080p', '纪录片', '🏷️', '   ']
    for (const s of samples) {
      const color = labelColor(s)
      const match = color.match(/^hsl\((\d{1,3}),\s*(\d{1,3})%,\s*(\d{1,3})%\)$/)
      expect(match).not.toBeNull()
      if (match) {
        const hue = Number(match[1])
        const sat = Number(match[2])
        const lit = Number(match[3])
        expect(hue).toBeGreaterThanOrEqual(0)
        expect(hue).toBeLessThan(360)
        expect(sat).toBeGreaterThanOrEqual(0)
        expect(sat).toBeLessThanOrEqual(100)
        expect(lit).toBeGreaterThanOrEqual(0)
        expect(lit).toBeLessThanOrEqual(100)
      }
    }
  })

  it('labelColorStyle returns valid frozen composite style with matching hues and normalized caching', () => {
    const style = labelColorStyle('movies')
    const hue = labelHue('movies')
    const textL = labelTextLightness(hue)

    expect(Object.isFrozen(style)).toBe(true)
    expect(style.backgroundColor).toBe(`hsla(${hue}, 70%, 50%, 0.12)`)
    expect(style.borderColor).toBe(`hsla(${hue}, 70%, 45%, 0.28)`)
    expect(style.color).toBe(`hsl(${hue}, 70%, ${textL}%)`)
    expect(style.color).toBe(labelColor('movies'))

    // Whitespace variation reuses the same style
    expect(labelColorStyle('  movies  ')).toBe(style)
  })

  it('handles cache clearing without error when exceeding capacity', () => {
    // Fill up and exceed cache limit (MAX_COLOR_CACHE = 1000)
    for (let i = 0; i < 1050; i++) {
      const style = labelColorStyle(`cache_overflow_test_${i}`)
      expect(style.color).toMatch(/^hsl\(/)
    }
    // Still works deterministically after clear
    expect(labelColor('movies')).toBe(labelColorStyle('movies').color)
  })

  it('allocates sequential colors from the 16-color palette with zero collisions and cycles after 16', () => {
    const tags = Array.from({ length: 20 }, (_, i) => `tag${i + 1}`)
    const hues = tags.map(labelHue)

    // First 16 items receive all 16 distinct palette colors in exact order
    const first16 = hues.slice(0, 16)
    expect(first16).toEqual([...LABEL_PALETTE_HUES])
    expect(new Set(first16).size).toBe(16)

    // Items 17..20 cycle back through slots 0..3
    expect(hues.slice(16, 20)).toEqual(LABEL_PALETTE_HUES.slice(0, 4))

    // Every consecutive pair in the 16-color palette jumps significantly across the color wheel
    let totalDiff = 0
    for (let i = 0; i < 16; i++) {
      const diff = Math.abs(first16[(i + 1) % 16] - first16[i])
      const circularDiff = Math.min(diff, 360 - diff)
      expect(circularDiff).toBeGreaterThan(60)
      totalDiff += circularDiff
    }
    expect(totalDiff / 16).toBeGreaterThan(90)
  })

  it('assigns new labels monotonically via nextColorIndex without reusing or shifting slots when presets change', () => {
    const presets = ['Movies', 'TV', 'Music', 'Software', 'Games']
    resetLabelColorSlots(null, presets)

    expect(labelHue('TV_episodes')).toBe(LABEL_PALETTE_HUES[5])
    expect(labelHue('BYR')).toBe(LABEL_PALETTE_HUES[6])

    const beforeSlots = getLabelColorSlots()
    expect(beforeSlots).toEqual({
      Movies: 0,
      TV: 1,
      Music: 2,
      Software: 3,
      Games: 4,
      TV_episodes: 5,
      BYR: 6,
    })

    // Deleting a middle preset ("Software") does not shift existing slots or rewind nextColorIndex
    const nextPresets = ['Movies', 'TV', 'Music', 'Games']
    resetLabelColorSlots(beforeSlots, nextPresets)
    expect(labelHue('TV_episodes')).toBe(LABEL_PALETTE_HUES[5])
    expect(labelHue('BYR')).toBe(LABEL_PALETTE_HUES[6])

    // Next newly encountered label gets slot 7 (nextColorIndex++)
    expect(labelHue('Anime')).toBe(LABEL_PALETTE_HUES[7])
    expect(getLabelColorSlots().Anime).toBe(7)
  })

  it('distributes common torrent labels broadly across all quadrants', () => {
    const common = [
      'movies',
      'tv',
      'music',
      'anime',
      'games',
      'books',
      'docs',
      'backup',
      '4k',
      '1080p',
    ]
    const hues = common.map(labelHue)

    // Zero collisions
    expect(new Set(hues).size).toBe(common.length)

    // Covers all 4 quadrants of the 360° color wheel
    const quadrants = new Set(hues.map((h) => Math.floor(h / 90)))
    expect(quadrants.size).toBe(4)

    // Default presets + real-world user labels ("Movies", "TV_episodes", "Music", "BYR") land in 4 distinct color families
    resetLabelColorSlots(null, ['Movies', 'TV', 'Music', 'Software', 'Games'])
    const userTags = ['Movies', 'TV_episodes', 'Music', 'BYR']
    const userHues = userTags.map(labelHue)
    for (let i = 0; i < userHues.length; i++) {
      for (let j = i + 1; j < userHues.length; j++) {
        const diff = Math.abs(userHues[i] - userHues[j])
        const circularDiff = Math.min(diff, 360 - diff)
        expect(circularDiff).toBeGreaterThanOrEqual(55)
      }
    }
  })

  it('exhaustively verifies all 360 integer hues (0°–359°) satisfy WCAG AA (>= 4.5:1) against white, composite chips, and selected rows', () => {
    function hslToRgb(h: number, s: number, l: number): [number, number, number] {
      s /= 100
      l /= 100
      const k = (n: number) => (n + h / 30) % 12
      const a = s * Math.min(l, 1 - l)
      const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
      return [f(0), f(8), f(4)]
    }

    function relativeLuminance([r, g, b]: [number, number, number]): number {
      const toLinear = (c: number) =>
        c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
      return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
    }

    function contrast(rgb1: [number, number, number], rgb2: [number, number, number]): number {
      const l1 = relativeLuminance(rgb1)
      const l2 = relativeLuminance(rgb2)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }

    function blend(
      fg: [number, number, number],
      bg: [number, number, number],
      alpha: number,
    ): [number, number, number] {
      return [
        fg[0] * alpha + bg[0] * (1 - alpha),
        fg[1] * alpha + bg[1] * (1 - alpha),
        fg[2] * alpha + bg[2] * (1 - alpha),
      ]
    }

    const white: [number, number, number] = [1, 1, 1]
    const selectedRowBg: [number, number, number] = [236 / 255, 245 / 255, 255 / 255] // #ecf5ff
    const hoverRowBg: [number, number, number] = [245 / 255, 247 / 255, 250 / 255] // #f5f7fa

    // Exhaustive iteration through EVERY single integer hue on the color wheel [0..359]
    for (let h = 0; h < 360; h++) {
      const textL = labelTextLightness(h)
      expect(textL).toBeGreaterThanOrEqual(20)
      expect(textL).toBeLessThanOrEqual(40)

      const textRgb = hslToRgb(h, 70, textL)
      const bgRawRgb = hslToRgb(h, 70, 50)

      // Contrast against pure white
      const crWhite = contrast(textRgb, white)
      expect(crWhite).toBeGreaterThanOrEqual(4.5)

      // Contrast against composite chip background (12% hsla over white)
      const bgComposited = blend(bgRawRgb, white, 0.12)
      const crChip = contrast(textRgb, bgComposited)
      expect(crChip).toBeGreaterThanOrEqual(4.5)

      // Contrast against selected table row background (#ecf5ff)
      const crSelected = contrast(textRgb, selectedRowBg)
      expect(crSelected).toBeGreaterThanOrEqual(4.5)

      // Contrast against chip over selected table row
      const bgOnSelected = blend(bgRawRgb, selectedRowBg, 0.12)
      const crChipSelected = contrast(textRgb, bgOnSelected)
      expect(crChipSelected).toBeGreaterThanOrEqual(4.5)

      // Contrast against hover table row
      const crHover = contrast(textRgb, hoverRowBg)
      expect(crHover).toBeGreaterThanOrEqual(4.5)
    }
  })
})
