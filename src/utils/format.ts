/**
 * Display formatting helpers (bytes, speed, duration, timestamps, status).
 * Format conventions: binary 1024-based units (KiB/MiB/GiB labeled as KB/MB/GB).
 */

import { ref } from 'vue'
import { TorrentStatus, type TorrentStatusCode } from '../api/types'

export const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const

/** Format a byte count with 1024-based units. */
export function formatBytes(bytes: number, digits = 2): string {
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 0) bytes = 0
  if (bytes < 1024) return `${bytes} ${SIZE_UNITS[0]}`
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < SIZE_UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const fixed = value >= 100 || unit <= 1 ? value.toFixed(1) : value.toFixed(digits)
  return `${parseFloat(fixed)} ${SIZE_UNITS[unit]}`
}

/** Format a speed in bytes/sec. */
export function formatSpeed(bytesPerSec: number): string {
  return `${formatBytes(bytesPerSec, 1)}/s`
}

/** ETA sentinel: RPC returns -1 when unknown. */
export const ETA_UNKNOWN = -1

/**
 * Format a duration in seconds as a compact string, e.g. "2d 3h", "4h 12m".
 * -1 (or any negative) → "∞"; durations > ~100 years → "∞".
 */
export function formatDuration(seconds: number): string {
  if (seconds < 0 || seconds > 3.15e9) return '∞'
  seconds = Math.floor(seconds)
  if (seconds === 0) return '0s'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

/** Format a unix timestamp (seconds) as a local date-time string; 0 → '-'. */
export function formatTimestamp(unixSec: number): string {
  if (!unixSec || unixSec <= 0) return '-'
  const d = new Date(unixSec * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** Format an upload ratio; -1 (no activity) → "-", -2 (infinite) → "∞". */
export function formatRatio(ratio: number): string {
  if (ratio === -1) return '-'
  if (ratio < 0) return '∞'
  return ratio.toFixed(2)
}

/**
 * Map an upload ratio to a sortable numeric value.
 * -2 (infinite) maps to +Infinity so it sorts above all finite ratios in descending order;
 * -1 (no activity) remains -1 (below 0, lowest priority).
 */
export function sortRatioValue(ratio: number): number {
  if (ratio === -1) return -1
  if (ratio < 0) return Number.POSITIVE_INFINITY
  return ratio
}

export type StatusI18nKey =
  | 'stopped'
  | 'check_wait'
  | 'check'
  | 'download_wait'
  | 'download'
  | 'seed_wait'
  | 'seed'
  | 'unknown'

/** Human-readable key for a torrent status code (i18n lookup key, not text). */
export function statusKey(status: TorrentStatusCode | number): StatusI18nKey {
  switch (status) {
    case TorrentStatus.stopped:
      return 'stopped'
    case TorrentStatus.check_wait:
      return 'check_wait'
    case TorrentStatus.check:
      return 'check'
    case TorrentStatus.download_wait:
      return 'download_wait'
    case TorrentStatus.download:
      return 'download'
    case TorrentStatus.seed_wait:
      return 'seed_wait'
    case TorrentStatus.seed:
      return 'seed'
    default:
      return 'unknown'
  }
}

/** Minutes-of-day ("alt_speed_time_begin/end") → "HH:mm". */
export function formatMinutesOfDay(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * 16-color curated high-contrast hue palette (in degrees on the 0°..359° wheel).
 * Ordered so consecutive slots and common sparse subsets jump across distinct
 * color families while avoiding the muddy dark-yellow/khaki zone (42°–78°).
 */
export const LABEL_PALETTE_HUES = [
  215, // 0: Royal Blue
  346, // 1: Crimson Rose
  150, // 2: Emerald Green
  28, // 3: Warm Amber
  192, // 4: Sky Cyan
  272, // 5: Purple / Violet
  12, // 6: Coral Red
  122, // 7: Forest Green
  314, // 8: Magenta / Pink
  238, // 9: Indigo
  168, // 10: Teal
  292, // 11: Deep Plum
  36, // 12: Deep Gold
  204, // 13: Cobalt Blue
  330, // 14: Berry Red
  136, // 15: Leaf Green
] as const

/**
 * Normalizes any label input into a trimmed string key.
 * Safely guards against prototype-less objects and nullish values.
 */
function normalizeTag(name: unknown): string {
  if (typeof name === 'string') return name.trim()
  if (name == null) return ''
  try {
    return String(name).trim()
  } catch {
    return ''
  }
}

/**
 * Approximate relative luminance of pure hue in HSL space at 100% saturation and 50% lightness.
 * Used to adapt text lightness so perceived contrast consistently passes WCAG AA (>= 4.5:1).
 */
function hueLuminance(h: number): number {
  const k = (n: number) => (n + h / 30) % 12
  const f = (n: number) => 0.5 - 0.5 * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return 0.2126 * f(0) + 0.7152 * f(8) + 0.0722 * f(4)
}

/**
 * Computes an adaptive text lightness for a given hue (0..359).
 * Yellow/green hues (high luminance) receive lower lightness (~23%-28%)
 * while blue/purple hues receive higher lightness (~35%-38%),
 * ensuring WCAG AA contrast against light backgrounds.
 * Handles out-of-range, negative, and non-finite hues safely.
 */
export function labelTextLightness(hue: number): number {
  if (!Number.isFinite(hue)) return 30
  const normalizedHue = ((hue % 360) + 360) % 360
  const lum = hueLuminance(normalizedHue)
  return Math.round(39 - lum * 17)
}

const MAX_COLOR_CACHE = 1000
const slotByLabel = new Map<string, number>()
const styleCache = new Map<string, LabelColorStyle>()
const slotRevision = ref(0)
let nextColorIndex = 0
let slotChangeListener: ((slots: Record<string, number>) => void) | null = null

function notifySlotsChanged(): void {
  slotRevision.value++
  if (!slotChangeListener) return
  slotChangeListener(getLabelColorSlots())
}

/**
 * Register a callback invoked whenever a new label is assigned a color slot.
 */
export function setLabelSlotChangeListener(
  listener: ((slots: Record<string, number>) => void) | null,
): void {
  slotChangeListener = listener
}

/**
 * Export a plain object copy of current label slot assignments.
 */
export function getLabelColorSlots(): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [k, v] of slotByLabel.entries()) {
    out[k] = v
  }
  return out
}

/**
 * Reset and optionally seed the label slot registry and `nextColorIndex` counter.
 */
export function resetLabelColorSlots(
  savedSlots?: Record<string, number> | null,
  presetLabels?: readonly string[],
): Record<string, number> {
  slotByLabel.clear()
  styleCache.clear()
  nextColorIndex = 0

  if (savedSlots && typeof savedSlots === 'object') {
    for (const [rawKey, slot] of Object.entries(savedSlots)) {
      const key = normalizeTag(rawKey)
      if (key && typeof slot === 'number' && Number.isInteger(slot) && slot >= 0) {
        slotByLabel.set(key, slot)
        if (slot >= nextColorIndex) nextColorIndex = slot + 1
      }
    }
  }

  if (presetLabels) {
    for (const raw of presetLabels) {
      const key = normalizeTag(raw)
      if (key && !slotByLabel.has(key)) {
        slotByLabel.set(key, nextColorIndex++)
      }
    }
  }

  slotRevision.value++
  return getLabelColorSlots()
}

/**
 * Maps any label name to its assigned hue on the 16-color palette (cycling after 16).
 * Unseen labels automatically claim `nextColorIndex++`.
 */
export function labelHue(name: string): number {
  void slotRevision.value
  const key = normalizeTag(name)
  if (!key) return LABEL_PALETTE_HUES[0]

  let slot = slotByLabel.get(key)
  if (slot === undefined) {
    if (slotByLabel.size >= MAX_COLOR_CACHE) {
      slotByLabel.clear()
      styleCache.clear()
    }
    slot = nextColorIndex++
    slotByLabel.set(key, slot)
    notifySlotsChanged()
  }
  return LABEL_PALETTE_HUES[slot % LABEL_PALETTE_HUES.length]
}

export interface LabelColorStyle {
  backgroundColor: string
  borderColor: string
  color: string
  [key: string]: string | undefined
}

/**
 * Returns a complete style object for a label chip:
 * - low-opacity dynamic background (12% hsla)
 * - subtle matching border (28% hsla)
 * - saturated text color with adaptive lightness meeting WCAG AA (>= 4.5:1)
 */
export function labelColorStyle(name: string): LabelColorStyle {
  void slotRevision.value
  const key = normalizeTag(name)
  const cached = styleCache.get(key)
  if (cached !== undefined) return cached
  if (styleCache.size >= MAX_COLOR_CACHE) styleCache.clear()

  const hue = labelHue(key)
  const textL = labelTextLightness(hue)
  const style: LabelColorStyle = Object.freeze({
    backgroundColor: `hsla(${hue}, 70%, 50%, 0.12)`,
    borderColor: `hsla(${hue}, 70%, 45%, 0.28)`,
    color: `hsl(${hue}, 70%, ${textL}%)`,
  })
  styleCache.set(key, style)
  return style
}

/**
 * Text color for a label name from the sequential 16-color palette with adaptive lightness.
 * Pure UI: native RPC labels carry no color.
 */
export function labelColor(name: string): string {
  return labelColorStyle(name).color
}
