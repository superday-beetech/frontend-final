<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { computed, onMounted, reactive, ref , watch } from 'vue'
import { ArrowLeftRight, RefreshCw } from '@lucide/vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import { useAuthStore } from '@/modules/auth'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import { formatDate } from '@/core/utils/formatter'
import financeService from '../services/financeService'
import { formatCurrency } from '../utils/format'
import FinanceExportActions from './FinanceExportActions.vue'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderFinanceDocument } from '@/modules/finance/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

interface CashTransfer {
  id: number
  transfer_number: string
  transfer_date: string
  from_payment_method: string
  to_payment_method: string
  amount: number | string
  fee_amount: number | string
  fee_payment_method?: string | null
  reference_number?: string | null
  notes?: string | null
  status: string
}


function cashTransferDocument(row: CashTransfer): PrintDocumentData {
  return {
    title: 'Bukti Transfer Kas / Bank',
    number: row.transfer_number,
    date: row.transfer_date,
    status: row.status,
    metadata: [
      { label: 'Dari', value: methodLabel(row.from_payment_method) },
      { label: 'Ke', value: methodLabel(row.to_payment_method) },
      { label: 'Referensi', value: row.reference_number ?? '—' },
      { label: 'Biaya transfer', value: formatCurrency(row.fee_amount) },
      { label: 'Metode biaya', value: row.fee_payment_method ? methodLabel(row.fee_payment_method) : '—' },
    ],
    columns: [{ key: 'description', label: 'Keterangan' }, { key: 'amount', label: 'Jumlah', align: 'right' }],
    rows: [{ description: 'Pemindahan saldo antar kas / bank', amount: formatCurrency(row.amount) }],
    totals: [{ label: 'Nilai transfer', value: formatCurrency(row.amount) }, { label: 'Biaya transfer', value: formatCurrency(row.fee_amount) }],
    notes: row.notes,
  }
}
const authStore = useAuthStore()
const toast = useToast()
const confirmDialog = useConfirm()
const transfers = ref<CashTransfer[]>([])
const loading = ref(false)
const saving = ref(false)
const showForm = ref(false)
const search = ref('')
const filters = reactive({ date_from: '', date_to: '' })
const today = () => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}
const idempotencyKey = ref<string>(crypto.randomUUID())
const form = reactive({
  transfer_date: today(),
  from_payment_method: 'cash',
  to_payment_method: 'transfer',
  amount: 0,
  fee_amount: 0,
  fee_payment_method: 'cash',
  reference_number: '',
  notes: '',
})

const paymentMethods = [
  { value: 'cash', label: 'Kas Tunai' },
  { value: 'transfer', label: 'Bank / Transfer' },
  { value: 'debit', label: 'Kartu Debit' },
  { value: 'credit', label: 'Kartu Kredit' },
  { value: 'qris', label: 'QRIS' },
  { value: 'other', label: 'Lainnya' },
]

const filteredTransfers = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword) return transfers.value
  return transfers.value.filter((item) =>
    [item.transfer_number, item.from_payment_method, item.to_payment_method, item.reference_number, item.notes]
      .some((value) => String(value ?? '').toLowerCase().includes(keyword))
  )
})
const currentPage = ref(1)
const perPage = ref(25)
const totalPages = computed(() => Math.ceil(filteredTransfers.value.length / perPage.value))
const paginatedTransfers = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return filteredTransfers.value.slice(start, start + perPage.value)
})
function setPerPage(value: number): void {
  perPage.value = value
  currentPage.value = 1
}
watch([search, () => filters.date_from, () => filters.date_to], () => { currentPage.value = 1 })
watch(() => [form.transfer_date, form.from_payment_method, form.to_payment_method, form.amount, form.fee_amount, form.fee_payment_method, form.reference_number, form.notes], () => { idempotencyKey.value = crypto.randomUUID() })

const totalAmount = computed(() => filteredTransfers.value.reduce((sum, row) => sum + Number(row.amount || 0), 0))
const totalFees = computed(() => filteredTransfers.value.reduce((sum, row) => sum + Number(row.fee_amount || 0), 0))
const isValid = computed(() =>
  Boolean(form.transfer_date)
  && form.from_payment_method !== ''
  && form.to_payment_method !== ''
  && form.from_payment_method !== form.to_payment_method
  && Number.isFinite(Number(form.amount))
  && /^\d+(?:\.\d{1,2})?$/.test(String(form.amount))
  && Number(form.amount) > 0
  && /^\d+(?:\.\d{1,2})?$/.test(String(form.fee_amount ?? 0))
  && Number.isFinite(Number(form.fee_amount ?? 0))
  && Number(form.fee_amount ?? 0) >= 0
)

