<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { AlertCircle, FileText, Save } from 'lucide-vue-next'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import purchaseInvoiceService from '@/modules/pharmacy/procurement/services/puchaseInvoiceService'
import type { PurchaseInvoice } from '@/modules/pharmacy/procurement/types/purchaseInvoice'
import type { SupplierPaymentPayload } from '../types/finance'

interface SupplierOption {
  id: number
  name: string
}

const props = defineProps<{ suppliers: SupplierOption[] }>()
const emit = defineEmits<{
  select: [payload: SupplierPaymentPayload]
  close: []
}>()

const today = () => {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

const form = reactive({
  payment_type: 'invoice' as 'invoice' | 'advance',
  supplier_id: '' as string | number,
  purchase_invoice_id: '' as string | number,
  payment_date: today(),
  amount: '',
  payment_method: 'transfer',
  custom_payment_method: '',
  reference_number: '',
  notes: '',
})

const invoices = ref<PurchaseInvoice[]>([])
const loadingInvoices = ref(false)
const invoiceError = ref('')
let invoiceRequest = 0

const supplierOptions = computed(() => props.suppliers.map((supplier) => ({
  label: supplier.name,
  value: supplier.id,
})))

const availableInvoices = computed(() => invoices.value.filter((invoice) =>
  invoice.status === 'posted' && Number(invoice.outstanding_amount ?? 0) > 0
))

const invoiceOptions = computed(() => availableInvoices.value.map((invoice) => ({
  label: `${invoice.invoice_number} · Sisa ${formatCurrency(invoice.outstanding_amount)} · ${invoice.invoice_date}`,
  value: invoice.id,
})))

const selectedInvoice = computed(() => availableInvoices.value.find(
  (invoice) => invoice.id === Number(form.purchase_invoice_id),
))

const outstandingAmount = computed(() => Number(selectedInvoice.value?.outstanding_amount ?? 0))
const amountValue = computed(() => Number(form.amount || 0))
const amountExceedsOutstanding = computed(() =>
  form.payment_type === 'invoice' && selectedInvoice.value !== undefined &&
  amountValue.value > outstandingAmount.value,
)

function formatCurrency(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0))
}

async function loadSupplierInvoices(supplierId: number): Promise<void> {
  const request = ++invoiceRequest
  invoices.value = []
  form.purchase_invoice_id = ''
  invoiceError.value = ''

  if (!Number.isInteger(supplierId) || supplierId < 1) return

  loadingInvoices.value = true
  try {
    const result = await purchaseInvoiceService.getAll({
      supplier_id: supplierId,
      status: 'posted',
      page: 1,
      per_page: 200,
    })

    if (request !== invoiceRequest) return
    invoices.value = (result?.items ?? []).filter((invoice) =>
      invoice.status === 'posted' && Number(invoice.outstanding_amount ?? 0) > 0
    )
  } catch (error: any) {
    if (request !== invoiceRequest) return
    invoiceError.value = error.response?.data?.message ?? 'Gagal memuat invoice supplier.'
  } finally {
    if (request === invoiceRequest) loadingInvoices.value = false
  }
}

watch(() => form.supplier_id, (value) => {
  void loadSupplierInvoices(Number(value))
})

watch(() => form.payment_type, () => {
  form.amount = ''
  form.purchase_invoice_id = ''
  invoiceError.value = ''
})

watch(() => form.purchase_invoice_id, () => {
  if (selectedInvoice.value && amountValue.value > outstandingAmount.value) {
    form.amount = ''
  }
})

