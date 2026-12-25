<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FileBarChart, RefreshCw, Search, Eye } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import MobileDateCanvasInput from '@/shared/components/ui/mobile/MobileDateCanvasInput.vue'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { useToast } from '@/shared/composables/useToast'
import { returnsService } from '../services/returnsService'
import type { ReturnReportRow, ReturnReportResult } from '../types/returns'

const toast = useToast()
const rows = ref<ReturnReportRow[]>([])
const summary = ref<ReturnReportResult['summary']>({ total_returns: 0, total_amount: 0, total_quantity: 0, purchase_amount: 0, sales_amount: 0, purchase_count: 0, sales_count: 0 })
const loading = ref(false)
const search = ref('')
const type = ref('all')
const status = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const totalPages = ref(1)
const selected = ref<ReturnReportRow | null>(null)
const detail = ref<Record<string, unknown> | null>(null)
const detailLoading = ref(false)
const detailHeader = computed(() => (detail.value?.return as Record<string, unknown> | undefined) ?? detail.value)
const detailItems = computed(() => Array.isArray(detail.value?.items) ? detail.value.items as Array<Record<string, unknown>> : [])
let requestSequence = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined

const typeOptions = [{ label: 'Semua retur', value: 'all' }, { label: 'Purchase Return', value: 'purchase' }, { label: 'Sales Return', value: 'sales' }]
const statusOptions = [{ label: 'Semua status', value: '' }, { label: 'Draft', value: 'draft' }, { label: 'Posted', value: 'posted' }, { label: 'Cancelled', value: 'cancelled' }]
const formatCurrency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0))
const formatDate = (value: string) => value ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : '—'
const typeLabel = (value: string) => value === 'purchase' ? 'Pembelian' : 'Penjualan'
const statusClass = (value: string) => value === 'posted' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : value === 'draft' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
const canApply = computed(() => !loading.value && !(dateFrom.value && dateTo.value && dateFrom.value > dateTo.value))

