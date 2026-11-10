<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { useTorrentsStore } from '../../stores/torrents'
import { getErrorMessage } from '../../utils/error'

/** Confirm removal of the selected torrents (optionally deleting local data). */
const { t } = useI18n()
const torrents = useTorrentsStore()

const visible = ref(false)
const submitting = ref(false)
const deleteData = ref(false)
interface TargetItem {
  id: number
  name: string
}
const targets = ref<TargetItem[]>([])

function open(): void {
  const rows = torrents.selectedTorrents
  if (rows.length === 0) return
  targets.value = rows.map((r) => ({ id: r.id, name: r.name }))
  deleteData.value = false
  visible.value = true
}

defineExpose({ open })

async function submit(): Promise<void> {
  if (targets.value.length === 0 || submitting.value) return
  submitting.value = true
  try {
    await torrents.remove(
      targets.value.map((t) => t.id),
      deleteData.value,
    )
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
  <el-dialog v-model="visible" :title="t('dialog.remove.title')" width="480px">
    <p class="confirm-text">{{ t('dialog.remove.confirm', { count: targets.length }) }}</p>
    <div class="name-list">
      <div v-for="item in targets" :key="item.id" class="name">{{ item.name }}</div>
    </div>
    <el-checkbox v-model="deleteData">{{ t('dialog.remove.deleteData') }}</el-checkbox>
    <template #footer>
      <el-button @click="visible = false">{{ t('dialog.common.cancel') }}</el-button>
      <el-button type="danger" :loading="submitting" @click="submit">
        {{ t('dialog.common.ok') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.confirm-text {
  margin: 0 0 8px;
}

.name-list {
  max-height: 140px;
  overflow-y: auto;
  margin-bottom: 12px;
  padding: 6px 8px;
  background: #f5f7fa;
  border-radius: 4px;
  font-size: 12px;
  color: var(--twui-text-secondary);
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
