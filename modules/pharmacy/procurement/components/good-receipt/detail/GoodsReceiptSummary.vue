<script setup lang="ts">
import { computed } from 'vue'
import { CircleDollarSign, Package, PackageCheck } from 'lucide-vue-next'

import type { GoodsReceiptItem } from '../../../types/goodsReceipt'
import { formatNumber } from '@/core/utils/formatter'

const props = defineProps<{
  items: GoodsReceiptItem[]
}>()

const totalProducts = computed(() => props.items.length)

const totalQuantity = computed(() => props.items.reduce((total, item) => total + Number(item.quantity_received || 0), 0))

const totalAmount = computed(() =>
  props.items.reduce((total, item) => {
    return total + Number(item.quantity_received || 0) * Number(item.unit_cost || 0)
  }, 0)
)

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}
</script>

<template>
  <section class="grid grid-cols-1 gap-3 sm:grid-cols-3">
    <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center justify-between">
        <span class="text-xs font-medium text-slate-500">Jenis Produk</span>
        <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
          <Package :size="17" />
        </div>
      </div>
      <p class="mt-3 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
        {{ formatNumber(totalProducts) }}
      </p>
      <p class="mt-1 text-xs text-slate-500">Baris produk dalam penerimaan</p>
    </div>

    <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center justify-between">
        <span class="text-xs font-medium text-slate-500">Total Kuantitas</span>
        <div
          class="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-300"
        >
          <PackageCheck :size="17" />
        </div>
      </div>
      <p class="mt-3 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
        {{ formatNumber(totalQuantity) }}
      </p>
      <p class="mt-1 text-xs text-slate-500">Kuantitas pada dokumen GR ini</p>
    </div>

    <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center justify-between">
        <span class="text-xs font-medium text-slate-500">Nilai Penerimaan</span>
        <div
          class="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
        >
          <CircleDollarSign :size="18" />
        </div>
      </div>
      <p class="mt-3 break-all text-xl font-bold tabular-nums text-slate-900 dark:text-white">
        {{ formatCurrency(totalAmount) }}
      </p>
      <p class="mt-1 text-xs text-slate-500">Jumlah GR × harga satuan</p>
    </div>
  </section>
</template>
