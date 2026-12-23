<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, Boxes, Package, Wallet, Layers3 } from '@lucide/vue'
import type { StockOverview, StockValuationSummary } from '../types/inventory'

const props = withDefaults(defineProps<{
  items: StockOverview[]
  totalProducts?: number
  summary?: StockValuationSummary | null
  loading?: boolean
}>(), { totalProducts: 0, summary: null, loading: false })

function toNumber(value: number | string | null | undefined): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)
}

const pageSummary = computed(() => props.items.reduce(
  (result, item) => {
    if (toNumber(item.available_stock) > 0) result.availableProducts += 1
    if (toNumber(item.expired_stock) > 0) result.expiredProducts += 1
    result.batches += toNumber(item.batch_count)
    return result
  },
  { availableProducts: 0, expiredProducts: 0, batches: 0 }
))

const cards = computed(() => [
  { label: 'Produk dalam cakupan', value: formatNumber(toNumber(props.summary?.product_count ?? props.totalProducts)), description: 'Produk sesuai pencarian dan lokasi', icon: Package, iconClass: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300' },
  { label: 'Produk dengan stok', value: formatNumber(pageSummary.value.availableProducts), description: 'Produk pada halaman yang sedang dibuka', icon: Boxes, iconClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' },
  { label: 'Nilai persediaan', value: formatCurrency(toNumber(props.summary?.stock_value)), description: 'Total sesuai metode biaya tiap produk dalam cakupan', icon: Wallet, iconClass: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300' },
  { label: 'Produk kedaluwarsa', value: formatNumber(pageSummary.value.expiredProducts), description: 'Produk dengan saldo kedaluwarsa pada halaman ini', icon: AlertTriangle, iconClass: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' },
  { label: 'Batch terdata', value: formatNumber(pageSummary.value.batches), description: 'Jumlah batch pada halaman yang sedang dibuka', icon: Layers3, iconClass: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' },
])
</script>

<template>
  <section aria-label="Indikator ringkasan persediaan" class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
    <article v-for="(card, index) in cards" :key="card.label" class="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ card.label }}</p>
          <p v-if="!loading" class="mt-2 truncate text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{{ card.value }}</p>
          <div v-else class="mt-3 h-7 w-28 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          <p class="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{{ card.description }}</p>
        </div>
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" :class="card.iconClass">
          <component :is="card.icon" class="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <div v-if="index === 2" class="pointer-events-none absolute -bottom-7 -right-5 h-20 w-20 rounded-full border-[10px] border-violet-500/5" aria-hidden="true" />
    </article>
  </section>
</template>
