<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RefreshCw, Search, PackageX, Clock3, AlertTriangle } from '@lucide/vue'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatDate, formatNumber } from '@/core/utils/formatter'
import reportService, { type SlowMovingStockFilter, type SlowMovingStockReport, type SlowMovingStockItem } from '../services/reportService'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderPharmacyDocument } from '@/modules/pharmacy/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

defineOptions({ name: 'PharmacySlowMovingStockView' })

const toast = useToast()
const loading = ref(false)
const report = ref<SlowMovingStockReport | null>(null)
const filters = reactive<SlowMovingStockFilter>({
  keyword: '',
  stale_days: 90,
  status: 'all',
})

const items = computed(() => report.value?.items ?? [])
const summary = computed(() => report.value?.summary)
const printReportDocument = computed<PrintDocumentData>(() => ({
  title: 'Laporan Slow & Dead Stock Farmasi',
  number: 'PHARMACY-STOCK-' + new Date().toISOString().slice(0, 10),
  date: new Date().toLocaleDateString('id-ID'),
  status: 'Laporan',
  metadata: [
    { label: 'Umur stok minimum', value: filters.stale_days + ' hari' },
    { label: 'Filter status', value: filters.status },
    { label: 'Jumlah produk', value: summary.value?.product_count ?? 0 },
  ],
  columns: [
    { key: 'sku', label: 'SKU' }, { key: 'product', label: 'Produk' },
    { key: 'status', label: 'Kondisi' }, { key: 'stock', label: 'Stok tersedia', align: 'right' },
    { key: 'value', label: 'Estimasi nilai', align: 'right' },
    { key: 'last_issue', label: 'Terakhir keluar' }, { key: 'expiry', label: 'Kedaluwarsa terdekat' },
  ],
  rows: items.value.map(item => ({
    sku: item.sku, product: item.product_name, status: statusLabel(item.movement_status),
    stock: formatNumber(item.available_stock), value: formatCurrency(item.estimated_stock_value),
    last_issue: item.last_issue_date ? formatDate(item.last_issue_date) : 'Belum pernah',
    expiry: item.nearest_expiry ? formatDate(item.nearest_expiry) : '—',
  })),
  totals: [
    { label: 'Total stok tersedia', value: formatNumber(summary.value?.total_available_stock ?? 0) },
    { label: 'Estimasi nilai stok', value: formatCurrency(summary.value?.estimated_stock_value ?? 0) },
  ],
  footer: 'Laporan analisis pergerakan stok farmasi. Gunakan sebagai alat pemantauan, bukan pengganti evaluasi operasional.',
}))


async function loadData(): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    report.value = await reportService.getSlowMovingStock({
      keyword: filters.keyword?.trim() || undefined,
      stale_days: filters.stale_days,
      status: filters.status,
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat analisis slow/dead stock.')
    report.value = null
  } finally {
    loading.value = false
  }
}

function statusLabel(status: SlowMovingStockItem['movement_status']): string {
  return status === 'dead' ? 'Dead stock'
    : status === 'slow' ? 'Slow moving'
      : status === 'new' ? 'Stok baru'
        : 'Bergerak normal'
}

function statusClass(status: SlowMovingStockItem['movement_status']): string {
  return status === 'dead'
    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
    : status === 'slow'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
      : status === 'new'
        ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
}

function issueAge(item: SlowMovingStockItem): string {
  if (item.days_since_last_issue !== null) return `${item.days_since_last_issue} hari`
  return 'Belum pernah terjual/dikirim'
}

function expiryLabel(item: SlowMovingStockItem): string {
  if (!item.nearest_expiry) return 'Tidak ada batch ber-ED'
  if (item.days_until_expiry !== null && item.days_until_expiry < 0) return 'Ada ED terlewati'
  if (item.days_until_expiry !== null && item.days_until_expiry <= 90) return `ED ${item.days_until_expiry} hari lagi`
  return formatDate(item.nearest_expiry)
}

