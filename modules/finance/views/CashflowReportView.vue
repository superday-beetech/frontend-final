<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { computed, onActivated, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RefreshCw } from '@lucide/vue'
import FinanceExportActions from './FinanceExportActions.vue'
import financeService from '../services/financeService'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency } from '@/modules/finance/utils/format'
import { formatDate } from '@/core/utils/formatter'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderFinanceDocument } from '@/modules/finance/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

interface CashTransactionRow {
  id: number
  transaction_number: string
  transaction_date: string
  transaction_type: string
  reference_type?: string | null
  description?: string | null
  amount: number
  payment_method?: string | null
}

const toast = useToast()
const loading = ref(false)
const transactions = ref<CashTransactionRow[]>([])
const filters = reactive({
  date_from: '',
  date_to: '',
})

const totalCashIn = computed(() => transactions.value
  .filter(row => ['in', 'income', 'cash_in', 'masuk'].includes(String(row.transaction_type).toLowerCase()))
  .reduce((sum, row) => sum + Number(row.amount || 0), 0))

const totalCashOut = computed(() => transactions.value
  .filter(row => ['out', 'expense', 'cash_out', 'keluar'].includes(String(row.transaction_type).toLowerCase()))
  .reduce((sum, row) => sum + Number(row.amount || 0), 0))

const netCash = computed(() => totalCashIn.value - totalCashOut.value)
const printCashflowDocument = computed<PrintDocumentData>(() => ({
  title: 'Laporan Arus Kas',
  number: 'CASHFLOW-' + (filters.date_from || 'ALL') + '-' + (filters.date_to || 'ALL'),
  date: new Date().toLocaleDateString('id-ID'),
  status: 'Laporan',
  metadata: [
    { label: 'Dari tanggal', value: filters.date_from || 'Awal data' },
    { label: 'Sampai tanggal', value: filters.date_to || 'Hari ini' },
    { label: 'Jumlah transaksi', value: transactions.value.length },
  ],
  columns: [
    { key: 'date', label: 'Tanggal' }, { key: 'number', label: 'No. referensi' },
    { key: 'description', label: 'Keterangan' }, { key: 'type', label: 'Jenis' },
    { key: 'amount', label: 'Nominal', align: 'right' },
  ],
  rows: transactions.value.map(row => ({
    date: formatDate(row.transaction_date), number: row.transaction_number,
    description: row.description ?? row.reference_type ?? '—',
    type: ['in', 'income', 'cash_in', 'masuk'].includes(String(row.transaction_type).toLowerCase()) ? 'Masuk' : 'Keluar',
    amount: formatCurrency(row.amount),
  })),
  totals: [
    { label: 'Total kas masuk', value: formatCurrency(totalCashIn.value) },
    { label: 'Total kas keluar', value: formatCurrency(totalCashOut.value) },
    { label: 'Arus kas bersih', value: formatCurrency(netCash.value) },
  ],
}))

const currentPage = ref(1)
const perPage = ref(25)
const totalPages = computed(() => Math.ceil(transactions.value.length / perPage.value))
const paginatedTransactions = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return transactions.value.slice(start, start + perPage.value)
})
function setPerPage(value: number): void {
  perPage.value = value
  currentPage.value = 1
}
watch([() => filters.date_from, () => filters.date_to], () => { currentPage.value = 1 })

async function loadReport(): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    const params: Record<string, string> = {}
    if (filters.date_from) params.date_from = filters.date_from
    if (filters.date_to) params.date_to = filters.date_to

    transactions.value = await financeService.getAllCashTransactions(params)
  } catch (error) {
    console.error('Gagal memuat laporan arus kas:', error)
    toast.error('Gagal memuat laporan arus kas.')
  } finally {
    loading.value = false
  }
}

function resetFilters(): void {
  filters.date_from = ''
  filters.date_to = ''
  void loadReport()
}

function handleFinanceUpdated(): void {
  void loadReport()
}

onMounted(() => {
  window.addEventListener('finance:data-updated', handleFinanceUpdated)
  void loadReport()
})

onActivated(() => {
  void loadReport()
})

onBeforeUnmount(() => {
  window.removeEventListener('finance:data-updated', handleFinanceUpdated)
})
</script>

