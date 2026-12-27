<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { salesInvoiceService, type SalesInvoice } from '../services/salesWorkflowService'
import financeService from '@/modules/finance/services/financeService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import SalesPageHeader from '../components/shared/SalesPageHeader.vue'
import SalesStatusBadge from '../components/shared/SalesStatusBadge.vue'
import SalesMetricCard from '../components/shared/SalesMetricCard.vue'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderSalesDocument } from '@/modules/sales/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

defineOptions({ name: 'SalesInvoicesView' })
const rows = ref<SalesInvoice[]>([])
const loading = ref(false)
const saving = ref(false)
const paymentKey = ref('')
const paymentSignature = ref('')
const error = ref('')
const search = ref('')
const status = ref('')
const summary = ref({ invoiced_total: 0, paid_total: 0, outstanding_total: 0, open_count: 0 })
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const lastPage = ref(1)
const selected = ref<SalesInvoice | null>(null)
const modalOpen = ref(false)
const detailOpen = ref(false)
const detailLoading = ref(false)
const detailInvoice = ref<SalesInvoice | null>(null)
const amount = ref('')
const paymentDate = ref(new Date().toISOString().slice(0, 10))
const paymentMethod = ref('transfer')
const referenceNumber = ref('')
const methods = [{ label: 'Transfer bank', value: 'transfer' }, { label: 'Tunai', value: 'cash' }, { label: 'Debit', value: 'debit' }, { label: 'Kartu kredit', value: 'credit' }]
const money = (v: number | string) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(v) || 0)
const outstanding = (invoice: SalesInvoice) => Math.max(0, Number(invoice.total_amount) - Number(invoice.paid_amount))
const printSalesInvoice = computed<PrintDocumentData>(() => ({
  title: 'Sales Invoice',
  number: detailInvoice.value?.invoice_number ?? '—',
  date: detailInvoice.value?.invoice_date ?? '—',
  status: detailInvoice.value?.status ?? '—',
  partyLabel: 'Pelanggan',
  partyName: detailInvoice.value?.customer_name ?? ('Pelanggan #' + (detailInvoice.value?.customer_id ?? '—')),
  metadata: [
    { label: 'Sales Order', value: detailInvoice.value?.order_number ?? detailInvoice.value?.sales_order_id ?? '—' },
    { label: 'Jatuh tempo', value: detailInvoice.value?.due_date ?? '—' },
    { label: 'Sudah dibayar', value: money(detailInvoice.value?.paid_amount ?? 0) },
    { label: 'Sisa piutang', value: money(detailInvoice.value ? outstanding(detailInvoice.value) : 0) },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' }, { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Produk' }, { key: 'quantity', label: 'Qty', align: 'right' },
    { key: 'price', label: 'Harga', align: 'right' }, { key: 'discount', label: 'Diskon', align: 'right' },
    { key: 'subtotal', label: 'Subtotal', align: 'right' },
  ],
  rows: (detailInvoice.value?.items ?? []).map((line, index) => ({
    no: index + 1, sku: line.sku ?? '—', product: line.product_name ?? ('Produk #' + line.product_id),
    quantity: line.quantity, price: money(line.unit_price), discount: money(line.discount_amount), subtotal: money(line.subtotal),
  })),
  totals: [
    { label: 'Subtotal', value: money(detailInvoice.value?.subtotal ?? 0) },
    { label: 'Diskon', value: money(detailInvoice.value?.discount_amount ?? 0) },
    { label: 'Pajak', value: money(detailInvoice.value?.tax_amount ?? 0) },
    { label: 'Total invoice', value: money(detailInvoice.value?.total_amount ?? 0) },
    { label: 'Sudah dibayar', value: money(detailInvoice.value?.paid_amount ?? 0) },
    { label: 'Sisa piutang', value: money(detailInvoice.value ? outstanding(detailInvoice.value) : 0) },
  ],
  footer: 'Invoice penjualan dari ACN ERP. Status pembayaran mengikuti alokasi pembayaran yang tercatat pada sistem.',
}))

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const result = await salesInvoiceService.list({ page: page.value, per_page: perPage.value, search: search.value.trim() || undefined, status: status.value || undefined })
    rows.value = result.items ?? []
    summary.value = result.summary ?? summary.value
    total.value = result.pagination?.total ?? rows.value.length
    lastPage.value = Math.max(1, result.pagination?.last_page ?? 1)
  } catch (e) { error.value = e instanceof Error ? e.message : 'Gagal memuat Sales Invoice.' }
  finally { loading.value = false }
}
async function openDetail(invoice: SalesInvoice): Promise<void> {
  detailLoading.value = true
  error.value = ''
  try {
    detailInvoice.value = await salesInvoiceService.detail(invoice.id)
    detailOpen.value = true
  } catch (e) { error.value = e instanceof Error ? e.message : 'Detail invoice gagal dimuat.' }
  finally { detailLoading.value = false }
}
function payDetailInvoice(): void {
  if (!detailInvoice.value) return
  detailOpen.value = false
  openPayment(detailInvoice.value)
}
function openPayment(invoice: SalesInvoice): void {
  error.value = ''
  selected.value = invoice
  paymentKey.value = ''
  paymentSignature.value = ''
  amount.value = outstanding(invoice).toFixed(2)
  paymentDate.value = new Date().toISOString().slice(0, 10)
  paymentMethod.value = 'transfer'
  referenceNumber.value = ''
  modalOpen.value = true
}
async function submitPayment(): Promise<void> {
  const invoice = selected.value
  const value = Number(amount.value)
  if (!invoice || !Number.isFinite(value) || value <= 0 || value > outstanding(invoice)) {
    error.value = 'Nominal pembayaran harus positif dan tidak melebihi sisa piutang.'
    return
  }
  const signature = JSON.stringify({ invoiceId: invoice.id, amount: value, paymentDate: paymentDate.value, paymentMethod: paymentMethod.value, referenceNumber: referenceNumber.value })
  if (signature !== paymentSignature.value) {
    paymentSignature.value = signature
    paymentKey.value = crypto.randomUUID()
  }
  saving.value = true
  error.value = ''
  try {
    await financeService.createCustomerPayment({
      customer_id: invoice.customer_id,
      sales_invoice_id: invoice.id,
      idempotency_key: paymentKey.value,
      payment_date: paymentDate.value,
      amount: value,
      payment_method: paymentMethod.value,
      reference_number: referenceNumber.value || null,
    })
    modalOpen.value = false
    paymentKey.value = ''
    paymentSignature.value = ''
    await load()
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? (e instanceof Error ? e.message : 'Pembayaran gagal disimpan.')
  } finally { saving.value = false }
}
function changePage(value: number): void { page.value = value; void load() }
function applyFilters(): void { page.value = 1; void load() }
function resetFilters(): void { search.value = ''; status.value = ''; applyFilters() }
onMounted(load)
</script>

