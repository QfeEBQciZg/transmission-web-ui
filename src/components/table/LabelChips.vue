<script setup lang="ts">
import { computed } from 'vue'
import { labelColorStyle } from '../../utils/format'

/** Native labels rendered as modern colored chips (low-opacity dynamic bg + saturated text & border). */
const props = defineProps<{ labels?: string[] }>()

const validLabels = computed(() => {
  if (!Array.isArray(props.labels)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of props.labels) {
    if (typeof raw !== 'string') continue
    const trimmed = raw.trim()
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed)
      result.push(trimmed)
    }
  }
  return result
})
</script>

<template>
  <span v-if="validLabels.length > 0" class="label-chips">
    <span v-for="l in validLabels" :key="l" class="chip" :title="l" :style="labelColorStyle(l)">
      {{ l }}
    </span>
  </span>
</template>

<style scoped>
.label-chips {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  vertical-align: middle;
}

.chip {
  display: inline-block;
  box-sizing: border-box;
  max-width: 100%;
  padding: 0 6px;
  border-width: 1px;
  border-style: solid;
  border-radius: 3px;
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
