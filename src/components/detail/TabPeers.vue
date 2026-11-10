<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Torrent } from '../../api/types'
import { useUiStore } from '../../stores/ui'
import { formatSpeed } from '../../utils/format'
import { countryCode, ensureCountryCode, flagUrl } from '../../utils/peerCountry'

/** Peers tab: address (with optional opt-in country flag), client, progress, speeds, flags. */
const props = defineProps<{ torrent: Torrent }>()
const { t } = useI18n()
const ui = useUiStore()

const peers = computed(() => props.torrent.peers ?? [])

// Kick off country lookups only when the user has opted in to peer flags.
watch(
  [peers, () => ui.showPeerFlags],
  ([list, enabled]) => {
    if (!enabled) return
    for (const p of list) ensureCountryCode(p.address)
  },
  { immediate: true },
)
</script>

<template>
  <div class="tab-peers">
    <div class="table-wrap">
      <el-table :data="peers" size="small" border height="100%">
        <el-table-column :label="t('peers.address')" min-width="150">
          <template #default="{ row }">
            <img
              v-if="
                ui.showPeerFlags &&
                countryCode(row.address) !== '' &&
                countryCode(row.address) !== '-'
              "
              :src="flagUrl(countryCode(row.address))"
              :alt="countryCode(row.address)"
              class="flag"
            />
            {{ row.address }}
          </template>
        </el-table-column>
        <el-table-column prop="port" :label="t('peers.port')" width="76" align="right" />
        <el-table-column
          prop="client_name"
          :label="t('peers.client')"
          min-width="140"
          show-overflow-tooltip
        />
        <el-table-column :label="t('peers.progress')" width="80" align="right">
          <template #default="{ row }">{{ (row.progress * 100).toFixed(1) }}%</template>
        </el-table-column>
        <el-table-column :label="t('peers.downSpeed')" width="100" align="right">
          <template #default="{ row }">
            {{ row.rate_to_client > 0 ? formatSpeed(row.rate_to_client) : '' }}
          </template>
        </el-table-column>
        <el-table-column :label="t('peers.upSpeed')" width="100" align="right">
          <template #default="{ row }">
            {{ row.rate_to_peer > 0 ? formatSpeed(row.rate_to_peer) : '' }}
          </template>
        </el-table-column>
        <el-table-column prop="flag_str" :label="t('peers.flags')" width="90" align="center" />
        <el-table-column :label="t('peers.encrypted')" width="64" align="center">
          <template #default="{ row }">{{
            row.is_encrypted ? t('general.yes') : t('general.no')
          }}</template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.tab-peers {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px 4px;
}

.table-wrap {
  flex: 1;
  min-height: 0;
}

.flag {
  width: 16px;
  height: auto;
  margin-right: 6px;
  vertical-align: -2px;
}
</style>
