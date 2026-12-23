<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw, BookOpenCheck, Scale, AlertTriangle } from '@lucide/vue'
import accountingService from '@/modules/accounting/services/accountingService'

const loading = ref(false)
const error = ref('')
const trialBalance = ref<any[]>([])
const reconciliation = ref<any>(null)
const journalResult = ref<any>(null)
function localDateString(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const today = localDateString()
const dateFrom = ref(`${today.slice(0, 7)}-01`)
const dateTo = ref(today)
const unwrap = (response: any) => response?.data?.data ?? response?.data ?? response
const money = (value: unknown) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value ?? 0))
const totals = computed(() => trialBalance.value.reduce((acc, row) => ({ debit: acc.debit + Number(row.period_debit ?? 0), credit: acc.credit + Number(row.period_credit ?? 0) }), { debit: 0, credit: 0 }))
const hasTrialBalance = computed(() => trialBalance.value.length > 0)
const isBalanced = computed(() => hasTrialBalance.value && Math.abs(totals.value.debit - totals.value.credit) < 0.01)
const accounts = computed(() => trialBalance.value.slice(0, 10))
const journalRows = computed(() => {
  const payload = journalResult.value
  if (Array.isArray(payload)) return payload
  return payload?.items ?? payload?.data ?? []
})
async function loadDashboard(): Promise<void> {
  if (!dateFrom.value || !dateTo.value || dateFrom.value > dateTo.value) { error.value = 'Rentang tanggal tidak valid.'; return }
  loading.value = true
  error.value = ''
  try {
    const params = { date_from: dateFrom.value, date_to: dateTo.value, page: 1, per_page: 8 }
    const results = await Promise.allSettled([
      accountingService.getTrialBalance(params),
      accountingService.getReconciliation(params),
      accountingService.getJournalEntries(params),
    ])
    if (results[0].status === 'fulfilled') trialBalance.value = unwrap(results[0].value) ?? []
    else trialBalance.value = []
    if (results[1].status === 'fulfilled') reconciliation.value = unwrap(results[1].value)
    else reconciliation.value = null
    if (results[2].status === 'fulfilled') journalResult.value = unwrap(results[2].value)
    else journalResult.value = null
    const failed = results.filter((result) => result.status === 'rejected').length
    if (failed) error.value = `${failed} sumber data akuntansi gagal dimuat.`
  } finally { loading.value = false }
}
onMounted(() => { void loadDashboard() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-xs font-bold uppercase tracking-[.18em] text-primary-600">Accounting</p><h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Dashboard Akuntansi</h1><p class="mt-1 text-sm text-slate-500">Ringkasan jurnal, neraca saldo, dan pemeriksaan keseimbangan.</p></div><button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadDashboard"><RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Muat ulang</button></header>
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"><label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="dateFrom" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label><label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="dateTo" type="date" :min="dateFrom" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label><button type="button" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="loadDashboard">Terapkan</button></div>
    <div v-if="error" role="status" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ error }}</div>
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Akun COA <BookOpenCheck class="size-5" /></div><p class="mt-2 text-2xl font-bold">{{ trialBalance.length.toLocaleString('id-ID') }}</p><p class="mt-1 text-xs text-slate-500">Akun yang tampil pada neraca saldo</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="text-sm text-slate-500">Total debit periode</div><p class="mt-2 text-xl font-bold">{{ money(totals.debit) }}</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="text-sm text-slate-500">Total kredit periode</div><p class="mt-2 text-xl font-bold">{{ money(totals.credit) }}</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Status neraca saldo <Scale class="size-5" /></div><p class="mt-2 text-xl font-bold" :class="!hasTrialBalance ? 'text-slate-500' : isBalanced ? 'text-emerald-600' : 'text-rose-600'">{{ !hasTrialBalance ? 'Belum tersedia' : isBalanced ? 'Seimbang' : 'Perlu diperiksa' }}</p><p class="mt-1 text-xs text-slate-500">Selisih debit/kredit {{ money(totals.debit - totals.credit) }}</p></article>
    </div>
    <div class="grid gap-4 xl:grid-cols-2">
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold">Neraca Saldo</h2></div><div class="overflow-x-auto"><table class="min-w-full text-sm"><thead class="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-800"><tr><th class="px-5 py-3">Kode akun</th><th class="px-5 py-3">Nama akun</th><th class="px-5 py-3 text-right">Debit</th><th class="px-5 py-3 text-right">Kredit</th></tr></thead><tbody><tr v-for="row in accounts" :key="row.account_id" class="border-t border-slate-100 dark:border-slate-800"><td class="px-5 py-3">{{ row.code }}</td><td class="px-5 py-3 font-medium">{{ row.name }}</td><td class="px-5 py-3 text-right">{{ money(row.period_debit) }}</td><td class="px-5 py-3 text-right">{{ money(row.period_credit) }}</td></tr><tr v-if="!loading && !accounts.length"><td colspan="4" class="px-5 py-8 text-center text-slate-500">Belum ada data neraca saldo.</td></tr></tbody></table></div></section>
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold">Pemeriksaan Jurnal</h2><span v-if="reconciliation" class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="reconciliation.summary?.is_reconciled ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'">{{ reconciliation.summary?.is_reconciled ? 'Seimbang' : 'Perlu diperiksa' }}</span></div><div class="grid grid-cols-2 gap-3 p-5"><div><p class="text-xs text-slate-500">Jumlah jurnal</p><p class="mt-1 text-xl font-bold">{{ reconciliation?.summary?.journal_count ?? journalRows.length }}</p></div><div><p class="text-xs text-slate-500">Pengecualian</p><p class="mt-1 text-xl font-bold">{{ reconciliation?.exceptions?.length ?? 0 }}</p></div></div><div v-if="reconciliation?.exceptions?.length" class="flex items-start gap-2 border-t border-amber-200 px-5 py-4 text-sm text-amber-800 dark:border-amber-900 dark:text-amber-200"><AlertTriangle class="mt-0.5 size-4 shrink-0" />Ada jurnal yang memerlukan pemeriksaan lebih lanjut.</div><div class="border-t border-slate-100 px-5 py-4 dark:border-slate-800"><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Jurnal terbaru</p><div v-for="(row, index) in journalRows.slice(0, 5)" :key="row.id ?? index" class="flex justify-between gap-3 py-2 text-sm"><span class="truncate">{{ row.journal_number ?? row.description ?? ('Jurnal #' + (row.id ?? index)) }}</span><span class="shrink-0 text-slate-500">{{ row.journal_date ?? row.date ?? '-' }}</span></div><p v-if="!journalRows.length" class="py-3 text-sm text-slate-500">Belum ada jurnal pada periode ini.</p></div></section>
    </div>
  </section>
</template>
