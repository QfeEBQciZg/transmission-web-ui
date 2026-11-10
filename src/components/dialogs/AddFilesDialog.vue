<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { UploadRawFile, UploadUserFile } from 'element-plus'
import { torrentAddByMetainfo } from '../../api/rpc'
import { useAddTorrents } from '../../composables/useAddTorrents'
import AddOptions from './AddOptions.vue'

/** Add torrents by uploading .torrent files (metainfo sent as base64). */
const { t } = useI18n()
const { submitting, dir, setDefault, autoStart, labels, resetOptions, submitBatch } =
  useAddTorrents()

const visible = ref(false)
const fileList = ref<UploadUserFile[]>([])

function open(): void {
  fileList.value = []
  resetOptions()
  visible.value = true
}

/** Used by the app-wide drag & drop: pre-load the dropped files. */
let syntheticUid = Date.now()
function openWithFiles(files: File[]): void {
  open()
  fileList.value = files.map((f) => {
    const raw = f as UploadRawFile
    raw.uid = ++syntheticUid
    return { name: f.name, uid: raw.uid, status: 'ready', size: f.size, raw } as UploadUserFile
  })
}

defineExpose({ open, openWithFiles })

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const bytes = new Uint8Array(reader.result as ArrayBuffer)
      let bin = ''
      const chunk = 0x8000
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
      }
      resolve(btoa(bin))
    }
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'))
    reader.readAsArrayBuffer(file)
  })
}

async function submit(): Promise<void> {
  const raws = fileList.value.map((f) => f.raw).filter((f): f is UploadRawFile => f !== undefined)
  const ok = await submitBatch(raws, async (file, opts) => {
    const metainfo = await fileToBase64(file)
    return torrentAddByMetainfo(metainfo, opts)
  })
  if (ok) visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" :title="t('dialog.addFiles.title')" width="560px">
    <el-upload
      v-model:file-list="fileList"
      drag
      multiple
      accept=".torrent"
      :auto-upload="false"
      class="upload"
    >
      <div class="drop-text">{{ t('dialog.addFiles.dropText') }}</div>
      <div class="drop-hint">{{ t('dialog.addFiles.hint') }}</div>
    </el-upload>
    <AddOptions
      v-model:dir="dir"
      v-model:set-default="setDefault"
      v-model:auto-start="autoStart"
      v-model:labels="labels"
    />
    <template #footer>
      <el-button @click="visible = false">{{ t('dialog.common.cancel') }}</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="fileList.length === 0"
        @click="submit"
      >
        {{ t('dialog.common.add') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.upload {
  margin-bottom: 16px;
}

.drop-text {
  padding: 24px 0 4px;
  font-size: 14px;
}

.drop-hint {
  padding-bottom: 20px;
  font-size: 12px;
  color: var(--twui-text-secondary);
}
</style>
