<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDownLeft, ArrowUpRight, History } from 'lucide-vue-next'

import type { StockMovement } from '../types/inventory'

const props = withDefaults(
  defineProps<{
    items: StockMovement[]
    loading?: boolean
  }>(),
  {
    loading: false,
  }
)

const emit = defineEmits<{
  select: [item: StockMovement]
}>()

const rows = computed(() => props.items)

function formatNumber(value: number | string | null | undefined): string {
  const number = Number(value ?? 0)

  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(Number.isFinite(number) ? number : 0)
}

function formatDate(value: string): string {
  if (!value) return '-'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
</script>

<template>
  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
    <div class="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
      <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Riwayat mutasi stok</h3>
      <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Riwayat barang masuk dan keluar.</p>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full min-w-[900px] border-collapse text-sm">
        <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
          <tr>
            <th class="px-4 py-3 text-left">Tanggal</th>
            <th class="px-4 py-3 text-left">Produk</th>
            <th class="px-4 py-3 text-left">Batch</th>
            <th class="px-4 py-3 text-left">Lokasi</th>
            <th class="px-4 py-3 text-left">Jenis mutasi</th>
            <th class="px-4 py-3 text-right">Masuk</th>
            <th class="px-4 py-3 text-right">Keluar</th>
            <th class="px-4 py-3 text-left">Referensi</th>
            <th class="px-4 py-3 text-center">Detail</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-if="loading">
            <td colspan="9" class="px-4 py-12 text-center text-slate-500">Memuat riwayat mutasi...</td>
          </tr>

          <tr v-else-if="rows.length === 0">
            <td colspan="9" class="px-4 py-12 text-center">
              <div class="flex flex-col items-center gap-2 text-slate-400">
                <History class="h-8 w-8" />
                <span>Belum ada riwayat mutasi.</span>
              </div>
            </td>
          </tr>

          <tr v-for="item in rows" v-else :key="item.id" class="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <td class="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
              {{ formatDate(item.movement_date) }}
            </td>

            <td class="px-4 py-3">
              <p class="font-medium text-slate-800 dark:text-slate-100">
                {{ item.product_name }}
              </p>
              <p class="mt-0.5 text-xs text-slate-400">
                {{ item.sku }}
              </p>
            </td>

            <td class="px-4 py-3 text-slate-700 dark:text-slate-300">
              {{ item.lot_code || item.batch_number || '-' }}
            </td>

            <td class="px-4 py-3 text-slate-600 dark:text-slate-300">
              <p>{{ item.location_name || '-' }}</p>
              <p v-if="item.location_code" class="mt-0.5 text-xs text-slate-400">
                {{ item.location_code }}
              </p>
            </td>

            <td class="px-4 py-3">
              <span
                class="inline-flex rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {{ item.movement_type }}
              </span>
            </td>

            <td class="px-4 py-3 text-right tabular-nums">
              <span
                v-if="Number(item.quantity_in) > 0"
                class="inline-flex items-center justify-end gap-1 font-semibold text-emerald-700 dark:text-emerald-400"
              >
                <ArrowDownLeft class="h-3.5 w-3.5" />
                {{ formatNumber(item.quantity_in) }}
              </span>
              <span v-else class="text-slate-400">—</span>
            </td>

            <td class="px-4 py-3 text-right tabular-nums">
              <span
                v-if="Number(item.quantity_out) > 0"
                class="inline-flex items-center justify-end gap-1 font-semibold text-rose-700 dark:text-rose-400"
              >
                <ArrowUpRight class="h-3.5 w-3.5" />
                {{ formatNumber(item.quantity_out) }}
              </span>
              <span v-else class="text-slate-400">—</span>
            </td>

            <td class="px-4 py-3">
              <p class="text-slate-700 dark:text-slate-300">
                {{ item.reference_type }}
              </p>
              <p class="mt-0.5 text-xs text-slate-400">#{{ item.reference_id }}</p>
            </td>

            <td class="px-4 py-3 text-center">
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                @click="emit('select', item)"
              >
                Pilih
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
