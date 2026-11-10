<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { useTorrentsStore } from '../../stores/torrents'
import { getErrorMessage } from '../../utils/error'

/** Rename the selected torrent's root path (single selection only). */
const { t } = useI18n()
const torrents = useTorrentsStore()

const visible = ref(false)
const submitting = ref(false)
const targetId = ref<number | null>(null)
const originalName = ref('')
const newName = ref('')

function hasIllegalPathChars(name: string): boolean {
  return name === '.' || name === '..' || /[/\\]/.test(name)
}

const trimmedName = computed(() => newName.value.trim())
const isIllegal = computed(() => trimmedName.value !== '' && hasIllegalPathChars(trimmedName.value))
const canSubmit = computed(
  () => trimmedName.value !== '' && !isIllegal.value && trimmedName.value !== originalName.value,
)

function open(): void {
  const row = torrents.selectedTorrents[0]
  if (!row) return
  targetId.value = row.id
  originalName.value = row.name
  newName.value = row.name
  visible.value = true
}

defineExpose({ open })

async function submit(): Promise<void> {
  const id = targetId.value
  const name = trimmedName.value
  if (id == null || submitting.value) return
  if (!name || hasIllegalPathChars(name)) {
    if (name) ElMessage.warning(t('dialog.rename.invalidName'))
    return
  }
  if (name === originalName.value) return
  submitting.value = true
  try {
    await torrents.rename(id, name)
    visible.value = false
  } catch (e) {
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" :title="t('dialog.rename.title')" width="480px">
    <el-form label-width="80px" label-position="left" @submit.prevent="submit">
      <el-form-item
        :label="t('dialog.rename.label')"
        :error="isIllegal ? t('dialog.rename.invalidName') : ''"
      >
        <el-input v-model="newName" autofocus />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">{{ t('dialog.common.cancel') }}</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="submit">
        {{ t('dialog.common.ok') }}
      </el-button>
    </template>
  </el-dialog>
</template>
