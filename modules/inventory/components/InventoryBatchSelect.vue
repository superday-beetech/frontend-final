<script setup lang="ts">
import type { ProductBatch } from '../types/inventory'
defineProps<{ modelValue: number | null; batches: ProductBatch[]; disabled?: boolean; required?: boolean; loading?: boolean; emptyLabel?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()
</script>
<template>
  <select :value="modelValue ?? ''" :disabled="disabled || loading" :required="required" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value ? Number(($event.target as HTMLSelectElement).value) : null)">
    <option value="">{{ loading ? 'Memuat batch...' : emptyLabel ?? 'Pilih batch' }}</option>
    <option v-for="batch in batches" :key="String(batch.id)" :value="Number(batch.id)">{{ batch.product_name }} · {{ batch.batch_number }} · tersedia {{ batch.location_available ?? batch.quantity_remaining }}</option>
  </select>
</template>
