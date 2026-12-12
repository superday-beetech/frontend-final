<script setup lang="ts">
import { computed } from 'vue'
import type { StockOverview } from '../types/inventory'
const props = defineProps<{ items: StockOverview[]; totalProducts?: number }>()
const available = computed(() => props.items.reduce((sum, item) => sum + Number(item.available_stock || 0), 0))
const expired = computed(() => props.items.reduce((sum, item) => sum + Number(item.expired_stock || 0), 0))
const cards = computed(() => [{ label: 'Total produk sesuai filter', value: props.totalProducts ?? props.items.length }, { label: 'Stok tersedia (halaman)', value: available.value }, { label: 'Stok kedaluwarsa (halaman)', value: expired.value }])
</script>
<template><div class="grid gap-3 sm:grid-cols-3"><article v-for="card in cards" :key="card.label" class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-sm text-slate-500">{{ card.label }}</p><p class="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{{ new Intl.NumberFormat('id-ID').format(card.value) }}</p></article></div></template>