<template>
  <section class="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">
    <SalesPageHeader title="Sales Invoices" subtitle="Kelola tagihan yang terbentuk dari fulfillment, pantau piutang, dan catat pembayaran pelanggan secara langsung ke invoice." :breadcrumbs="[{ label: 'Sales' }, { label: 'Sales Invoices' }]">
      <template #actions><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton></template>
    </SalesPageHeader>
    <div v-if="error" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SalesMetricCard label="Total invoice" :value="money(summary.invoiced_total)" hint="Nilai invoice tercatat" />
      <SalesMetricCard label="Sudah diterima" :value="money(summary.paid_total)" hint="Pembayaran teralokasi" tone="success" />
      <SalesMetricCard label="Piutang terbuka" :value="money(summary.outstanding_total)" hint="Sisa tagihan pelanggan" tone="warning" />
      <SalesMetricCard label="Invoice belum lunas" :value="summary.open_count.toLocaleString('id-ID')" hint="Perlu ditindaklanjuti" tone="primary" />
    </div>

    <div class="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[minmax(0,1fr)_220px_auto_auto]">
      <BaseInput v-model="search" type="search" placeholder="Cari nomor invoice, Sales Order, atau pelanggan…" @keyup.enter="applyFilters" />
      <BaseSelect v-model="status" :options="[{ label: 'Semua status', value: '' }, { label: 'Belum dibayar', value: 'unpaid' }, { label: 'Dibayar sebagian', value: 'partial' }, { label: 'Lunas', value: 'paid' }]" label="Status invoice" :clearable="false" @update:model-value="applyFilters" />
      <BaseButton class="self-end" :disabled="loading" @click="applyFilters">Terapkan</BaseButton>
      <BaseButton class="self-end" variant="ghost" :disabled="loading && !search && !status" @click="resetFilters">Reset</BaseButton>
    </div>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800"><div><h2 class="font-semibold text-slate-900 dark:text-white">Daftar invoice</h2><p class="mt-1 text-xs text-slate-500">{{ total }} invoice ditemukan</p></div><span v-if="loading" class="text-xs text-slate-400">Memuat…</span></div>
      <div class="hidden overflow-x-auto lg:block"><table class="w-full min-w-[1050px] text-left text-sm">
        <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400"><tr><th class="px-5 py-3">Invoice</th><th class="px-5 py-3">Sales Order</th><th class="px-5 py-3">Pelanggan</th><th class="px-5 py-3 text-right">Total</th><th class="px-5 py-3 text-right">Terbayar</th><th class="px-5 py-3 text-right">Sisa</th><th class="px-5 py-3">Status</th><th class="px-5 py-3 text-right">Tindakan</th></tr></thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-for="invoice in rows" :key="invoice.id" class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
            <td class="px-5 py-4"><p class="font-semibold text-slate-900 dark:text-white">{{ invoice.invoice_number }}</p><p class="mt-1 text-xs text-slate-500">{{ invoice.invoice_date }}<span v-if="invoice.due_date"> · Jatuh tempo {{ invoice.due_date }}</span></p></td>
            <td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ invoice.order_number ?? ('SO #' + invoice.sales_order_id) }}</td><td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ invoice.customer_name || ('Pelanggan #' + invoice.customer_id) }}</td>
            <td class="px-5 py-4 text-right font-medium tabular-nums">{{ money(invoice.total_amount) }}</td><td class="px-5 py-4 text-right tabular-nums text-emerald-700 dark:text-emerald-300">{{ money(invoice.paid_amount) }}</td><td class="px-5 py-4 text-right font-semibold tabular-nums">{{ money(outstanding(invoice)) }}</td>
            <td class="px-5 py-4"><SalesStatusBadge :status="invoice.status" /></td>
            <td class="px-5 py-4"><div class="flex justify-end gap-2"><BaseButton size="sm" variant="secondary" :disabled="detailLoading" @click="openDetail(invoice)">Detail</BaseButton><BaseButton v-if="outstanding(invoice)>0" size="sm" @click="openPayment(invoice)">Terima pembayaran</BaseButton></div></td>
          </tr>
          <tr v-if="!loading && rows.length===0"><td colspan="8" class="px-5 py-14 text-center"><p class="font-medium text-slate-700 dark:text-slate-200">Invoice tidak ditemukan</p><p class="mt-1 text-sm text-slate-500">Invoice terbentuk setelah fulfillment diposting. Coba ubah filter.</p></td></tr>
          <tr v-if="loading && rows.length===0"><td colspan="8" class="px-5 py-14 text-center text-sm text-slate-500">Memuat invoice…</td></tr>
        </tbody>
      </table></div>
      <div class="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
        <article v-for="invoice in rows" :key="invoice.id" class="space-y-3 p-4">
          <div class="flex items-start justify-between gap-3"><div class="min-w-0"><p class="truncate font-semibold text-slate-900 dark:text-white">{{ invoice.invoice_number }}</p><p class="mt-1 text-xs text-slate-500">{{ invoice.invoice_date }} · SO #{{ invoice.sales_order_id }}</p></div><SalesStatusBadge :status="invoice.status" size="sm" /></div>
          <div class="grid grid-cols-2 gap-3 text-sm"><div><p class="text-xs text-slate-500">Total</p><p class="mt-1 font-semibold">{{ money(invoice.total_amount) }}</p></div><div><p class="text-xs text-slate-500">Sisa piutang</p><p class="mt-1 font-semibold">{{ money(outstanding(invoice)) }}</p></div></div>
          <p class="text-xs text-slate-500">{{ invoice.customer_name || ('Pelanggan #' + invoice.customer_id) }}</p>
          <div class="flex flex-wrap gap-2"><BaseButton size="sm" variant="secondary" :disabled="detailLoading" @click="openDetail(invoice)">Detail</BaseButton><BaseButton v-if="outstanding(invoice)>0" size="sm" @click="openPayment(invoice)">Terima pembayaran</BaseButton></div>
        </article>
        <div v-if="!loading && rows.length===0" class="px-4 py-10 text-center text-sm text-slate-500">Invoice tidak ditemukan.</div>
      </div>
      <div class="border-t border-slate-200 p-4 dark:border-slate-800 sm:px-5"><TablePaginationBar :current-page="page" :total-pages="lastPage" :total-items="total" :per-page="perPage" :loading="loading" item-label="invoice" @update:page="changePage" @update:per-page="(value) => { perPage=value; page=1; void load() }" /></div>
    </section>

    <BaseModal :open="detailOpen" title="Detail Sales Invoice" :description="detailInvoice?.invoice_number ?? ''" max-width="xl" @close="detailOpen=false">
      <div v-if="detailInvoice" class="space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-3"><div><p class="text-xs text-slate-500">Invoice pelanggan</p><h3 class="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{{ detailInvoice.invoice_number }}</h3><p class="mt-1 text-xs text-slate-500">{{ detailInvoice.customer_name || ('Pelanggan #' + detailInvoice.customer_id) }}</p><p class="mt-1 text-xs text-slate-500">Tanggal {{ detailInvoice.invoice_date }} · Jatuh tempo {{ detailInvoice.due_date || '—' }}</p></div><SalesStatusBadge :status="detailInvoice.status" /></div>
        <div class="grid gap-3 sm:grid-cols-3"><div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60"><p class="text-xs text-slate-500">Total invoice</p><p class="mt-1 font-semibold">{{ money(detailInvoice.total_amount) }}</p></div><div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60"><p class="text-xs text-slate-500">Sudah dibayar</p><p class="mt-1 font-semibold text-emerald-700 dark:text-emerald-300">{{ money(detailInvoice.paid_amount) }}</p></div><div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60"><p class="text-xs text-slate-500">Sisa piutang</p><p class="mt-1 font-semibold">{{ money(outstanding(detailInvoice)) }}</p></div></div>
        <div><h3 class="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Rincian barang</h3><div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"><table class="w-full min-w-[600px] text-sm"><thead class="bg-slate-50 text-xs text-slate-500 dark:bg-slate-950/60"><tr><th class="px-3 py-2.5 text-left">Produk</th><th class="px-3 py-2.5 text-right">Qty</th><th class="px-3 py-2.5 text-right">Harga</th><th class="px-3 py-2.5 text-right">Diskon</th><th class="px-3 py-2.5 text-right">Subtotal</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="line in detailInvoice.items ?? []" :key="line.id"><td class="px-3 py-3">{{ line.product_name || ('Produk #' + line.product_id) }}</td><td class="px-3 py-3 text-right">{{ line.quantity }}</td><td class="px-3 py-3 text-right">{{ money(line.unit_price) }}</td><td class="px-3 py-3 text-right">{{ money(line.discount_amount) }}</td><td class="px-3 py-3 text-right font-medium">{{ money(line.subtotal) }}</td></tr></tbody></table></div></div>
        <div><h3 class="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Riwayat pembayaran</h3><div v-if="detailInvoice.payments?.length" class="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800"><div v-for="payment in detailInvoice.payments" :key="payment.id" class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"><div><p class="font-medium">{{ payment.payment_number }}</p><p class="text-xs text-slate-500">{{ payment.payment_date }} · {{ payment.payment_method }}</p></div><strong class="tabular-nums">{{ money(payment.allocated_amount) }}</strong></div></div><p v-else class="rounded-lg bg-slate-50 px-4 py-5 text-center text-sm text-slate-500 dark:bg-slate-950/60">Belum ada pembayaran yang dialokasikan.</p></div>
      </div>
      <template #footer><PrintDocumentButton :renderer="renderSalesDocument" v-if="detailInvoice" :document="printSalesInvoice" purpose="invoice" label="Cetak invoice" /><BaseButton variant="secondary" @click="detailOpen=false">Tutup</BaseButton><BaseButton v-if="detailInvoice && outstanding(detailInvoice)>0" @click="payDetailInvoice">Terima pembayaran</BaseButton></template>
    </BaseModal>

    <BaseModal :open="modalOpen" title="Terima pembayaran" :description="selected?.invoice_number ?? ''" max-width="md" :busy="saving" @close="modalOpen=false">
      <div v-if="selected" class="space-y-4">
        <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
        <div class="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-950/60"><div class="flex justify-between"><span class="text-slate-500">Total invoice</span><strong>{{ money(selected.total_amount) }}</strong></div><div class="mt-2 flex justify-between"><span class="text-slate-500">Sudah dibayar</span><strong>{{ money(selected.paid_amount) }}</strong></div><div class="mt-2 flex justify-between border-t border-slate-200 pt-2 dark:border-slate-800"><span class="font-medium text-slate-700 dark:text-slate-200">Sisa piutang</span><strong>{{ money(outstanding(selected)) }}</strong></div></div>
        <BaseInput v-model="amount" label="Nominal diterima (Rp)" :disabled="saving" type="number" min="0.01" :max="outstanding(selected)" step="0.01" required />
        <BaseInput v-model="paymentDate" label="Tanggal pembayaran" :disabled="saving" type="date" required />
        <BaseSelect v-model="paymentMethod" :options="methods" label="Metode pembayaran" :disabled="saving" :clearable="false" />
        <BaseInput v-model="referenceNumber" label="Nomor referensi" :disabled="saving" placeholder="Nomor transfer / bukti pembayaran" />
        <p class="rounded-lg bg-blue-50 px-3 py-2.5 text-xs leading-5 text-blue-800 dark:bg-blue-950/30 dark:text-blue-200">Pembayaran akan langsung dialokasikan ke invoice ini dan dicatat pada kas serta jurnal keuangan.</p>
      </div>
      <template #footer><BaseButton variant="secondary" :disabled="saving" @click="modalOpen=false">Batal</BaseButton><BaseButton :loading="saving" :disabled="!paymentDate || !amount || Number(amount) <= 0 || Number(amount) > (selected ? outstanding(selected) : 0)" @click="submitPayment">Simpan pembayaran</BaseButton></template>
    </BaseModal>
  </section>
</template>