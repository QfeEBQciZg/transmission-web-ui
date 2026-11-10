<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { statusKey } from '../../utils/format'
import { getTorrentVisualState } from '../../utils/torrentVisual'
import type { TorrentRow } from '../../stores/torrents'
import {
  IconCheck,
  IconDownloadDouble,
  IconError,
  IconPause,
  IconSeedDouble,
  IconWarning,
} from '../common/StatusSvgIcons'

const props = defineProps<{ row: TorrentRow }>()
const { t } = useI18n()

const visualState = computed(() => getTorrentVisualState(props.row))

const icon = computed(() => {
  switch (visualState.value) {
    case 'error':
      return IconError
    case 'warning':
      return IconWarning
    case 'seeding':
      return IconSeedDouble
    case 'checking':
      return IconCheck
    case 'stopped':
      return IconPause
    case 'downloading':
    default:
      return IconDownloadDouble
  }
})

const tip = computed(() => {
  const base = t(`status.${statusKey(props.row.status)}`)
  return props.row.isError && props.row.error_string ? `${base}: ${props.row.error_string}` : base
})
</script>

<template>
  <el-tooltip :content="tip" placement="top" :show-after="400">
    <el-icon class="status-icon" :class="`st-${visualState}`"><component :is="icon" /></el-icon>
  </el-tooltip>
</template>

<style scoped>
.status-icon {
  font-size: 14px;
}

.st-downloading {
  color: var(--twui-status-downloading);
}

.st-seeding {
  color: var(--twui-status-seeding);
}

.st-checking {
  color: var(--twui-status-checking);
}

.st-warning {
  color: var(--twui-status-warning);
}

.st-error {
  color: var(--twui-status-error);
}

.st-stopped {
  color: var(--twui-status-stopped);
}
</style>
