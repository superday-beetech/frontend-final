<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RefreshCw, Search, AlertTriangle, CheckCircle2, Boxes, Wallet, Layers3 } from 'lucide-vue-next'

import InventoryLocationSelect from '../components/InventoryLocationSelect.vue'
import { inventoryService } from '../services/inventoryService'
import type {
  InventoryPagination,
  StockValuationResult,
  StockValuationRow,
  StockValuationSummary,
} from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

const toast = useToast()
const rows = ref<StockValuationRow[]>([])
const summary = ref<StockValuationSummary | null>(null)
const loading = ref(false)
const search = ref('')
const locationId = ref<number | null>(null)
const page = ref(1)
const perPage = ref(25)
let requestId = 0

const pagination = ref<InventoryPagination>({
  page: 1,
  per_page: 25,
  total: 0,
  total_pages: 0,
  has_next: false,
  has_prev: false,
})

const reconciliationCount = computed(() =>
  rows.value.filter((row) => row.valuation_status === 'needs_reconciliation').length,
)

function number(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatQuantity(value: number | string): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(number(value))
}

function formatCurrency(value: number | string): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 2,
  }).format(number(value))
}

async function loadData(): Promise<void> {
  const currentRequest = ++requestId
  loading.value = true
  try {
    const result: StockValuationResult = await inventoryService.getStockValuation({
      page: page.value,
      per_page: perPage.value,
      search: search.value.trim() || undefined,
      location_id: locationId.value ?? undefined,
    })
    if (currentRequest !== requestId) return
    rows.value = result.items ?? []
    summary.value = result.summary ?? null
    pagination.value = result.pagination
    page.value = result.pagination.page
  } catch (error: unknown) {
    if (currentRequest !== requestId) return
    toast.error(getApiErrorMessage(error))
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

function applySearch(): void {
  page.value = 1
  void loadData()
}

function changeLocation(value: number | null): void {
  locationId.value = value
  page.value = 1
  void loadData()
}

function changePage(next: number): void {
  if (next < 1 || next > pagination.value.total_pages || next === page.value) return
  page.value = next
  void loadData()
}

function resetFilters(): void {
  search.value = ''
  locationId.value = null
  page.value = 1
  void loadData()
}

onMounted(() => void loadData())
</script>

<template>
  <section class="w-full space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 class="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">Stock Valuation</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Nilai persediaan per produk, lokasi, dan batch berdasarkan metode costing yang aktif.
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="loading"
        @click="loadData"
      >
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        Muat ulang
      </button>
    </header>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
          <span>Nilai persediaan</span><Wallet class="h-4 w-4" />
        </div>
        <p class="mt-2 text-xl font-semibold text-slate-900 dark:text-white">{{ formatCurrency(summary?.stock_value ?? 0) }}</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
          <span>Qty on hand</span><Boxes class="h-4 w-4" />
        </div>
        <p class="mt-2 text-xl font-semibold text-slate-900 dark:text-white">{{ formatQuantity(summary?.quantity_on_hand ?? 0) }}</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
          <span>Produk dinilai</span><Layers3 class="h-4 w-4" />
        </div>
        <p class="mt-2 text-xl font-semibold text-slate-900 dark:text-white">{{ summary?.product_count ?? 0 }}</p>
        <p class="mt-1 text-xs text-slate-500">FIFO {{ summary?.fifo_product_count ?? 0 }} · Average {{ summary?.weighted_average_product_count ?? 0 }}</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
          <span>Perlu rekonsiliasi</span><AlertTriangle class="h-4 w-4" />
        </div>
        <p class="mt-2 text-xl font-semibold" :class="reconciliationCount ? 'text-amber-600' : 'text-emerald-600'">{{ reconciliationCount }}</p>
        <p class="mt-1 text-xs text-slate-500">Selisih balance dengan cost layer pada halaman ini</p>
      </article>
    </div>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 gap-3 border-b border-slate-200 p-4 dark:border-slate-800 md:grid-cols-12">
        <div class="md:col-span-4">
          <InventoryLocationSelect
            :model-value="locationId"
            :disabled="loading"
            @update:model-value="changeLocation"
          />
        </div>
        <div class="md:col-span-5">
          <label for="valuation-search" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Cari produk</label>
          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="valuation-search"
              v-model="search"
              type="search"
              class="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Nama, SKU, atau barcode"
              :disabled="loading"
              @keyup.enter="applySearch"
            />
          </div>
        </div>
        <div class="flex items-end gap-2 md:col-span-3">
          <button type="button" class="flex-1 rounded-lg bg-primary-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="applySearch">Cari</button>
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading" @click="resetFilters">Reset</button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3 text-left">Produk</th>
              <th class="px-4 py-3 text-left">Lokasi / Batch</th>
              <th class="px-4 py-3 text-right">Qty</th>
              <th class="px-4 py-3 text-right">Biaya / Unit</th>
              <th class="px-4 py-3 text-right">Nilai stok</th>
              <th class="px-4 py-3 text-left">Metode</th>
              <th class="px-4 py-3 text-left">Rekonsiliasi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="7" class="px-4 py-12 text-center text-slate-500">Memuat valuasi persediaan...</td>
            </tr>
            <tr v-else-if="rows.length === 0">
              <td colspan="7" class="px-4 py-12 text-center text-slate-500">Tidak ada saldo persediaan untuk filter ini.</td>
            </tr>
            <tr v-for="row in rows" :key="String(row.balance_id)" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td class="px-4 py-3">
                <p class="font-medium text-slate-900 dark:text-white">{{ row.product_name }}</p>
                <p class="mt-0.5 text-xs text-slate-500">{{ row.sku }}<span v-if="row.barcode"> · {{ row.barcode }}</span></p>
              </td>
              <td class="px-4 py-3">
                <p class="text-slate-800 dark:text-slate-200">{{ row.location_code }} — {{ row.location_name }}</p>
                <p class="mt-0.5 text-xs text-slate-500">{{ row.lot_code || row.serial_number || row.batch_number || 'Tanpa batch' }}<span v-if="row.expired_at"> · ED {{ row.expired_at }}</span></p>
              </td>
              <td class="px-4 py-3 text-right tabular-nums">
                <p class="font-medium text-slate-900 dark:text-white">{{ formatQuantity(row.quantity_on_hand) }}</p>
                <p class="mt-0.5 text-xs text-slate-500">Tersedia {{ formatQuantity(row.quantity_available) }} · Reservasi {{ formatQuantity(row.quantity_reserved) }}</p>
              </td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.unit_cost) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(row.stock_value) }}</td>
              <td class="px-4 py-3">
                <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">{{ row.costing_method === 'weighted_average' ? 'Weighted Average' : 'FIFO' }}</span>
                <p class="mt-1 text-xs text-slate-500">Issue {{ row.issue_strategy.toUpperCase() }}</p>
              </td>
              <td class="px-4 py-3">
                <span v-if="row.valuation_status === 'reconciled'" class="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCircle2 class="h-3.5 w-3.5" /> Cocok</span>
                <span v-else class="inline-flex items-center gap-1 text-xs font-medium text-amber-600"><AlertTriangle class="h-3.5 w-3.5" /> Selisih {{ formatQuantity(row.quantity_reconciliation_difference) }}</span>
                <p class="mt-1 text-xs text-slate-500">Layer {{ formatQuantity(row.layer_quantity) }} · {{ formatCurrency(row.layer_value) }}</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-slate-500">Menampilkan {{ rows.length }} dari {{ pagination.total }} saldo · Halaman {{ pagination.page }} / {{ Math.max(1, pagination.total_pages) }}</p>
        <div class="flex items-center gap-2">
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200" :disabled="loading || !pagination.has_prev" @click="changePage(page - 1)">Sebelumnya</button>
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200" :disabled="loading || !pagination.has_next" @click="changePage(page + 1)">Berikutnya</button>
        </div>
      </footer>
    </section>
  </section>
</template>
