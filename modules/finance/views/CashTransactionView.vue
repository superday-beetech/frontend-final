<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { RefreshCw } from '@lucide/vue'
import FinanceExportActions from './FinanceExportActions.vue'
import BaseMultiSelect from '@/shared/components/ui/form/BaseMultiSelect.vue'
import { computed, onMounted, reactive, ref , watch } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import financeService from '../services/financeService'
import { formatCurrency } from '@/modules/finance/utils/format'
import { formatDate } from '@/core/utils/formatter'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderFinanceDocument } from '@/modules/finance/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()

interface CashTransaction {
  id: number
  transaction_number?: string
  transaction_date: string
  transaction_type: string
  amount: number
  reference_type?: string | null
  reference_id?: number | null
  description?: string | null
  notes?: string | null
}


function cashTransactionDocument(item: CashTransaction): PrintDocumentData {
  const incoming = isCashIn(item.transaction_type)
  return {
    title: incoming ? 'Bukti Kas Masuk' : 'Bukti Kas Keluar',
    number: item.transaction_number || ('CASH-' + item.id),
    date: item.transaction_date,
    status: 'Tercatat',
    metadata: [
      { label: 'Jenis transaksi', value: formatType(item.transaction_type) },
      { label: 'Referensi sumber', value: formatReference(item.reference_type) + (item.reference_id ? ' #' + item.reference_id : '') },
    ],
    columns: [{ key: 'description', label: 'Uraian' }, { key: 'amount', label: 'Jumlah', align: 'right' }],
    rows: [{ description: item.description ?? item.notes ?? 'Transaksi kas', amount: formatCurrency(item.amount) }],
    totals: [{ label: incoming ? 'Kas masuk' : 'Kas keluar', value: formatCurrency(item.amount) }],
    notes: item.notes,
  }
}
const transactions = ref<CashTransaction[]>([])
const loading = ref(false)
const search = ref('')
const selectedIds = ref<Array<string | number>>([])
const transactionOptions = computed(() => transactions.value.map(item => ({ id: item.id, label: (item.transaction_number || '#' + item.id) + ' · ' + formatDate(item.transaction_date) })))

const filters = reactive({
  date_from: '',
  date_to: '',
})

function normalizeTransaction(row: any): CashTransaction {
  return {
    id: Number(row.id),
    transaction_number: row.transaction_number ?? row.cash_transaction_number ?? '',
    transaction_date: row.transaction_date ?? '',
    transaction_type: row.transaction_type ?? row.type ?? row.direction ?? '',
    amount: Number(row.amount ?? 0),
    reference_type: row.reference_type ?? null,
    reference_id: row.reference_id ? Number(row.reference_id) : null,
    description: row.description ?? null,
    notes: row.notes ?? null,
  }
}

const filteredTransactions = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return transactions.value.filter(item => {
    const matchesSearch = !keyword || [item.transaction_number, item.transaction_type, item.reference_type, item.reference_id, item.description, item.notes].some(value => String(value ?? '').toLowerCase().includes(keyword))
    return matchesSearch && (selectedIds.value.length === 0 || selectedIds.value.some(id => Number(id) === item.id))
  })
})

const currentPage = ref(1)
const perPage = ref(25)
const totalPages = computed(() => Math.ceil(filteredTransactions.value.length / perPage.value))
const paginatedTransactions = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return filteredTransactions.value.slice(start, start + perPage.value)
})
function setPerPage(value: number): void {
  perPage.value = value
  currentPage.value = 1
}
watch([search, selectedIds], () => { currentPage.value = 1 })

function isCashIn(type: string): boolean {
  return ['in', 'income', 'cash_in', 'masuk'].includes(String(type).toLowerCase())
}

function isCashOut(type: string): boolean {
  return ['out', 'expense', 'cash_out', 'keluar'].includes(String(type).toLowerCase())
}

const totalCashIn = computed(() =>
  filteredTransactions.value.filter((item) => isCashIn(item.transaction_type)).reduce((total, item) => total + item.amount, 0)
)

const totalCashOut = computed(() =>
  filteredTransactions.value.filter((item) => isCashOut(item.transaction_type)).reduce((total, item) => total + item.amount, 0)
)

const netCash = computed(() => totalCashIn.value - totalCashOut.value)

function formatType(type: string): string {
  return isCashIn(type) ? 'Kas Masuk' : isCashOut(type) ? 'Kas Keluar' : 'Jenis tidak dikenali'
}

function formatReference(value?: string | null): string {
  if (!value) return '-'

  const labels: Record<string, string> = {
    supplier_payment: 'Pembayaran Supplier',
    customer_payment: 'Pembayaran Pelanggan',
    expense: 'Pengeluaran',
  }

  return labels[value] ?? value
}

async function loadTransactions(): Promise<void> {
  loading.value = true

  try {
    const params: {
      date_from?: string
      date_to?: string
    } = {}

    if (filters.date_from) params.date_from = filters.date_from
    if (filters.date_to) params.date_to = filters.date_to

    const rows = await financeService.getAllCashTransactions(params)
    transactions.value = rows.map(normalizeTransaction)
  } catch (error) {
    console.error('Gagal memuat transaksi kas:', error)
    toast.error('Gagal memuat data transaksi kas.')
  } finally {
    loading.value = false
  }
}

function resetFilters(): void {
  filters.date_from = ''
  filters.date_to = ''
  search.value = ''
  selectedIds.value = []
  loadTransactions()
}

