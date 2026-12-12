<script setup lang="ts">
import type { StockOverview } from '../types/inventory'

const props = withDefaults(defineProps<{
  items: StockOverview[]
  loading?: boolean
  page?: number
  perPage?: number
}>(), {
  page: 1,
  perPage: 10,
})
const formatNumber = (value: number | string) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value) || 0)
</script>

<template>
  <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
    <table class="w-full min-w-[850px] border-collapse text-sm align-middle">
      <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
        <tr>
          <th class="w-[50px] px-4 py-3">No.</th>
          <th class="px-4 py-3">SKU / Barcode</th>
          <th class="px-4 py-3">Produk</th>
          <th class="px-4 py-3 text-right">Stok tersedia</th>
          <th class="px-4 py-3 text-right">Stok kedaluwarsa</th>
          <th class="px-4 py-3 text-center">Jumlah batch</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
        <tr v-if="loading">
          <td colspan="6" class="px-4 py-8 text-center text-slate-500">Memuat data stok...</td>
        </tr>
        <tr v-else-if="items.length === 0">
          <td colspan="6" class="px-4 py-8 text-center text-slate-500">Data stok tidak ditemukan.</td>
        </tr>
        <tr v-for="(item, index) in items" :key="String(item.product_id)" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
          <td class="px-4 py-3 text-slate-500">{{ (props.page - 1) * props.perPage + index + 1 }}</td>
          <td class="px-4 py-3">
            <span class="font-semibold">{{ item.sku }}</span>
            <div class="text-xs text-slate-500">{{ item.barcode || '-' }}</div>
          </td>
          <td class="px-4 py-3 font-medium text-slate-900 dark:text-white">{{ item.product_name }}</td>
          <td class="px-4 py-3 text-right font-semibold tabular-nums">{{ formatNumber(item.available_stock) }}</td>
          <td class="px-4 py-3 text-right tabular-nums">
            <span :class="Number(item.expired_stock) > 0 ? 'font-semibold text-rose-600' : 'text-slate-500'">{{ formatNumber(item.expired_stock) }}</span>
          </td>
          <td class="px-4 py-3 text-center tabular-nums">{{ item.batch_count }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
