<script setup lang="ts">
import { computed } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import { formatCurrency, formatDateTime } from '../../../utils/format.js'
import type { OfflineSaleQueueItem } from '../../../services/posOfflineSyncService'

const props = defineProps<{
  items: OfflineSaleQueueItem[]
  online: boolean
  syncing: boolean
  progress: { current: number; total: number; activeId: string | null }
}>()

const emit = defineEmits<{ close: []; sync: []; refresh: [] }>()

function numeric(value: unknown): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function orderTotal(item: OfflineSaleQueueItem): number {
  const subtotal = item.payload.items.reduce((sum, row) =>
    sum + Math.max(0, numeric(row.quantity) * numeric(row.unit_price) - numeric(row.discount_amount)), 0)
  const charges = (item.payload.additional_charges ?? []).reduce((sum, charge) => sum + numeric(charge.amount), 0)
  return Math.max(0, subtotal - numeric(item.payload.discount_amount) + numeric(item.payload.tax_amount) + charges)
}

function itemQuantity(item: OfflineSaleQueueItem): number {
  return item.payload.items.reduce((sum, row) => sum + numeric(row.quantity), 0)
}

const totalAmount = computed(() => props.items.reduce((sum, item) => sum + orderTotal(item), 0))
const totalItems = computed(() => props.items.reduce((sum, item) => sum + itemQuantity(item), 0))
const failedCount = computed(() => props.items.filter((item) => item.status === 'failed').length)
const pendingCount = computed(() => props.items.filter((item) => item.status === 'pending').length)
const progressPercent = computed(() => props.progress.total > 0
  ? Math.min(100, Math.round((props.progress.current / props.progress.total) * 100))
  : 0)

function statusLabel(status: OfflineSaleQueueItem['status']): string {
  if (status === 'syncing') return 'Sedang dikirim'
  if (status === 'failed') return 'Perlu dicoba ulang'
  return 'Menunggu'
}

function statusClass(status: OfflineSaleQueueItem['status']): string {
  if (status === 'syncing') return 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-900'
  if (status === 'failed') return 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900'
  return 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900'
}
</script>

<template>
  <section class="flex h-full min-h-0 flex-col bg-slate-50/80 dark:bg-slate-950">
    <header class="shrink-0 border-b border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="flex size-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700 ring-1 ring-primary-100 dark:bg-primary-950/50 dark:text-primary-300 dark:ring-primary-900">
            <PosIcon name="cloud-upload" :size="21" />
          </span>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Sinkronisasi Order</h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Kirim transaksi offline ke server dengan aman.</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset"
            :class="online ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900' : 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900'">
            <span class="size-1.5 rounded-full" :class="online ? 'bg-emerald-500' : 'bg-rose-500'" />
            {{ online ? 'Online' : 'Offline' }}
          </span>
          <button type="button" class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Tutup" @click="emit('close')">
            <PosIcon name="x" :size="18" />
          </button>
        </div>
      </div>

      <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Order antre</p>
          <p class="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">{{ items.length }}</p>
        </div>
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total item</p>
          <p class="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">{{ totalItems.toLocaleString('id-ID') }}</p>
        </div>
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Perlu dicoba ulang</p>
          <p class="mt-1 text-xl font-extrabold tabular-nums" :class="failedCount ? 'text-rose-600' : 'text-slate-900 dark:text-white'">{{ failedCount }}</p>
        </div>
        <div class="rounded-xl border border-primary-100 bg-primary-50/70 px-3 py-2.5 dark:border-primary-900/60 dark:bg-primary-950/30">
          <p class="text-[10px] font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Nilai order</p>
          <p class="mt-1 truncate text-base font-extrabold tabular-nums text-primary-800 dark:text-primary-200">{{ formatCurrency(totalAmount) }}</p>
        </div>
      </div>
    </header>

    <div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
      <section v-if="syncing || progress.total > 0" class="rounded-xl border border-primary-200 bg-white p-4 shadow-sm dark:border-primary-900 dark:bg-slate-900">
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="text-sm font-bold text-slate-900 dark:text-white">{{ syncing ? 'Sinkronisasi sedang berjalan' : 'Progres sinkronisasi terakhir' }}</p>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ progress.current }} dari {{ progress.total }} order diproses</p>
          </div>
          <span class="text-lg font-extrabold tabular-nums text-primary-700 dark:text-primary-300">{{ progressPercent }}%</span>
        </div>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div class="h-full rounded-full bg-primary-600 transition-all duration-300" :style="{ width: progressPercent + '%' }" />
        </div>
        <p v-if="progress.activeId" class="mt-2 truncate text-xs font-medium text-sky-700 dark:text-sky-300">
          Mengirim {{ items.find((item) => item.id === progress.activeId)?.saleNumber || 'order offline' }}…
        </p>
      </section>

      <div v-if="!items.length" class="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center dark:border-slate-700 dark:bg-slate-900">
        <span class="flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300">
          <PosIcon name="check-circle-2" :size="27" />
        </span>
        <h4 class="mt-4 text-sm font-bold text-slate-800 dark:text-slate-100">Semua order sudah tersinkron</h4>
        <p class="mt-1 max-w-sm text-xs leading-5 text-slate-500 dark:text-slate-400">Tidak ada transaksi offline yang menunggu pengiriman ke server.</p>
      </div>

      <div v-else class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 class="text-sm font-bold text-slate-900 dark:text-white">Offline Orders Queue</h4>
            <p class="mt-0.5 text-xs text-slate-500">{{ pendingCount }} menunggu · {{ failedCount }} gagal</p>
          </div>
          <button type="button" class="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" :disabled="syncing" @click="emit('refresh')">
            <PosIcon name="refresh-cw" :size="14" /> Muat ulang
          </button>
        </div>

        <article v-for="item in items" :key="item.id" class="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-bold text-slate-900 dark:text-white">{{ item.saleNumber || 'Nomor dibuat saat sinkronisasi' }}</p>
              <p class="mt-1 text-[11px] text-slate-500">{{ formatDateTime(item.createdAt) }} · {{ itemQuantity(item).toLocaleString('id-ID') }} item</p>
            </div>
            <span class="inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset" :class="statusClass(item.status)">
              {{ statusLabel(item.status) }}
            </span>
          </div>
          <div class="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-slate-200 pt-3 dark:border-slate-700">
            <div>
              <p class="text-[10px] font-medium text-slate-400">Total order</p>
              <p class="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(orderTotal(item)) }}</p>
              <p v-if="item.attempts" class="mt-1 text-[10px] text-slate-400">Percobaan {{ item.attempts }} kali</p>
            </div>
            <p v-if="item.lastError" class="max-w-lg text-right text-[11px] leading-5 text-rose-600 dark:text-rose-300">{{ item.lastError }}</p>
          </div>
        </article>
      </div>
    </div>

    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
      <p class="text-[11px] text-slate-500 dark:text-slate-400">Order tetap tersimpan lokal sampai server mengonfirmasi berhasil.</p>
      <div class="flex items-center gap-2">
        <button type="button" class="h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" @click="emit('close')">Tutup</button>
        <button type="button" class="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50" :disabled="!online || syncing || !items.length" @click="emit('sync')">
          <PosIcon name="cloud-upload" :size="15" :class="{ 'animate-bounce': syncing }" />
          {{ syncing ? 'Sedang sinkron...' : failedCount ? 'Coba sinkron ulang' : 'Sinkronkan order' }}
        </button>
      </div>
    </footer>
  </section>
</template>