onMounted(() => {
  loadTransactions()
})
</script>

<template>
  <div class="w-full">
    <div class="mb-3 flex justify-end"><FinanceExportActions kind="cash" :filters="{ search, date_from: filters.date_from, date_to: filters.date_to, selected_ids: selectedIds.map(Number) }" /></div>
    <div class="flex flex-wrap justify-between items-center mb-4 gap-2">
      <div>
        <h4 class="mb-1">Arus Kas</h4>
        <p class="text-slate-500 mb-0">Riwayat seluruh transaksi kas masuk dan kas keluar.</p>
      </div>

      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200"
        :disabled="loading"
        @click="loadTransactions"
      >
        <RefreshCw class="mr-1 h-4 w-4" aria-hidden="true" />
        Refresh
      </button>
    </div>

    <!-- Summary -->
    <div class="grid grid-cols-12 gap-3 mb-4">
      <div class="col-span-12 md:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Total Kas Masuk</div>
            <h4 class="text-emerald-600 mb-0">
              {{ formatCurrency(totalCashIn) }}
            </h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Total Kas Keluar</div>
            <h4 class="text-rose-600 mb-0">
              {{ formatCurrency(totalCashOut) }}
            </h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Saldo Bersih Periode</div>
            <h4 class="mb-0" :class="netCash >= 0 ? 'text-emerald-600' : 'text-rose-600'">
              {{ formatCurrency(netCash) }}
            </h4>
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 mb-4">
      <div class="p-5">
        <div class="grid grid-cols-12 gap-3 items-end">
          <div class="col-span-12 md:col-span-3">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Dari Tanggal</label>
            <input
              v-model="filters.date_from"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div class="col-span-12 md:col-span-3">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Sampai Tanggal</label>
            <input
              v-model="filters.date_to"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              :min="filters.date_from || undefined"
            />
          </div>

          <div class="col-span-12 md:col-span-3">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700 w-full"
              :disabled="loading"
              @click="loadTransactions"
            >
              Terapkan Filter
            </button>
          </div>

          <div class="col-span-12 md:col-span-3">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200 w-full"
              :disabled="loading"
              @click="resetFilters"
            >
              Reset Filter
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Transaction table -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="p-5">
        <div class="grid grid-cols-12 items-center mb-3">
          <div class="col-span-12 md:col-span-6">
            <h5 class="mb-0">Riwayat Transaksi Kas</h5>
            <p class="mt-1 text-sm text-slate-500">{{ filteredTransactions.length }} transaksi ditampilkan</p>
          </div>

          <div class="col-span-12 md:col-span-6 mt-3 md:mt-0">
            <input
              v-model="search"
              type="search"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Cari nomor, referensi, atau deskripsi..."
            />
          </div>
        </div>

        <div class="mb-3 max-w-xl"><BaseMultiSelect v-model="selectedIds" :options="transactionOptions" label="Saring transaksi terpilih" placeholder="Pilih nomor transaksi..." /></div>
        <div class="mb-2 text-xs text-slate-500">{{ selectedIds.length ? selectedIds.length + " transaksi dipilih" : "Semua transaksi ditampilkan" }}</div>
        <div class="w-full overflow-x-auto">
          <table
            class="w-full border-collapse text-sm [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-slate-800/50 align-middle mb-0"
          >
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Nomor Transaksi</th>
                <th>Jenis</th>
                <th>Referensi</th>
                <th>Deskripsi</th>
                <th class="text-right">Jumlah</th>
                <th>Dokumen</th>
              </tr>
            </thead>

            <tbody>
              <tr v-if="loading">
                <td colspan="7" class="text-center py-4">Memuat transaksi kas...</td>
              </tr>

              <tr v-else-if="filteredTransactions.length === 0">
                <td colspan="6" class="text-center text-slate-500 py-4">Tidak ada transaksi kas.</td>
              </tr>

              <tr v-for="item in paginatedTransactions" :key="item.id">
                <td>{{ formatDate(item.transaction_date) }}</td>

                <td class="font-semibold">
                  {{ item.transaction_number || `#${item.id}` }}
                </td>

                <td>
                  <span
                    class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
                    :class="isCashIn(item.transaction_type) ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600' : isCashOut(item.transaction_type) ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'"
                  >
                    {{ formatType(item.transaction_type) }}
                  </span>
                </td>

                <td>
                  <div>{{ formatReference(item.reference_type) }}</div>
                  <div v-if="item.reference_id" class="text-sm text-slate-500">ID: {{ item.reference_id }}</div>
                </td>

                <td>
                  {{ item.description || item.notes || '-' }}
                </td>

                <td class="text-right font-semibold" :class="isCashIn(item.transaction_type) ? 'text-emerald-600' : isCashOut(item.transaction_type) ? 'text-rose-600' : 'text-slate-600 dark:text-slate-300'">
                  {{ isCashIn(item.transaction_type) ? '+' : isCashOut(item.transaction_type) ? '-' : '' }}
                  {{ formatCurrency(item.amount) }}
                </td>
                <td><PrintDocumentButton :renderer="renderFinanceDocument" :document="cashTransactionDocument(item)" purpose="document" label="Cetak" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          :current-page="currentPage"
          :total-pages="totalPages"
          :total-items="filteredTransactions.length"
          :per-page="perPage"
          :loading="loading"
          item-label="transaksi"
          @update:page="currentPage = $event"
          @update:per-page="setPerPage"
        />
      </div>
    </div>
  </div>
</template>
