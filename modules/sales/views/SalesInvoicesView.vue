<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { salesInvoiceService, type SalesInvoice } from '../services/salesWorkflowService'
import financeService from '@/modules/finance/services/financeService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'

defineOptions({ name: 'SalesInvoicesView' })
const rows = ref<SalesInvoice[]>([])
const loading = ref(false)
const saving = ref(false)
const paymentKey = ref('')
const paymentSignature = ref('')
const error = ref('')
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
async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const result = await salesInvoiceService.list({ page: page.value, per_page: perPage.value })
    rows.value = result.items ?? []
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
onMounted(load)
</script>

<template>
  <section class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div><p class="text-sm font-medium text-primary-600">Sales</p><h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Sales Invoices</h1><p class="mt-1 text-sm text-gray-500">Invoice terbentuk dari barang yang sudah dipenuhi. Pembayaran dialokasikan langsung ke piutang invoice.</p></div>
      <BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton>
    </header>
    <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
    <div class="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div class="overflow-x-auto"><table class="w-full min-w-[850px] text-left text-sm"><thead class="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-800"><tr><th class="px-4 py-3">Invoice / Tanggal</th><th class="px-4 py-3">Sales Order</th><th class="px-4 py-3">Pelanggan</th><th class="px-4 py-3 text-right">Total</th><th class="px-4 py-3 text-right">Terbayar</th><th class="px-4 py-3 text-right">Sisa</th><th class="px-4 py-3">Status</th><th class="px-4 py-3"></th></tr></thead><tbody class="divide-y divide-gray-100 dark:divide-gray-800">
        <tr v-for="invoice in rows" :key="invoice.id"><td class="px-4 py-3"><div class="font-semibold text-gray-900 dark:text-white">{{ invoice.invoice_number }}</div><div class="text-xs text-gray-500">{{ invoice.invoice_date }}<span v-if="invoice.due_date"> · Jatuh tempo {{ invoice.due_date }}</span></div></td><td class="px-4 py-3">{{ invoice.order_number ?? ('#' + invoice.sales_order_id) }}</td><td class="px-4 py-3">#{{ invoice.customer_id }}</td><td class="px-4 py-3 text-right font-medium">{{ money(invoice.total_amount) }}</td><td class="px-4 py-3 text-right">{{ money(invoice.paid_amount) }}</td><td class="px-4 py-3 text-right font-semibold">{{ money(outstanding(invoice)) }}</td><td class="px-4 py-3">{{ invoice.status === 'paid' ? 'Lunas' : invoice.status === 'partial' ? 'Dibayar sebagian' : 'Belum dibayar' }}</td><td class="px-4 py-3 text-right"><div class="flex justify-end gap-2"><BaseButton size="sm" variant="secondary" :disabled="detailLoading" @click="openDetail(invoice)">Detail</BaseButton><BaseButton v-if="outstanding(invoice)>0" size="sm" @click="openPayment(invoice)">Terima pembayaran</BaseButton></div></td></tr>
        <tr v-if="!loading && rows.length===0"><td colspan="8" class="px-4 py-10 text-center text-slate-500">Belum ada Sales Invoice. Invoice dibuat otomatis setelah fulfillment diposting.</td></tr>
        <tr v-if="loading"><td colspan="8" class="px-4 py-10 text-center text-slate-500">Memuat invoice...</td></tr>
      </tbody></table></div>
      <div class="p-4"><TablePaginationBar :current-page="page" :total-pages="lastPage" :total-items="total" :per-page="perPage" :loading="loading" item-label="invoice" @update:page="changePage" @update:per-page="(value) => { perPage=value; page=1; void load() }" /></div>
    </div>
    <BaseModal :open="detailOpen" title="Detail Sales Invoice" :description="detailInvoice?.invoice_number ?? ''" max-width="xl" @close="detailOpen=false">
      <div v-if="detailInvoice" class="space-y-4">
        <div class="grid gap-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800 sm:grid-cols-3"><div><span class="text-slate-500">Pelanggan</span><p class="font-medium">#{{ detailInvoice.customer_id }}</p></div><div><span class="text-slate-500">Tanggal invoice</span><p class="font-medium">{{ detailInvoice.invoice_date }}</p></div><div><span class="text-slate-500">Jatuh tempo</span><p class="font-medium">{{ detailInvoice.due_date || '—' }}</p></div><div><span class="text-slate-500">Total</span><p class="font-semibold">{{ money(detailInvoice.total_amount) }}</p></div><div><span class="text-slate-500">Terbayar</span><p class="font-medium">{{ money(detailInvoice.paid_amount) }}</p></div><div><span class="text-slate-500">Sisa</span><p class="font-semibold">{{ money(outstanding(detailInvoice)) }}</p></div></div>
        <div><h3 class="mb-2 font-semibold">Rincian barang</h3><div class="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700"><table class="w-full min-w-[600px] text-sm"><thead class="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800"><tr><th class="px-3 py-2 text-left">Produk</th><th class="px-3 py-2 text-right">Qty</th><th class="px-3 py-2 text-right">Harga</th><th class="px-3 py-2 text-right">Diskon</th><th class="px-3 py-2 text-right">Subtotal</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="line in detailInvoice.items ?? []" :key="line.id"><td class="px-3 py-2">#{{ line.product_id }}</td><td class="px-3 py-2 text-right">{{ line.quantity }}</td><td class="px-3 py-2 text-right">{{ money(line.unit_price) }}</td><td class="px-3 py-2 text-right">{{ money(line.discount_amount) }}</td><td class="px-3 py-2 text-right">{{ money(line.subtotal) }}</td></tr></tbody></table></div></div>
        <div><h3 class="mb-2 font-semibold">Riwayat pembayaran</h3><div v-if="detailInvoice.payments?.length" class="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700"><div v-for="payment in detailInvoice.payments" :key="payment.id" class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"><div><p class="font-medium">{{ payment.payment_number }}</p><p class="text-xs text-slate-500">{{ payment.payment_date }} · {{ payment.payment_method }}</p></div><strong>{{ money(payment.allocated_amount) }}</strong></div></div><p v-else class="text-sm text-slate-500">Belum ada pembayaran yang dialokasikan.</p></div>
      </div>
      <template #footer><BaseButton variant="secondary" @click="detailOpen=false">Tutup</BaseButton><BaseButton v-if="detailInvoice && outstanding(detailInvoice)>0" @click="payDetailInvoice">Terima pembayaran</BaseButton></template>
    </BaseModal>
    <BaseModal :open="modalOpen" title="Terima Pembayaran Invoice" :description="selected?.invoice_number ?? ''" max-width="md" :busy="saving" @close="modalOpen=false">
      <div v-if="selected" class="space-y-4">
        <div class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800"><div class="flex justify-between"><span class="text-slate-500">Total invoice</span><strong>{{ money(selected.total_amount) }}</strong></div><div class="mt-1 flex justify-between"><span class="text-slate-500">Sudah dibayar</span><strong>{{ money(selected.paid_amount) }}</strong></div><div class="mt-1 flex justify-between"><span class="text-slate-500">Sisa piutang</span><strong>{{ money(outstanding(selected)) }}</strong></div></div>
        <BaseInput v-model="amount" label="Nominal diterima" type="number" min="0.01" :max="outstanding(selected)" step="0.01" required />
        <BaseInput v-model="paymentDate" label="Tanggal pembayaran" type="date" required />
        <BaseSelect v-model="paymentMethod" :options="methods" label="Metode pembayaran" :clearable="false" />
        <BaseInput v-model="referenceNumber" label="Nomor referensi" placeholder="Nomor transfer / bukti pembayaran" />
      </div>
      <template #footer><BaseButton variant="secondary" :disabled="saving" @click="modalOpen=false">Batal</BaseButton><BaseButton :loading="saving" @click="submitPayment">Simpan pembayaran</BaseButton></template>
    </BaseModal>
  </section>
</template>
