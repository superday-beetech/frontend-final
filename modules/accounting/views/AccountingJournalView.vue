<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { BookOpen, RefreshCw, Settings2, Scale, Plus, Eye, Save } from '@lucide/vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { useAuthStore } from '@/modules/auth'
import { useToast } from '@/shared/composables/useToast'
import accountingService from '../services/accountingService'
import type { AccountMapping, ChartAccount, GeneralLedgerResult, JournalDetail, JournalEntry, TrialBalanceRow } from '../types/accounting'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderAccountingDocument } from '@/modules/accounting/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

type Tab = 'journals' | 'trial-balance' | 'general-ledger' | 'settings'

const toast = useToast()
const authStore = useAuthStore()
const activeTab = ref<Tab>('journals')
const loading = ref(false)
const saving = ref(false)
const accounts = ref<ChartAccount[]>([])
const mappings = ref<AccountMapping[]>([])
const journals = ref<JournalEntry[]>([])
const trialBalance = ref<TrialBalanceRow[]>([])
const generalLedger = ref<GeneralLedgerResult | null>(null)
const ledgerPage = ref(1)
const ledgerPerPage = ref(25)
const ledgerTotalPages = computed(() => Math.ceil((generalLedger.value?.items.length ?? 0) / ledgerPerPage.value))
const paginatedLedgerItems = computed(() => {
  const items = generalLedger.value?.items ?? []
  const start = (ledgerPage.value - 1) * ledgerPerPage.value
  return items.slice(start, start + ledgerPerPage.value)
})
function changeLedgerPerPage(value: number): void {
  if (!Number.isInteger(value) || value < 10 || value > 100) return
  ledgerPerPage.value = value
  ledgerPage.value = 1
}
const selectedLedgerAccountId = ref<number | null>(null)
const journalPagination = ref({ page: 1, per_page: 25, total: 0, total_pages: 0 })
function localDateString(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const today = localDateString()
const dateFrom = ref(`${today.slice(0, 7)}-01`)
const dateTo = ref(today)
const search = ref('')
const mappingSelections = reactive<Record<string, number>>({})
const selectedJournal = ref<JournalDetail | null>(null)
const printJournalDocument = computed<PrintDocumentData>(() => ({
  title: 'Bukti Jurnal Umum',
  number: selectedJournal.value?.journal_number ?? '—',
  date: selectedJournal.value?.journal_date ?? '—',
  status: 'Posted',
  metadata: [
    { label: 'Sumber', value: selectedJournal.value?.source_type ?? '—' },
    { label: 'Nomor sumber', value: selectedJournal.value?.source_number ?? '—' },
    { label: 'Kode jurnal', value: selectedJournal.value?.journal_code ?? '—' },
  ],
  columns: [
    { key: 'account', label: 'Akun' }, { key: 'description', label: 'Keterangan' },
    { key: 'debit', label: 'Debit', align: 'right' }, { key: 'credit', label: 'Kredit', align: 'right' },
  ],
  rows: (selectedJournal.value?.lines ?? []).map(line => ({
    account: line.account_code + ' · ' + line.account_name, description: line.description ?? '—',
    debit: formatCurrency(line.debit), credit: formatCurrency(line.credit),
  })),
  totals: [
    { label: 'Total debit', value: formatCurrency(selectedJournal.value?.total_debit ?? 0) },
    { label: 'Total kredit', value: formatCurrency(selectedJournal.value?.total_credit ?? 0) },
  ],
  notes: selectedJournal.value?.description,
}))

const journalModalOpen = ref(false)
const accountModalOpen = ref(false)
const customPaymentMethod = ref('')
const customCashAccountId = ref<number | null>(null)

const accountForm = reactive({
  code: '',
  name: '',
  account_type: 'asset',
  normal_balance: 'debit',
  description: '',
})

function unwrap<T>(response: any): T {
  const body = response?.data
  return (body?.data ?? body) as T
}

function formatCurrency(value: string | number | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0))
}

