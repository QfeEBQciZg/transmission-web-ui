<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import type { Torrent } from '../../api/types'
import { torrentGet } from '../../api/rpc'
import { useTorrentsStore } from '../../stores/torrents'
import { getErrorMessage } from '../../utils/error'

/** Batch up/down speed limits (KB/s; unchecked = unlimited). */
const { t } = useI18n()
const torrents = useTorrentsStore()

const SPEED_LIMIT_FIELDS = [
  'id',
  'download_limited',
  'download_limit',
  'upload_limited',
  'upload_limit',
] as const

type LimitSnapshot = Pick<
  Torrent,
  'download_limited' | 'download_limit' | 'upload_limited' | 'upload_limit'
>

const visible = ref(false)
const submitting = ref(false)
const downEnabled = ref(false)
const downLimit = ref(1024)
const upEnabled = ref(false)
const upLimit = ref(512)
const ids = ref<number[]>([])
let openSeq = 0

function applyRowsState(overrides?: ReadonlyMap<number, LimitSnapshot>): void {
  const rows = torrents.selectedTorrents.map((r) => {
    const o = overrides?.get(r.id)
    return o ? { ...r, ...o } : r
  })
  if (rows.length === 0) return
  downEnabled.value = rows.every((r) => r.download_limited === true)
  downLimit.value = rows.find((r) => (r.download_limit ?? 0) > 0)?.download_limit ?? 1024
  upEnabled.value = rows.every((r) => r.upload_limited === true)
  upLimit.value = rows.find((r) => (r.upload_limit ?? 0) > 0)?.upload_limit ?? 512
}

function open(): void {
  const rows = torrents.selectedTorrents
  if (rows.length === 0) return
  const token = ++openSeq
  ids.value = rows.map((r) => r.id)
  applyRowsState()
  visible.value = true

  // Backfill limit fields for any selected torrents that have not loaded detail fields yet.
  const missingIds = rows.filter((r) => r.download_limited === undefined).map((r) => r.id)
  if (missingIds.length > 0) {
    void torrentGet(SPEED_LIMIT_FIELDS, missingIds)
      .then((resp) => {
        if (!visible.value || token !== openSeq) return
        const map = new Map<number, LimitSnapshot>()
        for (const item of resp.torrents) {
          map.set(item.id, item)
        }
        applyRowsState(map)
      })
      .catch(() => {})
  }
}

defineExpose({ open })

async function submit(): Promise<void> {
  if (ids.value.length === 0 || submitting.value) return
  submitting.value = true
  try {
    await torrents.setSpeedLimits(ids.value, {
      download_limited: downEnabled.value,
      ...(downEnabled.value ? { download_limit: downLimit.value } : {}),
      upload_limited: upEnabled.value,
      ...(upEnabled.value ? { upload_limit: upLimit.value } : {}),
    })
    torrents.clearSelection()
    visible.value = false
  } catch (e) {
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" :title="t('dialog.speedLimit.title')" width="440px">
    <el-form label-width="110px" label-position="left" @submit.prevent="submit">
      <el-form-item :label="t('dialog.speedLimit.down')">
        <el-checkbox v-model="downEnabled" class="enable" />
        <el-input-number
          v-model="downLimit"
          :min="1"
          :step="128"
          :disabled="!downEnabled"
          controls-position="right"
        />
        <span class="unit">KB/s</span>
      </el-form-item>
      <el-form-item :label="t('dialog.speedLimit.up')">
        <el-checkbox v-model="upEnabled" class="enable" />
        <el-input-number
          v-model="upLimit"
          :min="1"
          :step="128"
          :disabled="!upEnabled"
          controls-position="right"
        />
        <span class="unit">KB/s</span>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">{{ t('dialog.common.cancel') }}</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">
        {{ t('dialog.common.ok') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.enable {
  margin-right: 8px;
}

.unit {
  margin-left: 8px;
  color: var(--twui-text-secondary);
  font-size: 12px;
}
</style>
