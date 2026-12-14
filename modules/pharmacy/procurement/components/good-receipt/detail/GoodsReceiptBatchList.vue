<script setup lang="ts">
import { Package } from 'lucide-vue-next'
import type { GoodsReceiptItem } from '../../../types/goodsReceipt'
import { formatNumber } from '@/core/utils/formatter'

defineProps<{
  items: GoodsReceiptItem[]
  status: string
}>()

function formatDate(value?: string | null): string {
  if (!value) return '-'

  const datePart = String(value).split('T')[0]
  const parts = datePart.split('-')

  if (parts.length !== 3) return value

  const [year, month, day] = parts

  if (!year || !month || !day) return value

  return `${day}/${month}/${year}`
}
</script>

<template>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
    <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
      <div class="flex items-center gap-2">
        <Package :size="18" class="text-slate-500" />
        <div>
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Rincian Lot / Serial</h3>
          <p class="mt-0.5 text-xs text-slate-500">Identitas stok hasil penerimaan</p>
        </div>
      </div>
    </div>

    <div class="divide-y divide-slate-100 dark:divide-slate-800">
      <div v-for="item in items" :key="item.id" class="p-4 sm:p-5">
        <div class="mb-3">
          <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ item.product_name || `Produk #${item.product_id}` }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            SKU: {{ item.sku || '-' }}
            <span v-if="item.unit_name">· {{ item.unit_name }}</span>
          </p>
        </div>

        <div v-if="item.batches?.length" class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div v-for="batch in item.batches" :key="batch.id" class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <div class="flex items-start justify-between gap-3">
              <p class="break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ batch.serial_number || batch.batch_number || batch.lot_code || '-' }}
              </p>
              <span
                class="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
              >
                {{ batch.serial_number ? 'Serial' : 'Lot' }}
              </span>
            </div>

            <div class="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p class="text-xs text-slate-500">Jumlah masuk</p>
                <p class="mt-1 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {{ formatNumber(Number(batch.received_quantity || 0)) }}
                </p>
              </div>
              <div>
                <p class="text-xs text-slate-500">Sisa stok</p>
                <p class="mt-1 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {{ formatNumber(Number(batch.quantity_remaining || 0)) }}
                </p>
              </div>
              <div class="col-span-2">
                <p class="text-xs text-slate-500">Tanggal kedaluwarsa</p>
                <p class="mt-1 text-sm text-slate-800 dark:text-slate-200">
                  {{ formatDate(batch.expired_at) }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <p v-else class="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500 dark:bg-slate-800/50">
          {{ item.stock_managed === false
            ? 'Produk ini tidak dikelola sebagai persediaan.'
            : item.tracking_method === 'none'
              ? 'Produk tidak menggunakan tracking lot atau serial; saldo dicatat secara agregat.'
              : status === 'draft'
                ? 'Identitas lot atau serial akan dicatat saat proses posting.'
                : 'Tidak ada identitas lot atau serial untuk item ini.' }}
        </p>
      </div>
    </div>
  </section>
</template>
