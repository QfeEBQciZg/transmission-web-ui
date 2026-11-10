import { computed, type ComputedRef } from 'vue'
import { useTorrentsStore } from '../stores/torrents'
import { useUiStore } from '../stores/ui'

/**
 * Merged, deduplicated, and locale-sorted label options combining active
 * torrent labels and user-configured preset labels.
 */
export function useLabelOptions(): ComputedRef<string[]> {
  const torrents = useTorrentsStore()
  const ui = useUiStore()

  return computed(() => {
    const set = new Set<string>()
    for (const item of torrents.labelCounts) {
      if (item.name) set.add(item.name)
    }
    for (const label of ui.presetLabels) {
      if (label) set.add(label)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  })
}