function formatDate(value: string): string {
  if (!value) return '-'
  return new Date(value.slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const effectiveMappings = computed(() => {
  const rows = [...mappings.value].sort((a, b) => a.organization_unit_id - b.organization_unit_id)
  const byKey = new Map<string, AccountMapping>()
  for (const row of rows) byKey.set(row.mapping_key, row)
  return [...byKey.values()].sort((a, b) => a.mapping_key.localeCompare(b.mapping_key))
})

const totalPeriodDebit = computed(() => trialBalance.value.reduce((sum, row) => sum + Number(row.period_debit || 0), 0))
const totalPeriodCredit = computed(() => trialBalance.value.reduce((sum, row) => sum + Number(row.period_credit || 0), 0))
const closingDebit = computed(() => trialBalance.value.reduce((sum, row) => sum + Number(row.closing_debit || 0), 0))
const closingCredit = computed(() => trialBalance.value.reduce((sum, row) => sum + Number(row.closing_credit || 0), 0))

async function loadSetup(): Promise<void> {
  const response = await accountingService.getSetup()
  const result = unwrap<{ accounts: ChartAccount[]; mappings: AccountMapping[] }>(response)
  accounts.value = result.accounts ?? []
  mappings.value = result.mappings ?? []
  if (!selectedLedgerAccountId.value) {
    selectedLedgerAccountId.value = accounts.value.find((account) => account.allow_posting && account.is_active)?.id ?? null
  }
  for (const mapping of mappings.value) mappingSelections[mapping.mapping_key] = mapping.account_id
}

async function loadJournals(): Promise<void> {
  const response = await accountingService.getJournalEntries({
    page: journalPagination.value.page,
    per_page: journalPagination.value.per_page,
    date_from: dateFrom.value,
    date_to: dateTo.value,
    search: search.value.trim() || undefined,
  })
  const result = unwrap<{ items: JournalEntry[]; pagination: typeof journalPagination.value }>(response)
  journals.value = result.items ?? []
  if (result.pagination) journalPagination.value = result.pagination
}

async function loadGeneralLedger(): Promise<void> {
  if (!selectedLedgerAccountId.value) {
    generalLedger.value = null
    return
  }
  try {
    const response = await accountingService.getGeneralLedger(selectedLedgerAccountId.value, {
      date_from: dateFrom.value,
      date_to: dateTo.value,
    })
    generalLedger.value = unwrap<GeneralLedgerResult>(response)
    ledgerPage.value = 1
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal memuat buku besar.')
  }
}

async function loadTrialBalance(): Promise<void> {
  const response = await accountingService.getTrialBalance({ date_from: dateFrom.value, date_to: dateTo.value })
  trialBalance.value = unwrap<TrialBalanceRow[]>(response) ?? []
}

async function loadData(): Promise<void> {
  loading.value = true
  try {
    await Promise.all([loadSetup(), loadJournals(), loadTrialBalance()])
    await loadGeneralLedger()
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal memuat data akuntansi.')
  } finally {
    loading.value = false
  }
}

async function openJournal(item: JournalEntry): Promise<void> {
  try {
    const response = await accountingService.getJournalDetail(item.id)
    selectedJournal.value = unwrap<JournalDetail>(response)
    journalModalOpen.value = true
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal memuat detail jurnal.')
  }
}

async function saveMapping(mapping: AccountMapping): Promise<void> {
  if (!authStore.hasPermission('accounting.account_mappings.update')) return
  const accountId = Number(mappingSelections[mapping.mapping_key])
  if (!Number.isInteger(accountId) || accountId < 1) return
  saving.value = true
  try {
    await accountingService.updateAccountMapping({
      mapping_key: mapping.mapping_key,
      account_id: accountId,
      scope: mapping.organization_unit_id > 0 ? 'unit' : 'organization',
    })
    toast.success('Pemetaan akun berhasil disimpan.')
    await loadSetup()
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal menyimpan pemetaan akun.')
  } finally {
    saving.value = false
  }
}

async function saveCustomPaymentMapping(): Promise<void> {
  if (!authStore.hasPermission('accounting.account_mappings.update')) return
  const slug = customPaymentMethod.value.trim().toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
  const accountId = Number(customCashAccountId.value)

  if (!slug || slug.length > 40 || !Number.isInteger(accountId) || accountId < 1) {
    toast.error('Metode pembayaran dan akun kas/bank wajib dipilih.')
    return
  }

  saving.value = true
  try {
    await accountingService.updateAccountMapping({
      mapping_key: 'cash_account:' + slug,
      account_id: accountId,
      scope: 'organization',
    })
    toast.success('Pemetaan metode pembayaran berhasil disimpan.')
    customPaymentMethod.value = ''
    customCashAccountId.value = null
    await loadSetup()
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal menyimpan pemetaan metode pembayaran.')
  } finally {
    saving.value = false
  }
}

async function runProcurementBackfill(): Promise<void> {
  if (!authStore.hasPermission('accounting.backfill.run')) return
  const confirmed = window.confirm(
    'Buat jurnal akuntansi untuk seluruh Goods Receipt, Purchase Invoice, dan Supplier Payment berstatus posted yang belum memiliki jurnal? Data operasional tidak akan diubah.'
  )
  if (!confirmed) return

  saving.value = true
  try {
    const response = await accountingService.backfillPurchaseCycle()
    const result = unwrap<{
      goods_receipts_posted: number
      purchase_invoices_posted: number
      supplier_payments_posted: number
      skipped: number
      errors: Array<{ source_type: string; source_id: number; message: string }>
    }>(response)

    const posted = result.goods_receipts_posted + result.purchase_invoices_posted + result.supplier_payments_posted
    toast.success(`Backfill selesai: ${posted} jurnal dibuat, ${result.skipped} dilewati, ${result.errors.length} gagal.`)
    if (result.errors.length > 0) {
      toast.error(result.errors.slice(0, 3).map((item) => `${item.source_type} #${item.source_id}: ${item.message}`).join(' | '))
    }
    await loadData()
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal melakukan backfill jurnal procurement.')
  } finally {
    saving.value = false
  }
}

async function runSalesBackfill(): Promise<void> {
  if (!authStore.hasPermission('accounting.backfill.run')) return
  const confirmed = window.confirm(
    'Buat jurnal untuk transaksi POS, pembayaran pelanggan, uang muka pelanggan, pengiriman Distribution, dan retur penjualan posted yang belum memiliki jurnal? Data operasional tidak akan diubah.'
  )
  if (!confirmed) return

  saving.value = true
  try {
    const response = await accountingService.backfillSalesCycle()
    const result = unwrap<{
      sales_posted?: number
      customer_payments_posted?: number
      distribution_deliveries_posted?: number
      sales_returns_posted?: number
      skipped: number
      errors: Array<{ source_type: string; source_id: number; message: string }>
    }>(response)

    const posted = (result.sales_posted ?? 0)
      + (result.customer_payments_posted ?? 0)
      + (result.distribution_deliveries_posted ?? 0)
      + (result.sales_returns_posted ?? 0)
    toast.success(`Sinkronisasi penjualan selesai: ${posted} jurnal dibuat, ${result.skipped} dilewati, ${result.errors.length} gagal.`)
    if (result.errors.length > 0) {
      toast.error(result.errors.slice(0, 3).map((item) => `${item.source_type} #${item.source_id}: ${item.message}`).join(' | '))
    }
    await loadData()
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal melakukan backfill jurnal penjualan.')
  } finally {
    saving.value = false
  }
}

function openAccountForm(): void {
  accountForm.code = ''
  accountForm.name = ''
  accountForm.account_type = 'asset'
  accountForm.normal_balance = 'debit'
  accountForm.description = ''
  accountModalOpen.value = true
}

async function createAccount(): Promise<void> {
  if (!authStore.hasPermission('accounting.chart_of_accounts.create')) return
  if (!accountForm.code.trim() || !accountForm.name.trim()) return
  saving.value = true
  try {
    await accountingService.createAccount({ ...accountForm })
    toast.success('Akun berhasil dibuat.')
    accountModalOpen.value = false
    await loadSetup()
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? 'Gagal membuat akun.')
  } finally {
    saving.value = false
  }
}

function changeJournalPage(nextPage: number): void {
  if (nextPage < 1 || nextPage > journalPagination.value.total_pages) return
  journalPagination.value.page = nextPage
  void loadJournals()
}

function changeJournalPerPage(value: number): void {
  if (!Number.isInteger(value) || value < 10 || value > 100) return
  journalPagination.value.per_page = value
  journalPagination.value.page = 1
  void loadJournals()
}

onMounted(() => { void loadData() })
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader title="Akuntansi" subtitle="Chart of Accounts, jurnal umum, neraca saldo, dan pemetaan akun otomatis." :breadcrumbs="[{ label: 'Home', to: '/' }, { label: 'Akuntansi' }]" />
    <div class="flex justify-end">
      <a href="/accounting/reports" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
        Rekonsiliasi & Laporan Pajak
      </a>
    </div>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="tab in [
            { key: 'journals', label: 'Jurnal Umum', icon: BookOpen },
            { key: 'trial-balance', label: 'Neraca Saldo', icon: Scale },
            { key: 'general-ledger', label: 'Buku Besar', icon: BookOpen },
            { key: 'settings', label: 'COA & Pemetaan', icon: Settings2 },
          ]"
          :key="tab.key"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition"
          :class="activeTab === tab.key ? 'bg-primary-600 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'"
          @click="activeTab = tab.key as Tab"
        >
          <component :is="tab.icon" class="size-4" />
          {{ tab.label }}
        </button>
      </div>
      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading" @click="loadData">
        <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Muat ulang
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal
        <input v-model="dateFrom" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
      </label>
      <label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal
        <input v-model="dateTo" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
      </label>
    </div>

    <template v-if="activeTab === 'journals'">
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 class="font-semibold text-slate-900 dark:text-white">Jurnal Umum</h2><p class="mt-1 text-xs text-slate-500">Jurnal otomatis dari penerimaan barang, invoice, dan pembayaran supplier.</p></div>
          <div class="flex gap-2">
            <input v-model="search" type="search" placeholder="Cari nomor atau keterangan jurnal" class="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" @keyup.enter="journalPagination.page = 1; loadJournals()" />
            <button type="button" class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white" @click="journalPagination.page = 1; loadJournals()">Cari</button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[760px] text-sm">
            <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <tr><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Nomor Jurnal</th><th class="px-4 py-3">Sumber</th><th class="px-4 py-3">Keterangan</th><th class="px-4 py-3 text-right">Debit</th><th class="px-4 py-3 text-right">Kredit</th><th class="px-4 py-3 text-center">Detail</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-if="loading"><td colspan="7" class="px-4 py-8 text-center text-slate-500">Memuat jurnal...</td></tr>
              <tr v-else-if="journals.length === 0"><td colspan="7" class="px-4 py-8 text-center text-slate-500">Belum ada jurnal pada periode ini.</td></tr>
              <tr v-for="item in journals" :key="item.id" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td class="whitespace-nowrap px-4 py-3">{{ formatDate(item.journal_date) }}</td>
                <td class="whitespace-nowrap px-4 py-3 font-medium text-primary-700 dark:text-primary-300">{{ item.journal_number }}</td>
                <td class="px-4 py-3">{{ item.source_number }}</td>
                <td class="px-4 py-3">{{ item.description }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.total_debit) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.total_credit) }}</td>
                <td class="px-4 py-3 text-center"><button type="button" class="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-primary-600 dark:hover:bg-slate-800" aria-label="Lihat detail jurnal" @click="openJournal(item)"><Eye class="size-4" /></button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          :current-page="journalPagination.page"
          :total-pages="journalPagination.total_pages"
          :total-items="journalPagination.total"
          :per-page="journalPagination.per_page"
          :loading="loading"
          item-label="jurnal"
          :per-page-options="[{ label: '10', value: 10 }, { label: '25', value: 25 }, { label: '50', value: 50 }, { label: '100', value: 100 }]"
          @update:page="changeJournalPage"
          @update:per-page="changeJournalPerPage"
        />
      </section>
    </template>

    <template v-else-if="activeTab === 'trial-balance'">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div class="text-xs text-slate-500">Total Mutasi Debit Periode</div><div class="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalPeriodDebit) }}</div></div>
        <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div class="text-xs text-slate-500">Total Mutasi Kredit Periode</div><div class="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalPeriodCredit) }}</div></div>
      </div>
      <section class="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table class="w-full min-w-[1000px] text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <tr><th rowspan="2" class="px-4 py-3 text-left">Akun</th><th colspan="2" class="px-4 py-3 text-center">Saldo Awal</th><th colspan="2" class="px-4 py-3 text-center">Mutasi Periode</th><th colspan="2" class="px-4 py-3 text-center">Saldo Akhir</th></tr>
            <tr><th class="px-4 py-2 text-right">Debit</th><th class="px-4 py-2 text-right">Kredit</th><th class="px-4 py-2 text-right">Debit</th><th class="px-4 py-2 text-right">Kredit</th><th class="px-4 py-2 text-right">Debit</th><th class="px-4 py-2 text-right">Kredit</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading"><td colspan="7" class="px-4 py-8 text-center text-slate-500">Menghitung neraca saldo...</td></tr>
            <tr v-else v-for="row in trialBalance" :key="row.account_id">
              <td class="px-4 py-3"><span class="font-medium">{{ row.code }}</span><span class="ml-2 text-slate-500">{{ row.name }}</span></td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.opening_debit) }}</td><td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.opening_credit) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.period_debit) }}</td><td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.period_credit) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.closing_debit) }}</td><td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(row.closing_credit) }}</td>
            </tr>
          </tbody>
          <tfoot class="border-t-2 border-slate-200 bg-slate-50 font-semibold dark:border-slate-700 dark:bg-slate-800">
            <tr><td class="px-4 py-3">Total saldo akhir</td><td colspan="4"></td><td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(closingDebit) }}</td><td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(closingCredit) }}</td></tr>
          </tfoot>
        </table>
      </section>
    </template>

    <template v-else-if="activeTab === 'general-ledger'">
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="grid grid-cols-1 items-end gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Pilih akun
            <select v-model.number="selectedLedgerAccountId" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" @change="loadGeneralLedger">
              <option v-for="account in accounts.filter((item) => item.allow_posting)" :key="account.id" :value="account.id">{{ account.code }} · {{ account.name }}</option>
            </select>
          </label>
          <button type="button" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="loading || !selectedLedgerAccountId" @click="loadGeneralLedger">Tampilkan buku besar</button>
        </div>
        <div v-if="generalLedger" class="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div class="text-xs text-slate-500">Saldo awal</div><div class="mt-1 font-semibold tabular-nums">{{ formatCurrency(generalLedger.opening_balance) }}</div></div>
          <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div class="text-xs text-slate-500">Saldo akhir</div><div class="mt-1 font-semibold tabular-nums">{{ formatCurrency(generalLedger.closing_balance) }}</div></div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[850px] text-sm">
            <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <tr><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Jurnal</th><th class="px-4 py-3">Keterangan</th><th class="px-4 py-3 text-right">Debit</th><th class="px-4 py-3 text-right">Kredit</th><th class="px-4 py-3 text-right">Saldo berjalan</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-if="!generalLedger || generalLedger.items.length === 0"><td colspan="6" class="px-4 py-8 text-center text-slate-500">Tidak ada mutasi akun pada rentang tanggal ini.</td></tr>
              <tr v-for="(item, index) in paginatedLedgerItems" :key="item.journal_number + '-' + item.line_number + '-' + index">
                <td class="whitespace-nowrap px-4 py-3">{{ formatDate(item.journal_date) }}</td>
                <td class="whitespace-nowrap px-4 py-3 font-medium">{{ item.journal_number }}</td>
                <td class="px-4 py-3">{{ item.description || item.journal_description }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.debit) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.credit) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums">{{ formatCurrency(item.running_balance) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="px-4 pb-4">
          <TablePaginationBar
            :current-page="ledgerPage"
            :total-pages="ledgerTotalPages"
            :total-items="generalLedger?.items.length ?? 0"
            :per-page="ledgerPerPage"
            :loading="loading"
            item-label="baris buku besar"
            :per-page-options="[{ label: '10', value: 10 }, { label: '25', value: 25 }, { label: '50', value: 50 }, { label: '100', value: 100 }]"
            @update:page="ledgerPage = $event"
            @update:per-page="changeLedgerPerPage"
          />
        </div>
      </section>
    </template>

    <template v-else>
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800">
          <div><h2 class="font-semibold text-slate-900 dark:text-white">Chart of Accounts</h2><p class="mt-1 text-xs text-slate-500">Akun sistem dibuat otomatis dan dapat ditambah sesuai struktur pembukuan organisasi.</p></div>
          <div class="flex flex-wrap gap-2">
            <button v-if="authStore.hasPermission('accounting.backfill.run')" type="button" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="saving" @click="runProcurementBackfill"><RefreshCw class="size-4" /> Sinkronkan transaksi lama</button>
            <button v-if="authStore.hasPermission('accounting.backfill.run')" type="button" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="saving" @click="runSalesBackfill"><RefreshCw class="size-4" /> Sinkronkan penjualan lama</button>
            <button v-if="authStore.hasPermission('accounting.chart_of_accounts.create')" type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white" @click="openAccountForm"><Plus class="size-4" /> Tambah akun</button>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[700px] text-sm">
            <thead class="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th class="px-4 py-3">Kode</th><th class="px-4 py-3">Nama akun</th><th class="px-4 py-3">Kelompok</th><th class="px-4 py-3">Saldo normal</th><th class="px-4 py-3">Status</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-for="account in accounts" :key="account.id"><td class="px-4 py-3 font-medium">{{ account.code }}</td><td class="px-4 py-3">{{ account.name }}</td><td class="px-4 py-3 capitalize">{{ account.account_type.replace('_', ' ') }}</td><td class="px-4 py-3 capitalize">{{ account.normal_balance }}</td><td class="px-4 py-3">{{ account.is_active ? 'Aktif' : 'Nonaktif' }}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="border-b border-slate-200 p-4 dark:border-slate-800"><h2 class="font-semibold text-slate-900 dark:text-white">Pemetaan Akun Otomatis</h2><p class="mt-1 text-xs text-slate-500">Menentukan akun buku besar yang digunakan oleh transaksi operasional.</p></div>
        <div class="divide-y divide-slate-100 dark:divide-slate-800">
          <div v-for="mapping in effectiveMappings" :key="mapping.mapping_key" class="grid grid-cols-1 items-center gap-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(260px,1fr)_auto]">
            <div><div class="text-sm font-medium text-slate-800 dark:text-slate-100">{{ mapping.mapping_key }}</div><div class="mt-1 text-xs text-slate-500">{{ mapping.organization_unit_id > 0 ? 'Khusus unit aktif' : 'Default organisasi' }}</div></div>
            <select v-model.number="mappingSelections[mapping.mapping_key]" :disabled="!authStore.hasPermission('accounting.account_mappings.update')" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
              <option v-for="account in accounts.filter((item) => item.allow_posting && item.is_active)" :key="account.id" :value="account.id">{{ account.code }} · {{ account.name }}</option>
            </select>
            <button v-if="authStore.hasPermission('accounting.account_mappings.update')" type="button" class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="saving" @click="saveMapping(mapping)"><Save class="size-4" /> Simpan</button>
          </div>
          <div class="grid grid-cols-1 items-end gap-3 border-t border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40 md:grid-cols-[minmax(0,1fr)_minmax(260px,1fr)_auto]">
            <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Metode pembayaran khusus
              <input v-model="customPaymentMethod" type="text" maxlength="40" placeholder="Contoh: qris atau e_wallet" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
            </label>
            <label class="text-sm font-medium text-slate-700 dark:text-slate-200">Akun kas / bank
              <select v-model.number="customCashAccountId" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
                <option :value="null" disabled>Pilih akun</option>
                <option v-for="account in accounts.filter((item) => item.allow_posting && item.is_active)" :key="account.id" :value="account.id">{{ account.code }} · {{ account.name }}</option>
              </select>
            </label>
            <button v-if="authStore.hasPermission('accounting.account_mappings.update')" type="button" class="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving || !customPaymentMethod.trim() || !customCashAccountId" @click="saveCustomPaymentMapping"><Save class="size-4" /> Simpan metode</button>
          </div>
        </div>
      </section>
    </template>

    <BaseModal :open="journalModalOpen" title="Detail Jurnal" description="Rincian debit dan kredit dari transaksi sumber." max-width="lg" :centered="true" @close="journalModalOpen = false">
      <template v-if="selectedJournal">
        <div class="mb-3 flex justify-end"><PrintDocumentButton :renderer="renderAccountingDocument" :document="printJournalDocument" purpose="document" label="Cetak bukti jurnal" /></div>
        <div class="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div><div class="text-xs text-slate-500">Nomor jurnal</div><div class="mt-1 font-semibold">{{ selectedJournal.journal_number }}</div></div>
          <div><div class="text-xs text-slate-500">Tanggal</div><div class="mt-1 font-medium">{{ formatDate(selectedJournal.journal_date) }}</div></div>
          <div class="col-span-2"><div class="text-xs text-slate-500">Keterangan</div><div class="mt-1">{{ selectedJournal.description }}</div></div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[520px] text-sm"><thead class="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-800"><tr><th class="px-3 py-2">Akun</th><th class="px-3 py-2 text-right">Debit</th><th class="px-3 py-2 text-right">Kredit</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="line in selectedJournal.lines" :key="line.id"><td class="px-3 py-2"><div class="font-medium">{{ line.account_code }} · {{ line.account_name }}</div><div class="text-xs text-slate-500">{{ line.description }}</div></td><td class="px-3 py-2 text-right tabular-nums">{{ formatCurrency(line.debit) }}</td><td class="px-3 py-2 text-right tabular-nums">{{ formatCurrency(line.credit) }}</td></tr></tbody>
          </table>
        </div>
      </template>
      <template #footer><button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700" @click="journalModalOpen = false">Tutup</button></template>
    </BaseModal>

    <BaseModal :open="accountModalOpen" title="Tambah Akun" description="Tambahkan akun khusus untuk kebutuhan pembukuan organisasi." max-width="md" :centered="true" :busy="saving" @close="accountModalOpen = false">
      <form class="space-y-4" @submit.prevent="createAccount">
        <label class="block text-sm font-medium">Kode akun<input v-model="accountForm.code" maxlength="30" required class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" placeholder="Contoh: 1030" /></label>
        <label class="block text-sm font-medium">Nama akun<input v-model="accountForm.name" maxlength="150" required class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" placeholder="Nama akun" /></label>
        <div class="grid grid-cols-2 gap-3">
          <label class="block text-sm font-medium">Kelompok<select v-model="accountForm.account_type" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="asset">Aset</option><option value="liability">Liabilitas</option><option value="equity">Ekuitas</option><option value="revenue">Pendapatan</option><option value="contra_revenue">Kontra pendapatan</option><option value="expense">Beban</option></select></label>
          <label class="block text-sm font-medium">Saldo normal<select v-model="accountForm.normal_balance" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="debit">Debit</option><option value="credit">Kredit</option></select></label>
        </div>
        <label class="block text-sm font-medium">Keterangan<textarea v-model="accountForm.description" rows="2" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></label>
      </form>
      <template #footer>
        <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700" :disabled="saving" @click="accountModalOpen = false">Batal</button>
        <button type="button" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving || !accountForm.code.trim() || !accountForm.name.trim()" @click="createAccount">{{ saving ? 'Menyimpan...' : 'Simpan akun' }}</button>
      </template>
    </BaseModal>
  </div>
</template>
