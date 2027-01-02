<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, ShieldCheck, AlertTriangle, FileText } from '@lucide/vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import { useToast } from '@/shared/composables/useToast'
import accountingService from '../services/accountingService'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderAccountingDocument } from '@/modules/accounting/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()
const loading = ref(false)
const reportError = ref('')
function localDateString(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const today = localDateString()
const dateFrom = ref(`${today.slice(0, 7)}-01`)
const dateTo = ref(today)
const reconciliation = ref<any>(null)
const taxReport = ref<any>(null)
const financialStatements = ref<any>(null)

function unwrap<T>(response: any): T {
  const body = response?.data
  return (body?.data ?? body) as T
}

function currency(value: string | number | null | undefined): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(Number(value ?? 0))
}
const printAccountingReport = computed<PrintDocumentData>(() => ({
  title: 'Laporan Rekonsiliasi Jurnal & Pajak',
  number: 'ACCOUNTING-' + dateFrom.value + '-' + dateTo.value,
  date: new Date().toLocaleDateString('id-ID'),
  status: 'Laporan',
  metadata: [
    { label: 'Periode awal', value: dateFrom.value },
    { label: 'Periode akhir', value: dateTo.value },
    { label: 'Status rekonsiliasi', value: reconciliation.value?.summary?.is_reconciled ? 'Seimbang' : 'Perlu diperiksa' },
    { label: 'Jumlah jurnal', value: reconciliation.value?.summary?.journal_count ?? 0 },
  ],
  columns: [
    { key: 'journal', label: 'Nomor jurnal' }, { key: 'date', label: 'Tanggal' },
    { key: 'debit_header', label: 'Debit header', align: 'right' },
    { key: 'debit_lines', label: 'Debit rincian', align: 'right' },
    { key: 'credit_header', label: 'Kredit header', align: 'right' },
    { key: 'credit_lines', label: 'Kredit rincian', align: 'right' },
  ],
  rows: (reconciliation.value?.exceptions ?? []).map((row: any) => ({
    journal: row.journal_number, date: row.journal_date,
    debit_header: currency(row.header_debit), debit_lines: currency(row.line_debit),
    credit_header: currency(row.header_credit), credit_lines: currency(row.line_credit),
  })),
  totals: [
    { label: 'Debit header', value: currency(reconciliation.value?.summary?.header_debit) },
    { label: 'Kredit header', value: currency(reconciliation.value?.summary?.header_credit) },
    { label: 'Debit rincian', value: currency(reconciliation.value?.summary?.line_debit) },
    { label: 'Kredit rincian', value: currency(reconciliation.value?.summary?.line_credit) },
    { label: 'Pajak masukan', value: currency(taxReport.value?.input_tax?.debit) },
    { label: 'Pajak keluaran', value: currency(taxReport.value?.output_tax?.credit) },
    { label: 'Posisi pajak bersih', value: currency(taxReport.value?.net_tax_position) },
  ],
  notes: taxReport.value?.disclaimer ?? reportError.value,
}))


async function loadReports(): Promise<void> {
  if (!dateFrom.value || !dateTo.value || dateFrom.value > dateTo.value) {
    toast.error('Rentang tanggal laporan tidak valid.')
    return
  }
  loading.value = true
  reportError.value = ''
  reconciliation.value = null
  taxReport.value = null
  financialStatements.value = null
  try {
    const params = { date_from: dateFrom.value, date_to: dateTo.value }
    const [reconcileResult, taxResult, statementResult] = await Promise.allSettled([
      accountingService.getReconciliation(params),
      accountingService.getTaxReport(params),
      accountingService.getFinancialStatements(params),
    ])
    const failed: string[] = []
    if (reconcileResult.status === 'fulfilled') reconciliation.value = unwrap(reconcileResult.value)
    else failed.push('rekonsiliasi jurnal')
    if (taxResult.status === 'fulfilled') taxReport.value = unwrap(taxResult.value)
    else failed.push('laporan pajak')
    if (statementResult.status === 'fulfilled') financialStatements.value = unwrap(statementResult.value)
    else failed.push('laporan laba rugi dan neraca')
    if (failed.length) {
      reportError.value = 'Sebagian laporan gagal dimuat: ' + failed.join(' dan ') + '.'
      toast.error(reportError.value)
    }
  } catch (error: any) {
    reportError.value = error.response?.data?.message ?? 'Gagal memuat laporan akuntansi.'
    toast.error(reportError.value)
  } finally {
    loading.value = false
  }
}

