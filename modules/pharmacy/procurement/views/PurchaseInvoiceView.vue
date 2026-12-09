<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

import supplierService from '@/modules/master/services/supplierService'
import purchaseInvoiceService from '../services/puchaseInvoiceService'
import PurchaseInvoiceCreateModal from '../components/purchase-invoice/PurchaseInvoiceCreateModal.vue'
import type {
  InvoiceStatus,
  AvailableSupplierPayment,
  CreatePurchaseInvoicePayload,
  PurchaseInvoice,
  InvoiceDraftLine,
  ReceiptInvoiceCandidate, // ✅ Import dari types (hapus interface lokal)
} from '../types/purchaseInvoice'
import { formatCurrency, formatNumber } from '@/core/utils/formatter'
import { useConfirm } from '@/shared/composables/useConfirm.ts'

interface SupplierOption {
  id: number
  name: string
}

const toast = useToast()
const { confirm } = useConfirm()
const loading = ref(false)
const saving = ref(false)
const exporting = ref(false)
const loadingReceipts = ref(false)
const loadingPayments = ref(false)

const invoices = ref<PurchaseInvoice[]>([])
const suppliers = ref<SupplierOption[]>([])
const receipts = ref<ReceiptInvoiceCandidate[]>([])
const payments = ref<AvailableSupplierPayment[]>([])

const selectedInvoice = ref<PurchaseInvoice | null>(null)

const search = ref('')
const statusFilter = ref<InvoiceStatus | ''>('')

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  total_pages: 0,
})

const showCreateForm = ref(false)
const showPaymentForm = ref(false)

const draft = reactive({
  supplier_id: '',
  supplier_invoice_number: '',
  invoice_date: new Date().toISOString().slice(0, 10),
  due_date: '',
  discount_amount: '0',
  tax_amount: '0',
  other_charges: '0',
  notes: '',
})

const paymentDraft = reactive({
  supplier_payment_id: '',
  allocated_amount: '',
  allocation_date: new Date().toISOString().slice(0, 10),
  notes: '',
})

const draftLines = ref<InvoiceDraftLine[]>([])

const selectedLines = computed(() => draftLines.value.filter((line) => line.selected))

const selectedSupplier = computed(() => suppliers.value.find((item) => item.id === Number(draft.supplier_id)))

const draftSubtotal = computed(() => {
  return selectedLines.value.reduce((total, line) => {
    const factor = Number(line.item.conversion_factor) || 1
    const quantityBase = Number(line.quantityBase) || 0 // ✅ Fallback || 0
    const quantity = quantityBase / factor
    const price = Number(line.item.unit_cost) || 0

    return total + quantity * price
  }, 0)
})

const draftTotal = computed(() => {
  return draftSubtotal.value - (Number(draft.discount_amount) || 0) + (Number(draft.tax_amount) || 0) + (Number(draft.other_charges) || 0)
})

function statusClass(status: string): string {
  const classes: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-700',
    verified: 'bg-amber-100 text-amber-800',
    posted: 'bg-emerald-100 text-emerald-800',
    void: 'bg-rose-100 text-rose-800',
  }

  return classes[status] || 'bg-slate-100 text-slate-700'
}

async function loadSuppliers(): Promise<void> {
  try {
    const response = await supplierService.getAll({
      page: 1,
      per_page: 200,
      is_active: 1,
    })

    if (response.data.error) {
      // throw new Error(response.data.message || 'Gagal mengambil data supplier.')
    }

    suppliers.value =
      response.data.data?.items?.map((supplier) => ({
        id: Number(supplier.id),
        name: supplier.name,
      })) ?? []
  } catch (error) {
    suppliers.value = []
    toast.error(getApiErrorMessage(error, 'Gagal memuat supplier.'))
  }
}

async function loadInvoices(page = 1): Promise<void> {
  loading.value = true

  try {
    const result = await purchaseInvoiceService.getAll({
      page,
      per_page: pagination.per_page,
      search: search.value.trim() || undefined,
      status: statusFilter.value || undefined,
    })

    if (!result) {
      throw new Error('Data invoice pembelian tidak tersedia.')
    }

    invoices.value = result.items ?? []
    pagination.page = result.pagination?.page ?? 1
    pagination.per_page = result.pagination?.per_page ?? 20
    pagination.total = result.pagination?.total ?? 0
    pagination.total_pages = result.pagination?.total_pages ?? 0
  } catch (error) {
    invoices.value = []
    pagination.total = 0
    pagination.total_pages = 0

    toast.error(getApiErrorMessage(error, 'Gagal memuat invoice pembelian.'))
  } finally {
    loading.value = false
  }
}