function methodLabel(method: string): string {
  return paymentMethods.find((item) => item.value === method)?.label ?? method
}

async function loadTransfers(): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    const params: Record<string, string> = {}
    if (filters.date_from) params.date_from = filters.date_from
    if (filters.date_to) params.date_to = filters.date_to
    transfers.value = await financeService.getAllCashTransfers(params)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat transfer kas/bank.'))
  } finally {
    loading.value = false
  }
}

function resetForm(): void {
  form.transfer_date = today()
  form.from_payment_method = 'cash'
  form.to_payment_method = 'transfer'
  form.amount = 0
  form.fee_amount = 0
  form.fee_payment_method = 'cash'
  form.reference_number = ''
  form.notes = ''
}

function closeForm(): void {
  if (saving.value) return
  showForm.value = false
  resetForm()
}

async function submitTransfer(): Promise<void> {
  if (saving.value || !isValid.value || !authStore.hasPermission('finance.cash_transfers.create')) return
  if (form.from_payment_method === form.to_payment_method) {
    toast.error('Rekening asal dan tujuan harus berbeda.')
    return
  }

  const accepted = await confirmDialog.confirmAction(
    'Konfirmasi Transfer Kas/Bank',
    `Pindahkan ${formatCurrency(form.amount)} dari ${methodLabel(form.from_payment_method)} ke ${methodLabel(form.to_payment_method)} pada ${formatDate(form.transfer_date)}?`,
    'primary'
  )
  if (!accepted) return

  saving.value = true
  try {
    await financeService.createCashTransfer({
      ...form,
      idempotency_key: idempotencyKey.value,
      amount: Number(form.amount),
      fee_amount: Number(form.fee_amount ?? 0),
      fee_payment_method: Number(form.fee_amount ?? 0) > 0 ? form.fee_payment_method : null,
      reference_number: String(form.reference_number ?? '').trim() || null,
      notes: String(form.notes ?? '').trim() || null,
    })
    toast.success('Transfer kas/bank berhasil diposting.')
    showForm.value = false
    resetForm()
    idempotencyKey.value = crypto.randomUUID()
    await loadTransfers()
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memproses transfer kas/bank.'))
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadTransfers()
})
</script>

