<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { Plus } from '@lucide/vue'
import FinanceExportActions from './FinanceExportActions.vue'
import BaseMultiSelect from '@/shared/components/ui/form/BaseMultiSelect.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import { useModal } from '@/shared/composables/useModal'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useAuthStore } from '@/modules/auth'

import financeService from '../services/financeService'
import type { ExpensePayload } from '../types/finance'

import ExpenseFormModal from './ExpenseFormModal.vue'
import { formatCurrency } from '@/modules/finance/utils/format'
import { formatDate } from '@/core/utils/formatter.ts'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderFinanceDocument } from '@/modules/finance/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()
const confirmDialog = useConfirm()
const authStore = useAuthStore()

interface ExpenseRow {
  id: number
  expense_number: string
  expense_date: string
  category: string
  description: string
  amount: number
  payment_method: string
  reference_number?: string | null
  notes?: string | null
}


function expenseVoucherDocument(expense: ExpenseRow): PrintDocumentData {
  return {
    title: 'Voucher Pengeluaran',
    number: expense.expense_number,
    date: expense.expense_date,
    status: 'Tercatat',
    metadata: [
      { label: 'Kategori', value: formatCategory(expense.category) },
      { label: 'Metode pembayaran', value: formatPaymentMethod(expense.payment_method) },
      { label: 'Referensi', value: expense.reference_number ?? '—' },
    ],
    columns: [{ key: 'description', label: 'Uraian' }, { key: 'amount', label: 'Jumlah', align: 'right' }],
    rows: [{ description: expense.description, amount: formatCurrency(expense.amount) }],
    totals: [{ label: 'Total pengeluaran', value: formatCurrency(expense.amount) }],
    notes: expense.notes,
  }
}
const modalStore = useModal()

const expenses = ref<ExpenseRow[]>([])
const loading = ref(false)
const search = ref('')
const selectedIds = ref<Array<string | number>>([])
const filters = reactive({ date_from: '', date_to: '' })
const expenseOptions = computed(() => expenses.value.map(item => ({ id: item.id, label: item.expense_number + ' · ' + formatDate(item.expense_date) })))

const categoryLabels: Record<string, string> = {
  transportation: 'Transportasi',
  utilities: 'Listrik dan Air',
  rent: 'Sewa',
  salary: 'Gaji dan Upah',
  supplies: 'Perlengkapan',
  administration: 'Administrasi',
  operational: 'Operasional',
}

const filteredExpenses = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return expenses.value.filter(expense => {
    const matchesSearch = !keyword || [expense.expense_number, expense.category, expense.description, expense.payment_method, expense.reference_number ?? '', expense.notes ?? ''].some(value => String(value).toLowerCase().includes(keyword))
    return matchesSearch && (selectedIds.value.length === 0 || selectedIds.value.some(id => Number(id) === expense.id))
  })
})

const currentPage = ref(1)
const perPage = ref(25)
const totalPages = computed(() => Math.ceil(filteredExpenses.value.length / perPage.value))
const paginatedExpenses = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return filteredExpenses.value.slice(start, start + perPage.value)
})
function setPerPage(value: number): void {
  perPage.value = value
  currentPage.value = 1
}
watch([search, selectedIds, () => filters.date_from, () => filters.date_to], () => { currentPage.value = 1 })

const totalExpense = computed(() => filteredExpenses.value.reduce((total, expense) => total + Number(expense.amount || 0), 0))

function formatCategory(value: string): string {
  return categoryLabels[value] ?? value ?? '-'
}

function formatPaymentMethod(value: string): string {
  const labels: Record<string, string> = {
    cash: 'Tunai',
    transfer: 'Transfer',
    debit: 'Debit',
    credit: 'Kredit',
  }

  return labels[value] ?? value ?? '-'
}

async function loadExpenses(): Promise<void> {
  loading.value = true

  try {
    const params: Record<string, string> = {}
    if (filters.date_from) params.date_from = filters.date_from
    if (filters.date_to) params.date_to = filters.date_to
    expenses.value = await financeService.getAllExpenses(params)
  } catch (error) {
    console.error('Gagal memuat pengeluaran:', error)
    toast.error('Gagal memuat daftar pengeluaran.')
  } finally {
    loading.value = false
  }
}

async function saveExpense(payload: ExpensePayload): Promise<boolean> {
  const accepted = await confirmDialog.confirmAction(
    'Konfirmasi Pengeluaran',
    'Catat pengeluaran ' + formatCurrency(payload.amount) + ' untuk ' + payload.description + ' pada tanggal ' + formatDate(payload.expense_date) + '?',
    'primary'
  )
  if (!accepted) return false

  try {
    await financeService.createExpense(payload)
    toast.success('Pengeluaran berhasil disimpan.')
    await loadExpenses()
    return true
  } catch (error: any) {
    console.error('Gagal menyimpan pengeluaran:', error)
    const message = error?.response?.data?.messages?.error ?? error?.response?.data?.message ?? 'Gagal menyimpan pengeluaran.'
    toast.error(message)
    return false
  }
}