const submit = () => {
  const supplierId = Number(form.supplier_id)
  const amount = Number(form.amount)
  const paymentMethod = form.payment_method === 'other'
    ? form.custom_payment_method.trim()
    : form.payment_method

  if (!Number.isInteger(supplierId) || supplierId < 1) return
  if (!form.payment_date || !Number.isFinite(amount) || amount <= 0) return
  if (!paymentMethod) return
  if (form.payment_type === 'invoice') {
    if (!selectedInvoice.value || amount > outstandingAmount.value) return
  } else if (!form.notes.trim()) {
    return
  }

  const notes = form.payment_type === 'advance'
    ? `UANG MUKA SUPPLIER: ${form.notes.trim()}`
    : form.notes.trim()

  emit('select', {
    supplier_id: supplierId,
    ...(form.payment_type === 'invoice' ? { purchase_invoice_id: Number(form.purchase_invoice_id) } : {}),
    payment_date: form.payment_date,
    amount,
    payment_method: paymentMethod,
    reference_number: form.reference_number.trim() || null,
    notes: notes || null,
  })
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="submit">
    <div class="rounded-xl border border-primary-200 bg-primary-50/70 px-4 py-3 dark:border-primary-900 dark:bg-primary-950/30">
      <div class="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Nomor pembayaran</div>
      <p class="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">Dibuat otomatis oleh sistem saat transaksi disimpan.</p>
    </div>

    <div class="space-y-3">
      <div class="text-sm font-semibold text-slate-800 dark:text-slate-100">Tujuan pembayaran</div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label class="flex cursor-pointer gap-3 rounded-xl border p-3" :class="form.payment_type === 'invoice' ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30' : 'border-slate-200 dark:border-slate-700'">
          <input v-model="form.payment_type" type="radio" value="invoice" class="mt-1 accent-primary-600" />
          <span><span class="block text-sm font-semibold">Bayar invoice</span><span class="mt-1 block text-xs text-slate-500">Melunasi seluruh atau sebagian tagihan posted.</span></span>
        </label>
        <label class="flex cursor-pointer gap-3 rounded-xl border p-3" :class="form.payment_type === 'advance' ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30' : 'border-slate-200 dark:border-slate-700'">
          <input v-model="form.payment_type" type="radio" value="advance" class="mt-1 accent-primary-600" />
          <span><span class="block text-sm font-semibold">Uang muka / deposit</span><span class="mt-1 block text-xs text-slate-500">Pembayaran sebelum ditautkan ke invoice.</span></span>
        </label>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <BaseSelect
        v-model="form.supplier_id"
        label="Supplier"
        placeholder="Pilih supplier"
        :options="supplierOptions"
        searchable
        required
      />
      <BaseInput v-model="form.payment_date" label="Tanggal pembayaran" type="date" required />

      <div v-if="form.payment_type === 'invoice'" class="md:col-span-2 space-y-2">
        <BaseSelect
          v-model="form.purchase_invoice_id"
          label="Invoice yang dibayar"
          placeholder="Pilih invoice yang masih memiliki tagihan"
          :options="invoiceOptions"
          searchable
          required
          :disabled="!form.supplier_id || loadingInvoices || availableInvoices.length === 0"
        />
        <div v-if="loadingInvoices" class="text-xs text-slate-500">Memuat invoice supplier...</div>
        <div v-else-if="invoiceError" class="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle class="size-4 shrink-0" />{{ invoiceError }}
        </div>
        <div v-else-if="form.supplier_id && availableInvoices.length === 0" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Tidak ada invoice posted dengan sisa tagihan untuk supplier ini. Jika ini pembayaran di muka, pilih jenis Uang muka / deposit.
        </div>
        <div v-if="selectedInvoice" class="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
          <div><div class="text-xs text-slate-500">Nomor invoice</div><div class="mt-1 font-semibold">{{ selectedInvoice.invoice_number }}</div></div>
          <div><div class="text-xs text-slate-500">Tanggal invoice</div><div class="mt-1 font-medium">{{ selectedInvoice.invoice_date }}</div></div>
          <div><div class="text-xs text-slate-500">Total invoice</div><div class="mt-1 font-medium">{{ formatCurrency(selectedInvoice.total_amount) }}</div></div>
          <div><div class="text-xs text-slate-500">Sudah dibayar</div><div class="mt-1 font-medium">{{ formatCurrency(Number(selectedInvoice.total_amount) - outstandingAmount) }}</div></div>
          <div class="col-span-2 border-t border-slate-200 pt-2 dark:border-slate-700">
            <div class="text-xs text-slate-500">Sisa tagihan yang dapat dibayar</div>
            <div class="mt-1 text-base font-bold text-primary-700 dark:text-primary-300">{{ formatCurrency(outstandingAmount) }}</div>
          </div>
        </div>
      </div>

      <div v-if="form.payment_type === 'advance'" class="md:col-span-2">
        <BaseInput v-model="form.notes" label="Tujuan uang muka / deposit" placeholder="Contoh: DP pesanan bahan baku untuk pengiriman berikutnya" required />
        <p class="mt-1 text-xs text-slate-500">Uang muka akan dicatat sebagai kredit supplier yang belum dialokasikan. Tuliskan tujuan agar transaksi dapat ditelusuri.</p>
      </div>

      <BaseInput v-model="form.amount" label="Nominal pembayaran (Rp)" type="number" placeholder="0" required />
      <BaseSelect
        v-model="form.payment_method"
        label="Metode pembayaran"
        :options="[
          { label: 'Transfer bank', value: 'transfer' },
          { label: 'Tunai', value: 'cash' },
          { label: 'Debit', value: 'debit' },
          { label: 'Kartu kredit', value: 'credit' },
          { label: 'Lainnya', value: 'other' },
        ]"
        :searchable="false"
        required
      />
      <BaseInput
        v-if="form.payment_method === 'other'"
        v-model="form.custom_payment_method"
        label="Metode lainnya"
        placeholder="Masukkan metode pembayaran"
        required
      />
      <BaseInput v-model="form.reference_number" label="Nomor referensi" placeholder="Nomor bukti transfer" />
      <div v-if="form.payment_type === 'invoice'" class="md:col-span-2">
        <BaseInput v-model="form.notes" label="Catatan" placeholder="Catatan pembayaran (opsional)" />
      </div>
    </div>

    <div v-if="form.payment_type === 'invoice' && selectedInvoice" class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
      <div class="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200"><FileText class="size-4" /> Ringkasan alokasi</div>
      <div class="mt-2 flex justify-between gap-3 text-slate-600 dark:text-slate-300"><span>Nominal dibayarkan</span><strong>{{ formatCurrency(amountValue) }}</strong></div>
      <div class="mt-1 flex justify-between gap-3 text-slate-600 dark:text-slate-300"><span>Sisa setelah pembayaran</span><strong>{{ formatCurrency(Math.max(0, outstandingAmount - amountValue)) }}</strong></div>
      <p v-if="amountExceedsOutstanding" class="mt-2 text-xs text-rose-600">Nominal tidak boleh melebihi sisa tagihan.</p>
    </div>

    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
      <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800" @click="emit('close')">Batal</button>
      <button type="submit" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50" :disabled="loadingInvoices || amountExceedsOutstanding || (form.payment_type === 'invoice' && !selectedInvoice) || (form.payment_type === 'advance' && !form.notes.trim())">
        <Save class="size-4" aria-hidden="true" />
        Simpan pembayaran
      </button>
    </div>
  </form>
</template>
