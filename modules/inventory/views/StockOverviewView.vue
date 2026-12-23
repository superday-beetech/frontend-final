<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { RefreshCw, Search, FileSpreadsheet, FileText, RotateCcw, ClipboardList, Boxes } from '@lucide/vue'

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
const loadError = ref('')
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
  loadError.value = ''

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
    loadError.value = getApiErrorMessage(error)
    rows.value = []
    valuationSummary.value = null
    pagination.value = { page: 1, per_page: perPage.value, total: 0, total_pages: 0, has_next: false, has_prev: false }
    toast.error(loadError.value)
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
  <main class="w-full space-y-5">
    <header class="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">Stock Overview</h1>
          <span class="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">Persediaan</span>
        </div>
        <p class="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Lihat jumlah stok yang dapat digunakan, nilai persediaan, dan barang kedaluwarsa berdasarkan lokasi kerja.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <RouterLink to="/inventory/stock-adjustment" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
          <ClipboardList class="h-4 w-4" />
          Penyesuaian stok
        </RouterLink>
        <details class="group relative">
          <summary class="inline-flex cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 [&::-webkit-details-marker]:hidden">
            <FileSpreadsheet class="h-4 w-4" />
            Ekspor
            <span class="text-xs text-slate-400 transition group-open:rotate-180">⌄</span>
          </summary>
          <div class="absolute right-0 z-20 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <button type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading || exporting" @click="exportStockOverview('excel')">
              <FileSpreadsheet class="h-4 w-4 text-emerald-600" /> Excel (.xlsx)
            </button>
            <button type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading || exporting" @click="exportStockOverview('csv')">
              <FileText class="h-4 w-4 text-sky-600" /> CSV
            </button>
            <div class="my-1 border-t border-slate-100 dark:border-slate-800" />
            <button type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading || exporting" @click="printStockOverview">
              <FileText class="h-4 w-4 text-rose-600" /> Cetak / PDF
            </button>
          </div>
        </details>
        <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50" :disabled="loading || exporting" @click="loadData">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          Perbarui
        </button>
      </div>
    </header>

    <section class="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/60" aria-label="Panduan membaca ringkasan stok">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm dark:bg-slate-800 dark:text-primary-300">
          <Boxes class="h-4.5 w-4.5" />
        </div>
        <div class="min-w-0">
          <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">Cara membaca posisi stok</p>
          <p class="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <strong class="font-semibold text-slate-700 dark:text-slate-300">Stok dapat digunakan</strong> adalah saldo yang tersedia untuk operasional.
            <strong class="font-semibold text-slate-700 dark:text-slate-300">Stok kedaluwarsa</strong> ditampilkan terpisah agar tidak keliru dipakai.
            <strong class="font-semibold text-slate-700 dark:text-slate-300">Nilai persediaan</strong> dihitung mengikuti metode biaya pada kebijakan masing-masing produk.
          </p>
        </div>
      </div>
    </section>

    <InventoryStockCard :items="rows" :total-products="pagination.total" :summary="valuationSummary" :loading="loading" />

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div class="mb-3">
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Filter persediaan</h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Persempit data berdasarkan lokasi atau identitas produk.</p>
        </div>
        <form class="grid grid-cols-1 items-end gap-3 lg:grid-cols-12" @submit.prevent="searchData">
          <div class="lg:col-span-4">
            <InventoryLocationSelect :model-value="locationId" :disabled="loading || exporting" @update:model-value="changeLocation" />
          </div>
          <div class="lg:col-span-5">
            <label for="stock-overview-search" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Cari produk</label>
            <input id="stock-overview-search" v-model="search" type="search" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800" placeholder="Nama produk, SKU, atau barcode" :disabled="loading || exporting" />
          </div>
          <div class="lg:col-span-3">
            <label for="stock-overview-page-size" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Tampilkan per halaman</label>
            <select id="stock-overview-page-size" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" :value="perPage" :disabled="loading || exporting" @change="changePerPage(($event.target as HTMLSelectElement).value)">
              <option :value="10">10 produk</option>
              <option :value="25">25 produk</option>
              <option :value="50">50 produk</option>
            </select>
          </div>
          <div class="flex flex-col-reverse gap-2 sm:flex-row lg:col-span-12 lg:justify-end">
            <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" :disabled="loading || exporting || (!search.trim() && locationId === null)" @click="resetFilters">
              <RotateCcw class="h-4 w-4" /> Bersihkan filter
            </button>
            <button type="submit" class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50" :disabled="loading || exporting">
              <Search class="h-4 w-4" /> Terapkan filter
            </button>
          </div>
        </form>
      </div>

      <div class="p-4 sm:p-5">
        <div v-if="loadError && !loading" class="rounded-2xl border border-rose-200 bg-rose-50/70 px-5 py-8 text-center dark:border-rose-900/60 dark:bg-rose-950/20">
          <p class="text-sm font-semibold text-rose-800 dark:text-rose-300">Ringkasan stok belum berhasil dimuat</p>
          <p class="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-rose-700/80 dark:text-rose-300/80">{{ loadError }}</p>
          <button type="button" class="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-900/30" @click="loadData">
            <RefreshCw class="h-4 w-4" /> Coba lagi
          </button>
        </div>
        <InventoryStockTable v-else :items="rows" :loading="loading" :page="page" :per-page="perPage" />
        <div v-if="!loadError && pagination.total > 0" class="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan <strong class="font-semibold text-slate-700 dark:text-slate-200">{{ rows.length }}</strong>
            dari <strong class="font-semibold text-slate-700 dark:text-slate-200">{{ pagination.total }}</strong> produk
            <span class="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
            Halaman {{ pagination.page }} dari {{ Math.max(pagination.total_pages, 1) }}
          </p>
          <nav class="flex items-center gap-2" aria-label="Navigasi halaman ringkasan stok">
            <button type="button" class="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="!pagination.has_prev || loading || exporting" @click="changePage(page - 1)">
              Sebelumnya
            </button>
            <button type="button" class="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="!pagination.has_next || loading || exporting" @click="changePage(page + 1)">
              Berikutnya
            </button>
          </nav>
        </div>
        <div v-else-if="!loading && !loadError" class="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center dark:border-slate-700">
          <p class="text-sm font-medium text-slate-700 dark:text-slate-200">Belum ada produk pada cakupan ini</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Ubah lokasi atau hapus kata kunci pencarian untuk melihat data lainnya.</p>
        </div>
      </div>
    </section>
  </main>
</template>
