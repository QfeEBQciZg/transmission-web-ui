<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { torrentAddByUrl } from '../../api/rpc'
import { useAddTorrents } from '../../composables/useAddTorrents'
import AddOptions from './AddOptions.vue'

/** Add torrents by magnet link / URL / 40-char info hash. */
const { t } = useI18n()
const { submitting, dir, setDefault, autoStart, labels, resetOptions, submitBatch } =
  useAddTorrents()

const visible = ref(false)
const urls = ref('')

function open(): void {
  urls.value = ''
  resetOptions()
  visible.value = true
}

defineExpose({ open })

/** A bare 40-hex info hash is submitted as a magnet link. */
function normalizeUrl(line: string): string {
  return /^[0-9a-fA-F]{40}$/.test(line) ? `magnet:?xt=urn:btih:${line}` : line
}

async function submit(): Promise<void> {
  const lines = urls.value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  const ok = await submitBatch(lines, (line, opts) => torrentAddByUrl(normalizeUrl(line), opts))
  if (ok) visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" :title="t('dialog.addUrl.title')" width="560px">
    <el-form label-width="110px" label-position="left" @submit.prevent>
      <el-form-item :label="t('dialog.addUrl.urls')">
        <el-input
          v-model="urls"
          type="textarea"
          :rows="5"
          :placeholder="t('dialog.addUrl.placeholder')"
          autofocus
        />
      </el-form-item>
    </el-form>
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
        :disabled="urls.trim() === ''"
        @click="submit"
      >
        {{ t('dialog.common.add') }}
      </el-button>
    </template>
  </el-dialog>
</template>