function openCreateModal(): void {
  modalStore.open({
    title: 'Tambah Pengeluaran',
    component: ExpenseFormModal,
    size: 'lg',
    centered: true,
    onSelect: async (value: unknown) => {
      if (typeof value !== 'object' || value === null || !('expense_date' in value)) {
        return
      }

      const payload = value as ExpensePayload

      modalStore.setBusy(true)
      const saved = await saveExpense(payload)
      modalStore.setBusy(false)
      if (saved) modalStore.close()
    },
  })
}

onMounted(() => {
  loadExpenses()
})
</script>

<template>
  <div class="w-full">
    <div class="mb-3 flex justify-end"><FinanceExportActions kind="expense" :filters="{ search, date_from: filters.date_from, date_to: filters.date_to, selected_ids: selectedIds.map(Number) }" /></div>
    <div class="flex flex-wrap justify-between items-center mb-4 gap-2">
      <div>
        <h4 class="mb-1">Pengeluaran Operasional</h4>
        <p class="text-slate-500 mb-0">Kelola pencatatan biaya dan pengeluaran operasional pada unit aktif.</p>
      </div>

      <button
        v-if="authStore.hasPermission('finance.expenses.create')"
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700"
        @click="openCreateModal"
      >
        <Plus class="mr-1 h-4 w-4" aria-hidden="true" />
        Tambah Pengeluaran
      </button>
    </div>

    <div class="grid grid-cols-12 gap-3 mb-4">
      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Total Pengeluaran</div>
            <h4 class="mb-0">{{ formatCurrency(totalExpense) }}</h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Jumlah Transaksi</div>
            <h4 class="mb-0">{{ filteredExpenses.length }}</h4>
          </div>
        </div>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="p-5">
        <div class="grid grid-cols-12 items-center mb-3">
          <div class="col-span-12 md:col-span-6">
            <h5 class="mb-0">Riwayat Pengeluaran</h5>
          </div>

          <div class="col-span-12 md:col-span-6 mt-3 md:mt-0">
            <input
              v-model="search"
              type="search"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Cari nomor, kategori, atau deskripsi..."
            />
          </div>
        </div>

        <div class="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="filters.date_from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
          <label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="filters.date_to" type="date" :min="filters.date_from || undefined" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
        </div>
        <div class="mb-3 flex justify-end gap-2">
          <button type="button" class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadExpenses">Terapkan tanggal</button>
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" :disabled="loading" @click="filters.date_from = ''; filters.date_to = ''; loadExpenses()">Reset tanggal</button>
        </div>
        <div class="mb-3 max-w-xl"><BaseMultiSelect v-model="selectedIds" :options="expenseOptions" label="Saring pengeluaran terpilih" placeholder="Pilih nomor pengeluaran..." /></div>
        <div class="mb-2 text-xs text-slate-500">{{ selectedIds.length ? selectedIds.length + " pengeluaran dipilih" : "Semua pengeluaran ditampilkan" }}</div>
        <div class="w-full overflow-x-auto">
          <table
            class="w-full border-collapse text-sm [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-slate-800/50 align-middle mb-0"
          >
            <thead>
              <tr>
                <th>Nomor Pengeluaran</th>
                <th>Tanggal</th>
                <th>Kategori</th>
                <th>Deskripsi</th>
                <th>Metode</th>
                <th class="text-right">Jumlah</th>
                <th>Dokumen</th>
              </tr>
            </thead>

            <tbody>
              <tr v-if="loading">
                <td colspan="7" class="text-center py-4">Memuat data pengeluaran...</td>
              </tr>

              <tr v-else-if="filteredExpenses.length === 0">
                <td colspan="6" class="text-center text-slate-500 py-4">Belum ada data pengeluaran.</td>
              </tr>

              <tr v-for="expense in paginatedExpenses" :key="expense.id">
                <td class="font-semibold">
                  {{ expense.expense_number }}
                </td>
                <td>{{ formatDate(expense.expense_date) }}</td>
                <td>{{ formatCategory(expense.category) }}</td>
                <td>{{ expense.description }}</td>
                <td>{{ formatPaymentMethod(expense.payment_method) }}</td>
                <td class="text-right font-semibold">
                  {{ formatCurrency(expense.amount) }}
                </td>
                <td><PrintDocumentButton :renderer="renderFinanceDocument" :document="expenseVoucherDocument(expense)" purpose="document" label="Cetak" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          :current-page="currentPage"
          :total-pages="totalPages"
          :total-items="filteredExpenses.length"
          :per-page="perPage"
          :loading="loading"
          item-label="pengeluaran"
          @update:page="currentPage = $event"
          @update:per-page="setPerPage"
        />
      </div>
    </div>
  </div>
</template>
