<script setup lang="ts">
import { computed } from 'vue'
import { Archive, AlertTriangle, Boxes, Package } from 'lucide-vue-next'

import type { StockOverview } from '../types/inventory'

const props = defineProps<{
  items: StockOverview[]
  loading?: boolean
}>()

function toNumber(value: number | string | null | undefined): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(value)
}

const summary = computed(() => {
  return props.items.reduce(
    (result, item) => {
      result.products += 1
      result.available += toNumber(item.available_stock)
      result.expired += toNumber(item.expired_stock)
      result.batches += toNumber(item.batch_count)
      return result
    },
    {
      products: 0,
      available: 0,
      expired: 0,
      batches: 0,
    }
  )
})

const cards = computed(() => [
  {
    label: 'Produk',
    value: formatNumber(summary.value.products),
    description: 'Jumlah produk pada hasil data',
    icon: Package,
    iconClass: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400',
  },
  {
    label: 'Stok tersedia',
    value: formatNumber(summary.value.available),
    description: 'Akumulasi stok tersedia',
    icon: Boxes,
    iconClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  },
  {
    label: 'Stok kedaluwarsa',
    value: formatNumber(summary.value.expired),
    description: 'Akumulasi stok kedaluwarsa',
    icon: AlertTriangle,
    iconClass: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  },
  {
    label: 'Jumlah batch',
    value: formatNumber(summary.value.batches),
    description: 'Jumlah batch pada hasil data',
    icon: Archive,
    iconClass: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
  },
])
</script>

<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <article
      v-for="card in cards"
      :key="card.label"
      class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">
            {{ card.label }}
          </p>

          <p v-if="!loading" class="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {{ card.value }}
          </p>

          <div v-else class="mt-3 h-7 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />

          <p class="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {{ card.description }}
          </p>
        </div>

        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" :class="card.iconClass">
          <component :is="card.icon" class="h-5 w-5" />
        </div>
      </div>
    </article>
  </div>
</template>
