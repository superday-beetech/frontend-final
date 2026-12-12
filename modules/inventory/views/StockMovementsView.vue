<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RefreshCw, Search } from 'lucide-vue-next'
import { inventoryService } from '../services/inventoryService'
import type { InventoryPagination, StockMovement } from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { formatNumber } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'
import { getApiErrorMessage } from '@/core/api/errors'

const toast = useToast()

const rows = ref<StockMovement[]>([])
const loading = ref(false)
const exporting = ref(false)

const search = ref('')
const movementType = ref('')
const dateFrom = ref('')
const dateTo = ref('')

const page = ref(1)
const perPage = ref(10)

const pagination = ref<InventoryPagination>({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 0,
  has_next: false,
  has_prev: false,
})

async function loadData(): Promise<void> {
  loading.value = true

  try {
    const result = await inventoryService.getMovements({
      page: page.value,
      per_page: perPage.value,
      search: search.value.trim() || undefined,
      movement_type: movementType.value || undefined,
      date_from: dateFrom.value || undefined,
      date_to: dateTo.value || undefined,
    })

    rows.value = result.items ?? []
    pagination.value = result.pagination
  } catch (error) {
    console.error('Gagal memuat mutasi stok:', error)
    toast.error('Gagal memuat riwayat mutasi stok.')
  } finally {
    loading.value = false
  }
}

function getExportFilters() {
  return {
    search: search.value.trim() || undefined,
    movement_type: movementType.value || undefined,
    date_from: dateFrom.value || undefined,
    date_to: dateTo.value || undefined,
  }
}

function validateExportFilters(): boolean {
  if (dateFrom.value && dateTo.value && dateFrom.value > dateTo.value) {
    toast.error('Tanggal mulai tidak boleh melebihi tanggal akhir.')
    return false
  }
  return true
}

function saveExportBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mutasi-stok.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportMovements(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value || !validateExportFilters()) return
  exporting.value = true
  try {
    const blob =
      format === 'csv'
        ? await inventoryService.downloadMovementsCsv(getExportFilters())
        : await inventoryService.downloadMovementsExcel(getExportFilters())
    saveExportBlob(blob, format === 'csv' ? 'csv' : 'xlsx')
    toast.success(`Ekspor mutasi ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    exporting.value = false
  }
}

async function printMovements(): Promise<void> {
  if (loading.value || exporting.value || !validateExportFilters()) return
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Jendela PDF diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }
  exporting.value = true
  try {
    printWindow.document.write(
      '<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan laporan mutasi stok...</body></html>'
    )
    printWindow.document.close()
    const blob = await inventoryService.downloadMovementsPdf(getExportFilters())
    printWindow.location.href = URL.createObjectURL(blob)
  } catch (error: unknown) {
    printWindow.close()
    toast.error(getApiErrorMessage(error))
  } finally {
    exporting.value = false
  }
}

function searchData(): void {
  page.value = 1
  loadData()
}

function resetFilters(): void {
  search.value = ''
  movementType.value = ''
  dateFrom.value = ''
  dateTo.value = ''
  page.value = 1
  loadData()
}

function changePage(nextPage: number): void {
  if (nextPage < 1 || nextPage > pagination.value.total_pages || nextPage === page.value) {
    return
  }

  page.value = nextPage
  loadData()
}

function changePerPage(value: number | string): void {
  perPage.value = Number(value)
  page.value = 1
  loadData()
}

function formatDate(value: string): string {
  if (!value) return '-'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

onMounted(loadData)
</script>

<template>
  <div class="w-full">
    <div class="d-md-flex items-center justify-between mb-4">
      <div>
        <h4 class="mb-1">Stock Movements</h4>
        <p class="text-slate-500 mb-0">Riwayat seluruh transaksi stok masuk dan keluar.</p>
      </div>

      <div class="flex flex-wrap gap-2 mt-3 mt-md-0">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 border border-slate-300 text-slate-700 hover:bg-slate-50"
          :disabled="loading || exporting"
          @click="printMovements"
        >
          Cetak / PDF
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 border border-slate-300 text-slate-700 hover:bg-slate-50"
          :disabled="loading || exporting"
          @click="exportMovements('csv')"
        >
          CSV
        </button>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 border border-slate-300 text-slate-700 hover:bg-slate-50"
          :disabled="loading || exporting"
          @click="exportMovements('excel')"
        >
          Excel
        </button>
        <button
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700"
          :disabled="loading || exporting"
          @click="loadData"
        >
          <RefreshCw class="size-4" />
          Refresh
        </button>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="p-5">
        <div class="grid grid-cols-12 g-3 items-end mb-3">
          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Cari Mutasi</label>
            <input
              v-model="search"
              type="search"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="SKU, produk, lot, serial, atau catatan..."
              @keyup.enter="searchData"
            />
          </div>

          <div class="col-span-12 md:col-span-2">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Jenis Mutasi</label>
            <select
              v-model="movementType"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">Semua</option>
              <option value="in">Stok Masuk</option>
              <option value="out">Stok Keluar</option>
            </select>
          </div>

          <div class="col-span-12 md:col-span-2">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Dari Tanggal</label>
            <input
              v-model="dateFrom"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div class="col-span-12 md:col-span-2">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Sampai Tanggal</label>
            <input
              v-model="dateTo"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div class="col-span-12 md:col-span-2">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Per Halaman</label>
            <select
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              :value="perPage"
              @change="changePerPage(($event.target as HTMLSelectElement).value)"
            >
              <option :value="10">10</option>
              <option :value="25">25</option>
              <option :value="50">50</option>
            </select>
          </div>

          <div class="col-span-12 flex gap-2">
            <button
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700"
              :disabled="loading"
              @click="searchData"
            >
              <Search class="size-4" />
              Terapkan Filter
            </button>

            <button
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200"
              :disabled="loading"
              @click="resetFilters"
            >
              Reset
            </button>
          </div>
        </div>

        <div class="w-full overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-slate-800/50">
            <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-950/70 dark:text-slate-400">
              <tr>
                <th class="whitespace-nowrap px-4 py-3">No.</th>
                <th class="whitespace-nowrap px-4 py-3">Tanggal</th>
                <th class="whitespace-nowrap px-4 py-3">Produk</th>
                <th class="whitespace-nowrap px-4 py-3">Lot / Serial</th>
                <th class="whitespace-nowrap px-4 py-3">Referensi</th>
                <th class="whitespace-nowrap px-4 py-3 text-right">Masuk</th>
                <th class="whitespace-nowrap px-4 py-3 text-right">Keluar</th>
                <th class="whitespace-nowrap px-4 py-3 text-right">Biaya / Unit</th>
                <th class="whitespace-nowrap px-4 py-3">Catatan</th>
              </tr>
            </thead>

            <tbody>
              <tr v-if="loading">
                <td colspan="9" class="px-4 py-8 text-center">
                  <div
                    class="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                  ></div>
                  Memuat mutasi stok...
                </td>
              </tr>

              <tr v-else-if="rows.length === 0">
                <td colspan="9" class="px-4 py-8 text-center text-slate-500">Riwayat mutasi stok tidak ditemukan.</td>
              </tr>

              <tr v-for="(item, index) in rows" :key="item.id">
                <td class="whitespace-nowrap px-4 py-3">{{ (page - 1) * perPage + index + 1 }}</td>

                <td class="whitespace-nowrap px-4 py-3">{{ formatDate(item.movement_date) }}</td>

                <td>
                  <div class="font-semibold">{{ item.product_name }}</div>
                  <small class="text-slate-500">{{ item.sku }}</small>
                </td>

                <td class="whitespace-nowrap px-4 py-3">{{ item.batch_number || item.lot_code || (item.batch_id ? `Lot #${item.batch_id}` : 'Tanpa lot') }}</td>

                <td>
                  <div>{{ item.reference_type }}</div>
                  <small class="text-slate-500">#{{ item.reference_id }}</small>
                </td>

                <td class="whitespace-nowrap px-4 py-3 text-right">
                  <span :class="Number(item.quantity_in) > 0 ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-slate-400'">
                    {{ formatNumber(item.quantity_in) }}
                  </span>
                </td>

                <td class="text-right">
                  <span :class="Number(item.quantity_out) > 0 ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-slate-400'">
                    {{ formatNumber(item.quantity_out) }}
                  </span>
                </td>

                <td class="text-right">
                  {{ formatCurrency(item.unit_cost) }}
                </td>

                <td>
                  <span class="text-slate-500">
                    {{ item.notes || '-' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="pagination.total > 0" class="mt-3 flex flex-wrap items-center justify-between gap-3">
          <small class="text-slate-500">
            Total {{ pagination.total }} mutasi · Halaman {{ pagination.page }} dari {{ pagination.total_pages }}
          </small>

          <div class="flex items-center gap-2">
            <button
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 border border-slate-300 text-slate-700 hover:bg-slate-50"
              :disabled="!pagination.has_prev || loading"
              @click="changePage(page - 1)"
            >
              Sebelumnya
            </button>
            <button
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 border border-slate-300 text-slate-700 hover:bg-slate-50"
              :disabled="!pagination.has_next || loading"
              @click="changePage(page + 1)"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