onMounted(loadData)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-slate-100">Slow & Dead Stock</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Identifikasi persediaan yang lama tidak terjual atau dikirim, termasuk nilai stok dan risiko kedaluwarsa.
        </p>
      </div>
      <div class="flex items-center gap-2"><PrintDocumentButton :renderer="renderPharmacyDocument" :document="printReportDocument" purpose="report" label="Cetak laporan" /><button type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadData">
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        Perbarui
      </button>
      </div>
    </div>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
        <label class="text-sm md:col-span-5">
          Cari produk
          <input v-model="filters.keyword" type="search" placeholder="Nama, SKU, barcode" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" @keyup.enter="loadData" />
        </label>
        <label class="text-sm md:col-span-3">
          Batas tidak bergerak
          <select v-model.number="filters.stale_days" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
            <option :value="30">30 hari</option>
            <option :value="60">60 hari</option>
            <option :value="90">90 hari</option>
            <option :value="180">180 hari</option>
            <option :value="365">365 hari</option>
          </select>
        </label>
        <label class="text-sm md:col-span-2">
          Kategori gerak
          <select v-model="filters.status" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
            <option value="all">Semua</option>
            <option value="dead">Dead stock</option>
            <option value="slow">Slow moving</option>
            <option value="new">Stok baru</option>
            <option value="moving">Bergerak normal</option>
          </select>
        </label>
        <div class="md:col-span-2">
          <button type="button" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading" @click="loadData">
            <Search class="mr-1 inline h-4 w-4" />
            Terapkan
          </button>
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-500">
        Dead stock: tidak ada pengeluaran dalam periode batas. Slow moving: terakhir keluar pada setengah periode batas atau lebih. Stok tanpa histori pengeluaran yang masih baru diterima ditandai sebagai stok baru.
      </p>
    </section>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Produk dengan stok tersedia</p>
        <p class="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{{ summary?.product_count ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center gap-2 text-xs text-rose-600"><AlertTriangle class="h-4 w-4" /> Dead stock</div>
        <p class="mt-1 text-2xl font-semibold text-rose-600">{{ summary?.dead_count ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center gap-2 text-xs text-amber-600"><Clock3 class="h-4 w-4" /> Slow moving</div>
        <p class="mt-1 text-2xl font-semibold text-amber-600">{{ summary?.slow_count ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Estimasi nilai stok tersedia</p>
        <p class="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">{{ formatCurrency(summary?.estimated_stock_value ?? 0) }}</p>
      </div>
    </div>

    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-slate-100">Daftar risiko persediaan</h2>
          <p class="text-xs text-slate-500">Nilai stok merupakan estimasi dari saldo tersedia dan biaya pada saldo Inventory.</p>
        </div>
        <span class="text-xs text-slate-500">{{ items.length }} produk</span>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/50">
            <tr>
              <th class="px-3 py-3 text-left">Produk</th>
              <th class="px-3 py-3 text-left">Status</th>
              <th class="px-3 py-3 text-right">Stok tersedia</th>
              <th class="px-3 py-3 text-right">Estimasi nilai</th>
              <th class="px-3 py-3 text-left">Terakhir keluar</th>
              <th class="px-3 py-3 text-left">Penerimaan terakhir</th>
              <th class="px-3 py-3 text-left">Kedaluwarsa terdekat</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="7" class="px-3 py-8 text-center text-slate-500">Menganalisis pergerakan stok...</td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="7" class="px-3 py-10 text-center text-slate-500">
                <div class="flex flex-col items-center gap-2">
                  <PackageX class="h-8 w-8 text-slate-400" />
                  <span>Tidak ada produk yang cocok dengan filter ini.</span>
                </div>
              </td>
            </tr>
            <tr v-for="item in items" :key="item.product_id" class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <td class="px-3 py-3">
                <div class="font-medium text-slate-900 dark:text-slate-100">{{ item.product_name }}</div>
                <div class="text-xs text-slate-500">{{ item.sku }} · {{ item.category_name || '-' }}</div>
              </td>
              <td class="px-3 py-3">
                <span class="inline-flex rounded-full px-2 py-1 text-xs font-medium" :class="statusClass(item.movement_status)">{{ statusLabel(item.movement_status) }}</span>
              </td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.available_stock) }} {{ item.unit_abbreviation || '' }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatCurrency(item.estimated_stock_value) }}</td>
              <td class="px-3 py-3">
                <div>{{ item.last_issue_date ? formatDate(item.last_issue_date) : '—' }}</div>
                <div class="text-xs text-slate-500">{{ issueAge(item) }}</div>
              </td>
              <td class="px-3 py-3">
                <div>{{ item.last_receipt_date ? formatDate(item.last_receipt_date) : '—' }}</div>
                <div class="text-xs text-slate-500">{{ item.days_since_last_receipt === null ? 'Tidak ada histori GR' : `${item.days_since_last_receipt} hari lalu` }}</div>
              </td>
              <td class="px-3 py-3">
                <div>{{ expiryLabel(item) }}</div>
                <div v-if="item.nearest_expiry" class="text-xs text-slate-500">{{ formatDate(item.nearest_expiry) }}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
