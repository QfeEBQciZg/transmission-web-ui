import { ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import type { TorrentAddedResponse } from '../api/types'
import { useSessionStore } from '../stores/session'
import { useTorrentsStore } from '../stores/torrents'
import { useUiStore } from '../stores/ui'
import { getErrorMessage } from '../utils/error'

export interface AddTorrentItemOptions {
  download_dir?: string
  paused: boolean
  labels?: string[]
}

export interface UseAddTorrentsReturn {
  submitting: Ref<boolean>
  dir: Ref<string>
  setDefault: Ref<boolean>
  autoStart: Ref<boolean>
  labels: Ref<string[]>
  resetOptions: () => void
  submitBatch: <T>(
    items: readonly T[],
    addOne: (item: T, opts: AddTorrentItemOptions) => Promise<TorrentAddedResponse>,
  ) => Promise<boolean>
}

/**
 * Shared form state and batch submission pipeline for AddTorrentDialog (URLs)
 * and AddFilesDialog (.torrent metainfo files).
 */
export function useAddTorrents(): UseAddTorrentsReturn {
  const { t } = useI18n()
  const session = useSessionStore()
  const torrents = useTorrentsStore()
  const ui = useUiStore()

  const submitting = ref(false)
  const dir = ref('')
  const setDefault = ref(false)
  const autoStart = ref(true)
  const labels = ref<string[]>([])

  function resetOptions(): void {
    dir.value = session.downloadDir
    setDefault.value = false
    autoStart.value = session.session?.start_added_torrents ?? true
    labels.value = []
  }

  async function submitBatch<T>(
    items: readonly T[],
    addOne: (item: T, opts: AddTorrentItemOptions) => Promise<TorrentAddedResponse>,
  ): Promise<boolean> {
    if (items.length === 0 || submitting.value) return false
    submitting.value = true
    try {
      const trimmedDir = dir.value.trim()
      const opts: AddTorrentItemOptions = {
        ...(trimmedDir ? { download_dir: trimmedDir } : {}),
        paused: !autoStart.value,
        ...(labels.value.length > 0 ? { labels: [...labels.value] } : {}),
      }

      let added = 0
      let duplicated = 0
      let failed = 0

      for (const item of items) {
        try {
          const resp = await addOne(item, opts)
          if (resp.torrent_added) {
            added++
            if (items.length === 1) {
              ElMessage.success(t('message.added', { name: resp.torrent_added.name }))
            }
          } else if (resp.torrent_duplicate) {
            duplicated++
            if (items.length === 1) {
              ElMessage.warning(t('message.duplicate', { name: resp.torrent_duplicate.name }))
            }
          }
        } catch (e) {
          failed++
          console.error('[rpc] add failed:', item, e)
          if (items.length === 1) {
            ElMessage.error(t('message.addFailed', { msg: getErrorMessage(e) }))
          }
        }
      }

      if (items.length > 1) {
        const summary = t('message.addBatchResult', { added, duplicated, failed })
        if (failed > 0) ElMessage.error(summary)
        else if (added > 0) ElMessage.success(summary)
        else ElMessage.warning(summary)
      }

      if ((added > 0 || duplicated > 0) && trimmedDir) {
        ui.unhideDownloadDir(trimmedDir)
      }

      if (setDefault.value && trimmedDir && trimmedDir !== session.downloadDir) {
        try {
          await session.saveSession({ download_dir: trimmedDir })
        } catch (e) {
          ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
        }
      }

      if (failed < items.length) {
        await torrents.requestRefresh(true)
        return true
      }
      return false
    } catch (e) {
      ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
      return false
    } finally {
      submitting.value = false
    }
  }

  return {
    submitting,
    dir,
    setDefault,
    autoStart,
    labels,
    resetOptions,
    submitBatch,
  }
}
