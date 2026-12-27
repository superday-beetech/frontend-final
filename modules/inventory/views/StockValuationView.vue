<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, Search, RotateCcw, AlertTriangle, CheckCircle2, Wallet, Boxes } from '@lucide/vue'
import { inventoryService } from '../services/inventoryService'
import InventoryLocationSelect from '../components/InventoryLocationSelect.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import type { InventoryPagination, StockValuationResult, StockValuationRow, StockValuationSummary } from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderInventoryDocument } from '@/modules/inventory/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()
const rows = ref<StockValuationRow[]>([])
const summary = ref<StockValuationSummary | null>(null)
const loading = ref(false)
const search = ref('')
const locationId = ref<number | null>(null)
const exactLocation = ref(false)
const page = ref(1)
const perPage = ref(25)
let requestId = 0


const printValuationDocument = computed<PrintDocumentData>(() => ({
  title: 'Laporan Penilaian Persediaan',
  number: 'VALUATION-' + new Date().toISOString().slice(0, 10),
  date: new Date().toLocaleDateString('id-ID'),
  status: 'Laporan',
  metadata: [
    { label: 'Filter produk', value: search.value || 'Semua produk' },
    { label: 'Lokasi', value: locationId.value ?? 'Semua lokasi' },
    { label: 'Jumlah produk pada halaman', value: rows.value.length },
  ],
  columns: [
    { key: 'sku', label: 'SKU' }, { key: 'product', label: 'Produk' },
    { key: 'location', label: 'Lokasi' }, { key: 'batch', label: 'Batch / Serial' },
    { key: 'quantity', label: 'Qty tersedia', align: 'right' },
    { key: 'cost', label: 'Biaya/unit', align: 'right' }, { key: 'value', label: 'Nilai stok', align: 'right' },
  ],
  rows: rows.value.map(row => ({
    sku: row.sku, product: row.product_name, location: row.location_name,
    batch: batchLabel(row), quantity: number(row.quantity_available),
    cost: currency(row.unit_cost), value: currency(row.stock_value),
  })),
  totals: [
    { label: 'Nilai persediaan total', value: currency(summary.value?.stock_value) },
    { label: 'Qty di tangan', value: number(summary.value?.quantity_on_hand) },
    { label: 'Metode FIFO', value: currency(summary.value?.fifo_stock_value) },
    { label: 'Metode Average', value: currency(summary.value?.weighted_average_stock_value) },
  ],
  footer: 'Laporan penilaian persediaan. Rincian tabel mengikuti halaman dan filter yang sedang ditampilkan; ringkasan mengikuti agregat hasil backend.',
}))
const pagination = ref<InventoryPagination>({
  page: 1, per_page: 25, total: 0, total_pages: 0, has_next: false, has_prev: false,
})

function number(value: unknown): string {
  const parsed = Number(value ?? 0)
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(Number.isFinite(parsed) ? parsed : 0)
}
function currency(value: unknown): string {
  const parsed = Number(value ?? 0)
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number.isFinite(parsed) ? parsed : 0)
}
function batchLabel(row: StockValuationRow): string {
  return row.serial_number || row.lot_code || row.batch_number || (row.batch_id == null ? 'Tanpa batch' : `Batch #${row.batch_id}`)
}

