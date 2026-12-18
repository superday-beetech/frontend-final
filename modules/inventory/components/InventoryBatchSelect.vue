<script setup lang="ts">
import { computed } from 'vue'
import type { ProductBatch, NumericValue } from '../types/inventory'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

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

const batchOptions = computed(() => props.batches.map((batch) => ({
  label: `${batch.product_name} · ${batch.batch_number} · tersedia ${formatQuantity(batch.location_available ?? batch.quantity_remaining)}`,
  value: Number(batch.id),
})))

const selectedBatch = computed(() => props.batches.find((batch) => Number(batch.id) === Number(props.modelValue)) ?? null)

function formatQuantity(value: NumericValue | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
  }).format(Number(value ?? 0) || 0)
}
</script>

<template>
  <div class="min-w-0 space-y-1.5">
    <BaseSelect
      :model-value="modelValue"
      label="Batch"
      :options="batchOptions"
      :disabled="disabled || loading"
      :required="required"
      :placeholder="loading ? 'Memuat batch...' : emptyLabel"
      @update:model-value="emit('update:modelValue', $event === null || $event === '' ? null : Number($event))"
    />
    <p v-if="!loading && batches.length === 0" class="text-xs text-slate-500">Tidak ada batch yang tersedia.</p>
    <p v-if="selectedBatch" class="text-xs text-slate-500">Batch terpilih: {{ selectedBatch.batch_number }}</p>
  </div>
</template>