async function load(): Promise<void> {
  if (dateFrom.value && dateTo.value && dateFrom.value > dateTo.value) {
    toast.error('Tanggal mulai tidak boleh melebihi tanggal akhir.')
    return
  }
  const sequence = ++requestSequence
  loading.value = true
  try {
    const result = await returnsService.report({ page: page.value, per_page: perPage.value, search: search.value.trim() || undefined, type: type.value, status: status.value, date_from: dateFrom.value || undefined, date_to: dateTo.value || undefined })
    if (sequence !== requestSequence) return
    rows.value = result.items ?? []
    summary.value = result.summary
    total.value = result.pagination.total
    totalPages.value = Math.max(1, result.pagination.total_pages)
    page.value = result.pagination.page
  } catch (error) {
    if (sequence === requestSequence) toast.error(error instanceof Error ? error.message : 'Gagal memuat laporan retur.')
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}
function applyFilters() { page.value = 1; void load() }
function resetFilters() { search.value = ''; type.value = 'all'; status.value = ''; dateFrom.value = ''; dateTo.value = ''; page.value = 1; void load() }
function changePage(value: number) { if (value >= 1 && value <= totalPages.value && value !== page.value) { page.value = value; void load() } }
function changePerPage(value: number) { if (Number.isInteger(value) && value > 0 && value !== perPage.value) { perPage.value = value; page.value = 1; void load() } }

async function openDetail(row: ReturnReportRow) {
  selected.value = row
  detail.value = null
  detailLoading.value = true
  try {
    const response = row.return_type === 'purchase' ? await returnsService.showPurchase(row.id) : await returnsService.showSales(row.id)
    detail.value = response.data?.data ?? null
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat detail retur.')
  } finally { detailLoading.value = false }
}
watch(search, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { page.value = 1; void load() }, 350)
})
onMounted(() => void load())
onBeforeUnmount(() => { requestSequence++; if (searchTimer) clearTimeout(searchTimer) })
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <div class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950/30 dark:text-primary-300"><FileBarChart class="size-5" /></div>
        <div><h1 class="text-xl font-semibold text-slate-800 dark:text-white">Laporan Retur</h1><p class="mt-1 text-sm text-slate-500">Rekap retur pembelian dan penjualan berdasarkan periode, status, serta mitra transaksi.</p></div>
      </div>
      <BaseButton variant="secondary" :loading="loading" @click="load"><RefreshCw class="size-4" /> Muat Ulang</BaseButton>
    </header>

    <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-xs text-slate-500">Total dokumen retur</p><p class="mt-2 text-2xl font-semibold tabular-nums text-slate-800 dark:text-white">{{ summary.total_returns.toLocaleString('id-ID') }}</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-xs text-slate-500">Nilai retur</p><p class="mt-2 text-xl font-semibold tabular-nums text-slate-800 dark:text-white">{{ formatCurrency(summary.total_amount) }}</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-xs text-slate-500">Purchase Return</p><p class="mt-2 text-xl font-semibold tabular-nums text-slate-800 dark:text-white">{{ formatCurrency(summary.purchase_amount) }}</p><p class="mt-1 text-xs text-slate-500">{{ summary.purchase_count }} dokumen</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-xs text-slate-500">Sales Return</p><p class="mt-2 text-xl font-semibold tabular-nums text-slate-800 dark:text-white">{{ formatCurrency(summary.sales_amount) }}</p><p class="mt-1 text-xs text-slate-500">{{ summary.sales_count }} dokumen</p></div>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <BaseInput v-model="search" label="Pencarian" placeholder="Nomor retur / supplier / customer" :icon="Search" />
        <BaseSelect v-model="type" label="Jenis retur" :options="typeOptions" />
        <BaseSelect v-model="status" label="Status" :options="statusOptions" />
        <MobileDateCanvasInput v-model="dateFrom" label="Dari tanggal" placeholder="Tanggal mulai" :max="dateTo || undefined" />
        <MobileDateCanvasInput v-model="dateTo" label="Sampai tanggal" placeholder="Tanggal akhir" :min="dateFrom || undefined" />
        <div class="flex items-end gap-2"><BaseButton block :disabled="!canApply" @click="applyFilters">Terapkan</BaseButton><BaseButton variant="secondary" @click="resetFilters">Reset</BaseButton></div>
      </div>
    </section>

    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800"><div><h2 class="text-sm font-semibold text-slate-800 dark:text-white">Rincian transaksi retur</h2><p class="mt-1 text-xs text-slate-500">Nilai dan kuantitas berdasarkan dokumen retur.</p></div><span class="text-xs text-slate-500">{{ total.toLocaleString('id-ID') }} dokumen</span></div>
      <div v-if="loading && rows.length === 0" class="py-14 text-center text-sm text-slate-500"><RefreshCw class="mx-auto mb-2 size-5 animate-spin" />Memuat laporan...</div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[850px] text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400"><tr><th class="px-4 py-3">Nomor / Tanggal</th><th class="px-4 py-3">Jenis</th><th class="px-4 py-3">Supplier / Customer</th><th class="px-4 py-3">Dokumen asal</th><th class="px-4 py-3 text-right">Qty</th><th class="px-4 py-3 text-right">Nilai</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Detail</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="row in rows" :key="row.return_type + '-' + row.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <td class="px-4 py-3"><p class="font-semibold text-slate-800 dark:text-white">{{ row.return_number }}</p><p class="mt-1 text-xs text-slate-500">{{ formatDate(row.return_date) }}</p></td>
              <td class="px-4 py-3">{{ typeLabel(row.return_type) }}</td><td class="px-4 py-3">{{ row.counterparty_name || '—' }}</td><td class="px-4 py-3">{{ row.source_number || '—' }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ row.total_quantity.toLocaleString('id-ID') }}</td><td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.total_amount) }}</td>
              <td class="px-4 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-medium" :class="statusClass(row.status)">{{ row.status }}</span></td>
              <td class="px-4 py-3 text-right"><BaseButton variant="ghost" size="sm" icon-only :aria-label="'Detail ' + row.return_number" @click="openDetail(row)"><Eye class="size-4" /></BaseButton></td>
            </tr>
            <tr v-if="rows.length === 0"><td colspan="8" class="px-4 py-12 text-center text-sm text-slate-500">Tidak ada transaksi pada filter ini.</td></tr>
          </tbody>
        </table>
      </div>
      <div class="px-4 pb-4"><TablePaginationBar :current-page="page" :total-pages="totalPages" :total-items="total" :per-page="perPage" :loading="loading" item-label="dokumen retur" @update:page="changePage" @update:per-page="changePerPage" /></div>
    </section>

    <BaseOffcanvas :model-value="!!selected" title="Detail retur" size="xl" @update:model-value="value => { if (!value) { selected = null; detail = null } }">
      <template v-if="selected">
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60"><div><p class="text-xs text-slate-500">Nomor retur</p><p class="mt-1 font-semibold">{{ selected.return_number }}</p></div><div><p class="text-xs text-slate-500">Jenis</p><p class="mt-1 font-semibold">{{ typeLabel(selected.return_type) }}</p></div><div><p class="text-xs text-slate-500">Tanggal</p><p class="mt-1 font-semibold">{{ formatDate(selected.return_date) }}</p></div><div><p class="text-xs text-slate-500">Status</p><p class="mt-1 font-semibold">{{ selected.status }}</p></div></div>
          <div v-if="detailLoading" class="py-10 text-center text-sm text-slate-500">Memuat detail...</div>
          <div v-else-if="detail" class="space-y-4">
            <div class="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
              <div><p class="text-xs text-slate-500">Mitra</p><p class="mt-1 font-semibold">{{ detailHeader?.supplier_name || detailHeader?.customer_name || selected.counterparty_name || '—' }}</p></div>
              <div><p class="text-xs text-slate-500">Dokumen asal</p><p class="mt-1 font-semibold">{{ detailHeader?.receipt_number || detailHeader?.delivery_number || selected.source_number || '—' }}</p></div>
              <div class="col-span-2"><p class="text-xs text-slate-500">Alasan retur</p><p class="mt-1">{{ detailHeader?.reason || selected.reason || '—' }}</p></div>
            </div>
            <div><h3 class="mb-2 text-sm font-semibold">Item yang diretur</h3>
              <div class="space-y-2">
                <div v-for="(item, index) in detailItems" :key="String(item.id || index)" class="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                  <p class="font-semibold">{{ item.product_name || ('Item #' + (item.goods_receipt_item_id || item.delivery_item_id || item.id)) }}</p>
                  <p class="mt-1 text-xs text-slate-500">SKU {{ item.sku || '—' }} · Batch {{ item.batch_number || item.batch_id || '—' }}</p>
                  <div class="mt-2 flex justify-between"><span>Qty {{ item.quantity }}</span><strong>{{ formatCurrency(Number(item.subtotal || 0)) }}</strong></div>
                  <p v-if="item.notes || item.condition_notes" class="mt-1 text-xs text-slate-500">{{ item.notes || item.condition_notes }}</p>
                </div>
                <p v-if="detailItems.length === 0" class="text-sm text-slate-500">Tidak ada rincian item.</p>
              </div>
            </div>
          </div>
        </div>
      </template>
    </BaseOffcanvas>
  </div>
</template>
