<script setup lang="ts">
import { reactive, watch } from 'vue'
import { INVENTORY_LOCATION_TYPES } from '../constants/inventory'

const props = defineProps<{
  saving?: boolean
  initialValue?: { location_code?: string; location_name?: string; location_type?: string; is_default?: boolean } | null
}>()
const emit = defineEmits<{
  submit: [value: { location_code: string; location_name: string; location_type: string; is_default: boolean }]
  cancel: []
}>()
const form = reactive({ location_code: '', location_name: '', location_type: 'warehouse', is_default: false })
watch(
  () => props.initialValue,
  (value) =>
    Object.assign(form, {
      location_code: value?.location_code ?? '',
      location_name: value?.location_name ?? '',
      location_type: value?.location_type ?? 'warehouse',
      is_default: value?.is_default ?? false,
    }),
  { immediate: true }
)
function submit() {
  emit('submit', { ...form, location_code: form.location_code.trim(), location_name: form.location_name.trim() })
}
</script>
<template>
  <form class="space-y-4" @submit.prevent="submit">
    <div class="grid gap-4 sm:grid-cols-2">
      <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">
        Kode lokasi
        <input
          v-model="form.location_code"
          required
          maxlength="40"
          class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
      <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">
        Nama lokasi
        <input
          v-model="form.location_name"
          required
          maxlength="120"
          class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
    </div>
    <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">
      Jenis lokasi
      <select
        v-model="form.location_type"
        class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
      >
        <option v-for="item in INVENTORY_LOCATION_TYPES" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
    </label>
    <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
      <input v-model="form.is_default" type="checkbox" class="rounded border-slate-300" />
      Jadikan lokasi default
    </label>
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-slate-700" :disabled="saving" @click="emit('cancel')">
        Batal
      </button>
      <button
        type="submit"
        class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        :disabled="saving"
      >
        {{ saving ? 'Menyimpan...' : 'Simpan lokasi' }}
      </button>
    </div>
  </form>
</template>