async function loadAvailableReceipts(): Promise<void> {
  const supplierId = Number(draft.supplier_id)

  if (!Number.isInteger(supplierId) || supplierId <= 0) {
    receipts.value = []
    draftLines.value = []
    return
  }

  loadingReceipts.value = true
  receipts.value = []
  draftLines.value = []

  try {
    const result = await purchaseInvoiceService.getAvailableReceipts(supplierId)
    const availableReceipts = result ?? []

    receipts.value = availableReceipts

    draftLines.value = availableReceipts.flatMap((receipt) =>
      (receipt.items ?? [])
        .filter((item) => Number(item.remaining_quantity_base) > 0)
        .map((item) => ({
          key: `${receipt.id}-${item.goods_receipt_item_id}`,
          receipt,
          item,
          selected: false,
          quantityBase: Number(item.remaining_quantity_base), // ✅ Ubah ke Number
        }))
    )
  } catch (error) {
    receipts.value = []
    draftLines.value = []

    toast.error(getApiErrorMessage(error, 'Gagal memuat Goods Receipt.'))
  } finally {
    loadingReceipts.value = false
  }
}

function openCreateForm(): void {
  selectedInvoice.value = null
  showCreateForm.value = true
  showPaymentForm.value = false

  draft.supplier_id = ''
  draft.supplier_invoice_number = ''
  draft.invoice_date = new Date().toISOString().slice(0, 10)
  draft.due_date = ''
  draft.discount_amount = '0'
  draft.tax_amount = '0'
  draft.other_charges = '0'
  draft.notes = ''

  receipts.value = []
  draftLines.value = []
}

function closeCreateForm(): void {
  if (saving.value) return
  showCreateForm.value = false
}

function updateSupplier(): void {
  void loadAvailableReceipts()
}

function toggleLine(line: InvoiceDraftLine): void {
  line.selected = !line.selected
}

function getReceiptGroupKey(line: InvoiceDraftLine): number {
  return line.receipt.purchase_order_id || 0
}

function validateDraft(): string | null {
  if (!selectedSupplier.value) {
    return 'Supplier wajib dipilih.'
  }

  if (!draft.invoice_date) {
    return 'Tanggal invoice wajib diisi.'
  }

  if (selectedLines.value.length === 0) {
    return 'Pilih minimal satu item Goods Receipt.'
  }

  const poIds = new Set(selectedLines.value.map(getReceiptGroupKey))

  if (poIds.size > 1) {
    return 'Satu invoice hanya boleh mengacu pada satu PO. Pisahkan invoice untuk PO yang berbeda.'
  }

  for (const line of selectedLines.value) {
    const qty = Number(line.quantityBase || 0) // ✅ Fallback || 0
    const remaining = Number(line.item.remaining_quantity_base)

    if (!Number.isFinite(qty) || qty <= 0) {
      return `Kuantitas ${line.item.product_name} tidak valid.`
    }

    if (qty > remaining + 0.000001) {
      return `Kuantitas ${line.item.product_name} melebihi sisa Goods Receipt.`
    }
  }

  if (draftTotal.value <= 0) {
    return 'Total invoice harus lebih besar dari nol.'
  }

  return null
}

