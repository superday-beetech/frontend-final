<script setup lang="ts">
import type { StockMovement } from '../types/inventory'
import { INVENTORY_MOVEMENT_LABELS } from '../constants/inventory'

const props = withDefaults(defineProps<{
  items: StockMovement[]
  loading?: boolean
  page?: number
  perPage?: number
}>(), {
  page: 1,
  perPage: 10,
})

const formatDate = (value: string) => {
  if (!value) return '-'
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
const formatNumber = (value: number | string) => new Intl.NumberFormat('id-ID').format(Number(value) || 0)
const formatCurrency = (value: number | string) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 2,
}).format(Number(value) || 0)
const referenceLabel = (value: string | null | undefined) =>
  value ? value.replace(/[_-]+/g, ' ').replace(/\\b\\w/g, letter => letter.toUpperCase()) : '-'
</script>

<template>
  <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
    <table class="min-w-[1120px] w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
      <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
        <tr>
          <th class="w-14 px-4 py-3 text-center">No.</th>
          <th class="px-4 py-3">Tanggal</th>
          <th class="px-4 py-3">Jenis</th>
          <th class="px-4 py-3">Produk</th>
          <th class="px-4 py-3">Batch</th>
          <th class="px-4 py-3">Lokasi</th>
          <th class="px-4 py-3">Referensi</th>
          <th class="px-4 py-3 text-right">Masuk</th>
          <th class="px-4 py-3 text-right">Keluar</th>
          <th class="px-4 py-3 text-right">Biaya / unit</th>
          <th class="px-4 py-3">Catatan</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
        <tr v-if="loading && !items.length">
          <td colspan="11" class="px-4 py-14 text-center text-slate-500">Memuat riwayat mutasi stok...</td>
        </tr>
        <tr v-else-if="!items.length">
          <td colspan="11" class="px-4 py-14 text-center text-slate-500">Belum ada riwayat mutasi.</td>
        </tr>
        <tr v-for="(item, index) in items" :key="String(item.id)" class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
          <td class="px-4 py-3 text-center tabular-nums text-slate-500">{{ (props.page - 1) * props.perPage + index + 1 }}</td>
          <td class="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">{{ formatDate(item.movement_date) }}</td>
          <td class="px-4 py-3">
            <span class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium" :class="item.movement_type === 'in' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300'">
              {{ INVENTORY_MOVEMENT_LABELS[item.movement_type] ?? item.movement_type }}
            </span>
          </td>
          <td class="px-4 py-3">
            <p class="font-medium text-slate-900 dark:text-slate-100">{{ item.product_name || 'Produk tanpa nama' }}</p>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">SKU: {{ item.sku || '-' }}</p>
          </td>
          <td class="px-4 py-3 text-slate-700 dark:text-slate-300">{{ item.batch_number || '-' }}</td>
          <td class="px-4 py-3 text-slate-700 dark:text-slate-300">{{ item.location_name || item.location_code || '-' }}</td>
          <td class="px-4 py-3">
            <p class="font-medium text-slate-700 dark:text-slate-300">{{ referenceLabel(item.reference_type) }}</p>
            <p class="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">#{{ item.reference_id }}</p>
          </td>
          <td class="px-4 py-3 text-right">
            <span v-if="Number(item.quantity_in) > 0" class="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{{ formatNumber(item.quantity_in) }}</span>
            <span v-else class="text-slate-400">—</span>
          </td>
          <td class="px-4 py-3 text-right">
            <span v-if="Number(item.quantity_out) > 0" class="font-semibold tabular-nums text-rose-700 dark:text-rose-400">{{ formatNumber(item.quantity_out) }}</span>
            <span v-else class="text-slate-400">—</span>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">{{ formatCurrency(item.unit_cost) }}</td>
          <td class="max-w-64 px-4 py-3 text-slate-500 dark:text-slate-400"><span class="line-clamp-2" :title="item.notes || undefined">{{ item.notes || '-' }}</span></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
