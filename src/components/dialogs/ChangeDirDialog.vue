<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { useSessionStore } from '../../stores/session'
import { useTorrentsStore } from '../../stores/torrents'
import { useUiStore } from '../../stores/ui'
import { getErrorMessage } from '../../utils/error'
import DirAutocomplete from '../common/DirAutocomplete.vue'

/** torrent_set_location for the selected torrents (+ optional verify). */
const { t } = useI18n()
const session = useSessionStore()
const torrents = useTorrentsStore()
const ui = useUiStore()

const visible = ref(false)
const submitting = ref(false)
const dir = ref('')
const move = ref(true)
const verifyAfter = ref(false)
const ids = ref<number[]>([])

watch(move, (val) => {
  if (!val) verifyAfter.value = false
})

function open(): void {
  const rows = torrents.selectedTorrents
  if (rows.length === 0) return
  ids.value = rows.map((r) => r.id)
  dir.value = rows.length === 1 ? rows[0].download_dir : session.downloadDir
  move.value = true
  verifyAfter.value = false
  visible.value = true
}

defineExpose({ open })

async function submit(): Promise<void> {
  if (ids.value.length === 0 || dir.value.trim() === '' || submitting.value) return
  submitting.value = true
  const targetDir = dir.value.trim()
  try {
    await torrents.changeLocation(ids.value, targetDir, move.value, move.value && verifyAfter.value)
    ui.unhideDownloadDir(targetDir)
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
  <el-dialog v-model="visible" :title="t('dialog.changeDir.title')" width="520px">
    <el-form label-width="110px" label-position="left" @submit.prevent="submit">
      <el-form-item :label="t('dialog.changeDir.dir')">
        <DirAutocomplete v-model="dir" autofocus />
      </el-form-item>
      <el-form-item label=" ">
        <el-checkbox v-model="move">{{ t('dialog.changeDir.move') }}</el-checkbox>
      </el-form-item>
      <el-form-item label=" ">
        <el-checkbox v-model="verifyAfter" :disabled="!move">
          {{ t('dialog.changeDir.verify') }}
        </el-checkbox>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">{{ t('dialog.common.cancel') }}</el-button>
      <el-button type="primary" :loading="submitting" :disabled="dir.trim() === ''" @click="submit">
        {{ t('dialog.common.ok') }}
      </el-button>
    </template>
  </el-dialog>
</template>
