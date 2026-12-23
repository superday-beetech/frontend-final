<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, PackageSearch, ScanBarcode } from '@lucide/vue'
import type { StockOverview } from '../types/inventory'

const props = withDefaults(defineProps<{
  items: StockOverview[]
  loading?: boolean
  page?: number
  perPage?: number
}>(), { loading: false, page: 1, perPage: 10 })

const rows = computed(() => {
  const offset = (props.page - 1) * props.perPage
  return props.items.map((item, index) => ({ ...item, rowNumber: offset + index + 1 }))
})

function toNumber(value: number | string | null | undefined): number {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

function formatNumber(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(toNumber(value))
}

function formatCurrency(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(toNumber(value))
}

function formatQuantity(value: number | string | null | undefined, unit?: string | null): string {
  const quantity = formatNumber(value)
  return unit ? `${quantity} ${unit}` : quantity
}

function costingLabel(method: StockOverview['costing_method']): string {
  return method === 'weighted_average' ? 'Rata-rata' : method === 'fifo' ? 'FIFO' : 'Belum diatur'
}

function trackingLabel(method: StockOverview['tracking_method']): string {
  if (method === 'serial') return 'Serial'
  if (method === 'lot') return 'Batch / Lot'
  if (method === 'none') return 'Tanpa pelacakan'
  return 'Tidak diketahui'
}
</script>

<template>
  <section class="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800" aria-label="Daftar persediaan per produk">
    <div class="flex flex-col gap-1 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Posisi stok per produk</h2>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Saldo pada lokasi terpilih. Nilai persediaan mengikuti metode biaya produk.</p>
      </div>
      <span class="text-xs text-slate-400 dark:text-slate-500">Kuantitas menggunakan satuan dasar produk</span>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full min-w-[1020px] border-collapse text-sm">
        <thead class="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <tr>
            <th scope="col" class="w-14 px-4 py-3 text-center">No.</th>
            <th scope="col" class="px-4 py-3 text-left">Produk</th>
            <th scope="col" class="px-4 py-3 text-left">Identitas</th>
            <th scope="col" class="px-4 py-3 text-right">Dapat digunakan</th>
            <th scope="col" class="px-4 py-3 text-right">Kedaluwarsa</th>
            <th scope="col" class="px-4 py-3 text-right">Nilai persediaan</th>
            <th scope="col" class="px-4 py-3 text-left">Kebijakan stok</th>
            <th scope="col" class="w-24 px-4 py-3 text-center">Batch</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-if="loading">
            <td colspan="8" class="px-4 py-14 text-center text-slate-500 dark:text-slate-400">
              <span class="inline-flex items-center gap-2"><span class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />Memuat posisi stok...</span>
            </td>
          </tr>
          <tr v-else-if="rows.length === 0">
            <td colspan="8" class="px-4 py-14 text-center">
              <div class="mx-auto flex max-w-sm flex-col items-center gap-2 text-slate-400">
                <PackageSearch class="h-9 w-9" aria-hidden="true" />
                <span class="text-sm font-medium text-slate-600 dark:text-slate-300">Produk tidak ditemukan</span>
                <span class="text-xs leading-relaxed">Coba ubah kata kunci atau pilih lokasi lain untuk melihat persediaan.</span>
              </div>
            </td>
          </tr>
          <tr v-for="item in rows" v-else :key="item.product_id" class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
            <td class="px-4 py-3 text-center text-xs tabular-nums text-slate-400">{{ item.rowNumber }}</td>
            <td class="px-4 py-3">
              <p class="font-semibold text-slate-800 dark:text-slate-100">{{ item.product_name }}</p>
              <p class="mt-1 text-[11px] text-slate-400">ID {{ item.product_id }}</p>
            </td>
            <td class="px-4 py-3">
              <p class="font-medium text-slate-700 dark:text-slate-300">{{ item.sku || 'Tanpa SKU' }}</p>
              <p class="mt-1 inline-flex items-center gap-1 text-xs text-slate-400"><ScanBarcode class="h-3.5 w-3.5" aria-hidden="true" />{{ item.barcode || 'Belum ada barcode' }}</p>
            </td>
            <td class="px-4 py-3 text-right">
              <span class="font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatQuantity(item.available_stock, item.unit) }}</span>
            </td>
            <td class="px-4 py-3 text-right tabular-nums">
              <span v-if="toNumber(item.expired_stock) > 0" class="inline-flex items-center justify-end gap-1.5 rounded-lg bg-rose-50 px-2 py-1 font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" :title="formatQuantity(item.expired_stock, item.unit) + ' stok kedaluwarsa; jangan digunakan untuk penjualan.'">
                <AlertTriangle class="h-3.5 w-3.5" aria-hidden="true" />{{ formatQuantity(item.expired_stock, item.unit) }}
              </span>
              <span v-else class="text-slate-400">—</span>
            </td>
            <td class="px-4 py-3 text-right font-medium tabular-nums text-slate-700 dark:text-slate-200">{{ formatCurrency(item.stock_value) }}</td>
            <td class="px-4 py-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="rounded-md px-2 py-1 text-[11px] font-semibold" :class="item.stock_managed === false || Number(item.stock_managed) === 0 ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300'">
                  {{ item.stock_managed === false || Number(item.stock_managed) === 0 ? 'Non-stok' : trackingLabel(item.tracking_method) }}
                </span>
                <span class="rounded-md bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">{{ costingLabel(item.costing_method) }}</span>
              </div>
            </td>
            <td class="px-4 py-3 text-center tabular-nums text-slate-600 dark:text-slate-300">{{ formatNumber(item.batch_count) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
