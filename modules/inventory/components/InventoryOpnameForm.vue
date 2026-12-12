<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { ClipboardCheck, X } from 'lucide-vue-next'
import type { InventoryLocation, CreateStockOpnamePayload } from '../types/inventory'

const props = defineProps<{
  locations: InventoryLocation[]
  saving?: boolean
  initialLocationId?: number
}>()

const emit = defineEmits<{
  submit: [payload: CreateStockOpnamePayload]
  cancel: []
}>()

function localDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const form = reactive({
  opname_number: '',
  location_id: 0,
  opname_date: localDate(),
  notes: '',
})

const canSubmit = computed(
  () =>
    form.opname_number.trim().length > 0 &&
    form.opname_number.trim().length <= 40 &&
    form.location_id > 0 &&
    form.opname_date !== '' &&
    props.locations.some((location) => location.id === form.location_id) &&
    !props.saving
)

watch(
  () => [props.initialLocationId, props.locations] as const,
  ([locationId, locations]) => {
    if (locationId && locations.some((location) => location.id === locationId)) {
      form.location_id = locationId
      return
    }

    if (!locations.some((location) => location.id === form.location_id)) {
      const defaultLocation = locations.find((location) => Number(location.is_default) === 1 || location.is_default === true)

      form.location_id = defaultLocation?.id ?? locations[0]?.id ?? 0
    }
  },
  { immediate: true }
)

function submit(): void {
  if (!canSubmit.value) return

  emit('submit', {
    opname_number: form.opname_number.trim(),
    location_id: form.location_id,
    opname_date: form.opname_date,
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form
    class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    @submit.prevent="submit"
  >
    <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
      <div>
        <h2 class="font-semibold text-slate-900 dark:text-slate-100">Buat stock opname</h2>
        <p class="mt-1 text-xs text-slate-500">Tentukan lokasi dan tanggal pemeriksaan stok fisik.</p>
      </div>

      <button
        type="button"
        aria-label="Tutup form stock opname"
        class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        :disabled="saving"
        @click="emit('cancel')"
      >
        <X class="h-5 w-5" />
      </button>
    </div>

    <div class="grid gap-4 p-5 md:grid-cols-2">
      <label class="space-y-1.5 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">Nomor stock opname</span>

        <input
          v-model="form.opname_number"
          type="text"
          maxlength="40"
          required
          placeholder="OPN-2026-0001"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          :disabled="saving"
        />
        <span class="text-xs text-slate-500">Nomor harus unik dalam organisasi dan unit aktif.</span>
      </label>

      <label class="space-y-1.5 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">Tanggal opname</span>

        <input
          v-model="form.opname_date"
          type="date"
          required
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          :disabled="saving"
        />
      </label>

      <label class="space-y-1.5 text-sm md:col-span-2">
        <span class="font-medium text-slate-700 dark:text-slate-300">Lokasi inventory</span>

        <select
          v-model.number="form.location_id"
          required
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          :disabled="saving || locations.length === 0"
        >
          <option :value="0" disabled>Pilih lokasi inventory</option>

          <option v-for="location in locations" :key="location.id" :value="location.id">
            {{ location.location_code }} · {{ location.location_name }}
          </option>
        </select>
      </label>

      <label class="space-y-1.5 text-sm md:col-span-2">
        <span class="font-medium text-slate-700 dark:text-slate-300">Catatan</span>

        <textarea
          v-model="form.notes"
          rows="3"
          maxlength="1000"
          placeholder="Catatan pemeriksaan (opsional)"
          class="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          :disabled="saving"
        />
      </label>

      <div class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-300 md:col-span-2">
        <p class="font-medium">Perhatian sebelum membuat opname</p>
        <p class="mt-1 text-xs leading-relaxed">
          Sistem akan mengambil snapshot batch yang memiliki stok pada lokasi terpilih. Pastikan penerimaan dan mutasi stok sudah tercatat.
        </p>
      </div>
    </div>

    <div class="flex justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
      <button
        type="button"
        class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        :disabled="saving"
        @click="emit('cancel')"
      >
        Batal
      </button>

      <button
        type="submit"
        class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!canSubmit"
      >
        <ClipboardCheck class="h-4 w-4" />
        {{ saving ? 'Menyimpan...' : 'Buat draft opname' }}
      </button>
    </div>
  </form>
</template>