async function loadData(): Promise<void> {
  const current = ++requestId
  loading.value = true
  try {
    const result: StockValuationResult = await inventoryService.getStockValuation({
      page: page.value,
      per_page: perPage.value,
      search: search.value.trim() || undefined,
      location_id: locationId.value ?? undefined,
      exact_location: exactLocation.value,
    })
    if (current !== requestId) return
    rows.value = result.items ?? []
    summary.value = result.summary ?? null
    pagination.value = result.pagination
    page.value = result.pagination.page
  } catch (error: unknown) {
    if (current !== requestId) return
    toast.error(getApiErrorMessage(error))
  } finally {
    if (current === requestId) loading.value = false
  }
}
function applyFilters(): void {
  page.value = 1
  void loadData()
}
function resetFilters(): void {
  search.value = ''
  locationId.value = null
  exactLocation.value = false
  page.value = 1
  void loadData()
}
function changePage(next: number): void {
  if (next < 1 || next > pagination.value.total_pages || next === page.value) return
  page.value = next
  void loadData()
}
function changePageSize(value: number): void {
  if (![10, 25, 50, 100].includes(value) || value === perPage.value) return
  perPage.value = value
  page.value = 1
  void loadData()
}
onMounted(() => { void loadData() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[.16em] text-primary-600">Inventory / Cost Accounting</p>
        <h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Stock Valuation</h1>
        <p class="mt-1 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
          Nilai persediaan berdasarkan metode costing produk, saldo lokasi, dan layer biaya yang masih tersisa.
        </p>
      </div>
      <div class="flex items-center gap-2"><PrintDocumentButton :renderer="renderInventoryDocument" :document="printValuationDocument" purpose="report" label="Cetak laporan" /><button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadData">
        <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Muat ulang
      </button></div>
    </header>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-sm text-slate-500">Nilai persediaan <Wallet class="size-5" /></div>
        <p class="mt-2 text-xl font-bold text-slate-900 dark:text-white">{{ currency(summary?.stock_value) }}</p>
        <p class="mt-1 text-xs text-slate-500">Mengikuti metode costing tiap produk</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-sm text-slate-500">Kuantitas di tangan <Boxes class="size-5" /></div>
        <p class="mt-2 text-xl font-bold text-slate-900 dark:text-white">{{ number(summary?.quantity_on_hand) }}</p>
        <p class="mt-1 text-xs text-slate-500">{{ number(summary?.product_count) }} produk memiliki saldo</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-sm text-slate-500">Nilai FIFO</p>
        <p class="mt-2 text-xl font-bold text-slate-900 dark:text-white">{{ currency(summary?.fifo_stock_value) }}</p>
        <p class="mt-1 text-xs text-slate-500">{{ number(summary?.fifo_product_count) }} produk menggunakan FIFO</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-sm text-slate-500">Nilai Average</p>
        <p class="mt-2 text-xl font-bold text-slate-900 dark:text-white">{{ currency(summary?.weighted_average_stock_value) }}</p>
        <p class="mt-1 text-xs text-slate-500">{{ number(summary?.weighted_average_product_count) }} produk menggunakan Average</p>
      </article>
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid gap-3 md:grid-cols-12 md:items-end">
        <div class="md:col-span-4">
          <InventoryLocationSelect :model-value="locationId" :disabled="loading" @update:model-value="locationId = $event" />
        </div>
        <div class="md:col-span-4">
          <label for="valuation-search" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Cari produk</label>
          <input id="valuation-search" v-model="search" type="search" placeholder="Nama, SKU, barcode" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" @keyup.enter="applyFilters" />
        </div>
        <div class="flex flex-wrap items-center gap-3 md:col-span-4">
          <label class="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input v-model="exactLocation" type="checkbox" class="rounded border-slate-300" />
            Lokasi ini saja
          </label>
          <button type="button" :disabled="loading" class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" @click="applyFilters"><Search class="size-4" /> Terapkan</button>
          <button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700" @click="resetFilters"><RotateCcw class="size-4" /> Reset</button>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-white">Rincian valuasi persediaan</h2>
          <p class="text-xs text-slate-500">Per produk, lokasi, dan identitas batch. Layer digunakan sebagai dasar nilai FIFO.</p>
        </div>
        <p class="text-xs text-slate-500">Saldo per produk, lokasi, dan batch</p>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-[1350px] w-full text-sm">
          <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950">
            <tr>
              <th class="px-4 py-3">Produk</th><th class="px-4 py-3">Lokasi</th><th class="px-4 py-3">Batch / Serial</th>
              <th class="px-4 py-3 text-right">Qty on hand</th><th class="px-4 py-3 text-right">Reserved</th><th class="px-4 py-3 text-right">Unit cost</th>
              <th class="px-4 py-3 text-right">Nilai stok</th><th class="px-4 py-3">Costing</th><th class="px-4 py-3">Issue</th><th class="px-4 py-3">Rekonsiliasi layer</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading"><td colspan="10" class="px-4 py-10 text-center text-slate-500">Memuat data valuasi...</td></tr>
            <tr v-else-if="!rows.length"><td colspan="10" class="px-4 py-10 text-center text-slate-500">Tidak ada saldo persediaan untuk filter ini.</td></tr>
            <tr v-for="row in rows" v-else :key="row.balance_id" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td class="px-4 py-3"><p class="font-medium text-slate-900 dark:text-white">{{ row.product_name }}</p><p class="text-xs text-slate-500">{{ row.sku }} · {{ row.barcode || 'Tanpa barcode' }}</p></td>
              <td class="px-4 py-3"><p>{{ row.location_name }}</p><p class="text-xs text-slate-500">{{ row.location_code }}</p></td>
              <td class="px-4 py-3"><p>{{ batchLabel(row) }}</p><p v-if="row.expired_at" class="text-xs text-slate-500">Exp: {{ row.expired_at }}</p></td>
              <td class="px-4 py-3 text-right tabular-nums">{{ number(row.quantity_on_hand) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ number(row.quantity_reserved) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ currency(row.unit_cost) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums">{{ currency(row.stock_value) }}</td>
              <td class="px-4 py-3"><span class="rounded-full bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-950 dark:text-sky-300">{{ row.costing_method === 'weighted_average' ? 'Average' : 'FIFO' }}</span></td>
              <td class="px-4 py-3"><span class="text-xs font-medium uppercase">{{ row.issue_strategy }}</span><p class="text-xs text-slate-500">Layer: {{ number(row.layer_count) }}</p></td>
              <td class="px-4 py-3">
                <span v-if="row.valuation_status === 'reconciled'" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"><CheckCircle2 class="size-4" /> Seimbang</span>
                <span v-else class="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400"><AlertTriangle class="size-4" /> Selisih {{ number(row.quantity_reconciliation_difference) }}</span>
                <p class="text-xs text-slate-500">Layer qty {{ number(row.layer_quantity) }}</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="px-4 py-3">
        <TablePaginationBar
          :current-page="pagination.page"
          :total-pages="pagination.total_pages"
          :total-items="pagination.total"
          :per-page="pagination.per_page"
          :loading="loading"
          item-label="saldo persediaan"
          @update:page="changePage"
          @update:perPage="changePageSize"
        />
      </div>
    </section>
    <p class="text-xs text-slate-500">
      FEFO adalah strategi pengeluaran stok berdasarkan tanggal kedaluwarsa, bukan metode costing. Nilai persediaan tetap mengikuti FIFO atau Average sesuai kebijakan produk.
    </p>
  </section>
</template>
