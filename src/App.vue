<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
  type Ref,
} from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import elementZhCn from 'element-plus/es/locale/lang/zh-cn'
import elementEn from 'element-plus/es/locale/lang/en'
import { getMagnetLink } from './api/rpc'
import type { AppCommand } from './types/command'
import { useSessionStore } from './stores/session'
import { useTorrentsStore } from './stores/torrents'
import { useUiStore } from './stores/ui'
import { copyTextToClipboard, getErrorMessage } from './utils/error'
import AppHeader from './components/layout/AppHeader.vue'
import AppToolbar from './components/layout/AppToolbar.vue'
import AppStatusBar from './components/layout/AppStatusBar.vue'
import SideNav from './components/layout/SideNav.vue'
import TorrentTable from './components/table/TorrentTable.vue'

const AttributePanel = defineAsyncComponent(() => import('./components/detail/AttributePanel.vue'))

const dialogLoaders = {
  addUrl: () => import('./components/dialogs/AddTorrentDialog.vue'),
  addFiles: () => import('./components/dialogs/AddFilesDialog.vue'),
  rename: () => import('./components/dialogs/RenameDialog.vue'),
  remove: () => import('./components/dialogs/RemoveConfirmDialog.vue'),
  changeDir: () => import('./components/dialogs/ChangeDirDialog.vue'),
  speedLimit: () => import('./components/dialogs/SpeedLimitDialog.vue'),
  setLabels: () => import('./components/dialogs/SetLabelsDialog.vue'),
  replaceTracker: () => import('./components/dialogs/ReplaceTrackerDialog.vue'),
  autoMatch: () => import('./components/dialogs/AutoMatchFolderDialog.vue'),
  systemConfig: () => import('./components/dialogs/SystemConfigDialog.vue'),
  statistics: () => import('./components/dialogs/StatisticsDialog.vue'),
  about: () => import('./components/dialogs/AboutDialog.vue'),
} as const

type DialogKey = keyof typeof dialogLoaders

const AddTorrentDialog = defineAsyncComponent(dialogLoaders.addUrl)
const AddFilesDialog = defineAsyncComponent(dialogLoaders.addFiles)
const RenameDialog = defineAsyncComponent(dialogLoaders.rename)
const RemoveConfirmDialog = defineAsyncComponent(dialogLoaders.remove)
const ChangeDirDialog = defineAsyncComponent(dialogLoaders.changeDir)
const SpeedLimitDialog = defineAsyncComponent(dialogLoaders.speedLimit)
const SetLabelsDialog = defineAsyncComponent(dialogLoaders.setLabels)
const ReplaceTrackerDialog = defineAsyncComponent(dialogLoaders.replaceTracker)
const AutoMatchFolderDialog = defineAsyncComponent(dialogLoaders.autoMatch)
const SystemConfigDialog = defineAsyncComponent(dialogLoaders.systemConfig)
const StatisticsDialog = defineAsyncComponent(dialogLoaders.statistics)
const AboutDialog = defineAsyncComponent(dialogLoaders.about)

const { t } = useI18n()
const session = useSessionStore()
const torrents = useTorrentsStore()
const ui = useUiStore()

/** Element Plus widgets (pagination, dialogs) follow the UI locale too. */
const elementLocale = computed(() => (ui.locale === 'zh-CN' ? elementZhCn : elementEn))

interface DialogExpose {
  open: () => void
}

interface AddFilesDialogExpose extends DialogExpose {
  openWithFiles: (files: File[]) => void
}

const dialogMounted = reactive<Record<DialogKey, boolean>>({
  addUrl: false,
  addFiles: false,
  rename: false,
  remove: false,
  changeDir: false,
  speedLimit: false,
  setLabels: false,
  replaceTracker: false,
  autoMatch: false,
  systemConfig: false,
  statistics: false,
  about: false,
})