onMounted(() => { void loadReports() })
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader title="Rekonsiliasi & Laporan Pajak" subtitle="Pemeriksaan keseimbangan jurnal dan ringkasan akun pajak dari transaksi yang sudah diposting." :breadcrumbs="[{ label: 'Home', to: '/' }, { label: 'Akuntansi', to: '/accounting/journals' }, { label: 'Rekonsiliasi & Pajak' }]" />

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal
          <input v-model="dateFrom" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </label>
        <label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal
          <input v-model="dateTo" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </label>
        <PrintDocumentButton :renderer="renderAccountingDocument" :document="printAccountingReport" purpose="report" label="Cetak laporan" />
        <button type="button" :disabled="loading" class="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50" @click="loadReports">
          <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Terapkan
        </button>
      </div>
    </section>

    <div v-if="reportError" role="status" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ reportError }}</div>

    <section class="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2"><ShieldCheck class="size-5 text-slate-500" /><h2 class="font-semibold text-slate-900 dark:text-white">Rekonsiliasi Jurnal</h2></div>
        <span v-if="reconciliation?.summary?.is_reconciled" class="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">Seimbang</span>
        <span v-else-if="reconciliation" class="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">Perlu diperiksa</span>
      </div>
      <div v-if="loading && !reconciliation" class="py-6 text-center text-sm text-slate-500">Memuat rekonsiliasi jurnal...</div>
      <div v-else-if="reconciliation" class="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-xs text-slate-500">Jumlah jurnal</p><p class="mt-1 text-xl font-semibold">{{ reconciliation.summary?.journal_count ?? 0 }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-xs text-slate-500">Debit header</p><p class="mt-1 font-semibold">{{ currency(reconciliation.summary?.header_debit) }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-xs text-slate-500">Kredit header</p><p class="mt-1 font-semibold">{{ currency(reconciliation.summary?.header_credit) }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-xs text-slate-500">Debit rincian</p><p class="mt-1 font-semibold">{{ currency(reconciliation.summary?.line_debit) }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-xs text-slate-500">Kredit rincian</p><p class="mt-1 font-semibold">{{ currency(reconciliation.summary?.line_credit) }}</p></div>
      </div>
      <div v-if="reconciliation?.exceptions?.length" class="overflow-x-auto">
        <div class="mb-2 flex items-center gap-2 text-sm font-medium text-rose-700 dark:text-rose-300"><AlertTriangle class="size-4" /> Jurnal yang memerlukan pemeriksaan</div>
        <table class="min-w-full text-sm">
          <thead><tr class="border-b text-left text-xs uppercase text-slate-500"><th class="py-2 pr-3">Nomor jurnal</th><th class="py-2 pr-3">Tanggal</th><th class="py-2 pr-3">Debit header</th><th class="py-2 pr-3">Debit rincian</th><th class="py-2 pr-3">Kredit header</th><th class="py-2">Kredit rincian</th></tr></thead>
          <tbody><tr v-for="row in reconciliation.exceptions" :key="row.id" class="border-b border-slate-100 dark:border-slate-800"><td class="py-2 pr-3 font-medium">{{ row.journal_number }}</td><td class="py-2 pr-3">{{ row.journal_date }}</td><td class="py-2 pr-3">{{ currency(row.header_debit) }}</td><td class="py-2 pr-3">{{ currency(row.line_debit) }}</td><td class="py-2 pr-3">{{ currency(row.header_credit) }}</td><td class="py-2">{{ currency(row.line_credit) }}</td></tr></tbody>
        </table>
      </div>
      <p v-else-if="reconciliation" class="text-sm text-slate-500">Tidak ditemukan selisih antara total jurnal dan rincian jurnal pada rentang ini.</p>
    </section>

    <section class="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex items-center gap-2"><FileText class="size-5 text-slate-500" /><h2 class="font-semibold text-slate-900 dark:text-white">Ringkasan Pajak Akuntansi</h2></div>
      <div v-if="loading && !taxReport" class="py-6 text-center text-sm text-slate-500">Memuat ringkasan pajak...</div>
      <div v-else-if="taxReport" class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div class="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"><p class="text-sm text-slate-500">Pajak Masukan · {{ taxReport.input_tax?.account?.code ?? '-' }}</p><p class="mt-1 text-lg font-semibold">{{ currency(taxReport.input_tax?.debit) }}</p><p class="text-xs text-slate-500">{{ taxReport.input_tax?.account?.name ?? '' }}</p></div>
        <div class="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"><p class="text-sm text-slate-500">Pajak Keluaran · {{ taxReport.output_tax?.account?.code ?? '-' }}</p><p class="mt-1 text-lg font-semibold">{{ currency(taxReport.output_tax?.credit) }}</p><p class="text-xs text-slate-500">{{ taxReport.output_tax?.account?.name ?? '' }}</p></div>
        <div class="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"><p class="text-sm text-slate-500">Posisi Pajak Bersih</p><p class="mt-1 text-lg font-semibold">{{ currency(taxReport.net_tax_position) }}</p><p class="text-xs text-slate-500">Pajak keluaran dikurangi pajak masukan</p></div>
      </div>
      <p v-if="taxReport?.disclaimer" class="text-xs leading-5 text-amber-700 dark:text-amber-300">{{ taxReport.disclaimer }}</p>
    </section>

    <section v-if="financialStatements" class="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex items-center gap-2"><FileText class="size-5 text-slate-500" /><h2 class="font-semibold text-slate-900 dark:text-white">Laporan Laba Rugi & Neraca</h2></div>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div class="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"><p class="text-xs text-slate-500">Pendapatan Bersih</p><p class="mt-1 text-lg font-semibold">{{ currency(financialStatements.profit_loss?.net_revenue) }}</p></div>
        <div class="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"><p class="text-xs text-slate-500">Total Beban</p><p class="mt-1 text-lg font-semibold">{{ currency(financialStatements.profit_loss?.expense_total) }}</p></div>
        <div class="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"><p class="text-xs text-slate-500">Laba / Rugi Bersih</p><p class="mt-1 text-lg font-semibold">{{ currency(financialStatements.profit_loss?.net_income) }}</p></div>
      </div>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">Laba Rugi</h3>
          <div class="space-y-2 text-sm">
            <div class="flex justify-between"><span>Pendapatan</span><strong>{{ currency(financialStatements.profit_loss?.revenue_total) }}</strong></div>
            <div class="flex justify-between"><span>Retur / kontra pendapatan</span><strong>{{ currency(financialStatements.profit_loss?.contra_revenue_total) }}</strong></div>
            <div class="flex justify-between"><span>Beban</span><strong>{{ currency(financialStatements.profit_loss?.expense_total) }}</strong></div>
            <div class="flex justify-between border-t pt-2 font-semibold"><span>Laba / Rugi Bersih</span><strong>{{ currency(financialStatements.profit_loss?.net_income) }}</strong></div>
          </div>
        </div>
        <div>
          <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">Neraca</h3>
          <div class="space-y-2 text-sm">
            <div class="flex justify-between"><span>Total Aset</span><strong>{{ currency(financialStatements.balance_sheet?.asset_total) }}</strong></div>
            <div class="flex justify-between"><span>Total Liabilitas</span><strong>{{ currency(financialStatements.balance_sheet?.liability_total) }}</strong></div>
            <div class="flex justify-between"><span>Ekuitas termasuk laba periode</span><strong>{{ currency(Number(financialStatements.balance_sheet?.equity_total ?? 0) + Number(financialStatements.balance_sheet?.current_period_earnings ?? 0)) }}</strong></div>
            <div class="flex justify-between border-t pt-2 font-semibold"><span>Selisih neraca</span><strong>{{ currency(financialStatements.balance_sheet?.balance_difference) }}</strong></div>
          </div>
        </div>
      </div>
      <p class="text-xs text-slate-500">Laporan dihitung dari jurnal berstatus posted dalam organisasi dan unit aktif. Periode laba rugi mengikuti rentang tanggal; neraca menggunakan saldo sampai tanggal akhir.</p>
    </section>
  </div>
</template>
