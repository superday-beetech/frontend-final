<script setup lang="ts">
import { computed } from 'vue'
import { Package } from 'lucide-vue-next'

import type { GoodsReceiptItem } from '../../../types/goodsReceipt'
import { formatNumber } from '@/core/utils/formatter'

const props = defineProps<{
  items: GoodsReceiptItem[]
}>()

const totalProducts = computed(() => props.items.length)

function receivedTotal(item: GoodsReceiptItem): number {
  return Math.max(0, Number(item.quantity_received_total || 0))
}

function reservedTotal(item: GoodsReceiptItem): number {
  return Math.max(0, Number(item.quantity_reserved_total || 0))
}

function orderedQuantity(item: GoodsReceiptItem): number {
  return Math.max(0, Number(item.ordered_quantity || 0))
}

function remainingQuantity(item: GoodsReceiptItem): number {
  if (item.quantity_remaining !== undefined && item.quantity_remaining !== null) {
    return Math.max(0, Number(item.quantity_remaining))
  }

  return Math.max(0, orderedQuantity(item) - receivedTotal(item) - reservedTotal(item))
}

function progressPercent(item: GoodsReceiptItem): number {
  const ordered = orderedQuantity(item)

  if (ordered <= 0) return 0

  return Math.min(100, (receivedTotal(item) / ordered) * 100)
}
</script>

<template>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
      <div class="flex items-center gap-2">
        <Package :size="18" class="text-slate-500" />
        <div>
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Rincian Barang</h3>
          <p class="mt-0.5 text-xs text-slate-500">Perbandingan jumlah PO dan penerimaan</p>
        </div>
      </div>

      <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {{ totalProducts }} Produk
      </span>
    </div>

    <div class="overflow-x-auto">
      <table class="min-w-[1100px] divide-y divide-slate-200 text-sm dark:divide-slate-800">
        <thead class="bg-slate-50 dark:bg-slate-800/60">
          <tr>
            <th class="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">No.</th>
            <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Produk</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Qty GR Ini</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Harga Satuan</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Subtotal</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-emerald-700">Total Posted</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-amber-700">Draft GR</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Dipesan</th>
            <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Sisa</th>
            <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Progress Posted</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr
            v-for="(item, index) in items"
            :key="item.id"
            class="align-top transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
          >
            <td class="px-4 py-3 text-center text-xs tabular-nums text-slate-400">
              {{ index + 1 }}
            </td>

            <td class="px-4 py-3">
              <p class="font-semibold text-slate-900 dark:text-slate-100">
                {{ item.product_name || `Produk #${item.product_id}` }}
              </p>
              <p class="mt-1 text-xs text-slate-500">
                SKU: {{ item.sku || '-' }}
                <span v-if="item.unit_name">· {{ item.unit_name }}</span>
              </p>
            </td>

            <td class="px-4 py-3 text-right">
              <span class="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {{ formatNumber(Number(item.quantity_received || 0)) }}
              </span>
            </td>

            <td class="px-4 py-3 text-right">
              <span class="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {{ formatNumber(receivedTotal(item)) }}
              </span>
            </td>

            <td class="px-4 py-3 text-right">
              <span class="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                {{ formatNumber(reservedTotal(item)) }}
              </span>
            </td>

            <td class="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
              {{ formatNumber(orderedQuantity(item)) }}
            </td>

            <td class="px-4 py-3 text-right">
              <span class="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {{ formatNumber(remainingQuantity(item)) }}
              </span>
            </td>

            <td class="min-w-44 px-4 py-3">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{{ progressPercent(item).toFixed(1) }}%</span>
                <span class="text-slate-500">{{ formatNumber(receivedTotal(item)) }}/{{ formatNumber(orderedQuantity(item)) }}</span>
              </div>
              <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div class="h-full rounded-full bg-emerald-500 transition-all" :style="{ width: `${progressPercent(item)}%` }" />
              </div>
              <p class="mt-1 text-[11px] text-slate-500">Berdasarkan GR Posted</p>
            </td>
          </tr>

          <tr v-if="!items.length">
            <td colspan="10" class="px-4 py-12 text-center">
              <p class="text-sm font-medium text-slate-500">Tidak ada detail barang</p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