async function createInvoice(): Promise<void> {
  if (saving.value) return

  const validationError = validateDraft()

  if (validationError) {
    toast.error(validationError)
    return
  }

  const lines = selectedLines.value
  const firstReceipt = lines[0]?.receipt

  if (!firstReceipt) {
    toast.error('Goods Receipt belum dipilih.')
    return
  }

  const payload: CreatePurchaseInvoicePayload = {
    source_type: firstReceipt.purchase_order_id ? 'purchase_order' : 'direct',
    purchase_order_id: firstReceipt.purchase_order_id,
    supplier_id: Number(draft.supplier_id),
    supplier_invoice_number: draft.supplier_invoice_number.trim() || null,
    invoice_date: draft.invoice_date,
    due_date: draft.due_date || null,
    discount_amount: draft.discount_amount || '0',
    tax_amount: draft.tax_amount || '0',
    other_charges: draft.other_charges || '0',
    notes: draft.notes.trim() || null,

    items: lines.map((line) => {
      const factor = Number(line.item.conversion_factor) || 1
      const quantityBase = Number(line.quantityBase || 0) // ✅ Fallback || 0
      const quantity = quantityBase / factor

      return {
        purchase_order_item_id: line.item.purchase_order_item_id,
        product_id: line.item.product_id,
        unit_id: line.item.unit_id,
        quantity: quantity.toFixed(3),
        conversion_factor: String(factor),
        unit_price: String(line.item.unit_cost),
        discount_amount: '0',
        tax_amount: '0',
        receipt_allocations: [
          {
            goods_receipt_item_id: line.item.goods_receipt_item_id,
            quantity_base_allocated: quantityBase.toFixed(3),
          },
        ],
      }
    }),
  }

  saving.value = true

  try {
    const created = await purchaseInvoiceService.create(payload)

    if (!created?.id || !created.invoice_number) {
      throw new Error('Invoice tidak berhasil dibuat atau respons server tidak valid.')
    }

    toast.success(`Draft invoice ${created.invoice_number} berhasil dibuat.`)

    showCreateForm.value = false

    await loadInvoices(1)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membuat invoice pembelian.'))
  } finally {
    saving.value = false
  }
}

async function verifyInvoice(invoice: PurchaseInvoice): Promise<void> {
  const confirmed = await confirm({
    title: 'Verifikasi Invoice',
    message: `Apakah Anda yakin ingin memverifikasi invoice ${invoice.invoice_number}?`,
    confirmText: 'Ya, Verifikasi',
    cancelText: 'Batal',
    variant: 'primary',
    closeOnBackdrop: false,
  })

  if (!confirmed) return

  try {
    await purchaseInvoiceService.verify(invoice.id)

    toast.success('Invoice berhasil diverifikasi.')
    await loadInvoices(pagination.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memverifikasi invoice.'))
  }
}
async function postInvoice(invoice: PurchaseInvoice): Promise<void> {
  const confirmed = await confirm({
    title: 'Posting Invoice',
    message: `Apakah Anda yakin ingin memposting invoice ${invoice.invoice_number}? Invoice yang sudah diposting akan masuk ke proses pencatatan transaksi.`,
    confirmText: 'Ya, Posting',
    cancelText: 'Batal',
    variant: 'primary',
    closeOnBackdrop: false,
  })

  if (!confirmed) return

  try {
    await purchaseInvoiceService.post(invoice.id)
    toast.success('Invoice berhasil diposting.')
    await loadInvoices(pagination.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memposting invoice.'))
  }
}

const isVoidDialogOpen = ref(false)
const selectedVoidInvoice = ref<PurchaseInvoice | null>(null)
const voidReason = ref('')
const voidError = ref('')
const isVoiding = ref(false)

function voidInvoice(invoice: PurchaseInvoice): void {
  selectedVoidInvoice.value = invoice
  voidReason.value = ''
  voidError.value = ''
  isVoidDialogOpen.value = true
}

function closeVoidDialog(): void {
  if (isVoiding.value) return

  isVoidDialogOpen.value = false
  selectedVoidInvoice.value = null
  voidReason.value = ''
  voidError.value = ''
}

async function submitVoidInvoice(): Promise<void> {
  const invoice = selectedVoidInvoice.value
  const reason = voidReason.value.trim()

  if (!invoice || isVoiding.value) return

  if (!reason) {
    voidError.value = 'Alasan pembatalan wajib diisi.'
    return
  }

  voidError.value = ''
  isVoiding.value = true

  try {
    await purchaseInvoiceService.void(invoice.id, reason)

    toast.success('Invoice berhasil di-void.')
    isVoidDialogOpen.value = false
    selectedVoidInvoice.value = null
    voidReason.value = ''

    await loadInvoices(pagination.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membatalkan invoice.'))
  } finally {
    isVoiding.value = false
  }
}

async function openPaymentForm(invoice: PurchaseInvoice): Promise<void> {
  selectedInvoice.value = invoice
  showPaymentForm.value = true
  showCreateForm.value = false

  paymentDraft.supplier_payment_id = ''
  paymentDraft.allocated_amount = String(invoice.outstanding_amount ?? '')
  paymentDraft.allocation_date = new Date().toISOString().slice(0, 10)
  paymentDraft.notes = ''

  payments.value = []
  loadingPayments.value = true

  try {
    const result = await purchaseInvoiceService.getAvailablePayments(invoice.supplier_id)

    payments.value = result ?? []
  } catch (error) {
    payments.value = []

    toast.error(getApiErrorMessage(error, 'Gagal memuat pembayaran supplier.'))
  } finally {
    loadingPayments.value = false
  }
}


async function downloadReport(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value) return
  exporting.value = true
  try {
    const params = { search: search.value.trim() || undefined, status: statusFilter.value || undefined }
    const blob = format === 'csv'
      ? await purchaseInvoiceService.exportCsv(params)
      : await purchaseInvoiceService.exportExcel(params)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `purchase-invoice.${format === 'csv' ? 'csv' : 'xlsx'}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success(`Ekspor invoice pembelian ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal mengekspor invoice pembelian.'))
  } finally {
    exporting.value = false
  }
}

async function printReport(): Promise<void> {
  if (loading.value || exporting.value) return
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Jendela PDF diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }
  exporting.value = true
  try {
    printWindow.document.write('<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan laporan invoice pembelian...</body></html>')
    printWindow.document.close()
    const blob = await purchaseInvoiceService.exportPdf({
      search: search.value.trim() || undefined,
      status: statusFilter.value || undefined,
    })
    const url = URL.createObjectURL(blob)
    printWindow.location.href = url
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    printWindow.close()
    toast.error(getApiErrorMessage(error, 'Gagal menyiapkan PDF invoice pembelian.'))
  } finally {
    exporting.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadSuppliers(), loadInvoices(1)])
})
</script>

