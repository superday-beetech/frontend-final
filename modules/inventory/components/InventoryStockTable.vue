<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, PackageSearch } from 'lucide-vue-next'

import type { StockOverview } from '../types/inventory'

const props = withDefaults(
  defineProps<{
    items: StockOverview[]
    loading?: boolean
    page?: number
    perPage?: number
  }>(),
  {
    loading: false,
    page: 1,
    perPage: 10,
  }
)

const rows = computed(() => {
  const offset = (props.page - 1) * props.perPage
  return props.items.map((item, index) => ({ ...item, rowNumber: offset + index + 1 }))
})

function formatNumber(value: number | string | null | undefined): string {
  const number = Number(value ?? 0)
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(
    Number.isFinite(number) ? number : 0
  )
}

function formatCurrency(value: number | string | null | undefined): string {
  const number = Number(value ?? 0)
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
    Number.isFinite(number) ? number : 0
  )
}

function hasExpiredStock(item: StockOverview): boolean {
  return Number(item.expired_stock) > 0
}
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
    <div class="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
      <h2 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Persediaan produk</h2>
      <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        Saldo stok per produk untuk filter lokasi yang dipilih.
      </p>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full min-w-[940px] border-collapse text-sm">
        <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
          <tr>
            <th class="w-14 px-4 py-3 text-center">No.</th>
            <th class="px-4 py-3 text-left">Produk</th>
            <th class="px-4 py-3 text-left">SKU / Barcode</th>
            <th class="px-4 py-3 text-right">Stok tersedia</th>
            <th class="px-4 py-3 text-right">Stok kedaluwarsa</th>
            <th class="px-4 py-3 text-right">Nilai persediaan</th>
            <th class="px-4 py-3 text-center">Metode biaya</th>
            <th class="w-24 px-4 py-3 text-center">Batch</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-if="loading">
            <td colspan="8" class="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
              <span class="inline-flex items-center gap-2">
                <span class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                Memuat persediaan...
              </span>
            </td>
          </tr>

          <tr v-else-if="rows.length === 0">
            <td colspan="8" class="px-4 py-12 text-center">
              <div class="flex flex-col items-center gap-2 text-slate-400">
                <PackageSearch class="h-8 w-8" />
                <span class="text-sm">Belum ada data persediaan.</span>
              </div>
            </td>
          </tr>

          <tr
            v-for="item in rows"
            v-else
            :key="item.product_id"
            class="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <td class="px-4 py-3 text-center tabular-nums text-slate-500">{{ item.rowNumber }}</td>
            <td class="px-4 py-3">
              <p class="font-medium text-slate-800 dark:text-slate-100">{{ item.product_name }}</p>
              <p class="mt-0.5 text-xs text-slate-400">ID produk: {{ item.product_id }}</p>
            </td>
            <td class="px-4 py-3">
              <p class="font-medium text-slate-700 dark:text-slate-300">{{ item.sku || '-' }}</p>
              <p class="mt-0.5 text-xs text-slate-400">{{ item.barcode || 'Tanpa barcode' }}</p>
            </td>
            <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              {{ formatNumber(item.available_stock) }}
            </td>
            <td class="px-4 py-3 text-right tabular-nums">
              <span
                v-if="hasExpiredStock(item)"
                class="inline-flex items-center justify-end gap-1.5 font-medium text-rose-600 dark:text-rose-400"
              >
                <AlertTriangle class="h-3.5 w-3.5" />
                {{ formatNumber(item.expired_stock) }}
              </span>
              <span v-else class="text-slate-400">0</span>
            </td>
            <td class="px-4 py-3 text-right font-medium tabular-nums text-slate-700 dark:text-slate-200">
              {{ formatCurrency(item.stock_value) }}
            </td>
            <td class="px-4 py-3 text-center text-xs font-medium uppercase text-slate-600 dark:text-slate-300">
              {{ item.costing_method === 'weighted_average' ? 'Average' : 'FIFO' }}
            </td>
            <td class="px-4 py-3 text-center tabular-nums text-slate-600 dark:text-slate-300">
              {{ formatNumber(item.batch_count) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
