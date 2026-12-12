<script setup lang="ts">
import { computed } from 'vue'
import type { ProductBatch, NumericValue } from '../types/inventory'

const props = withDefaults(
  defineProps<{
    modelValue: NumericValue | null
    batches: ProductBatch[]
    loading?: boolean
    disabled?: boolean
    required?: boolean
    emptyLabel?: string
  }>(),
  {
    loading: false,
    disabled: false,
    required: false,
    emptyLabel: 'Pilih batch',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
}>()

const selectedBatch = computed(() => props.batches.find((batch) => Number(batch.id) === Number(props.modelValue)) ?? null)

function formatQuantity(value: NumericValue | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
  }).format(Number(value ?? 0) || 0)
}
</script>

<template>
  <div class="min-w-0 space-y-1.5">
    <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">Batch</label>

    <select
      :value="modelValue ?? ''"
      :disabled="disabled || loading"
      :required="required"
      class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      @change="
        emit('update:modelValue', ($event.target as HTMLSelectElement).value ? Number(($event.target as HTMLSelectElement).value) : null)
      "
    >
      <option value="">
        {{ loading ? 'Memuat batch...' : emptyLabel }}
      </option>

      <option v-for="batch in batches" :key="String(batch.id)" :value="Number(batch.id)">
        {{ batch.product_name }} · {{ batch.batch_number }} · tersedia
        {{ formatQuantity(batch.location_available ?? batch.quantity_remaining) }}
      </option>
    </select>

    <p v-if="!loading && batches.length === 0" class="text-xs text-slate-500">Tidak ada batch yang tersedia.</p>

    <p v-if="selectedBatch" class="text-xs text-slate-500">Batch terpilih: {{ selectedBatch.batch_number }}</p>
  </div>
</template>
