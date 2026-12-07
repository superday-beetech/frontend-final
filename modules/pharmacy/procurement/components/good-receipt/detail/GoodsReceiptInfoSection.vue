<script setup lang="ts">
import { Building2, CalendarDays, ClipboardList, FileText, Truck } from 'lucide-vue-next'

import type { GoodsReceipt } from '../../../types/goodsReceipt'

defineProps<{
  receipt: GoodsReceipt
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
    <div class="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
      <FileText :size="17" class="text-slate-500" />
      <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Informasi Dokumen</h3>
    </div>

    <div class="grid grid-cols-1 gap-x-8 gap-y-5 p-4 sm:grid-cols-2 sm:p-5">
      <div class="flex gap-3">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <ClipboardList :size="17" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-slate-500">Nomor Penerimaan</p>
          <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ receipt.receipt_number || '-' }}
          </p>
        </div>
      </div>

      <div class="flex gap-3">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <FileText :size="17" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-slate-500">Nomor Purchase Order</p>
          <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ receipt.order_number || '-' }}
          </p>
        </div>
      </div>

      <div class="flex gap-3">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <Building2 :size="17" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-slate-500">Supplier</p>
          <p class="mt-1 wrap-break-word text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ receipt.supplier_name || '-' }}
          </p>
          <p v-if="receipt.supplier_phone" class="mt-1 text-xs text-slate-500">
            {{ receipt.supplier_phone }}
          </p>
        </div>
      </div>

      <div class="flex gap-3">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <CalendarDays :size="17" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-slate-500">Tanggal Penerimaan</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ formatDate(receipt.received_date) }}
          </p>
        </div>
      </div>

      <div class="flex gap-3">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <Truck :size="17" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-slate-500">Nomor Surat Jalan</p>
          <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ receipt.supplier_delivery_number || '-' }}
          </p>
        </div>
      </div>

      <div class="flex gap-3">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          <ClipboardList :size="17" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-slate-500">Status Dokumen</p>
          <p class="mt-1 text-sm font-semibold capitalize text-slate-900 dark:text-slate-100">
            {{ receipt.status }}
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
