<script setup lang="ts">
import { computed, watch } from 'vue'
import type { ProductBatch } from '../types/inventory'

const props = defineProps<{
  batches: ProductBatch[]
  batchId: number | null
  quantity: number
  loading?: boolean
  saving?: boolean
}>()

const emit = defineEmits<{
  'update:batchId': [value: number | null]
  'update:quantity': [value: number]
}>()

const selectedBatch = computed(() => props.batchId === null ? null : props.batches.find((batch) => Number(batch.id) === props.batchId) ?? null)

const availableQuantity = computed(() => Number(selectedBatch.value?.location_available ?? 0))
const selectedSerial = computed(() => Boolean(selectedBatch.value?.serial_number))

watch(selectedSerial, (isSerial) => {
  if (isSerial) emit('update:quantity', 1)
})

const canEdit = computed(() => !props.loading && !props.saving)

function formatQuantity(value: number | string): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
  }).format(Number(value) || 0)
}
</script>

<template>
  <div class="grid gap-4 md:grid-cols-2">
    <label class="space-y-1.5 text-sm md:col-span-2">
      <span class="font-medium text-slate-700 dark:text-slate-300">Lot / serial yang dipindahkan</span>

      <select
        :value="batchId ?? ''"
        required
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        :disabled="!canEdit || batches.length === 0"
        @change="emit('update:batchId', ($event.target as HTMLSelectElement).value === '' ? null : Number(($event.target as HTMLSelectElement).value))"
      >
        <option value="" disabled>
          {{ loading ? 'Memuat lot/serial...' : 'Pilih lot atau serial tersedia' }}
        </option>

        <option v-for="batch in batches" :key="Number(batch.id)" :value="Number(batch.id)">
          {{ batch.product_name }} · {{ batch.serial_number ? 'Serial ' + batch.serial_number : 'Lot ' + (batch.batch_number || batch.lot_code || '-') }} · tersedia {{ formatQuantity(batch.location_available ?? 0) }}
        </option>
      </select>

      <span v-if="!loading && batches.length === 0" class="block text-xs text-amber-600 dark:text-amber-400">
        Tidak ada lot atau serial dengan stok tersedia pada lokasi asal.
      </span>
    </label>

    <label class="space-y-1.5 text-sm">
      <span class="font-medium text-slate-700 dark:text-slate-300">Jumlah transfer</span>

      <input
        :value="quantity"
        type="number"
        min="0.001"
        step="0.001"
        :max="availableQuantity"
        required
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        :disabled="!canEdit || !selectedBatch || selectedSerial"
        @input="emit('update:quantity', Number(($event.target as HTMLInputElement).value))"
      />

      <span class="block text-xs text-slate-500">
        Stok tersedia:
        <strong class="font-semibold text-slate-700 dark:text-slate-300">
          {{ formatQuantity(availableQuantity) }}
        </strong>
      </span>
    </label>

    <div v-if="selectedBatch" class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
      <p class="font-medium text-slate-700 dark:text-slate-200">
        {{ selectedBatch.product_name }}
      </p>
      <p class="mt-1 text-xs text-slate-500">SKU: {{ selectedBatch.sku }}</p>
      <p class="mt-1 text-xs text-slate-500">{{ selectedBatch.serial_number ? 'Serial: ' + selectedBatch.serial_number : 'Lot: ' + (selectedBatch.batch_number || selectedBatch.lot_code || '-') }}</p>
    </div>
  </div>
</template>