<template>
  <div class="w-full space-y-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h4 class="mb-1">Laporan Arus Kas Masuk & Keluar</h4>
        <p class="mb-0 text-sm text-slate-500">Ringkasan berdasarkan transaksi kas yang tercatat pada unit aktif.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <FinanceExportActions kind="cash" :filters="filters" />\n        <PrintDocumentButton :renderer="renderFinanceDocument" :document="printCashflowDocument" purpose="report" label="Cetak laporan" />
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200"
          :disabled="loading"
          @click="loadReport"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" aria-hidden="true" />
          Refresh
        </button>
      </div>
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-12 items-end gap-3">
        <div class="col-span-12 md:col-span-4">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Dari tanggal</label>
          <input v-model="filters.date_from" type="date" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </div>
        <div class="col-span-12 md:col-span-4">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Sampai tanggal</label>
          <input v-model="filters.date_to" type="date" :min="filters.date_from || undefined" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </div>
        <div class="col-span-6 md:col-span-2">
          <button type="button" class="w-full rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadReport">Terapkan</button>
        </div>
        <div class="col-span-6 md:col-span-2">
          <button type="button" class="w-full rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200" :disabled="loading" @click="resetFilters">Reset</button>
        </div>
      </div>
    </section>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="text-sm text-slate-500">Total Kas Masuk</div>
        <div class="mt-2 text-xl font-semibold text-emerald-600">{{ formatCurrency(totalCashIn) }}</div>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="text-sm text-slate-500">Total Kas Keluar</div>
        <div class="mt-2 text-xl font-semibold text-rose-600">{{ formatCurrency(totalCashOut) }}</div>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="text-sm text-slate-500">Arus Kas Bersih</div>
        <div class="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">{{ formatCurrency(netCash) }}</div>
      </div>
    </div>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <h5 class="font-semibold">Riwayat Mutasi Kas</h5>
        <p class="mt-1 text-xs text-slate-500">{{ transactions.length }} transaksi pada filter terpilih.</p>
      </div>
      <div class="w-full overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead class="bg-slate-50 text-left dark:bg-slate-800/70">
            <tr>
              <th class="px-4 py-3">Tanggal</th>
              <th class="px-4 py-3">No. Referensi</th>
              <th class="px-4 py-3">Keterangan</th>
              <th class="px-4 py-3">Jenis</th>
              <th class="px-4 py-3 text-right">Nominal</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="5" class="px-4 py-6 text-center text-slate-500">Memuat laporan...</td></tr>
            <tr v-else-if="transactions.length === 0"><td colspan="5" class="px-4 py-6 text-center text-slate-500">Tidak ada transaksi pada periode ini.</td></tr>
            <tr v-for="row in paginatedTransactions" :key="row.id" class="border-t border-slate-100 dark:border-slate-800">
              <td class="whitespace-nowrap px-4 py-3">{{ formatDate(row.transaction_date) }}</td>
              <td class="px-4 py-3 font-medium">{{ row.transaction_number }}</td>
              <td class="px-4 py-3">{{ row.description || row.reference_type || '-' }}</td>
              <td class="px-4 py-3">
                <span :class="['in', 'income', 'cash_in', 'masuk'].includes(String(row.transaction_type).toLowerCase()) ? 'text-emerald-600' : ['out', 'expense', 'cash_out', 'keluar'].includes(String(row.transaction_type).toLowerCase()) ? 'text-rose-600' : 'text-slate-500'">
                  {{ ['in', 'income', 'cash_in', 'masuk'].includes(String(row.transaction_type).toLowerCase()) ? 'Masuk' : ['out', 'expense', 'cash_out', 'keluar'].includes(String(row.transaction_type).toLowerCase()) ? 'Keluar' : 'Tidak dikenali' }}
                </span>
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-right font-semibold">{{ formatCurrency(row.amount) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="px-5 pb-4">
        <TablePaginationBar
          :current-page="currentPage"
          :total-pages="totalPages"
          :total-items="transactions.length"
          :per-page="perPage"
          :loading="loading"
          item-label="transaksi"
          @update:page="currentPage = $event"
          @update:per-page="setPerPage"
        />
      </div>
    </section>
  </div>
</template>
