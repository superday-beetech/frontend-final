<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { useToast } from '@/shared/composables/useToast'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import PosReceipt from '../components/pos/receipt/PosReceipt.vue'
import { getApiErrorMessage } from '@/core/api/errors'
import { formatCurrency, formatDateTime } from '../utils/format'
import { salesService } from '../services/salesService'
import type { Sale, SaleStatus } from '../types/sales'

const route = useRoute()
const toast = useToast()
const props = defineProps<{ posMode?: boolean; activeShiftId?: number | null }>()

const reportMode = computed(() => route.query.mode === 'report')
const posMode = computed(() => props.posMode === true || route.query.mode === 'pos')
const loading = ref(false)
const exporting = ref(false)
const sales = ref<Sale[]>([])
const selectedSale = ref<Sale | null>(null)
const detailLoading = ref(false)
const receiptSale = ref<Sale | null>(null)
const receiptPaperWidth = ref<'58' | '80'>('80')
const receiptTemplateId = ref<number | null>(null)
const receiptCopies = ref(1)
const filters = reactive({ search: '', status: '', date_from: '', date_to: '', cashier_id: '', shift_id: '' })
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
    if (posMode.value && !props.activeShiftId) {
      sales.value = []
      pagination.current_page = 1
      pagination.total = 0
      pagination.last_page = 1
      selectedSale.value = null
      return
    }
    const result = await salesService.getSales({
      page,
      per_page: pagination.per_page,
      ...(posMode.value
        ? { shift_id: props.activeShiftId as number, cashier_scope: 'mine' as const }
        : {
            search: filters.search.trim() || undefined,
            status: filters.status || undefined,
            date_from: filters.date_from || undefined,
            date_to: filters.date_to || undefined,
            cashier_id: filters.cashier_id ? Number(filters.cashier_id) : undefined,
            shift_id: filters.shift_id ? Number(filters.shift_id) : undefined,
          }),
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
  filters.date_from = ''
  filters.date_to = ''
  filters.cashier_id = ''
  filters.shift_id = ''
  selectedSale.value = null
  if (!posMode.value) void loadSales(1)
}

async function reprintReceipt(sale: Sale): Promise<void> {
  if (detailLoading.value || sale.status !== 'posted') return
  detailLoading.value = true
  try {
    const detail = await salesService.getSale(sale.id, posMode.value ? { cashierScope: 'mine' } : {})
    if (detail.status !== 'posted') {
      toast.warning('Struk hanya dapat dicetak ulang untuk transaksi yang sudah selesai.')
      return
    }
    let printer: Record<string, unknown> = {}
    try { printer = JSON.parse(localStorage.getItem('pos.printer') ?? '{}') as Record<string, unknown> } catch { printer = {} }
    receiptPaperWidth.value = printer.paperWidth === '58' ? '58' : '80'
    const templateId = Number(printer.templateId)
    receiptTemplateId.value = Number.isSafeInteger(templateId) && templateId > 0 ? templateId : null
    receiptCopies.value = Math.min(5, Math.max(1, Math.trunc(Number(printer.copies) || 1)))
    receiptSale.value = detail
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat transaksi untuk cetak ulang struk.'))
  } finally {
    detailLoading.value = false
  }
}
async function openDetail(sale: Sale): Promise<void> {
  if (detailLoading.value) return
  if (selectedSale.value?.id === sale.id) { selectedSale.value = null; return }
  detailLoading.value = true
  try { selectedSale.value = await salesService.getSale(sale.id, posMode.value ? { cashierScope: 'mine' } : {}) }
  catch (error) { toast.error(getApiErrorMessage(error, 'Gagal memuat detail transaksi.')) }
  finally { detailLoading.value = false }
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
    const params = { search: filters.search.trim() || undefined, status: filters.status || undefined, date_from: filters.date_from || undefined, date_to: filters.date_to || undefined, cashier_id: filters.cashier_id ? Number(filters.cashier_id) : undefined, shift_id: filters.shift_id ? Number(filters.shift_id) : undefined, cashier_scope: posMode.value ? 'mine' as const : undefined }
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
      date_from: filters.date_from || undefined,
      date_to: filters.date_to || undefined,
      cashier_id: filters.cashier_id ? Number(filters.cashier_id) : undefined,
      shift_id: filters.shift_id ? Number(filters.shift_id) : undefined,
      cashier_scope: posMode.value ? 'mine' : undefined,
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
  if (!posMode.value || props.activeShiftId) void loadSales(1)
})

