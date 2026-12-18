<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { RefreshCw, Search, FileSpreadsheet, FileText, RotateCcw, ClipboardList } from 'lucide-vue-next'

import InventoryStockTable from '../components/InventoryStockTable.vue'
import InventoryStockCard from '../components/InventoryStockCard.vue'
import InventoryLocationSelect from '../components/InventoryLocationSelect.vue'
import { inventoryService } from '../services/inventoryService'
import type { InventoryPagination, StockOverview, StockValuationSummary } from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

const toast = useToast()

const rows = ref<StockOverview[]>([])
const valuationSummary = ref<StockValuationSummary | null>(null)
const loading = ref(false)
const exporting = ref(false)
const search = ref('')
const locationId = ref<number | null>(null)
const page = ref(1)
const perPage = ref(10)
let latestRequestId = 0

const pagination = ref<InventoryPagination>({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 0,
  has_next: false,
  has_prev: false,
})

async function loadData(): Promise<void> {
  const requestId = ++latestRequestId
  loading.value = true

  try {
    const result = await inventoryService.getStockOverview({
      page: page.value,
      per_page: perPage.value,
      search: search.value.trim() || undefined,
      location_id: locationId.value ?? undefined,
    })

    // Ignore stale responses when users change filters quickly.
    if (requestId !== latestRequestId) return

    rows.value = result.items ?? []
    valuationSummary.value = result.summary ?? null
    pagination.value = result.pagination
    page.value = result.pagination.page
  } catch (error: unknown) {
    if (requestId !== latestRequestId) return

    console.error('Gagal memuat ringkasan stok:', error)
    toast.error(getApiErrorMessage(error))
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

function getExportFilters() {
  return {
    search: search.value.trim() || undefined,
    location_id: locationId.value ?? undefined,
  }
}

function saveExportBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = `ringkasan-stok.${extension}`

  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportStockOverview(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value) return

  exporting.value = true

  try {
    const blob =
      format === 'csv'
        ? await inventoryService.downloadStockOverviewCsv(getExportFilters())
        : await inventoryService.downloadStockOverviewExcel(getExportFilters())

    saveExportBlob(blob, format === 'csv' ? 'csv' : 'xlsx')
    toast.success(`Ekspor ringkasan stok ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    exporting.value = false
  }
}

async function printStockOverview(): Promise<void> {
  if (loading.value || exporting.value) return

  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Jendela PDF diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }

  exporting.value = true

  try {
    printWindow.document.write(
      '<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan ringkasan stok...</body></html>'
    )
    printWindow.document.close()

    const blob = await inventoryService.downloadStockOverviewPdf(getExportFilters())
    const url = URL.createObjectURL(blob)
    printWindow.location.href = url
    printWindow.addEventListener('unload', () => URL.revokeObjectURL(url), { once: true })
  } catch (error: unknown) {
    printWindow.close()
    toast.error(getApiErrorMessage(error))
  } finally {
    exporting.value = false
  }
}

function changeLocation(value: number | null): void {
  locationId.value = value
  page.value = 1
  void loadData()
}

function searchData(): void {
  page.value = 1
  void loadData()
}

function resetFilters(): void {
  search.value = ''
  locationId.value = null
  page.value = 1
  void loadData()
}

function changePage(nextPage: number): void {
  if (nextPage < 1 || nextPage > pagination.value.total_pages || nextPage === page.value) return

  page.value = nextPage
  void loadData()
}

function changePerPage(value: string | number): void {
  const nextValue = Number(value)
  if (![10, 25, 50].includes(nextValue)) return

  perPage.value = nextValue
  page.value = 1
  void loadData()
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <section class="w-full space-y-5">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 class="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">Ringkasan Stok & Valuasi</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Pantau kuantitas dan nilai persediaan berdasarkan lokasi serta metode costing produk.
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <RouterLink
          to="/inventory/stock-adjustment"
          class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ClipboardList class="h-4 w-4" />
          Stock Adjustment
        </RouterLink>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          :disabled="loading || exporting"
          @click="printStockOverview"
        >
          <FileText class="h-4 w-4" />
          PDF
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          :disabled="loading || exporting"
          @click="exportStockOverview('csv')"
        >
          <FileText class="h-4 w-4" />
          CSV
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          :disabled="loading || exporting"
          @click="exportStockOverview('excel')"
        >
          <FileSpreadsheet class="h-4 w-4" />
          Excel
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="loading || exporting"
          @click="loadData"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          Muat ulang
        </button>
      </div>
    </header>

    <InventoryStockCard :items="rows" :total-products="pagination.total" :summary="valuationSummary" :loading="loading" />

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5">
        <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
          <div class="md:col-span-4">
            <InventoryLocationSelect
              :model-value="locationId"
              :disabled="loading || exporting"
              @update:model-value="changeLocation"
            />
          </div>

          <div class="md:col-span-5">
            <label for="stock-overview-search" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Cari produk
            </label>
            <input
              id="stock-overview-search"
              v-model="search"
              type="search"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              placeholder="Nama, SKU, atau barcode"
              :disabled="loading || exporting"
              @keyup.enter="searchData"
            />
          </div>

          <div class="md:col-span-3">
            <label for="stock-overview-page-size" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Baris per halaman
            </label>
            <select
              id="stock-overview-page-size"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              :value="perPage"
              :disabled="loading || exporting"
              @change="changePerPage(($event.target as HTMLSelectElement).value)"
            >
              <option :value="10">10</option>
              <option :value="25">25</option>
              <option :value="50">50</option>
            </select>
          </div>

          <div class="flex gap-2 md:col-span-12 md:justify-end">
            <button
              type="button"
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              :disabled="loading || exporting"
              @click="searchData"
            >
              <Search class="h-4 w-4" />
              Terapkan filter
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              :disabled="loading || exporting || (!search && locationId === null)"
              @click="resetFilters"
            >
              <RotateCcw class="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>
      </div>

      <div class="p-4 sm:p-5">
        <InventoryStockTable :items="rows" :loading="loading" :page="page" :per-page="perPage" />

        <div
          v-if="pagination.total > 0"
          class="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <p class="text-sm text-slate-500 dark:text-slate-400">
            Menampilkan {{ rows.length }} dari {{ pagination.total }} produk
            <span class="mx-1 text-slate-300 dark:text-slate-600">·</span>
            Halaman {{ pagination.page }} dari {{ pagination.total_pages }}
          </p>

          <nav class="flex items-center gap-2" aria-label="Navigasi halaman ringkasan stok">
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              :disabled="!pagination.has_prev || loading || exporting"
              @click="changePage(page - 1)"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              :disabled="!pagination.has_next || loading || exporting"
              @click="changePage(page + 1)"
            >
              Berikutnya
            </button>
          </nav>
        </div>
        <p
          v-else-if="!loading"
          class="border-t border-slate-100 pt-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400"
        >
          Tidak ada produk yang sesuai dengan filter.
        </p>
      </div>
    </section>
  </section>
</template>
