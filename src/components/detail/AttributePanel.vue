<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Torrent } from '../../api/types'
import {
  DETAIL_FILES_LIVE_FIELDS,
  DETAIL_FILES_STATIC_FIELDS,
  DETAIL_GENERAL_LIVE_FIELDS,
  DETAIL_GENERAL_STATIC_FIELDS,
  DETAIL_OPTIONS_FIELDS,
  DETAIL_PEERS_FIELDS,
  DETAIL_TRACKERS_FIELDS,
} from '../../api/rpc'
import { useTorrentsStore } from '../../stores/torrents'
import TabGeneral from './TabGeneral.vue'
import TabTrackers from './TabTrackers.vue'
import TabFiles from './TabFiles.vue'
import TabPeers from './TabPeers.vue'
import TabOptions from './TabOptions.vue'

type DetailTab = 'general' | 'trackers' | 'files' | 'peers' | 'options'

/** Detail panel below the table: 5 tabs for the selected torrent. */
const { t } = useI18n()
const torrents = useTorrentsStore()

const activeTab = ref<DetailTab>('general')

/** The selected torrent row (detail fields are merged in as they arrive). */
const row = computed(() => torrents.selectedTorrent)

function fieldsForTab(tab: DetailTab, current: Torrent, isPollTick: boolean): readonly string[] {
  switch (tab) {
    case 'general': {
      const hasStatic =
        current.piece_count !== undefined && (current.piece_count > 0 || current.total_size === 0)
      return hasStatic
        ? DETAIL_GENERAL_LIVE_FIELDS
        : [...DETAIL_GENERAL_STATIC_FIELDS, ...DETAIL_GENERAL_LIVE_FIELDS]
    }
    case 'trackers':
      return DETAIL_TRACKERS_FIELDS
    case 'files': {
      const hasStatic =
        Array.isArray(current.files) && (current.files.length > 0 || current.total_size === 0)
      return hasStatic
        ? DETAIL_FILES_LIVE_FIELDS
        : [...DETAIL_FILES_STATIC_FIELDS, ...DETAIL_FILES_LIVE_FIELDS]
    }
    case 'peers':
      return DETAIL_PEERS_FIELDS
    case 'options':
      if (isPollTick && current.download_limited !== undefined) return []
      return DETAIL_OPTIONS_FIELDS
  }
}

/** Fetch only the fields required by the active tab (skipping cached static metadata). */
async function fetchDetail(isPollTick = false): Promise<void> {
  const current = torrents.selectedTorrent
  if (!current) return
  const fields = fieldsForTab(activeTab.value, current, isPollTick)
  if (fields.length === 0) return
  try {
    await torrents.refreshOne(current.id, fields)
  } catch {
    // A failure here is retried on the next poll cycle.
  }
}

watch([() => torrents.selectedId, activeTab], () => void fetchDetail(false), { immediate: true })
watch(
  () => torrents.lastRefreshAt,
  () => void fetchDetail(true),
)
</script>

<template>
  <div v-if="row" class="attr-panel">
    <el-tabs v-model="activeTab" class="tabs">
      <el-tab-pane :label="t('detail.general')" name="general" lazy>
        <TabGeneral :torrent="row" />
      </el-tab-pane>
      <el-tab-pane :label="t('detail.trackers')" name="trackers" lazy>
        <TabTrackers :torrent="row" />
      </el-tab-pane>
      <el-tab-pane :label="t('detail.files')" name="files" lazy>
        <TabFiles :torrent="row" />
      </el-tab-pane>
      <el-tab-pane :label="t('detail.peers')" name="peers" lazy>
        <TabPeers :torrent="row" />
      </el-tab-pane>
      <el-tab-pane :label="t('detail.options')" name="options" lazy>
        <TabOptions :torrent="row" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
.attr-panel {
  flex: none;
  height: 280px;
  border-top: 1px solid var(--twui-border);
  background: var(--twui-bg);
  overflow: hidden;
}

.tabs {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 0 8px;
}

.tabs :deep(.el-tabs__content) {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.tabs :deep(.el-tab-pane) {
  height: 100%;
}
</style>