watch(() => props.activeShiftId, (shiftId, previousShiftId) => {
  if (!posMode.value || shiftId === previousShiftId) return
  selectedSale.value = null
  void loadSales(1)
})
</script>

<template>
  <div :class="posMode ? 'flex h-full min-h-0 flex-col gap-3 p-3' : 'space-y-5 p-4 md:p-6'">
    <header class="flex shrink-0 flex-wrap items-start justify-between gap-3">
      <div>
        <p class="text-xs font-bold uppercase tracking-widest text-primary-600">Penjualan</p>
        <h1 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">
          {{ posMode ? 'Riwayat Kasir' : reportMode ? 'Laporan Penjualan' : 'Riwayat Penjualan' }}
        </h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {{ posMode ? (props.activeShiftId ? 'Menampilkan transaksi pada shift kasir yang sedang aktif. Riwayat shift lain tersedia di Riwayat Penjualan umum.' : 'Buka shift kasir untuk melihat transaksi pada jam kerja aktif.') : 'Transaksi sesuai cakupan organisasi, unit, dan hak akses pengguna.' }}
        </p>
      </div>
      <div v-if="!posMode" class="flex flex-wrap gap-2">
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="printReport">Cetak / PDF</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="downloadReport('csv')">CSV</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="downloadReport('excel')">Excel</button>
      </div>
    </header>

    <section v-if="!posMode" class="shrink-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <input
          v-model="filters.search"
          type="search"
          placeholder="Cari nomor transaksi atau pelanggan..."
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          @keyup.enter="loadSales(1)"
        />
        <select v-model="filters.status" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" @change="loadSales(1)">
          <option v-for="option in visibleStatusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <label class="text-xs text-slate-500">Dari tanggal<input v-model="filters.date_from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
        <label class="text-xs text-slate-500">Sampai tanggal<input v-model="filters.date_to" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
        <label v-if="!posMode" class="text-xs text-slate-500">ID kasir<input v-model="filters.cashier_id" type="number" min="1" placeholder="Semua kasir" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
        <label v-if="!posMode" class="text-xs text-slate-500">ID shift<input v-model="filters.shift_id" type="number" min="1" placeholder="Semua shift" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
        <button type="button" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="loading || exporting" @click="loadSales(1)">Cari</button>
        <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="resetFilters">Reset</button>
      </div>
    </section>


    <section v-if="posMode && selectedSale" class="flex max-h-[42%] shrink-0 flex-col overflow-hidden rounded-xl border border-primary-200 bg-white shadow-sm dark:border-primary-900 dark:bg-slate-900">
      <header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div class="min-w-0">
          <p class="text-[10px] font-bold uppercase tracking-wider text-primary-600">Detail transaksi</p>
          <h2 class="truncate text-sm font-bold text-slate-900 dark:text-white">{{ selectedSale.sale_number }}</h2>
        </div>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700" :disabled="detailLoading" @click="selectedSale = null">Tutup detail</button>
      </header>
      <div class="grid gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2 xl:grid-cols-4">
        <div><span class="block text-slate-500">Tanggal</span><strong>{{ formatDateTime(selectedSale.sale_date) }}</strong></div>
        <div><span class="block text-slate-500">Pelanggan</span><strong>{{ selectedSale.customer_name || 'Pelanggan Umum' }}</strong></div>
        <div><span class="block text-slate-500">Kasir / Shift</span><strong>{{ selectedSale.cashier_user_id || selectedSale.created_by || '-' }} · {{ selectedSale.cashier_shift_number || 'Tanpa shift' }}</strong></div>
        <div><span class="block text-slate-500">Pembayaran</span><strong>{{ selectedSale.payment_status }} · {{ selectedSale.payment_method || selectedSale.settlement_mode || '-' }}</strong></div>
      </div>
      <div class="min-h-0 flex-1 overflow-auto">
        <table class="min-w-full text-xs">
          <thead class="sticky top-0 bg-white text-slate-500 dark:bg-slate-900"><tr><th class="px-4 py-2 text-left">Produk</th><th class="px-4 py-2 text-right">Qty</th><th class="px-4 py-2 text-right">Harga</th><th class="px-4 py-2 text-right">Diskon</th><th class="px-4 py-2 text-right">Subtotal</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in selectedSale.items || []" :key="item.id"><td class="px-4 py-2"><strong>{{ item.product_name || item.sku || ('Produk #' + item.product_id) }}</strong><span class="block text-[10px] text-slate-500">{{ item.sku || '-' }} · {{ item.unit_name || item.unit_abbreviation || '-' }}</span></td><td class="px-4 py-2 text-right tabular-nums">{{ item.quantity }}</td><td class="px-4 py-2 text-right tabular-nums">{{ formatCurrency(item.unit_price) }}</td><td class="px-4 py-2 text-right tabular-nums">{{ formatCurrency(item.discount_amount) }}</td><td class="px-4 py-2 text-right font-semibold tabular-nums">{{ formatCurrency(item.subtotal) }}</td></tr>
            <tr v-if="!selectedSale.items?.length"><td colspan="5" class="px-4 py-5 text-center text-slate-500">Detail item tidak tersedia.</td></tr>
          </tbody>
          <tfoot class="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
            <tr><td colspan="4" class="px-4 py-1.5 text-right">Subtotal</td><td class="px-4 py-1.5 text-right">{{ formatCurrency(selectedSale.subtotal) }}</td></tr>
            <tr><td colspan="4" class="px-4 py-1.5 text-right">Diskon transaksi</td><td class="px-4 py-1.5 text-right">{{ formatCurrency(selectedSale.discount_amount) }}</td></tr>
            <tr><td colspan="4" class="px-4 py-1.5 text-right">Pajak</td><td class="px-4 py-1.5 text-right">{{ formatCurrency(selectedSale.tax_amount) }}</td></tr>
            <tr><td colspan="4" class="px-4 py-1.5 text-right">Total</td><td class="px-4 py-1.5 text-right font-extrabold">{{ formatCurrency(selectedSale.total_amount) }}</td></tr>
            <tr><td colspan="4" class="px-4 py-1.5 text-right">Dibayar · Kembalian</td><td class="px-4 py-1.5 text-right">{{ formatCurrency(selectedSale.paid_amount) }} · {{ formatCurrency(selectedSale.change_amount) }}</td></tr>
          </tfoot>
        </table>
      </div>
    </section>
    <section :class="posMode ? 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900' : 'overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 text-sm dark:border-slate-800">
        <span class="font-semibold text-slate-800 dark:text-slate-100">Daftar transaksi</span>
        <span class="text-xs text-slate-500">{{ firstRow }}–{{ lastRow }} dari {{ pagination.total }} transaksi</span>
      </div>
      <div :class="posMode ? 'min-h-0 flex-1 overflow-auto' : 'overflow-x-auto'">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <tr>
              <th class="px-4 py-3 text-left">Nomor</th>
              <th class="px-4 py-3 text-left">Tanggal</th>
              <th class="px-4 py-3 text-left">Pelanggan</th>
              <th class="px-4 py-3 text-left">Kasir / Shift</th>
              <th class="px-4 py-3 text-right">Total</th>
              <th class="px-4 py-3 text-right">Dibayar</th>
              <th class="px-4 py-3 text-left">Pembayaran</th>
              <th class="px-4 py-3 text-center">Status</th>
              <th class="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading"><td colspan="9" class="px-4 py-10 text-center text-slate-500">Memuat transaksi...</td></tr>
            <tr v-else-if="sales.length === 0"><td colspan="9" class="px-4 py-10 text-center text-slate-500">Tidak ada transaksi sesuai filter.</td></tr>
            <tr v-for="sale in sales" :key="sale.id" class="text-slate-700 dark:text-slate-200">
              <td class="whitespace-nowrap px-4 py-3 font-semibold">{{ sale.sale_number }}</td>
              <td class="whitespace-nowrap px-4 py-3">{{ formatDateTime(sale.sale_date) }}</td>
              <td class="px-4 py-3">{{ sale.customer_name || 'Pelanggan Umum' }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-xs">{{ sale.cashier_user_id || sale.created_by ? 'Kasir #' + (sale.cashier_user_id || sale.created_by) : '-' }}<span class="block text-slate-500">{{ sale.cashier_shift_number || (sale.cashier_shift_id ? 'Shift #' + sale.cashier_shift_id : 'Tanpa shift') }}</span></td>
              <td class="whitespace-nowrap px-4 py-3 text-right font-semibold">{{ formatCurrency(sale.total_amount) }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-right">{{ formatCurrency(sale.paid_amount) }}</td>
              <td class="whitespace-nowrap px-4 py-3">{{ sale.payment_method || sale.settlement_mode || '-' }}</td>
              <td class="px-4 py-3 text-center"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="statusClass(sale.status)">{{ statusLabel(sale.status) }}</span></td>
              <td class="px-4 py-3 text-center">
  <div class="inline-flex items-center gap-3">
    <button type="button" class="font-semibold text-primary-600 hover:underline" :disabled="detailLoading" @click="openDetail(sale)">{{ selectedSale?.id === sale.id ? 'Tutup' : 'Lihat' }}</button>
    <button v-if="posMode && sale.status === 'posted'" type="button" class="font-semibold text-emerald-700 hover:underline disabled:opacity-50 dark:text-emerald-400" :disabled="detailLoading" @click="reprintReceipt(sale)">Cetak Ulang</button>
  </div>
</td>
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
    <BaseModal
      v-if="!posMode"
      :open="!!selectedSale"
      :title="selectedSale ? 'Detail ' + selectedSale.sale_number : 'Detail Transaksi'"
      max-width="xl"
      centered
      :close-on-backdrop="!detailLoading"
      :close-on-escape="!detailLoading"
      :busy="detailLoading"
      @close="selectedSale = null"
    >
      <template v-if="selectedSale">
        <div class="mb-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60 sm:grid-cols-2 lg:grid-cols-3">
          <div><p class="text-xs text-slate-500">Tanggal</p><p class="font-semibold">{{ formatDateTime(selectedSale.sale_date) }}</p></div>
          <div><p class="text-xs text-slate-500">Pelanggan</p><p class="font-semibold">{{ selectedSale.customer_name || 'Pelanggan Umum' }}</p></div>
          <div><p class="text-xs text-slate-500">Kasir / Shift</p><p class="font-semibold">{{ selectedSale.cashier_user_id || selectedSale.created_by ? 'Kasir #' + (selectedSale.cashier_user_id || selectedSale.created_by) : '-' }} · {{ selectedSale.cashier_shift_number || 'Tanpa shift' }}</p></div>
          <div><p class="text-xs text-slate-500">Status</p><p class="font-semibold">{{ statusLabel(selectedSale.status) }}</p></div>
          <div><p class="text-xs text-slate-500">Status pembayaran</p><p class="font-semibold">{{ selectedSale.payment_status || '-' }}</p></div>
          <div><p class="text-xs text-slate-500">Metode pembayaran</p><p class="font-semibold">{{ selectedSale.payment_method || selectedSale.settlement_mode || '-' }}</p></div>
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table class="min-w-full text-sm">
            <thead class="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <tr><th class="px-3 py-3 text-left">Produk</th><th class="px-3 py-3 text-right">Qty</th><th class="px-3 py-3 text-right">Harga</th><th class="px-3 py-3 text-right">Subtotal</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-for="item in selectedSale.items || []" :key="item.id">
                <td class="px-3 py-3">{{ item.product_name || item.sku || ('Produk #' + item.product_id) }}</td>
                <td class="px-3 py-3 text-right tabular-nums">{{ item.quantity }}</td>
                <td class="px-3 py-3 text-right tabular-nums">{{ formatCurrency(item.unit_price) }}</td>
                <td class="px-3 py-3 text-right font-medium tabular-nums">{{ formatCurrency(item.subtotal) }}</td>
              </tr>
              <tr v-if="!selectedSale.items?.length"><td colspan="4" class="px-3 py-8 text-center text-slate-500">Detail item tidak tersedia.</td></tr>
            </tbody>
            <tfoot class="bg-slate-50 dark:bg-slate-800/60">
              <tr><td colspan="3" class="px-3 py-3 text-right font-semibold">Total</td><td class="px-3 py-3 text-right font-bold">{{ formatCurrency(selectedSale.total_amount) }}</td></tr>
              <tr><td colspan="3" class="px-3 py-2 text-right text-slate-500">Dibayar</td><td class="px-3 py-2 text-right">{{ formatCurrency(selectedSale.paid_amount) }}</td></tr>
            </tfoot>
          </table>
        </div>
      </template>
    </BaseModal>
    <PosReceipt
      v-if="posMode && receiptSale"
      :sale="receiptSale"
      :workspace="'ACN'"
      :cashier="receiptSale.cashier_user_id || receiptSale.created_by ? 'Kasir #' + (receiptSale.cashier_user_id || receiptSale.created_by) : 'Kasir'"
      :paper-width="receiptPaperWidth"
      :template-id="receiptTemplateId"
      :copies="receiptCopies"
      @close="receiptSale = null"
    />
  </div>
</template>