const addUrlDialog = ref<DialogExpose | null>(null)
const addFilesDialog = ref<AddFilesDialogExpose | null>(null)
const renameDialog = ref<DialogExpose | null>(null)
const removeDialog = ref<DialogExpose | null>(null)
const changeDirDialog = ref<DialogExpose | null>(null)
const speedLimitDialog = ref<DialogExpose | null>(null)
const setLabelsDialog = ref<DialogExpose | null>(null)
const replaceTrackerDialog = ref<DialogExpose | null>(null)
const autoMatchDialog = ref<DialogExpose | null>(null)
const systemConfigDialog = ref<DialogExpose | null>(null)
const statisticsDialog = ref<DialogExpose | null>(null)
const aboutDialog = ref<DialogExpose | null>(null)

/**
 * Lazily load and mount an async dialog chunk on first use, waiting for its
 * exposed instance before invoking `open()`. Chunk fetch failures reset mount
 * state and show an error toast without poisoning subsequent retries.
 */
async function openDialog<T extends DialogExpose>(
  key: DialogKey,
  dialogRef: Ref<T | null>,
  invoke: (inst: T) => void = (inst) => inst.open(),
): Promise<void> {
  try {
    if (!dialogMounted[key]) {
      await dialogLoaders[key]()
      dialogMounted[key] = true
    }
    await nextTick()
    let inst = dialogRef.value
    if (!inst) {
      inst = await new Promise<T>((resolve, reject) => {
        let stop: () => void = () => {}
        const timer = setTimeout(() => {
          stop()
          reject(new Error('Dialog mount timed out'))
        }, 10_000)
        stop = watch(
          dialogRef,
          (val) => {
            if (val) {
              clearTimeout(timer)
              stop()
              resolve(val)
            }
          },
          { flush: 'post' },
        )
        if (dialogRef.value) {
          clearTimeout(timer)
          stop()
          resolve(dialogRef.value)
        }
      })
    }
    await nextTick()
    invoke(inst)
  } catch (err) {
    if (!dialogRef.value) {
      dialogMounted[key] = false
    }
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(err) }))
  }
}

/** Run an RPC action and surface failures as a toast. */
async function run(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn()
  } catch (e) {
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
  }
}

async function copyText(text: string): Promise<void> {
  if (await copyTextToClipboard(text)) {
    ElMessage.success(t('message.copied'))
  } else {
    ElMessage.error(t('message.copyFailed'))
  }
}

function copyPath(): void {
  const rows = torrents.selectedTorrents
  if (rows.length === 0) return
  const sep = rows[0].download_dir.includes('\\') ? '\\' : '/'
  void copyText(rows.map((r) => `${r.download_dir}${sep}${r.name}`).join('\n'))
}

async function copyMagnet(): Promise<void> {
  const row = torrents.selectedTorrents[0]
  if (!row) return
  try {
    const resp = await getMagnetLink(row.id)
    const link = resp.torrents[0]?.magnet_link
    if (link) await copyText(link)
  } catch (e) {
    ElMessage.error(t('message.actionFailed', { msg: getErrorMessage(e) }))
  }
}

