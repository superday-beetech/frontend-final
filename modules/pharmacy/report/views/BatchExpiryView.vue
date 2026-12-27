<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import reportService, { type BatchExpiryFilter, type BatchExpiryItem, type BatchExpiryReport } from '../services/reportService'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatDate, formatNumber } from '@/core/utils/formatter'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderPharmacyDocument } from '@/modules/pharmacy/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

defineOptions({ name: 'BatchExpiryView' })

const toast = useToast()
const loading = ref(false)
const exporting = ref(false)
const report = ref<BatchExpiryReport | null>(null)
const printBatchExpiryDocument = computed<PrintDocumentData>(() => ({
  title: 'Laporan Batch & Kedaluwarsa Farmasi',
  number: 'BATCH-EXPIRY-' + new Date().toISOString().slice(0, 10),
  date: new Date().toLocaleDateString('id-ID'),
  status: 'Laporan',
  metadata: [
    { label: 'Kata kunci', value: filters.keyword || 'Semua produk' },
    { label: 'Status kedaluwarsa', value: filters.expiry_status },
    { label: 'Ambang hari', value: filters.days },
    { label: 'Hanya stok tersisa', value: filters.stock_only ? 'Ya' : 'Tidak' },
  ],
  columns: [
    { key: 'sku', label: 'SKU' }, { key: 'product', label: 'Produk' },
    { key: 'batch', label: 'Batch' }, { key: 'expiry', label: 'Kedaluwarsa' },
    { key: 'remaining', label: 'Sisa stok', align: 'right' },
    { key: 'cost', label: 'Biaya/unit', align: 'right' },
    { key: 'status', label: 'Status' },
  ],
  rows: (report.value?.items ?? []).map(item => ({
    sku: item.sku, product: item.product_name, batch: item.batch_number,
    expiry: formatDate(item.expired_at), remaining: formatNumber(item.quantity_remaining),
    cost: formatCurrency(item.unit_cost), status: item.expiry_status,
  })),
  footer: 'Laporan batch dan kedaluwarsa farmasi. Baris mengikuti halaman dan filter yang sedang ditampilkan.',
}))

const filters = reactive<BatchExpiryFilter>({
  keyword: '',
  expiry_status: 'all',
  days: 90,
  stock_only: 1,
  page: 1,
  per_page: 20,
})

async function loadReport(page = 1): Promise<void> {
  if (loading.value || exporting.value) return
  loading.value = true
  try {
    filters.page = page
    report.value = await reportService.getBatchExpiry(filters)
  } catch (error: any) {
    report.value = null
    toast.error(error?.response?.data?.message || error?.message || 'Gagal memuat laporan batch.')
  } finally {
    loading.value = false
  }
}

function exportFilters(): BatchExpiryFilter {
  const { page: _page, per_page: _perPage, ...params } = filters
  return params
}

function saveBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `batch-expiry-${new Date().toISOString().slice(0, 10)}.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function download(type: 'csv' | 'excel' | 'pdf'): Promise<void> {
  if (loading.value || exporting.value) return
  exporting.value = true
  try {
    const params = exportFilters()
    const blob = type === 'csv'
      ? await reportService.downloadBatchExpiryCsv(params)
      : type === 'excel'
        ? await reportService.downloadBatchExpiryExcel(params)
        : await reportService.downloadBatchExpiryPdf(params)
    saveBlob(blob, type === 'excel' ? 'xlsx' : type)
    toast.success('Laporan batch berhasil diunduh.')
  } catch (error: any) {
    toast.error(error?.response?.data?.message || error?.message || 'Gagal mengekspor laporan batch.')
  } finally {
    exporting.value = false
  }
}

async function printReport(): Promise<void> {
  if (loading.value || exporting.value) return
  const popup = window.open('', '_blank')
  if (!popup) {
    toast.error('Pop-up diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }
  popup.document.write('<!doctype html><html><body style="font-family:Arial;padding:24px">Menyiapkan PDF laporan batch...</body></html>')
  popup.document.close()
  exporting.value = true
  try {
    const blob = await reportService.downloadBatchExpiryPdf(exportFilters())
    await printerConfigurationService.printPdfForPurpose('report', blob, popup)
  } catch (error: any) {
    popup.close()
    toast.error(error?.response?.data?.message || error?.message || 'Gagal menyiapkan PDF.')
  } finally {
    exporting.value = false
  }
}

function changePage(page: number): void {
  const pagination = report.value?.pagination
  if (!pagination || page < 1 || page > pagination.total_pages) return
  loadReport(page)
}

function statusLabel(item: BatchExpiryItem): string {
  if (item.expiry_status === 'expired') return 'Kedaluwarsa'
  if (item.expiry_status === 'expiring') return 'Segera kedaluwarsa'
  return 'Aman'
}

onMounted(() => loadReport())
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h4 class="mb-1">Laporan Batch & Kedaluwarsa</h4>
        <p class="mb-0 text-sm text-slate-500">Pantau batch, sisa stok, dan tanggal kedaluwarsa pada unit aktif.</p>
      </div>
      <div class="flex flex-wrap gap-2">\n        <PrintDocumentButton :renderer="renderPharmacyDocument" :document="printBatchExpiryDocument" purpose="report" label="Cetak format printer" />
        <button class="btn btn-outline-secondary" :disabled="loading || exporting" @click="printReport"><i class="ti ti-printer me-1"></i>Cetak / PDF</button>
        <button class="btn btn-outline-success" :disabled="loading || exporting" @click="download('csv')">CSV</button>
        <button class="btn btn-outline-success" :disabled="loading || exporting" @click="download('excel')">Excel</button>
        <button class="btn btn-outline-danger" :disabled="loading || exporting" @click="download('pdf')">PDF</button>
      </div>
    </div>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <form class="grid grid-cols-1 items-end gap-3 md:grid-cols-5" @submit.prevent="loadReport(1)">
        <label class="text-sm">Cari produk / SKU / batch
          <input v-model.trim="filters.keyword" class="form-control mt-1" placeholder="Kata kunci">
        </label>
        <label class="text-sm">Status
          <select v-model="filters.expiry_status" class="form-select mt-1">
            <option value="all">Semua</option><option value="expired">Kedaluwarsa</option><option value="expiring">Segera kedaluwarsa</option><option value="safe">Aman</option>
          </select>
        </label>
        <label class="text-sm">Ambang hari
          <input v-model.number="filters.days" class="form-control mt-1" type="number" min="1" max="3650">
        </label>
        <label class="flex items-center gap-2 text-sm"><input v-model="filters.stock_only" type="checkbox" :true-value="1" :false-value="0">Hanya batch bersisa stok</label>
        <button class="btn btn-primary" type="submit" :disabled="loading || exporting">Terapkan Filter</button>
      </form>
    </section>

    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-wrap justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-700">
        <strong>Daftar Batch</strong>
        <span class="text-sm text-slate-500">{{ formatNumber(report?.pagination.total || 0) }} batch ditemukan</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-slate-50 text-left dark:bg-slate-800"><tr>
            <th class="p-3">Produk</th><th class="p-3">Batch</th><th class="p-3">Kedaluwarsa</th><th class="p-3 text-right">Sisa Stok</th><th class="p-3 text-right">Harga Modal</th><th class="p-3">Status</th><th class="p-3 text-right">Sisa Hari</th>
          </tr></thead>
          <tbody v-if="loading"><tr><td colspan="7" class="p-6 text-center">Memuat laporan...</td></tr></tbody>
          <tbody v-else-if="report?.items.length">
            <tr v-for="item in report.items" :key="item.batch_id" class="border-t border-slate-100 dark:border-slate-800">
              <td class="p-3"><strong>{{ item.product_name }}</strong><div class="text-xs text-slate-500">{{ item.sku }} · {{ item.category_name || '-' }}</div></td>
              <td class="p-3">{{ item.batch_number }}</td><td class="p-3">{{ formatDate(item.expired_at) }}</td>
              <td class="p-3 text-right">{{ formatNumber(item.quantity_remaining) }} {{ item.unit || '' }}</td>
              <td class="p-3 text-right">{{ formatCurrency(item.unit_cost) }}</td>
              <td class="p-3">{{ statusLabel(item) }}</td><td class="p-3 text-right">{{ item.days_until_expiry }}</td>
            </tr>
          </tbody>
          <tbody v-else><tr><td colspan="7" class="p-6 text-center text-slate-500">Tidak ada batch sesuai filter.</td></tr></tbody>
        </table>
      </div>
      <div class="flex items-center justify-between gap-3 border-t border-slate-200 p-4 text-sm dark:border-slate-700">
        <span>Halaman {{ report?.pagination.page || 1 }} / {{ report?.pagination.total_pages || 1 }}</span>
        <div class="flex gap-2">
          <button class="btn btn-sm btn-outline-secondary" :disabled="loading || exporting || (report?.pagination.page || 1) <= 1" @click="changePage((report?.pagination.page || 1) - 1)">Sebelumnya</button>
          <button class="btn btn-sm btn-outline-secondary" :disabled="loading || exporting || (report?.pagination.page || 1) >= (report?.pagination.total_pages || 1)" @click="changePage((report?.pagination.page || 1) + 1)">Berikutnya</button>
        </div>
      </div>
    </section>
  </div>
</template>
