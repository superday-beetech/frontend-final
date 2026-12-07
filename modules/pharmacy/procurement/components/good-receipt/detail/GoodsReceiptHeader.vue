<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, CheckCircle2, ClipboardList, Clock3, XCircle } from 'lucide-vue-next'

import type { GoodsReceiptStatus } from '../../../types/goodsReceipt'

const props = defineProps<{
  receiptNumber: string
  status: GoodsReceiptStatus
}>()

const statusMeta = computed(() => {
  switch (props.status) {
    case 'draft':
      return {
        label: 'Draft',
        description: 'Penerimaan masih berupa draft. Kuantitas direservasi dan stok belum bertambah.',
        icon: Clock3,
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
        dot: 'bg-amber-500',
        panel: 'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-900/60 dark:bg-amber-900/10 dark:text-amber-300',
      }
    case 'posted':
      return {
        label: 'Sudah Diposting',
        description: 'Penerimaan telah diposting ke persediaan dan batch telah dicatat.',
        icon: CheckCircle2,
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
        dot: 'bg-emerald-500',
        panel:
          'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-900/10 dark:text-emerald-300',
      }
    case 'cancelled':
      return {
        label: 'Dibatalkan',
        description: 'Dokumen penerimaan ini telah dibatalkan.',
        icon: XCircle,
        badge: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        dot: 'bg-slate-400',
        panel: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-300',
      }
    default:
      return {
        label: 'Tidak diketahui',
        description: 'Status dokumen belum dapat dikenali.',
        icon: AlertCircle,
        badge: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        dot: 'bg-slate-400',
        panel: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-300',
      }
  }
})
</script>

<template>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
      <div class="flex min-w-0 items-start gap-3">
        <div
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300"
        >
          <ClipboardList :size="23" />
        </div>

        <div class="min-w-0">
          <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Goods Receipt</p>
          <h2 class="mt-1 break-all text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl">
            {{ receiptNumber }}
          </h2>
          <p class="mt-1 text-xs text-slate-500">Detail dokumen penerimaan barang</p>
        </div>
      </div>

      <div class="flex flex-col items-start gap-1.5 sm:items-end">
        <span class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold" :class="statusMeta.badge">
          <span class="h-2 w-2 rounded-full" :class="statusMeta.dot" />
          {{ statusMeta.label }}
        </span>
        <span class="text-xs text-slate-500">
          {{ statusMeta.description }}
        </span>
      </div>
    </div>

    <div class="flex items-start gap-2 border-t px-4 py-3 sm:px-5" :class="statusMeta.panel">
      <component :is="statusMeta.icon" :size="17" class="mt-0.5 shrink-0" />
      <p class="text-xs leading-relaxed">
        {{ statusMeta.description }}
      </p>
    </div>
  </section>
</template>