function onCommand(cmd: AppCommand): void {
  switch (cmd) {
    case 'add-url':
      void openDialog('addUrl', addUrlDialog)
      break
    case 'add-files':
      void openDialog('addFiles', addFilesDialog)
      break
    case 'rename':
      void openDialog('rename', renameDialog)
      break
    case 'remove':
      void openDialog('remove', removeDialog)
      break
    case 'change-dir':
      void openDialog('changeDir', changeDirDialog)
      break
    case 'speed-limit':
      void openDialog('speedLimit', speedLimitDialog)
      break
    case 'set-labels':
      void openDialog('setLabels', setLabelsDialog)
      break
    case 'auto-match':
      void openDialog('autoMatch', autoMatchDialog)
      break
    case 'replace-tracker':
      void openDialog('replaceTracker', replaceTrackerDialog)
      break
    case 'system-config':
      void openDialog('systemConfig', systemConfigDialog)
      break
    case 'statistics':
      void openDialog('statistics', statisticsDialog)
      break
    case 'about':
      void openDialog('about', aboutDialog)
      break
    case 'toggle-alt-speed':
      void run(() => session.toggleAltSpeed())
      break
    case 'start':
      void run(() => torrents.start())
      break
    case 'stop':
      void run(() => torrents.stop())
      break
    case 'start-all':
      void run(() => torrents.startAll())
      break
    case 'stop-all':
      void run(() => torrents.stopAll())
      break
    case 'verify':
      void run(() => torrents.verify())
      break
    case 'reannounce':
      void run(() => torrents.reannounce())
      break
    case 'queue-top':
      void run(() => torrents.queueMove('top'))
      break
    case 'queue-up':
      void run(() => torrents.queueMove('up'))
      break
    case 'queue-down':
      void run(() => torrents.queueMove('down'))
      break
    case 'queue-bottom':
      void run(() => torrents.queueMove('bottom'))
      break
    case 'copy-path':
      copyPath()
      break
    case 'copy-magnet':
      void copyMagnet()
      break
    default: {
      const _exhaustive: never = cmd
      void _exhaustive
    }
  }
}

// Drag & drop .torrent files anywhere → AddFilesDialog pre-loaded.
function onDragOver(e: DragEvent): void {
  e.preventDefault()
}

function onDrop(e: DragEvent): void {
  e.preventDefault()
  const files = [...(e.dataTransfer?.files ?? [])].filter((f) =>
    f.name.toLowerCase().endsWith('.torrent'),
  )
  if (files.length > 0) {
    void openDialog('addFiles', addFilesDialog, (inst) => inst.openWithFiles(files))
  }
}

// ---------------------------------------------------------------------------
// Initial connection, auto-reconnect & manual retry
// ---------------------------------------------------------------------------

const retrying = ref(false)
let reconnectTimer: ReturnType<typeof setTimeout> | null = null

