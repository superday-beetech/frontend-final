<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, Boxes, ClipboardList, Truck, Wallet, ReceiptText } from 'lucide-vue-next'
import dashboardService from '@/modules/master/services/dashboardService'
import type { DashboardOverview } from '@/modules/master/types/dashboard'

const loading = ref(false)
const error = ref('')
const overview = ref<DashboardOverview | null>(null)
const today = new Date()
const from = ref(new Date(today.getFullYear(), today.getMonth(), 1).toLocaleDateString('en-CA'))
const to = ref(today.toLocaleDateString('en-CA'))
const money = (value: unknown) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value ?? 0))
const number = (value: unknown) => Number(value ?? 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })
const stock = computed(() => overview.value?.stock)
const procurement = computed(() => overview.value?.procurement)
const distribution = computed(() => overview.value?.distribution)
const finance = computed(() => overview.value?.finance)
const outstanding = computed(() => overview.value?.outstanding)

async function loadDashboard(): Promise<void> {
  if (!from.value || !to.value || from.value > to.value) {
    error.value = 'Rentang tanggal tidak valid.'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const response = await dashboardService.getOverview({ from: from.value, to: to.value })
    overview.value = response.data ?? null
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Gagal memuat dashboard utama.'
  } finally {
    loading.value = false
  }
}
onMounted(() => { void loadDashboard() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-xs font-bold uppercase tracking-[.18em] text-primary-600">ERP Overview</p>
        <h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Dashboard Utama</h1>
        <p class="mt-1 text-sm text-slate-500">Ringkasan lintas operasional berdasarkan organisasi dan unit aktif.</p>
      </div>
      <button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadDashboard">
        <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Muat ulang
      </button>
    </header>

    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
      <label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
      <label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="to" type="date" :min="from" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
      <button type="button" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="loadDashboard">Terapkan</button>
    </div>
    <div v-if="error" role="status" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ error }}</div>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Produk dengan stok <Boxes class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(stock?.total_products) }}</p><p class="mt-1 text-xs text-slate-500">Produk dengan saldo batch tersedia</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Purchase Order <ClipboardList class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(procurement?.total_orders) }}</p><p class="mt-1 text-xs text-slate-500">Pada periode terpilih</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Pengiriman posted <Truck class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(distribution?.total_deliveries) }}</p><p class="mt-1 text-xs text-slate-500">Pada periode terpilih</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Arus kas bersih <Wallet class="size-5" /></div><p class="mt-2 text-xl font-bold">{{ money(finance?.net_cash_flow) }}</p><p class="mt-1 text-xs text-slate-500">Kas masuk dikurangi kas keluar</p></article>
    </div>

    <div class="grid gap-4 xl:grid-cols-2">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 class="font-semibold">Ringkasan Persediaan</h2>
        <div class="mt-4 grid grid-cols-2 gap-4">
          <div><p class="text-xs text-slate-500">Kuantitas tersedia</p><p class="mt-1 text-xl font-bold">{{ number(stock?.total_quantity) }}</p></div>
          <div><p class="text-xs text-slate-500">Nilai persediaan</p><p class="mt-1 text-xl font-bold">{{ money(stock?.stock_value) }}</p></div>
          <div><p class="text-xs text-slate-500">Batch tersedia</p><p class="mt-1 text-lg font-semibold">{{ number(stock?.total_batches) }}</p></div>
          <div><p class="text-xs text-slate-500">Batch kedaluwarsa</p><p class="mt-1 text-lg font-semibold">{{ number(stock?.expired_batches) }}</p></div>
        </div>
      </section>
      <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 class="font-semibold">Utang dan Piutang</h2>
        <div class="mt-4 grid grid-cols-2 gap-4">
          <div><p class="text-xs text-slate-500">Utang supplier</p><p class="mt-1 text-xl font-bold">{{ money(outstanding?.supplier?.outstanding_amount) }}</p></div>
          <div><p class="text-xs text-slate-500">Piutang pelanggan</p><p class="mt-1 text-xl font-bold">{{ money(outstanding?.customer?.outstanding_amount) }}</p></div>
          <div><p class="text-xs text-slate-500">Nilai penerimaan</p><p class="mt-1 text-lg font-semibold">{{ money(procurement?.total_received_value) }}</p></div>
          <div><p class="text-xs text-slate-500">Nilai terkirim</p><p class="mt-1 text-lg font-semibold">{{ money(distribution?.total_dispatched_value) }}</p></div>
        </div>
      </section>
    </div>
    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center gap-2"><ReceiptText class="size-5 text-slate-500" /><h2 class="font-semibold">Keuangan periode ini</h2></div>
      <div class="mt-4 grid gap-4 sm:grid-cols-3">
        <div><p class="text-xs text-slate-500">Kas masuk</p><p class="mt-1 text-lg font-semibold text-emerald-600">{{ money(finance?.cash_in) }}</p></div>
        <div><p class="text-xs text-slate-500">Kas keluar</p><p class="mt-1 text-lg font-semibold text-rose-600">{{ money(finance?.cash_out) }}</p></div>
        <div><p class="text-xs text-slate-500">Pengeluaran operasional</p><p class="mt-1 text-lg font-semibold">{{ money(finance?.expense_amount) }}</p></div>
      </div>
    </section>
  </section>
</template>
