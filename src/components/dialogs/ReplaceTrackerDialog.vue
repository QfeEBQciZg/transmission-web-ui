<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { torrentGet, torrentSet } from '../../api/rpc'
import { useTorrentsStore } from '../../stores/torrents'
import { getErrorMessage } from '../../utils/error'
import { replaceTracker } from '../../utils/trackerList'

/** Batch-replace a tracker URL across ALL torrents (tracker_list rewrite). */
const { t } = useI18n()
const torrents = useTorrentsStore()

const visible = ref(false)
const running = ref(false)
const oldUrl = ref('')
const newUrl = ref('')
const progress = ref('')

/** Every announce URL in use, deduplicated. */
const oldOptions = computed(() => {
  const set = new Set<string>()
  for (const row of Object.values(torrents.all)) {
    for (const ts of row.tracker_stats ?? []) {
      if (ts.announce) set.add(ts.announce)
    }
  }
  return [...set].sort()
})

/** Torrents whose tracker_stats contain the old URL. */
const affected = computed(() => {
  if (!oldUrl.value) return []
  return Object.values(torrents.all).filter((row) =>
    (row.tracker_stats ?? []).some((ts) => ts.announce === oldUrl.value),
  )
})

const canSubmit = computed(() => {
  const replacement = newUrl.value.trim()
  return affected.value.length > 0 && replacement !== '' && replacement !== oldUrl.value.trim()
})

function open(): void {
  if (running.value) {
    visible.value = true
    return
  }
  oldUrl.value = ''
  newUrl.value = ''
  progress.value = ''
  visible.value = true
}

defineExpose({ open })

function onBeforeClose(done: () => void): void {
  if (running.value) return
  done()
}

async function submit(): Promise<void> {
  const targets = affected.value
  const targetOldUrl = oldUrl.value.trim()
  const replacement = newUrl.value.trim()
  if (targets.length === 0 || replacement === '' || replacement === targetOldUrl || running.value) {
    return
  }
  running.value = true
  progress.value = ''
  try {
    const targetIds = targets.map((r) => r.id)
    const resp = await torrentGet(['id', 'tracker_list'], targetIds)
    const listById = new Map<number, string>()
    for (const item of resp.torrents) {
      listById.set(item.id, item.tracker_list ?? '')
    }

    let done = 0
    let ok = 0
    let fail = 0
    let firstErrMsg = ''

    for (const row of targets) {
      progress.value = `${++done}/${targets.length}`
      const currentList = listById.get(row.id)
      if (currentList === undefined) continue
      const rewritten = replaceTracker(currentList, oldUrl.value, replacement)
      try {
        await torrentSet([row.id], { tracker_list: rewritten })
        ok++
      } catch (e) {
        fail++
        if (!firstErrMsg) firstErrMsg = getErrorMessage(e)
      }
    }

    if (ok > 0) {
      await torrents.requestRefresh(true)
    }

    if (fail === 0) {
      ElMessage.success(t('dialog.replaceTracker.done', { count: ok }))
      torrents.clearSelection()
      visible.value = false
    } else if (ok > 0) {
      ElMessage.warning(t('dialog.replaceTracker.partialFailed', { ok, fail, msg: firstErrMsg }))
      visible.value = false
    } else {
      ElMessage.error(t('message.actionFailed', { msg: firstErrMsg }))
    }
  } catch (e) {
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
  } finally {
    running.value = false
  }
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="t('dialog.replaceTracker.title')"
    width="520px"
    :close-on-click-modal="!running"
    :close-on-press-escape="!running"
    :show-close="!running"
    :before-close="onBeforeClose"
  >
    <p class="tip">{{ t('dialog.replaceTracker.tip') }}</p>
    <el-form label-width="100px" label-position="left" @submit.prevent="submit">
      <el-form-item :label="t('dialog.replaceTracker.old')">
        <el-select v-model="oldUrl" :disabled="running" filterable allow-create class="full">
          <el-option v-for="u in oldOptions" :key="u" :value="u" :label="u" />
        </el-select>
      </el-form-item>
      <el-form-item :label="t('dialog.replaceTracker.new')">
        <el-input v-model="newUrl" :disabled="running" />
      </el-form-item>
      <el-form-item label=" ">
        <span v-if="oldUrl" :class="affected.length > 0 ? 'ok' : 'none'">
          {{
            affected.length > 0
              ? t('dialog.replaceTracker.affected', { count: affected.length })
              : t('dialog.replaceTracker.notFound')
          }}
        </span>
      </el-form-item>
    </el-form>
    <template #footer>
      <span class="progress">{{ progress }}</span>
      <el-button :disabled="running" @click="visible = false">{{
        t('dialog.common.cancel')
      }}</el-button>
      <el-button type="primary" :loading="running" :disabled="!canSubmit" @click="submit">
        {{ t('dialog.common.ok') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.tip {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--twui-text-secondary);
}

.full {
  width: 100%;
}

.ok {
  color: var(--twui-status-seeding);
}

.none {
  color: var(--twui-status-warning);
}

.progress {
  float: left;
  line-height: 32px;
  color: var(--twui-text-secondary);
}
</style>
