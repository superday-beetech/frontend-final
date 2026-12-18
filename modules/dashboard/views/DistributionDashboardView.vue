<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, Truck, ClipboardList, PackageCheck } from 'lucide-vue-next'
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
async function loadDashboard(): Promise<void> {
  if (from.value > to.value) { error.value = 'Rentang tanggal tidak valid.'; return }
  loading.value = true; error.value = ''
  try { const response = await dashboardService.getOverview({ from: from.value, to: to.value }); overview.value = response.data ?? null }
  catch (reason) { error.value = reason instanceof Error ? reason.message : 'Gagal memuat ringkasan distribusi.' }
  finally { loading.value = false }
}
const distribution = computed(() => overview.value?.distribution)
onMounted(() => { void loadDashboard() })
</script>
<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-xs font-bold uppercase tracking-[.18em] text-primary-600">Distribution</p><h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Dashboard Distribusi</h1><p class="mt-1 text-sm text-slate-500">Pemantauan pesanan distribusi, pengiriman, dan nilai barang terkirim.</p></div><button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadDashboard"><RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Refresh</button></header>
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"><label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label><label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="to" type="date" :min="from" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label><button type="button" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="loadDashboard">Terapkan</button></div>
    <div v-if="error" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{{ error }}</div>
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Distribution Order <ClipboardList class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(distribution?.total_orders) }}</p></article><article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Pengiriman posted <Truck class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(distribution?.total_deliveries) }}</p></article><article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="text-sm text-slate-500">Nilai pesanan</div><p class="mt-2 text-xl font-bold">{{ money(distribution?.total_order_value) }}</p></article><article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Nilai terkirim <PackageCheck class="size-5" /></div><p class="mt-2 text-xl font-bold">{{ money(distribution?.total_dispatched_value) }}</p></article></div>
    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 class="font-semibold">Kuantitas terkirim</h2><p class="mt-2 text-2xl font-bold">{{ number(distribution?.total_dispatched_quantity) }}</p><p class="mt-1 text-xs text-slate-500">Jumlah barang pada delivery berstatus posted selama periode terpilih.</p></section>
  </section>
</template>