<template>
  <div class="w-full space-y-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Transfer Kas & Bank</h1>
        <p class="mt-1 text-sm text-slate-500">Pemindahan saldo antar kas dan rekening, termasuk biaya transfer dan jurnal otomatis.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <FinanceExportActions kind="cash-transfer" :filters="filters" />
        <button type="button" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading" @click="loadTransfers">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          Refresh
        </button>
        <button v-if="authStore.hasPermission('finance.cash_transfers.create')" type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50" :disabled="saving" @click="showForm = true">
          <ArrowLeftRight class="h-4 w-4" />
          Transfer Baru
        </button>
      </div>
    </div>

    <section class="grid grid-cols-1 gap-3 md:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="text-sm text-slate-500">Jumlah Transfer</div>
        <div class="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{{ filteredTransfers.length }}</div>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="text-sm text-slate-500">Total Dana Dipindahkan</div>
        <div class="mt-2 text-xl font-semibold text-slate-900 dark:text-white">{{ formatCurrency(totalAmount) }}</div>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="text-sm text-slate-500">Total Biaya Transfer</div>
        <div class="mt-2 text-xl font-semibold text-amber-600">{{ formatCurrency(totalFees) }}</div>
      </div>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-4">
        <label class="text-sm font-medium text-slate-700 dark:text-slate-300">Dari tanggal
          <input v-model="filters.date_from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label class="text-sm font-medium text-slate-700 dark:text-slate-300">Sampai tanggal
          <input v-model="filters.date_to" type="date" :min="filters.date_from || undefined" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <button type="button" class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadTransfers">Terapkan Filter</button>
        <button type="button" class="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200" :disabled="loading" @click="filters.date_from = ''; filters.date_to = ''; search = ''; loadTransfers()">Reset</button>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-white">Riwayat Transfer</h2>
          <p class="mt-1 text-xs text-slate-500">{{ filteredTransfers.length }} dokumen ditampilkan.</p>
        </div>
        <input v-model="search" type="search" placeholder="Cari nomor, rekening, atau referensi..." class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm md:max-w-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[850px] text-sm">
          <thead class="bg-slate-50 text-left dark:bg-slate-800/70">
            <tr>
              <th class="px-4 py-3">Tanggal</th>
              <th class="px-4 py-3">Nomor Transfer</th>
              <th class="px-4 py-3">Dari</th>
              <th class="px-4 py-3">Ke</th>
              <th class="px-4 py-3 text-right">Nominal</th>
              <th class="px-4 py-3 text-right">Biaya</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Referensi</th><th class="px-4 py-3">Dokumen</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="9" class="px-4 py-6 text-center text-slate-500">Memuat transfer...</td></tr>
            <tr v-else-if="filteredTransfers.length === 0"><td colspan="8" class="px-4 py-6 text-center text-slate-500">Belum ada transfer kas/bank.</td></tr>
            <tr v-for="row in paginatedTransfers" :key="row.id" class="border-t border-slate-100 dark:border-slate-800">
              <td class="whitespace-nowrap px-4 py-3">{{ formatDate(row.transfer_date) }}</td>
              <td class="px-4 py-3 font-semibold">{{ row.transfer_number }}</td>
              <td class="px-4 py-3">{{ methodLabel(row.from_payment_method) }}</td>
              <td class="px-4 py-3">{{ methodLabel(row.to_payment_method) }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-right font-medium">{{ formatCurrency(row.amount) }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-right">{{ formatCurrency(row.fee_amount) }}</td>
              <td class="px-4 py-3"><span class="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{{ row.status }}</span></td>
              <td class="px-4 py-3">{{ row.reference_number || '-' }}</td><td class="px-4 py-3"><PrintDocumentButton :renderer="renderFinanceDocument" :document="cashTransferDocument(row)" purpose="document" label="Cetak" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePaginationBar
        :current-page="currentPage"
        :total-pages="totalPages"
        :total-items="filteredTransfers.length"
        :per-page="perPage"
        :loading="loading"
        item-label="transfer"
        @update:page="currentPage = $event"
        @update:per-page="setPerPage"
      />
    </section>

    <BaseModal :open="showForm" title="Transfer Kas / Bank" description="Transfer diposting langsung bersama mutasi kas dan jurnal akuntansi." max-width="lg" :centered="true" :close-on-backdrop="false" :close-on-escape="false" :busy="saving" @close="closeForm">
      <form class="space-y-4" @submit.prevent="submitTransfer">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Tanggal transfer
            <input v-model="form.transfer_date" type="date" required :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Nominal transfer
            <input v-model.number="form.amount" type="number" min="0.01" step="0.01" required :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Rekening asal
            <select v-model="form.from_payment_method" required :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              <option v-for="method in paymentMethods" :key="method.value" :value="method.value">{{ method.label }}</option>
            </select>
          </label>
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Rekening tujuan
            <select v-model="form.to_payment_method" required :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              <option v-for="method in paymentMethods" :key="method.value" :value="method.value" :disabled="method.value === form.from_payment_method">{{ method.label }}</option>
            </select>
          </label>
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Biaya transfer
            <input v-model.number="form.fee_amount" type="number" min="0" step="0.01" :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Dibayar dari
            <select v-model="form.fee_payment_method" :disabled="saving || Number(form.fee_amount) <= 0" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              <option v-for="method in paymentMethods" :key="method.value" :value="method.value">{{ method.label }}</option>
            </select>
          </label>
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200 sm:col-span-2">Nomor referensi
            <input v-model="form.reference_number" type="text" maxlength="100" :disabled="saving" placeholder="Nomor bukti transfer (opsional)" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </label>
        </div>
        <BaseTextarea v-model="form.notes" label="Catatan" placeholder="Catatan transfer (opsional)" :rows="2" :disabled="saving" :maxlength="500" />
        <p v-if="form.from_payment_method === form.to_payment_method" class="text-xs text-rose-600">Rekening asal dan tujuan tidak boleh sama.</p>
        <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <BaseButton variant="secondary" :disabled="saving" @click="closeForm">Batal</BaseButton>
          <BaseButton type="submit" :loading="saving" :disabled="!isValid">Posting Transfer</BaseButton>
        </div>
      </form>
    </BaseModal>
  </div>
</template>
