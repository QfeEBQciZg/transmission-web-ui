<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close } from '@element-plus/icons-vue'
import { useSessionStore } from '../../stores/session'
import { useTorrentsStore } from '../../stores/torrents'
import { useUiStore } from '../../stores/ui'

/**
 * Shared download-directory autocomplete combining session default dir,
 * active torrent dirs, and user folder dictionary (excluding hidden dirs,
 * while keeping the session default dir unremovable).
 */
withDefaults(
  defineProps<{
    placeholder?: string
    autofocus?: boolean
  }>(),
  {
    placeholder: undefined,
    autofocus: false,
  },
)

const dir = defineModel<string>({ required: true })

const { t } = useI18n()
const session = useSessionStore()
const torrents = useTorrentsStore()
const ui = useUiStore()

const autocompleteRef = ref<{ getData?: (q: string) => Promise<void> } | null>(null)

interface DirSuggestion {
  value: string
}

/** Known download dirs: session default first, active torrent dirs, then user dictionary. */
const dirOptions = computed(() => {
  const set = new Set<string>()
  if (session.downloadDir) set.add(session.downloadDir)
  for (const d of torrents.downloadDirs) {
    if (d) set.add(d)
  }
  for (const d of ui.folderDictionary) {
    if (d) set.add(d)
  }
  for (const h of ui.hiddenDownloadDirs) {
    if (h !== session.downloadDir) set.delete(h)
  }
  return [...set]
})

function queryDirSearch(queryString: string, cb: (results: DirSuggestion[]) => void): void {
  const all: DirSuggestion[] = dirOptions.value.map((d) => ({ value: d }))
  if (!queryString || !queryString.trim()) {
    cb(all)
    return
  }
  const q = queryString.trim().toLowerCase()
  const filtered = all.filter((item) => item.value.toLowerCase().includes(q))
  cb(filtered)
}

function handleRemoveDir(path: string): void {
  if (path === session.downloadDir) return
  ui.removeKnownDir(path)
  void autocompleteRef.value?.getData?.(dir.value)
}
</script>

<template>
  <el-autocomplete
    ref="autocompleteRef"
    v-model="dir"
    :fetch-suggestions="queryDirSearch"
    :trigger-on-focus="true"
    :placeholder="placeholder"
    :autofocus="autofocus"
    clearable
    class="dir-autocomplete"
  >
    <template #default="{ item }">
      <div class="dir-item">
        <span class="dir-text" :title="item.value">{{ item.value }}</span>
        <el-icon
          v-if="item.value !== session.downloadDir"
          class="dir-delete-btn"
          :title="t('dialog.common.removeDir')"
          @click.stop.prevent="handleRemoveDir(item.value)"
        >
          <Close />
        </el-icon>
      </div>
    </template>
  </el-autocomplete>
</template>

<style scoped>
.dir-autocomplete {
  width: 100%;
}

.dir-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 8px;
}

.dir-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dir-delete-btn {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--el-text-color-secondary);
  border-radius: 4px;
  padding: 2px;
  transition:
    color 0.15s,
    background-color 0.15s;
}

.dir-delete-btn:hover {
  color: var(--el-color-danger);
  background-color: var(--el-fill-color-light);
}
</style>
