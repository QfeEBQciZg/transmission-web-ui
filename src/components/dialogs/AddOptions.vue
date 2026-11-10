<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useLabelOptions } from '../../composables/useLabelOptions'
import DirAutocomplete from '../common/DirAutocomplete.vue'

/** Shared options for the add-torrent dialogs (dir / auto-start / labels). */
const dir = defineModel<string>('dir', { required: true })
const setDefault = defineModel<boolean>('setDefault', { required: true })
const autoStart = defineModel<boolean>('autoStart', { required: true })
const labels = defineModel<string[]>('labels', { required: true })

const { t } = useI18n()
const labelOptions = useLabelOptions()
</script>

<template>
  <el-form label-width="110px" label-position="left" @submit.prevent>
    <el-form-item :label="t('dialog.common.downloadDir')">
      <DirAutocomplete v-model="dir" />
    </el-form-item>
    <el-form-item label=" ">
      <el-checkbox v-model="setDefault">{{ t('dialog.common.setDefaultDir') }}</el-checkbox>
    </el-form-item>
    <el-form-item label=" ">
      <el-checkbox v-model="autoStart">{{ t('dialog.common.autoStart') }}</el-checkbox>
    </el-form-item>
    <el-form-item :label="t('dialog.common.labels')">
      <el-select v-model="labels" multiple filterable allow-create class="full">
        <el-option v-for="l in labelOptions" :key="l" :value="l" :label="l" />
      </el-select>
    </el-form-item>
  </el-form>
</template>

<style scoped>
.full {
  width: 100%;
}
</style>
