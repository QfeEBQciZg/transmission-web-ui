<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage, type TableInstance } from 'element-plus'
import { AnnounceState, type Torrent, type TrackerStat } from '../../api/types'
import { DETAIL_TRACKERS_FIELDS, torrentGet, torrentSet } from '../../api/rpc'
import { useTorrentsStore } from '../../stores/torrents'
import { getErrorMessage } from '../../utils/error'
import { formatTimestamp } from '../../utils/format'
import { addTrackers, removeTrackers, replaceTracker } from '../../utils/trackerList'
import AddTrackerDialog from '../dialogs/AddTrackerDialog.vue'

/** Trackers tab: tracker_stats table + add/edit/delete via tracker_list rewrite. */
const props = defineProps<{ torrent: Torrent }>()
const { t } = useI18n()
const torrents = useTorrentsStore()

const dialog = ref<InstanceType<typeof AddTrackerDialog>>()
const tableRef = ref<TableInstance>()
const selected = ref<TrackerStat[]>([])
const mutating = ref(false)
const dialogTargetId = ref<number | null>(null)

const stats = computed(() => props.torrent.tracker_stats ?? [])

watch(
  () => props.torrent.id,
  () => {
    tableRef.value?.clearSelection()
    selected.value = []
  },
)

function stateText(state: number): string {
  switch (state) {
    case AnnounceState.inactive:
      return t('trackerState.inactive')
    case AnnounceState.waiting:
      return t('trackerState.waiting')
    case AnnounceState.queued:
      return t('trackerState.queued')
    case AnnounceState.active:
      return t('trackerState.active')
    default:
      return String(state)
  }
}

/**
 * Load `tracker_list` on demand when missing (or when the user switched torrents
 * while the dialog was open), rewrite it, and submit via `torrent_set`.
 * Never defaults `undefined` to `''`, preventing accidental tracker wipes.
 */
async function mutateTrackerList(
  id: number,
  rewrite: (current: string) => string,
): Promise<boolean> {
  if (mutating.value) return false
  mutating.value = true
  try {
    let current = props.torrent.id === id ? props.torrent.tracker_list : undefined
    if (current === undefined) {
      const resp = await torrentGet(['id', 'tracker_list'], [id])
      current = resp.torrents[0]?.tracker_list
    }
    if (current === undefined) {
      throw new Error('Failed to load tracker list')
    }
    const next = rewrite(current)
    await torrentSet([id], { tracker_list: next })
    await torrents.refreshOne(id, DETAIL_TRACKERS_FIELDS)
    return true
  } catch (e) {
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
    return false
  } finally {
    mutating.value = false
  }
}

function openAdd(): void {
  dialogTargetId.value = props.torrent.id
  dialog.value?.open({ mode: 'add' })
}

function openEdit(): void {
  if (selected.value.length !== 1) return
  dialogTargetId.value = props.torrent.id
  dialog.value?.open({ mode: 'edit', oldUrl: selected.value[0].announce })
}

async function onDelete(): Promise<void> {
  const id = props.torrent.id
  const urls = selected.value.map((s) => s.announce)
  if (urls.length === 0 || mutating.value) return
  const ok = await mutateTrackerList(id, (current) => removeTrackers(current, urls))
  if (ok && props.torrent.id === id) {
    tableRef.value?.clearSelection()
    selected.value = []
  }
}

function onDialogConfirm(payload: { mode: 'add' | 'edit'; oldUrl?: string; urls: string[] }): void {
  const id = dialogTargetId.value ?? props.torrent.id
  void mutateTrackerList(id, (current) =>
    payload.mode === 'add'
      ? addTrackers(current, payload.urls)
      : replaceTracker(current, payload.oldUrl ?? '', payload.urls[0] ?? ''),
  )
}
</script>

<template>
  <div class="tab-trackers">
    <div class="bar">
      <el-button size="small" :disabled="mutating" @click="openAdd">
        {{ t('trackers.add') }}
      </el-button>
      <el-button size="small" :disabled="mutating || selected.length !== 1" @click="openEdit">
        {{ t('trackers.edit') }}
      </el-button>
      <el-button size="small" :disabled="mutating || selected.length === 0" @click="onDelete">
        {{ t('trackers.delete') }}
      </el-button>
    </div>

    <div class="table-wrap">
      <el-table
        ref="tableRef"
        :data="stats"
        row-key="id"
        size="small"
        border
        height="100%"
        @selection-change="(rows: TrackerStat[]) => (selected = rows)"
      >
        <el-table-column type="selection" width="34" reserve-selection />
        <el-table-column
          prop="announce"
          :label="t('trackers.announce')"
          min-width="220"
          show-overflow-tooltip
        />
        <el-table-column prop="tier" :label="t('trackers.tier')" width="56" align="right" />
        <el-table-column :label="t('trackers.state')" width="90">
          <template #default="{ row }">{{ stateText(row.announce_state) }}</template>
        </el-table-column>
        <el-table-column :label="t('trackers.result')" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="{ failed: row.has_announced && !row.last_announce_succeeded }">
              {{ row.has_announced ? row.last_announce_result : '-' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column
          prop="seeder_count"
          :label="t('trackers.seeds')"
          width="72"
          align="right"
        />
        <el-table-column
          prop="leecher_count"
          :label="t('trackers.leeches')"
          width="72"
          align="right"
        />
        <el-table-column :label="t('trackers.lastAnnounce')" width="140">
          <template #default="{ row }">{{ formatTimestamp(row.last_announce_time) }}</template>
        </el-table-column>
        <el-table-column :label="t('trackers.nextAnnounce')" width="140">
          <template #default="{ row }">{{ formatTimestamp(row.next_announce_time) }}</template>
        </el-table-column>
      </el-table>
    </div>

    <AddTrackerDialog ref="dialog" @confirm="onDialogConfirm" />
  </div>
</template>

<style scoped>
.tab-trackers {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px 4px;
}

.bar {
  flex: none;
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.bar .el-button + .el-button {
  margin-left: 0;
}

.table-wrap {
  flex: 1;
  min-height: 0;
}

.failed {
  color: var(--twui-status-error);
}
</style>
