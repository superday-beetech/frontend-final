<script setup lang="ts">
import InventoryBatchSelect from './InventoryBatchSelect.vue'
import type { ProductBatch } from '../types/inventory'
defineProps<{ batches: ProductBatch[]; batchId: number | null; quantity: number; loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ 'update:batchId': [value: number | null]; 'update:quantity': [value: number] }>()
</script>
<template><div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]"><label class="block text-sm font-medium">Batch<select class="sr-only" aria-hidden="true" tabindex="-1" /><InventoryBatchSelect :model-value="batchId" :batches="batches" :loading="loading" :disabled="disabled" required @update:model-value="emit('update:batchId', $event)" /></label><label class="block text-sm font-medium">Kuantitas<input :value="quantity" type="number" min="0.001" step="0.001" required :disabled="disabled" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" @input="emit('update:quantity', Number(($event.target as HTMLInputElement).value))" /></label></div></template>
