<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, Boxes, ArrowLeftRight, ClipboardCheck, AlertTriangle } from 'lucide-vue-next'
import { inventoryService } from '@/modules/inventory/services/inventoryService'
import type { StockOverview, StockMovement, StockOpname, PaginatedData } from '@/modules/inventory/types/inventory'

const loading = ref(false)
const error = ref('')
const stock = ref<PaginatedData<StockOverview> | null>(null)
const movements = ref<PaginatedData<StockMovement> | null>(null)
const opnames = ref<PaginatedData<StockOpname> | null>(null)

const rows = computed(() => stock.value?.items ?? [])
const lowStockRows = computed(() => rows.value.filter((row) => Number(row.available_stock) <= 0))
const totalProducts = computed(() => Number(stock.value?.pagination.total ?? 0))
const totalMovements = computed(() => Number(movements.value?.pagination.total ?? 0))
const totalOpnames = computed(() => Number(opnames.value?.pagination.total ?? 0))
const currency = (value: unknown) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value ?? 0))
const number = (value: unknown) => Number(value ?? 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })

async function loadDashboard(): Promise<void> {
  loading.value = true
  error.value = ''
  const results = await Promise.allSettled([
    inventoryService.getStockOverview({ page: 1, per_page: 20 }),
    inventoryService.getMovements({ page: 1, per_page: 10 }),
    inventoryService.getOpnames({ page: 1, per_page: 10 }),
  ])
  if (results[0].status === 'fulfilled') stock.value = results[0].value
  if (results[1].status === 'fulfilled') movements.value = results[1].value
  if (results[2].status === 'fulfilled') opnames.value = results[2].value
  const failed = results.filter((result) => result.status === 'rejected').length
  if (failed) error.value = `${failed} sumber data inventory gagal dimuat. Data yang berhasil tetap ditampilkan.`
  loading.value = false
}
onMounted(() => { void loadDashboard() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div><p class="text-xs font-bold uppercase tracking-[.18em] text-primary-600">Inventory</p><h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Dashboard Persediaan</h1><p class="mt-1 text-sm text-slate-500">Posisi stok, pergerakan barang, dan kegiatan stock opname.</p></div>
      <button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadDashboard"><RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Muat ulang</button>
    </header>
    <div v-if="error" role="status" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ error }}</div>
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Produk terdaftar <Boxes class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(totalProducts) }}</p><p class="mt-1 text-xs text-slate-500">Total produk dalam ringkasan stok</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Mutasi stok <ArrowLeftRight class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(totalMovements) }}</p><p class="mt-1 text-xs text-slate-500">Total catatan pergerakan stok</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Stock opname <ClipboardCheck class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(totalOpnames) }}</p><p class="mt-1 text-xs text-slate-500">Total dokumen opname</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Stok nol pada daftar <AlertTriangle class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ number(lowStockRows.length) }}</p><p class="mt-1 text-xs text-slate-500">Dari maksimal 20 produk yang dimuat</p></article>
    </div>
    <div class="grid gap-4 xl:grid-cols-2">
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold">Posisi Stok Produk</h2><p class="mt-1 text-xs text-slate-500">20 produk pertama dari ringkasan stok.</p></div>
        <div class="overflow-x-auto"><table class="min-w-full text-sm"><thead class="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-800"><tr><th class="px-5 py-3">Produk</th><th class="px-5 py-3">SKU</th><th class="px-5 py-3 text-right">Stok tersedia</th><th class="px-5 py-3 text-right">Batch</th></tr></thead><tbody><tr v-for="row in rows" :key="String(row.product_id)" class="border-t border-slate-100 dark:border-slate-800"><td class="px-5 py-3 font-medium">{{ row.product_name }}</td><td class="px-5 py-3 text-slate-500">{{ row.sku }}</td><td class="px-5 py-3 text-right">{{ number(row.available_stock) }}</td><td class="px-5 py-3 text-right">{{ number(row.batch_count) }}</td></tr><tr v-if="!loading && !rows.length"><td colspan="4" class="px-5 py-8 text-center text-slate-500">Belum ada data stok.</td></tr></tbody></table></div>
      </section>
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold">Mutasi Stok Terbaru</h2><p class="mt-1 text-xs text-slate-500">10 catatan mutasi terakhir.</p></div>
        <div class="divide-y divide-slate-100 dark:divide-slate-800"><article v-for="row in movements?.items ?? []" :key="String(row.id)" class="flex items-center justify-between gap-3 px-5 py-3"><div class="min-w-0"><p class="truncate text-sm font-medium">{{ row.product_name }}</p><p class="mt-1 text-xs text-slate-500">{{ row.movement_date }} · {{ row.movement_type }}</p></div><div class="shrink-0 text-right text-sm"><p class="font-semibold">{{ Number(row.quantity_in) > 0 ? '+' : '-' }}{{ number(Number(row.quantity_in) || Number(row.quantity_out)) }}</p><p class="text-xs text-slate-500">{{ row.location_name ?? 'Lokasi -' }}</p></div></article><p v-if="!loading && !(movements?.items.length)" class="px-5 py-8 text-center text-sm text-slate-500">Belum ada mutasi stok.</p></div>
      </section>
    </div>
  </section>
</template>
