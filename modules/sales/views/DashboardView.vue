<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, Receipt, Banknote, Clock3, TrendingUp } from 'lucide-vue-next'
import { salesService } from '@/modules/sales/services/salesService'
import type { Sale } from '@/modules/sales/types/sales'

const loading = ref(false)
const error = ref('')
const sales = ref<Sale[]>([])
const from = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString('en-CA'))
const to = ref(new Date().toLocaleDateString('en-CA'))
const number = (value: unknown) => Number(value ?? 0).toLocaleString('id-ID')
const money = (value: unknown) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value ?? 0))
const posted = computed(() => sales.value.filter((row) => row.status === 'posted'))
const pending = computed(() => sales.value.filter((row) => ['draft', 'held'].includes(row.status)))
const totalSales = computed(() => posted.value.reduce((sum, row) => sum + Number(row.total_amount ?? 0), 0))
const averageSale = computed(() => posted.value.length ? totalSales.value / posted.value.length : 0)
const recentSales = computed(() => [...sales.value].sort((a, b) => String(b.sale_date).localeCompare(String(a.sale_date))).slice(0, 10))
async function loadDashboard(): Promise<void> {
  if (from.value > to.value) { error.value = 'Rentang tanggal tidak valid.'; return }
  loading.value = true
  error.value = ''
  try {
    const first = await salesService.getSales({ page: 1, per_page: 100, date_from: from.value, date_to: to.value })
    const all = [...(first.data ?? [])]
    const lastPage = Math.max(1, Number(first.pagination?.last_page ?? 1))
    for (let page = 2; page <= lastPage; page += 1) {
      const result = await salesService.getSales({ page, per_page: 100, date_from: from.value, date_to: to.value })
      all.push(...(result.data ?? []))
    }
    sales.value = all
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Gagal memuat ringkasan penjualan.'
  } finally { loading.value = false }
}
function statusLabel(status: string): string {
  return ({ posted: 'Posted', draft: 'Draft', held: 'Ditahan', cancelled: 'Dibatalkan' } as Record<string, string>)[status] ?? status
}
onMounted(() => { void loadDashboard() })
</script>

<template>
  <section class="space-y-5 pb-6">
    <header class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-xs font-bold uppercase tracking-[.18em] text-primary-600">Sales & POS</p><h1 class="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Dashboard Penjualan</h1><p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Ringkasan transaksi berdasarkan periode penjualan.</p></div><button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadDashboard"><RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Refresh</button></header>
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"><label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label><label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="to" type="date" :min="from" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label><button type="button" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="loadDashboard">Terapkan</button></div>
    <div v-if="error" role="status" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ error }}</div>
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Penjualan posted <Banknote class="size-5" /></div><p class="mt-2 text-xl font-bold">{{ money(totalSales) }}</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Transaksi berhasil <Receipt class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(posted.length) }}</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Draft / ditahan <Clock3 class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(pending.length) }}</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Rata-rata transaksi <TrendingUp class="size-5" /></div><p class="mt-2 text-xl font-bold">{{ money(averageSale) }}</p></article>
    </div>
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold">Transaksi Terbaru</h2><p class="mt-1 text-xs text-slate-500">{{ number(sales.length) }} transaksi dimuat pada periode ini.</p></div><div class="overflow-x-auto"><table class="min-w-full text-sm"><thead class="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-800"><tr><th class="px-5 py-3">Nomor</th><th class="px-5 py-3">Tanggal</th><th class="px-5 py-3">Pelanggan</th><th class="px-5 py-3">Status</th><th class="px-5 py-3 text-right">Total</th></tr></thead><tbody><tr v-for="row in recentSales" :key="row.id" class="border-t border-slate-100 dark:border-slate-800"><td class="px-5 py-3 font-medium">{{ row.sale_number }}</td><td class="px-5 py-3">{{ row.sale_date }}</td><td class="px-5 py-3">{{ row.customer_name || 'Pelanggan umum' }}</td><td class="px-5 py-3">{{ statusLabel(row.status) }}</td><td class="px-5 py-3 text-right font-semibold">{{ money(row.total_amount) }}</td></tr><tr v-if="!loading && !recentSales.length"><td colspan="5" class="px-5 py-8 text-center text-slate-500">Belum ada transaksi pada periode ini.</td></tr></tbody></table></div></section>
  </section>
</template>
