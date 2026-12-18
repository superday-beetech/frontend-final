<script setup lang="ts">
import { computed, watch } from 'vue'
import type { ProductBatch } from '../types/inventory'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'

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

const batchOptions = computed(() => props.batches.map((batch) => ({
  label: `${batch.product_name} · ${batch.serial_number ? 'Serial ' + batch.serial_number : 'Lot ' + (batch.batch_number || batch.lot_code || '-') } · tersedia ${formatQuantity(batch.location_available ?? 0)}`,
  value: Number(batch.id),
})))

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
    <div class="grid gap-4 md:grid-cols-2">
      <div class="md:col-span-2">
        <BaseSelect
          :model-value="batchId"
          label="Lot / serial yang dipindahkan"
          :options="batchOptions"
          placeholder="Pilih lot atau serial tersedia"
          searchable
          :disabled="!canEdit || batches.length === 0"
          @update:model-value="emit('update:batchId', $event === null || $event === '' ? null : Number($event))"
        />
        <span v-if="!loading && batches.length === 0" class="mt-1 block text-xs text-amber-600 dark:text-amber-400">
          Tidak ada lot atau serial dengan stok tersedia pada lokasi asal.
        </span>
      </div>

      <div>
        <BaseInput
          :model-value="quantity"
          label="Jumlah transfer"
          type="number"
          min="0.001"
          step="0.001"
          :max="availableQuantity"
          required
          :disabled="!canEdit || !selectedBatch || selectedSerial"
          @update:model-value="emit('update:quantity', Number($event))"
        />
        <span class="mt-1 block text-xs text-slate-500">
          Stok tersedia:
          <strong class="font-semibold text-slate-700 dark:text-slate-300">{{ formatQuantity(availableQuantity) }}</strong>
        </span>
      </div>
    </div>

    <div v-if="selectedBatch" class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
      <p class="font-medium text-slate-700 dark:text-slate-200">
        {{ selectedBatch.product_name }}
      </p>
      <p class="mt-1 text-xs text-slate-500">SKU: {{ selectedBatch.sku }}</p>
      <p class="mt-1 text-xs text-slate-500">{{ selectedBatch.serial_number ? 'Serial: ' + selectedBatch.serial_number : 'Lot: ' + (selectedBatch.batch_number || selectedBatch.lot_code || '-') }}</p>
    </div>
  </div>
</template>
