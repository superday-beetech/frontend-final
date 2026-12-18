<script setup lang="ts">
import { reactive, watch } from 'vue'
import { INVENTORY_LOCATION_TYPES } from '../constants/inventory'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'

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
      <BaseInput v-model="form.location_code" label="Kode lokasi" required maxlength="40" :disabled="saving" />
      <BaseInput v-model="form.location_name" label="Nama lokasi" required maxlength="120" :disabled="saving" />
    </div>
    <BaseSelect
      v-model="form.location_type"
      label="Jenis lokasi"
      :options="[...INVENTORY_LOCATION_TYPES]"
      :disabled="saving"
    />
    <BaseCheckbox v-model="form.is_default" label="Jadikan lokasi default" :disabled="saving" />
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-slate-700" :disabled="saving" @click="emit('cancel')">
        Batal
      </button>
      <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="saving || !form.location_code.trim() || !form.location_name.trim()">
        {{ saving ? 'Menyimpan...' : 'Simpan lokasi' }}
      </button>
    </div>
  </form>
</template>
