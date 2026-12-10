<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'

import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import { formatCurrency, formatDateTime } from '../utils/format'
import { salesService } from '../services/salesService'
import type { Sale, SaleStatus } from '../types/sales'

const route = useRoute()
const toast = useToast()

const reportMode = computed(() => route.query.mode === 'report')
const loading = ref(false)
const exporting = ref(false)
const sales = ref<Sale[]>([])
const filters = reactive({ search: '', status: '' })
const pagination = reactive({ current_page: 1, per_page: 10, total: 0, last_page: 1 })

const statusOptions: Array<{ value: SaleStatus | ''; label: string }> = [
  { value: '', label: 'Semua status' },
  { value: 'posted', label: 'Selesai / Posted' },
  { value: 'draft', label: 'Draft' },
  { value: 'held', label: 'Ditahan' },
  { value: 'cancelled', label: 'Dibatalkan' },
]

const totalPages = computed(() => Math.max(1, pagination.last_page))
const firstRow = computed(() => pagination.total === 0 ? 0 : (pagination.current_page - 1) * pagination.per_page + 1)
const lastRow = computed(() => Math.min(pagination.current_page * pagination.per_page, pagination.total))

function statusClass(status: string): string {
  const classes: Record<string, string> = {
    posted: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    draft: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    held: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  }
  return classes[status] ?? 'bg-slate-100 text-slate-600'
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    posted: 'Posted',
    draft: 'Draft',
    held: 'Ditahan',
    cancelled: 'Dibatalkan',
  }
  return labels[status] ?? status
}

async function loadSales(page = 1): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    const result = await salesService.getSales({
      page,
      per_page: pagination.per_page,
      search: filters.search.trim() || undefined,
      status: filters.status || undefined,
    })
    if (!result || !Array.isArray(result.data) || !result.pagination) {
      throw new Error('Format daftar penjualan dari server tidak valid.')
    }
    sales.value = result.data
    pagination.current_page = result.pagination.current_page
    pagination.per_page = result.pagination.per_page
    pagination.total = result.pagination.total
    pagination.last_page = result.pagination.last_page
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat riwayat penjualan.'))
  } finally {
    loading.value = false
  }
}

function resetFilters(): void {
  filters.search = ''
  filters.status = ''
  void loadSales(1)
}

function saveBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `laporan-penjualan.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function downloadReport(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value) return
  exporting.value = true
  try {
    const params = { search: filters.search.trim() || undefined, status: filters.status || undefined }
    const blob = format === 'csv' ? await salesService.exportCsv(params) : await salesService.exportExcel(params)
    saveBlob(blob, format === 'csv' ? 'csv' : 'xlsx')
    toast.success(`Ekspor penjualan ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal mengekspor laporan penjualan.'))
  } finally {
    exporting.value = false
  }
}

async function printReport(): Promise<void> {
  if (loading.value || exporting.value) return
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Jendela PDF diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }
  exporting.value = true
  try {
    printWindow.document.write('<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan laporan penjualan...</body></html>')
    printWindow.document.close()
    const blob = await salesService.exportPdf({
      search: filters.search.trim() || undefined,
      status: filters.status || undefined,
    })
    const url = URL.createObjectURL(blob)
    printWindow.location.href = url
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    printWindow.close()
    toast.error(getApiErrorMessage(error, 'Gagal menyiapkan PDF penjualan.'))
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  void loadSales(1)
})
</script>

<template>
  <div class="space-y-5 p-4 md:p-6">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p class="text-xs font-bold uppercase tracking-widest text-primary-600">Penjualan</p>
        <h1 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">
          {{ reportMode ? 'Laporan Penjualan' : 'Riwayat Penjualan' }}
        </h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Transaksi sesuai cakupan organisasi, unit, dan hak akses pengguna.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="printReport">Cetak / PDF</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="downloadReport('csv')">CSV</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="downloadReport('excel')">Excel</button>
      </div>
    </header>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto_auto]">
        <input
          v-model="filters.search"
          type="search"
          placeholder="Cari nomor transaksi atau pelanggan..."
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          @keyup.enter="loadSales(1)"
        />
        <select v-model="filters.status" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" @change="loadSales(1)">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <button type="button" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="loading || exporting" @click="loadSales(1)">Cari</button>
        <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="resetFilters">Reset</button>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 text-sm dark:border-slate-800">
        <span class="font-semibold text-slate-800 dark:text-slate-100">Daftar transaksi</span>
        <span class="text-xs text-slate-500">{{ firstRow }}–{{ lastRow }} dari {{ pagination.total }} transaksi</span>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <tr>
              <th class="px-4 py-3 text-left">Nomor</th>
              <th class="px-4 py-3 text-left">Tanggal</th>
              <th class="px-4 py-3 text-left">Pelanggan</th>
              <th class="px-4 py-3 text-right">Total</th>
              <th class="px-4 py-3 text-right">Dibayar</th>
              <th class="px-4 py-3 text-left">Pembayaran</th>
              <th class="px-4 py-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading"><td colspan="7" class="px-4 py-10 text-center text-slate-500">Memuat transaksi...</td></tr>
            <tr v-else-if="sales.length === 0"><td colspan="7" class="px-4 py-10 text-center text-slate-500">Tidak ada transaksi sesuai filter.</td></tr>
            <tr v-for="sale in sales" :key="sale.id" class="text-slate-700 dark:text-slate-200">
              <td class="whitespace-nowrap px-4 py-3 font-semibold">{{ sale.sale_number }}</td>
              <td class="whitespace-nowrap px-4 py-3">{{ formatDateTime(sale.sale_date) }}</td>
              <td class="px-4 py-3">{{ sale.customer_name || 'Pelanggan Umum' }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-right font-semibold">{{ formatCurrency(sale.total_amount) }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-right">{{ formatCurrency(sale.paid_amount) }}</td>
              <td class="whitespace-nowrap px-4 py-3">{{ sale.payment_method || sale.settlement_mode || '-' }}</td>
              <td class="px-4 py-3 text-center"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="statusClass(sale.status)">{{ statusLabel(sale.status) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
        <span class="text-xs text-slate-500">Halaman {{ pagination.current_page }} dari {{ totalPages }}</span>
        <div class="flex gap-2">
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-slate-700" :disabled="loading || pagination.current_page <= 1" @click="loadSales(pagination.current_page - 1)">Sebelumnya</button>
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-slate-700" :disabled="loading || pagination.current_page >= totalPages" @click="loadSales(pagination.current_page + 1)">Berikutnya</button>
        </div>
      </footer>
    </section>
  </div>
</template>
