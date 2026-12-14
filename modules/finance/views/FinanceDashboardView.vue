<script setup lang="ts">
import { Receipt, RefreshCw, Truck, Users } from 'lucide-vue-next'
import { computed, onActivated, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import financeService from '../services/financeService'
import { formatCurrency } from '@/modules/finance/utils/format'
import { formatDate } from '@/core/utils/formatter'

const toast = useToast()

interface FinanceRow {
  id: number
  number: string
  date: string
  amount: number
  description: string
  type: string
  referenceType?: string
}

interface DateFilter {
  date_from?: string
  date_to?: string
}

const loading = ref(false)

const filters = reactive({
  date_from: '',
  date_to: '',
})

const supplierPayments = ref<any[]>([])
const customerPayments = ref<any[]>([])
const expenses = ref<any[]>([])
const cashTransactions = ref<any[]>([])

function unwrapResponse(response: any): any {
  return response?.data?.data ?? response?.data ?? response
}

function extractRows(response: any, keys: string[]): any[] {
  const body = unwrapResponse(response)

  if (Array.isArray(body)) return body

  for (const key of keys) {
    if (Array.isArray(body?.[key])) return body[key]
  }

  return []
}

function toNumber(value: unknown): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function isCashIn(type: string): boolean {
  return ['in', 'income', 'cash_in', 'masuk'].includes(String(type).toLowerCase())
}

function isCashOut(type: string): boolean {
  return ['out', 'expense', 'cash_out', 'keluar'].includes(String(type).toLowerCase())
}

const totalSupplierPayments = computed(() => supplierPayments.value.reduce((sum, row) => sum + toNumber(row.amount), 0))

const totalCustomerPayments = computed(() => customerPayments.value.reduce((sum, row) => sum + toNumber(row.amount), 0))

const totalExpenses = computed(() => expenses.value.reduce((sum, row) => sum + toNumber(row.amount), 0))

const totalCashIn = computed(() =>
  cashTransactions.value
    .filter((row) => isCashIn(row.transaction_type ?? row.type ?? row.direction))
    .reduce((sum, row) => sum + toNumber(row.amount), 0)
)

const totalCashOut = computed(() =>
  cashTransactions.value
    .filter((row) => isCashOut(row.transaction_type ?? row.type ?? row.direction))
    .reduce((sum, row) => sum + toNumber(row.amount), 0)
)

const netCash = computed(() => totalCashIn.value - totalCashOut.value)

const recentTransactions = computed<FinanceRow[]>(() => {
  const rows: FinanceRow[] = cashTransactions.value.map((row) => {
    const type = row.transaction_type ?? row.type ?? row.direction ?? ''

    return {
      id: toNumber(row.id),
      number: row.transaction_number ?? row.cash_transaction_number ?? `#${row.id}`,
      date: row.transaction_date ?? '',
      amount: toNumber(row.amount),
      description: row.description ?? row.notes ?? row.reference_type ?? 'Transaksi kas',
      type: isCashIn(type) ? 'in' : 'out',
      referenceType: row.reference_type ?? '',
    }
  })

  return rows.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
})

function formatReference(value?: string): string {
  if (!value) return '-'

  const labels: Record<string, string> = {
    supplier_payment: 'Pembayaran Supplier',
    customer_payment: 'Pembayaran Pelanggan',
    expense: 'Pengeluaran',
  }

  return labels[value] ?? value
}

async function loadDashboard(): Promise<void> {
  loading.value = true

  const params: DateFilter = {}

  if (filters.date_from) params.date_from = filters.date_from
  if (filters.date_to) params.date_to = filters.date_to

  try {
    const results = await Promise.allSettled([
      financeService.getSupplierPayments(params),
      financeService.getCustomerPayments(params),
      financeService.getExpenses(params),
      financeService.getCashTransactions(params),
    ])

    const errors: string[] = []

    if (results[0].status === 'fulfilled') {
      supplierPayments.value = extractRows(results[0].value, ['items', 'payments'])
    } else {
      supplierPayments.value = []
      errors.push('pembayaran supplier')
      console.error(results[0].reason)
    }

    if (results[1].status === 'fulfilled') {
      customerPayments.value = extractRows(results[1].value, ['items', 'payments'])
    } else {
      customerPayments.value = []
      errors.push('pembayaran pelanggan')
      console.error(results[1].reason)
    }

    if (results[2].status === 'fulfilled') {
      expenses.value = extractRows(results[2].value, ['items', 'expenses'])
    } else {
      expenses.value = []
      errors.push('pengeluaran')
      console.error(results[2].reason)
    }

    if (results[3].status === 'fulfilled') {
      cashTransactions.value = extractRows(results[3].value, ['items', 'transactions'])
    } else {
      cashTransactions.value = []
      errors.push('transaksi kas')
      console.error(results[3].reason)
    }

    if (errors.length > 0) {
      toast.warning(`Sebagian data Finance gagal dimuat: ${errors.join(', ')}.`)
    }
  } catch (error) {
    console.error('Gagal memuat Finance Dashboard:', error)
    toast.error('Gagal memuat ringkasan Finance.')
  } finally {
    loading.value = false
  }
}

function resetFilters(): void {
  filters.date_from = ''
  filters.date_to = ''
  loadDashboard()
}

function handleFinanceUpdated(): void {
  void loadDashboard()
}

onMounted(() => {
  window.addEventListener('finance:data-updated', handleFinanceUpdated)
  loadDashboard()
})

onActivated(() => {
  loadDashboard()
})

onBeforeUnmount(() => {
  window.removeEventListener('finance:data-updated', handleFinanceUpdated)
})
</script>

<template>
  <div class="w-full">
    <div class="flex flex-wrap justify-between items-center mb-4 gap-2">
      <div>
        <h4 class="mb-1">Finance Dashboard</h4>
        <p class="text-slate-500 mb-0">Ringkasan pembayaran, pengeluaran, dan arus kas usaha.</p>
      </div>

      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200"
        :disabled="loading"
        @click="loadDashboard"
      >
        <RefreshCw class="mr-1 h-4 w-4" aria-hidden="true" />
        Refresh
      </button>
    </div>

    <!-- Date filter -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 mb-4">
      <div class="p-5">
        <div class="grid grid-cols-12 gap-3 items-end">
          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Dari Tanggal</label>
            <input
              v-model="filters.date_from"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Sampai Tanggal</label>
            <input
              v-model="filters.date_to"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              :min="filters.date_from || undefined"
            />
          </div>

          <div class="col-span-12 md:col-span-2">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700 w-full"
              :disabled="loading"
              @click="loadDashboard"
            >
              Terapkan
            </button>
          </div>

          <div class="col-span-12 md:col-span-2">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200 w-full"
              :disabled="loading"
              @click="resetFilters"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Payment summary -->
    <h5 class="mb-3">Ringkasan Pembayaran</h5>

    <div class="grid grid-cols-12 gap-3 mb-4">
      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="flex justify-between items-center mb-3">
              <span class="text-slate-500">Pembayaran Supplier</span>
              <Truck class="h-5 w-5 text-rose-600" aria-hidden="true" />
            </div>
            <h4 class="mb-2">
              {{ formatCurrency(totalSupplierPayments) }}
            </h4>
            <text-sm class="text-slate-500">{{ supplierPayments.length }} transaksi</text-sm>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="flex justify-between items-center mb-3">
              <span class="text-slate-500">Pembayaran Pelanggan</span>
              <Users class="h-5 w-5 text-emerald-600" aria-hidden="true" />
            </div>
            <h4 class="mb-2">
              {{ formatCurrency(totalCustomerPayments) }}
            </h4>
            <text-sm class="text-slate-500">{{ customerPayments.length }} transaksi</text-sm>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="flex justify-between items-center mb-3">
              <span class="text-slate-500">Pengeluaran Operasional</span>
              <Receipt class="h-5 w-5 text-amber-500" aria-hidden="true" />
            </div>
            <h4 class="mb-2">
              {{ formatCurrency(totalExpenses) }}
            </h4>
            <text-sm class="text-slate-500">{{ expenses.length }} transaksi</text-sm>
          </div>
        </div>
      </div>
    </div>

    <!-- Cash summary -->
    <h5 class="mb-3">Ringkasan Arus Kas</h5>

    <div class="grid grid-cols-12 gap-3 mb-4">
      <div class="col-span-12 md:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Kas Masuk</div>
            <h4 class="text-emerald-600 mb-0">
              {{ formatCurrency(totalCashIn) }}
            </h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Kas Keluar</div>
            <h4 class="text-rose-600 mb-0">
              {{ formatCurrency(totalCashOut) }}
            </h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Selisih Kas Periode</div>
            <h4 class="mb-0" :class="netCash >= 0 ? 'text-emerald-600' : 'text-rose-600'">
              {{ formatCurrency(netCash) }}
            </h4>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent transactions -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="p-5">
        <div class="flex flex-wrap justify-between items-center mb-3 gap-2">
          <div>
            <h5 class="mb-1">Transaksi Kas Terbaru</h5>
            <text-sm class="text-slate-500">Maksimal 10 transaksi terbaru dari data yang dimuat.</text-sm>
          </div>
        </div>

        <div class="w-full overflow-x-auto">
          <table
            class="w-full border-collapse text-sm [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-slate-800/50 align-middle mb-0"
          >
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Nomor Transaksi</th>
                <th>Referensi</th>
                <th>Deskripsi</th>
                <th>Jenis</th>
                <th class="text-right">Jumlah</th>
              </tr>
            </thead>

            <tbody>
              <tr v-if="loading">
                <td colspan="6" class="text-center py-4">Memuat ringkasan Finance...</td>
              </tr>

              <tr v-else-if="recentTransactions.length === 0">
                <td colspan="6" class="text-center text-slate-500 py-4">Belum ada transaksi kas.</td>
              </tr>

              <tr v-for="item in recentTransactions" :key="item.id">
                <td>{{ formatDate(item.date) }}</td>
                <td class="font-semibold">{{ item.number }}</td>
                <td>{{ formatReference(item.referenceType) }}</td>
                <td>{{ item.description }}</td>
                <td>
                  <span
                    class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
                    :class="item.type === 'in' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600'"
                  >
                    {{ item.type === 'in' ? 'Kas Masuk' : 'Kas Keluar' }}
                  </span>
                </td>
                <td class="text-right font-semibold" :class="item.type === 'in' ? 'text-emerald-600' : 'text-rose-600'">
                  {{ item.type === 'in' ? '+' : '-' }}
                  {{ formatCurrency(item.amount) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
