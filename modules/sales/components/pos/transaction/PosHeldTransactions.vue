<script setup lang="ts">
import { computed } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import { formatCurrency, formatDateTime } from '../../../utils/format.js'
import type { Sale } from '../../../types/sales.js'

const props = withDefaults(defineProps<{
  transactions: Sale[]
  loading?: boolean
  disabled?: boolean
}>(), {
  loading: false,
  disabled: false,
})

const emit = defineEmits<{ refresh: []; resume: [sale: Sale] }>()

const totalValue = computed(() =>
  props.transactions.reduce((sum, sale) => sum + Number(sale.total_amount || 0), 0)
)

function itemCount(sale: Sale): string {
  if (!Array.isArray(sale.items)) return 'Lihat detail'
  const quantity = sale.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  return `${quantity} item`
}
</script>

<template>
  <section class="flex h-full min-h-0 flex-col bg-slate-50/70 dark:bg-slate-950">
    <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-5">
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900">
            <PosIcon name="pause-circle" :size="20" />
          </span>
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Transaksi ditahan</h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pilih transaksi untuk melanjutkan proses kasir.</p>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          :disabled="loading"
          @click="emit('refresh')"
        >
          <PosIcon name="refresh-cw" :size="14" :class="{ 'animate-spin': loading }" />
          <span class="hidden sm:inline">Muat ulang</span>
        </button>
      </div>
      <div class="mt-3 grid grid-cols-2 gap-2">
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Jumlah transaksi</p>
          <p class="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ transactions.length }}</p>
        </div>
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Total nilai tertahan</p>
          <p class="mt-0.5 truncate text-base font-bold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalValue) }}</p>
        </div>
      </div>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
      <div v-if="loading && !transactions.length" class="grid gap-3 sm:grid-cols-2">
        <div v-for="n in 4" :key="n" class="h-36 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>

      <div v-else-if="!transactions.length" class="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center dark:border-slate-700 dark:bg-slate-900">
        <span class="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
          <PosIcon name="receipt-text" :size="26" />
        </span>
        <h4 class="mt-4 text-sm font-bold text-slate-800 dark:text-slate-100">Belum ada transaksi tertahan</h4>
        <p class="mt-1 max-w-xs text-xs leading-5 text-slate-500 dark:text-slate-400">Transaksi yang ditahan akan muncul di sini dan dapat dilanjutkan kapan saja.</p>
      </div>

      <div v-else class="grid gap-3 sm:grid-cols-2">
        <article
          v-for="sale in transactions"
          :key="sale.id"
          class="group flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-800"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">{{ sale.sale_number }}</p>
              <p class="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{{ sale.customer_name || 'Pelanggan umum' }}</p>
            </div>
            <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900">
              <span class="size-1.5 rounded-full bg-amber-500" />
              DITAHAN
            </span>
          </div>

          <div class="my-3 grid grid-cols-2 gap-2 border-y border-dashed border-slate-200 py-2.5 dark:border-slate-700">
            <div class="min-w-0">
              <p class="text-[10px] font-medium text-slate-400">Waktu transaksi</p>
              <p class="mt-1 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">{{ formatDateTime(sale.sale_date) }}</p>
            </div>
            <div class="min-w-0 text-right">
              <p class="text-[10px] font-medium text-slate-400">Jumlah item</p>
              <p class="mt-1 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">{{ itemCount(sale) }}</p>
            </div>
          </div>

          <div class="mt-auto flex items-end justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[10px] font-medium text-slate-400">Total transaksi</p>
              <p class="mt-0.5 truncate text-base font-extrabold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(sale.total_amount) }}</p>
            </div>
            <button
              type="button"
              class="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-900"
              :disabled="disabled"
              @click="emit('resume', sale)"
            >
              <PosIcon name="play" :size="13" />
              Lanjutkan
            </button>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
