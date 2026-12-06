<script setup lang="ts">
import { computed } from 'vue'
import type { OrganizationSetting } from '../types/organization-settings.types'
import { getInputType, isCheckedValue, normalizeForCompare } from '../utils/setting-value'
import { parseOptions } from '../utils/setting-options'
import BaseSwitch from '@/shared/components/ui/form/BaseSwitch.vue'

import BaseRadioGroup from '@/shared/components/ui/form/BaseRadioGroupV2.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import SettingFileUploader from './SettingFileUploader.vue'
const props = defineProps<{
  item: OrganizationSetting
  saving: boolean
  uploading: boolean
}>()

const emit = defineEmits<{
  (e: 'start-edit'): void
  (e: 'upload', file: File): void
  (e: 'quick-save', value: string): void
}>()

/* ---------- derived ---------- */
const inputType = computed(() => getInputType(props.item))
const options = computed(() => parseOptions(props.item.options))
const currentValue = computed(() => normalizeForCompare(props.item.value))
const locked = computed(() => props.saving || props.uploading)

const selectOptions = computed(() => options.value.map((o) => ({ label: o.label, value: o.value })))
const radioOptions = computed(() => options.value.map((o) => ({ label: o.label, value: o.value })))
const selectedOption = computed(() => options.value.find((o) => isSelected(o.value)) ?? null)
const hasMatchingOption = computed(() => selectedOption.value !== null)

/* ---------- helpers ---------- */
function isSelected(v: string): boolean {
  return normalizeForCompare(v) === currentValue.value
}

function displayValue(value: string | null): string {
  return value === null || value === '' ? '(kosong)' : value
}

function onRadioChange(v: string | number | boolean): void {
  if (locked.value) return
  const val = String(v)
  if (isSelected(val)) return
  emit('quick-save', val)
}

function onSelectChange(v: string | number | null): void {
  if (locked.value) return
  const val = v == null ? '' : String(v)
  if (isSelected(val)) return
  emit('quick-save', val)
}

const checkedBool = computed(() => isCheckedValue(props.item.value))

function onSwitchChange(v: boolean): void {
  if (locked.value) return
  emit('quick-save', v ? 'true' : 'false')
}

/* ---------- file payload mapping ---------- */
// Memetakan response API ke format yang dimengerti BaseFileUploader
const filePayload = computed(() => {
  if (!props.item.value) return null

  const f = (props.item as any).file // Ambil relasi file dari backend

  return {
    value: String(props.item.value),
    name: f?.original_name ?? String(props.item.value),
    size: f?.size,
    type: f?.mime_type,
    previewUrl: f?.preview_url ?? null,
  }
})

function onFileUpload(file: File): void {
  emit('upload', file) // parent yang unggah ke server
}

function onFileRemove(): void {
  emit('quick-save', '') // kosongkan value
}
</script>

<template>
  <!-- ============ FILE ============ -->
  <SettingFileUploader
    v-if="inputType === 'file'"
    :model-value="filePayload"
    :uploading="uploading"
    :disabled="locked"
    @upload="onFileUpload"
    @remove="onFileRemove"
  />

  <!-- ============ CHECKBOX / SWITCH ============ -->
  <BaseSwitch
    v-else-if="inputType === 'checkbox'"
    :model-value="checkedBool"
    :disabled="saving"
    :loading="saving"
    :label="checkedBool ? 'Aktif' : 'Nonaktif'"
    variant="neumorph"
    accent="emerald"
    @update:model-value="onSwitchChange"
  />

  <!-- ============ RADIO ============ -->
  <div v-else-if="inputType === 'radio' && options.length" class="space-y-1.5">
    <BaseRadioGroup
      :model-value="item.value"
      :options="radioOptions"
      :disabled="locked"
      orientation="vertical"
      size="sm"
      variant="default"
      @update:model-value="onRadioChange"
    />

    <p v-if="!hasMatchingOption && item.value" class="text-xs italic text-amber-600 dark:text-amber-400">
      Nilai saat ini "{{ item.value }}" tidak ada di daftar opsi.
    </p>
  </div>

  <!-- ============ DROPDOWN / TIMEZONES ============ -->
  <div v-else-if="['dropdown', 'timezones'].includes(inputType) && options.length" class="max-w-[320px]">
    <BaseSelect
      :model-value="item.value"
      :options="selectOptions"
      :disabled="locked"
      :searchable="inputType === 'timezones' || options.length > 8"
      :search-placeholder="inputType === 'timezones' ? 'Cari zona waktu...' : 'Cari...'"
      :placeholder="inputType === 'timezones' ? '— Pilih zona waktu —' : '— Pilih nilai —'"
      clearable
      size="sm"
      @update:model-value="onSelectChange"
    />

    <p v-if="!hasMatchingOption && item.value" class="mt-1 text-xs italic text-amber-600 dark:text-amber-400">
      Nilai "{{ item.value }}" tidak ada di daftar opsi.
    </p>
  </div>

  <!-- ============ TEXTAREA (Preview Rich Text) ============ -->
  <button
    v-else-if="inputType === 'textarea'"
    type="button"
    :disabled="locked"
    class="block w-full max-w-[380px] rounded-lg border border-transparent bg-transparent px-2 py-1 text-left text-sm text-slate-700 transition hover:border-slate-200 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
    @click="emit('start-edit')"
  >
    <!-- 🟢 Langsung gunakan v-html karena pasti dari Rich Editor -->
    <div v-if="item.value" class="line-clamp-3 prose prose-sm dark:prose-invert max-w-none wrap-break-word" v-html="item.value" />

    <!-- Jika kosong -->
    <span v-else class="italic text-slate-400">(kosong)</span>
  </button>

  <!-- ============ INPUT ============ -->
  <button
    v-else-if="inputType === 'input'"
    type="button"
    :disabled="locked"
    class="block w-full max-w-[380px] truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-left text-sm text-slate-700 transition hover:border-slate-200 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
    @click="emit('start-edit')"
  >
    {{ displayValue(item.value) }}
  </button>

  <!-- ============ FALLBACK ============ -->
  <span v-else class="block max-w-[380px] whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-slate-700 dark:text-slate-200">
    {{ displayValue(item.value) }}
  </span>
</template>
