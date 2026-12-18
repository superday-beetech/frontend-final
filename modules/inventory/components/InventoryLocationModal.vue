<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { MapPin, X } from 'lucide-vue-next'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'

export interface InventoryLocationFormPayload {
  location_code: string
  location_name: string
  location_type: string
  is_default: boolean
  parent_location_id: number | null
}

const props = withDefaults(
  defineProps<{
    open?: boolean
    initialValue?: Partial<InventoryLocationFormPayload>
    saving?: boolean
    parentLocations?: Array<{ id: number; location_code: string; location_name: string; location_type: string; is_active: boolean | number }>
  }>(),
  {
    open: false,
    initialValue: () => ({}),
    saving: false,
    parentLocations: () => [],
  }
)

const emit = defineEmits<{
  submit: [value: InventoryLocationFormPayload]
  close: []
}>()

const allowedParentTypes: Record<string, string[]> = {
  zone: ['warehouse'],
  aisle: ['zone'],
  rack: ['warehouse', 'zone', 'aisle'],
  bin: ['rack'],
  other: ['warehouse', 'store', 'zone', 'aisle', 'rack', 'bin'],
}
const parentOptions = computed(() => props.parentLocations
  .filter((item) => Number(item.is_active) === 1 && (allowedParentTypes[form.location_type] ?? []).includes(item.location_type))
  .map((item) => ({ label: `${item.location_code} — ${item.location_name}`, value: Number(item.id) })))
const needsParent = computed(() => ['zone', 'aisle', 'rack', 'bin'].includes(form.location_type))

const locationTypeOptions = [
  { label: 'Gudang', value: 'warehouse' },
  { label: 'Zona', value: 'zone' },
  { label: 'Lorong', value: 'aisle' },
  { label: 'Rak', value: 'rack' },
  { label: 'Bin / Slot', value: 'bin' },
  { label: 'Toko', value: 'store' },
  { label: 'Transit', value: 'transit' },
  { label: 'Lainnya', value: 'other' },
]

const form = reactive<InventoryLocationFormPayload>({
  location_code: '',
  location_name: '',
  location_type: 'warehouse',
  is_default: false,
  parent_location_id: null,
})

watch(
  () => form.location_type,
  () => {
    form.parent_location_id = null
  }
)

watch(
  () => props.initialValue,
  (value) => {
    form.location_code = value?.location_code ?? ''
    form.location_name = value?.location_name ?? ''
    form.location_type = value?.location_type ?? 'warehouse'
    form.is_default = value?.is_default ?? false
    form.parent_location_id = value?.parent_location_id ?? null
  },
  { immediate: true, deep: true }
)

function submit(): void {
  const payload = {
    location_code: form.location_code.trim(),
    location_name: form.location_name.trim(),
    location_type: form.location_type,
    is_default: form.is_default,
    parent_location_id: needsParent.value || form.parent_location_id ? form.parent_location_id : null,
  }

  if (!payload.location_code || !payload.location_name || props.saving || (needsParent.value && !payload.parent_location_id)) {
    return
  }

  emit('submit', payload)
}
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" @click.self="emit('close')">
    <div class="w-full max-w-2xl rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900">
      <form class="space-y-5" @submit.prevent="submit">
    <div class="flex items-start gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
      <MapPin class="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
      <div>
        <p class="text-sm font-medium text-slate-800 dark:text-slate-100">Data lokasi inventory</p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Lokasi digunakan untuk mengelola saldo stok dan perpindahan barang.</p>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <BaseInput
        v-model="form.location_code"
        label="Kode lokasi"
        placeholder="WH-UTAMA"
        maxlength="30"
        required
        :disabled="saving"
      />

      <BaseInput
        v-model="form.location_name"
        label="Nama lokasi"
        placeholder="Gudang Utama"
        maxlength="120"
        required
        :disabled="saving"
      />

      <div class="sm:col-span-2">
        <BaseSelect
          v-model="form.location_type"
          label="Jenis lokasi"
          placeholder="Pilih jenis lokasi"
          :options="locationTypeOptions"
          :disabled="saving"
        />
      </div>

      <div v-if="needsParent" class="sm:col-span-2">
        <BaseSelect
          v-model="form.parent_location_id"
          label="Lokasi induk"
          placeholder="Pilih gudang / toko / rak induk"
          :options="parentOptions"
          :disabled="saving"
        />
      </div>

      <div class="sm:col-span-2">
        <BaseCheckbox
          v-model="form.is_default"
          label="Jadikan lokasi default unit"
          description="Lokasi default digunakan sebagai lokasi awal transaksi bila pengguna tidak memilih lokasi lain."
          :disabled="saving"
        />
      </div>
    </div>

    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        :disabled="saving"
        @click="emit('close')"
      >
        <X class="h-4 w-4" />
        Batal
      </button>

      <button
        type="submit"
        class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="saving || !form.location_code.trim() || !form.location_name.trim()"
      >
        {{ saving ? 'Menyimpan...' : 'Simpan lokasi' }}
      </button>
    </div>
      </form>
    </div>
  </div>
</template>