<template>
  <div class="space-y-5 p-4 md:p-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Invoice Pembelian</h1>
        <p class="mt-1 text-sm text-slate-500">Pencatatan tagihan supplier berdasarkan Goods Receipt.</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="printReport">Cetak / PDF</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="downloadReport('csv')">CSV</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" :disabled="loading || exporting" @click="downloadReport('excel')">Excel</button>
        <button
          class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
          :disabled="loading || exporting || saving"
          @click="openCreateForm"
        >
          Buat Invoice
        </button>
      </div>
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap gap-3">
        <input
          v-model="search"
          type="search"
          placeholder="Cari nomor invoice atau supplier..."
          class="min-w-56 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          @keyup.enter="loadInvoices(1)"
        />

        <select
          v-model="statusFilter"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          @change="loadInvoices(1)"
        >
          <option value="">Semua status</option>
          <option value="draft">Draft</option>
          <option value="verified">Verified</option>
          <option value="posted">Posted</option>
          <option value="void">Void</option>
        </select>

        <button
          type="button"
          class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
          :disabled="loading"
          @click="loadInvoices(1)"
        >
          Cari
        </button>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 dark:bg-slate-800">
            <tr>
              <th class="px-4 py-3 text-left">Nomor Invoice</th>
              <th class="px-4 py-3 text-left">Supplier</th>
              <th class="px-4 py-3 text-left">Tanggal</th>
              <th class="px-4 py-3 text-left">Jatuh Tempo</th>
              <th class="px-4 py-3 text-right">Total</th>
              <th class="px-4 py-3 text-right">Sisa Utang</th>
              <th class="px-4 py-3 text-center">Status</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="8" class="px-4 py-10 text-center text-slate-500">Memuat invoice...</td>
            </tr>

            <tr v-else-if="invoices.length === 0">
              <td colspan="8" class="px-4 py-10 text-center text-slate-500">Belum ada invoice pembelian.</td>
            </tr>

            <tr v-for="invoice in invoices" :key="invoice.id" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td class="px-4 py-3">
                <div class="font-semibold text-slate-900 dark:text-white">
                  {{ invoice.invoice_number }}
                </div>
                <div class="text-xs text-slate-500">
                  {{ invoice.supplier_invoice_number || '-' }}
                </div>
              </td>

              <td class="px-4 py-3">
                {{ invoice.supplier_name || '-' }}
              </td>

              <td class="px-4 py-3">{{ invoice.invoice_date }}</td>

              <td class="px-4 py-3">{{ invoice.due_date || '-' }}</td>

              <td class="px-4 py-3 text-right font-medium">
                {{ formatCurrency(invoice.total_amount) }}
              </td>

              <td class="px-4 py-3 text-right font-semibold">
                {{ formatCurrency(invoice.outstanding_amount) }}
              </td>

              <td class="px-4 py-3 text-center">
                <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="statusClass(invoice.status)">
                  {{ invoice.status }}
                </span>
              </td>

              <td class="px-4 py-3">
                <div class="flex justify-end gap-1.5">
                  <button
                    v-if="invoice.status === 'draft'"
                    type="button"
                    class="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800"
                    @click="verifyInvoice(invoice)"
                  >
                    Verifikasi
                  </button>

                  <button
                    v-if="invoice.status === 'verified'"
                    type="button"
                    class="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800"
                    @click="postInvoice(invoice)"
                  >
                    Posting
                  </button>

                  <button
                    v-if="invoice.status === 'posted' && Number(invoice.outstanding_amount) > 0"
                    type="button"
                    class="rounded-lg bg-primary-50 px-2.5 py-1.5 text-xs font-semibold text-primary-800"
                    @click="openPaymentForm(invoice)"
                  >
                    Alokasi Bayar
                  </button>

                  <button
                    v-if="invoice.status !== 'void' && Number(invoice.allocated_payment_amount || 0) === 0"
                    type="button"
                    class="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800"
                    @click="voidInvoice(invoice)"
                  >
                    Void
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-800">
        <span class="text-slate-500">Total {{ pagination.total }} invoice</span>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="rounded-lg border px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
            :disabled="loading || pagination.page <= 1"
            @click="loadInvoices(pagination.page - 1)"
          >
            Sebelumnya
          </button>

          <span>{{ pagination.page }} / {{ Math.max(1, pagination.total_pages) }}</span>

          <button
            type="button"
            class="rounded-lg border px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
            :disabled="loading || pagination.page >= pagination.total_pages"
            @click="loadInvoices(pagination.page + 1)"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </section>

    <PurchaseInvoiceCreateModal
      :show="showCreateForm"
      :suppliers="suppliers"
      :draft="draft"
      :draft-lines="draftLines"
      :selected-lines="selectedLines"
      :loading-receipts="loadingReceipts"
      :saving="saving"
      :draft-subtotal="draftSubtotal"
      :draft-total="draftTotal"
      :format-currency="formatCurrency"
      :format-number="formatNumber"
      @close="closeCreateForm"
      @supplier-change="updateSupplier"
      @toggle-line="toggleLine"
      @submit="createInvoice"
    />
  </div>
  <BaseModal
    :open="isVoidDialogOpen"
    title="Batalkan Invoice"
    description="Masukkan alasan pembatalan invoice."
    max-width="md"
    :centered="true"
    :close-on-backdrop="false"
    :close-on-escape="false"
    :busy="isVoiding"
    @close="closeVoidDialog"
  >
    <div class="space-y-4">
      <div class="rounded-lg border border-rose-200 bg-rose-50 p-3">
        <p class="text-sm font-medium text-rose-800">Invoice {{ selectedVoidInvoice?.invoice_number }}</p>
        <p class="mt-1 text-xs text-rose-600">
          Invoice yang dibatalkan tidak boleh diproses kembali tanpa mengikuti prosedur yang berlaku.
        </p>
      </div>

      <BaseTextarea
        v-model="voidReason"
        label="Alasan Pembatalan"
        placeholder="Tuliskan alasan pembatalan invoice..."
        :rows="4"
        :error="voidError"
        required
        :disabled="isVoiding"
        :maxlength="500"
        show-counter
      />
    </div>

    <template #footer>
      <BaseButton variant="secondary" :disabled="isVoiding" @click="closeVoidDialog">Batal</BaseButton>

      <BaseButton variant="danger" :loading="isVoiding" :disabled="!voidReason.trim()" @click="submitVoidInvoice">
        Ya, Batalkan Invoice
      </BaseButton>
    </template>
  </BaseModal>
</template>