function clearReconnectTimer(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function scheduleReconnect(): void {
  clearReconnectTimer()
  if (session.connected || !ui.autoRefresh) return
  reconnectTimer = setTimeout(() => {
    void connectAndStart()
  }, ui.refreshIntervalMs)
}

async function connectAndStart(): Promise<void> {
  if (retrying.value) return
  clearReconnectTimer()
  retrying.value = true
  try {
    if (!session.connected) {
      await session.init()
    }
    if (!session.supported) return
    if (ui.autoRefresh) {
      torrents.startPolling(ui.refreshIntervalMs)
    } else {
      await torrents.refresh()
    }
  } catch {
    // Connection failure is surfaced through session.lastError / torrents.lastPollError.
    scheduleReconnect()
  } finally {
    retrying.value = false
  }
}

async function retryConnection(): Promise<void> {
  if (session.connected && session.supported) {
    if (retrying.value) return
    retrying.value = true
    try {
      await torrents.refresh()
      if (ui.autoRefresh && !torrents.polling) {
        torrents.startPolling(ui.refreshIntervalMs)
      }
    } catch {
      // Failure remains surfaced via torrents.lastPollError.
    } finally {
      retrying.value = false
    }
    return
  }
  await connectAndStart()
}

const showPollBanner = computed(
  () =>
    Boolean(torrents.lastPollError) && (torrents.consecutivePollFailures >= 3 || !torrents.loaded),
)

const showBanner = computed(
  () =>
    Boolean(session.lastError) || (session.connected && !session.supported) || showPollBanner.value,
)

onMounted(() => {
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('drop', onDrop)
  void connectAndStart()
})

// Apply auto-refresh preference changes immediately: the interval is
// captured by the polling closure, so the loop must be restarted.
watch([() => ui.autoRefresh, () => ui.refreshIntervalMs], ([enabled, intervalMs]) => {
  if (!session.connected) {
    if (enabled) scheduleReconnect()
    else clearReconnectTimer()
    return
  }
  if (!session.supported) return
  if (enabled) torrents.startPolling(intervalMs)
  else torrents.stopPolling()
})

onBeforeUnmount(() => {
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('drop', onDrop)
  clearReconnectTimer()
  torrents.stopPolling()
})
</script>

<template>
  <el-config-provider :locale="elementLocale">
    <div class="app-shell">
      <AppHeader />

      <div v-if="showBanner" class="banners">
        <el-alert
          v-if="session.lastError"
          type="error"
          :closable="false"
          show-icon
          :title="t('session.connectFailed')"
        >
          <div class="alert-body">
            <span>{{ session.lastError }}</span>
            <el-button size="small" :loading="retrying" @click="retryConnection">
              {{ t('message.retry') }}
            </el-button>
          </div>
        </el-alert>
        <el-alert
          v-else-if="session.connected && !session.supported"
          type="warning"
          :closable="false"
          show-icon
          :title="t('session.unsupported', { version: session.rpcVersionSemver || '?' })"
        />
        <el-alert v-else-if="showPollBanner" type="error" :closable="false" show-icon>
          <template #title>
            <div class="alert-body">
              <span>{{ t('message.pollDisconnected', { msg: torrents.lastPollError }) }}</span>
              <el-button size="small" :loading="retrying" @click="retryConnection">
                {{ t('message.retry') }}
              </el-button>
            </div>
          </template>
        </el-alert>
      </div>

      <AppToolbar @command="onCommand" />

      <div class="main-area">
        <SideNav />
        <main class="center">
          <div
            v-if="
              !torrents.loaded &&
              !session.lastError &&
              !torrents.lastPollError &&
              (!session.connected || session.supported)
            "
            class="connecting"
          >
            <p class="connecting-text">{{ t('session.connecting') }}</p>
            <el-skeleton :rows="10" animated />
          </div>
          <template v-else-if="torrents.loaded">
            <TorrentTable @command="onCommand" />
            <AttributePanel v-if="torrents.selectedId != null" />
          </template>
        </main>
      </div>

      <AppStatusBar @command="onCommand" />

      <AddTorrentDialog v-if="dialogMounted.addUrl" ref="addUrlDialog" />
      <AddFilesDialog v-if="dialogMounted.addFiles" ref="addFilesDialog" />
      <RenameDialog v-if="dialogMounted.rename" ref="renameDialog" />
      <RemoveConfirmDialog v-if="dialogMounted.remove" ref="removeDialog" />
      <ChangeDirDialog v-if="dialogMounted.changeDir" ref="changeDirDialog" />
      <SpeedLimitDialog v-if="dialogMounted.speedLimit" ref="speedLimitDialog" />
      <SetLabelsDialog v-if="dialogMounted.setLabels" ref="setLabelsDialog" />
      <ReplaceTrackerDialog v-if="dialogMounted.replaceTracker" ref="replaceTrackerDialog" />
      <AutoMatchFolderDialog v-if="dialogMounted.autoMatch" ref="autoMatchDialog" />
      <SystemConfigDialog v-if="dialogMounted.systemConfig" ref="systemConfigDialog" />
      <StatisticsDialog v-if="dialogMounted.statistics" ref="statisticsDialog" />
      <AboutDialog v-if="dialogMounted.about" ref="aboutDialog" />
    </div>
  </el-config-provider>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.banners {
  flex: none;
}

.banners :deep(.el-alert__content) {
  flex: 1;
  min-width: 0;
}

.alert-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.main-area {
  flex: 1;
  display: flex;
  min-height: 0;
}

.center {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.connecting {
  padding: 16px;
  color: var(--twui-text-secondary);
}

.connecting-text {
  margin: 0 0 12px;
}
</style>
