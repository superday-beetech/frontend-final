<script setup lang="ts">
import { computed } from 'vue'
import { Archive, AlertTriangle, Boxes, Package, Wallet } from 'lucide-vue-next'

import type { StockOverview, StockValuationSummary } from '../types/inventory'

const props = withDefaults(
  defineProps<{
    items: StockOverview[]
    totalProducts?: number
    summary?: StockValuationSummary | null
    loading?: boolean
  }>(),
  {
    totalProducts: 0,
    summary: null,
    loading: false,
  }
)

function toNumber(value: number | string | null | undefined): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value)
}

// Stock aggregates are based on the current page; only the product count is global.
const pageSummary = computed(() =>
  props.items.reduce(
    (result, item) => {
      result.available += toNumber(item.available_stock)
      result.expired += toNumber(item.expired_stock)
      result.batches += toNumber(item.batch_count)
      result.stockValue += toNumber(item.stock_value)
      return result
    },
    { available: 0, expired: 0, batches: 0, stockValue: 0 }
  )
)

const cards = computed(() => [
  {
    label: 'Produk ditemukan',
    value: formatNumber(props.totalProducts),
    description: 'Jumlah produk sesuai filter',
    icon: Package,
    iconClass: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400',
  },
  {
    label: 'Stok tersedia',
    value: formatNumber(pageSummary.value.available),
    description: 'Total pada halaman ini',
    icon: Boxes,
    iconClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  },
  {
    label: 'Stok kedaluwarsa',
    value: formatNumber(pageSummary.value.expired),
    description: 'Total pada halaman ini',
    icon: AlertTriangle,
    iconClass: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  },
  {
    label: 'Nilai persediaan',
    value: formatCurrency(toNumber(props.summary?.stock_value ?? pageSummary.value.stockValue)),
    description: props.summary ? 'Total seluruh produk sesuai filter' : 'Nilai stok pada halaman ini',
    icon: Wallet,
    iconClass: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  },
  {
    label: 'Jumlah batch',
    value: formatNumber(pageSummary.value.batches),
    description: 'Total pada halaman ini',
    icon: Archive,
    iconClass: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
  },
])
</script>

<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
    <article
      v-for="card in cards"
      :key="card.label"
      class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">{{ card.label }}</p>
          <p v-if="!loading" class="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {{ card.value }}
          </p>
          <div v-else class="mt-3 h-7 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <p class="mt-1 text-xs text-slate-400 dark:text-slate-500">{{ card.description }}</p>
        </div>
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" :class="card.iconClass">
          <component :is="card.icon" class="h-5 w-5" />
        </div>
      </div>
    </article>
  </div>
</template>
