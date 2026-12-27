<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

import supplierService from '@/modules/master/services/supplierService'
import purchaseInvoiceService from '../services/puchaseInvoiceService'
import PurchaseInvoiceCreateModal from '../components/purchase-invoice/PurchaseInvoiceCreateModal.vue'
import PurchaseExpenseInvoiceCreateModal from '../components/purchase-invoice/PurchaseExpenseInvoiceCreateModal.vue'
import PurchaseStockInvoiceCreateModal from '../components/purchase-invoice/PurchaseStockInvoiceCreateModal.vue'
import productService, { type Product } from '@/modules/master/services/productService'
import accountingService from '@/modules/accounting/services/accountingService'
import type {
  InvoiceStatus,
  CreatePurchaseInvoicePayload,
  PurchaseInvoice,
  InvoiceDraftLine,
  ReceiptInvoiceCandidate, // ✅ Import dari types (hapus interface lokal)
} from '../types/purchaseInvoice'
import { formatCurrency, formatNumber } from '@/core/utils/formatter'
import { useConfirm } from '@/shared/composables/useConfirm.ts'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderProcurementDocument } from '@/modules/procurement/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

interface SupplierOption {
  id: number
  name: string
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { confirm } = useConfirm()
const loading = ref(false)
const saving = ref(false)
const exporting = ref(false)
const loadingReceipts = ref(false)

const invoices = ref<PurchaseInvoice[]>([])
const suppliers = ref<SupplierOption[]>([])
const receipts = ref<ReceiptInvoiceCandidate[]>([])

const selectedInvoice = ref<PurchaseInvoice | null>(null)
const detailInvoice = ref<PurchaseInvoice | null>(null)
const showDetailForm = ref(false)
const printInvoiceDocument = computed<PrintDocumentData>(() => ({
  title: 'Purchase Invoice',
  number: detailInvoice.value?.invoice_number ?? '—',
  date: detailInvoice.value?.invoice_date ?? '—',
  status: detailInvoice.value?.status ?? '—',
  partyLabel: 'Supplier',
  partyName: detailInvoice.value?.supplier_name ?? '—',
  metadata: [
    { label: 'Nomor invoice supplier', value: detailInvoice.value?.supplier_invoice_number ?? '—' },
    { label: 'Nomor PO', value: detailInvoice.value?.order_number ?? '—' },
    { label: 'Jatuh tempo', value: detailInvoice.value?.due_date ?? '—' },
    { label: 'Verifikasi GR', value: detailInvoice.value?.receipt_verification_status ?? '—' },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' }, { key: 'description', label: 'Item / Akun' },
    { key: 'quantity', label: 'Qty', align: 'right' }, { key: 'price', label: 'Harga', align: 'right' },
    { key: 'discount', label: 'Diskon', align: 'right' }, { key: 'total', label: 'Total', align: 'right' },
  ],
  rows: (detailInvoice.value?.items ?? []).map((line, index) => ({
    no: index + 1,
    description: line.line_type === 'expense' ? (line.account_code ? line.account_code + ' · ' : '') + (line.account_name || line.description || 'Beban') : (line.product_name || 'Item pembelian'),
    quantity: line.quantity, price: formatCurrency(line.unit_price), discount: formatCurrency(line.discount_amount),
    total: formatCurrency(line.total_amount ?? line.subtotal ?? 0),
  })),
  totals: [
    { label: 'Subtotal', value: formatCurrency(detailInvoice.value?.subtotal ?? 0) },
    { label: 'Diskon', value: formatCurrency(detailInvoice.value?.discount_amount ?? 0) },
    { label: 'Pajak', value: formatCurrency(detailInvoice.value?.tax_amount ?? 0) },
    { label: 'Biaya lain', value: formatCurrency(detailInvoice.value?.other_charges ?? 0) },
    { label: 'Total invoice', value: formatCurrency(detailInvoice.value?.total_amount ?? 0) },
    { label: 'Sudah dibayar', value: formatCurrency(detailInvoice.value?.allocated_payment_amount ?? 0) },
    { label: 'Sisa tagihan', value: formatCurrency(detailInvoice.value?.outstanding_amount ?? 0) },
  ],
  notes: detailInvoice.value?.notes,
}))

const loadingDetail = ref(false)
const linkingReceipts = ref(false)

const search = ref('')
const statusFilter = ref<InvoiceStatus | ''>('')

const pagination = reactive({
  page: 1,
  per_page: 20,
  total: 0,
  total_pages: 0,
})

const showCreateForm = ref(false)
const showExpenseCreateForm = ref(false)
const showStockManualForm = ref(false)
const products = ref<Product[]>([])
const loadingProducts = ref(false)
const expenseAccounts = ref<Array<{ id: number; code: string; name: string; account_type: string; is_active: number; allow_posting: number }>>([])
const showPaymentForm = ref(false)

const localToday = (): string => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

const draft = reactive({
  supplier_id: '',
  supplier_invoice_number: '',
  invoice_date: localToday(),
  due_date: '',
  discount_amount: '0',
  tax_amount: '0',
  other_charges: '0',
  notes: '',
})


const invoicePaymentSaving = ref(false)
const invoicePaymentIdempotencyKey = ref(crypto.randomUUID())
const paymentInvoicesLoading = ref(false)
const paymentInvoices = ref<PurchaseInvoice[]>([])
const selectedPaymentInvoiceIds = ref<number[]>([])
const invoicePaymentDraft = reactive({
  payment_date: localToday(),
  amount: '',
  payment_method: 'transfer',
  reference_number: '',
  notes: '',
})

const selectedPaymentInvoices = computed(() => {
  const selected = new Set(selectedPaymentInvoiceIds.value)
  return paymentInvoices.value
    .filter((invoice) => selected.has(invoice.id))
    .sort((a, b) => {
      const dateA = a.due_date || a.invoice_date
      const dateB = b.due_date || b.invoice_date
      return dateA.localeCompare(dateB) || a.id - b.id
    })
})

const selectedPaymentOutstanding = computed(() =>
  selectedPaymentInvoices.value.reduce(
    (cents, invoice) => cents + Math.max(0, Math.round(Number(invoice.outstanding_amount || 0) * 100)),
    0
  ) / 100
)

const paymentAllocationPreview = computed(() => {
  let remainingCents = Math.max(0, Math.round((Number(invoicePaymentDraft.amount) || 0) * 100))
  return selectedPaymentInvoices.value.flatMap((invoice) => {
    const outstandingCents = Math.max(0, Math.round(Number(invoice.outstanding_amount || 0) * 100))
    const allocatedCents = Math.min(outstandingCents, remainingCents)
    remainingCents -= allocatedCents
    return allocatedCents > 0
      ? [{
          purchase_invoice_id: invoice.id,
          amount: (allocatedCents / 100).toFixed(2),
          invoice_number: invoice.invoice_number,
        }]
      : []
  })
})

const paymentAllocatedTotal = computed(() =>
  paymentAllocationPreview.value.reduce(
    (cents, allocation) => cents + Math.round(Number(allocation.amount) * 100),
    0
  ) / 100
)

const paymentAdvanceAmount = computed(() => {
  const paymentCents = Math.max(0, Math.round((Number(invoicePaymentDraft.amount) || 0) * 100))
  const allocatedCents = Math.round(paymentAllocatedTotal.value * 100)
  return Math.max(0, paymentCents - allocatedCents) / 100
})

watch(selectedPaymentInvoiceIds, (ids) => {
  if (ids.length > 0) {
    invoicePaymentDraft.amount = selectedPaymentOutstanding.value.toFixed(2)
  }
})
watch(
  () => [
    invoicePaymentDraft.payment_date,
    invoicePaymentDraft.amount,
    invoicePaymentDraft.payment_method,
    invoicePaymentDraft.reference_number,
    invoicePaymentDraft.notes,
    selectedPaymentInvoiceIds.value.join(','),
  ],
  () => {
    if (!invoicePaymentSaving.value) invoicePaymentIdempotencyKey.value = crypto.randomUUID()
  }
)

function toggleAllPaymentInvoices(checked: boolean): void {
  selectedPaymentInvoiceIds.value = checked ? paymentInvoices.value.map((invoice) => invoice.id) : []
}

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

async function loadExpenseAccounts(): Promise<void> {
  try {
    const response = await accountingService.getChartOfAccounts()
    const accounts = response.data?.data ?? []
    expenseAccounts.value = accounts
      .filter((account: { account_type?: string; is_active?: number; allow_posting?: number }) =>
        account.account_type === 'expense' && Number(account.is_active) === 1 && Number(account.allow_posting) === 1)
      .map((account: { id: number; code: string; name: string; account_type: string; is_active: number; allow_posting: number }) => ({
        id: Number(account.id), code: account.code, name: account.name,
        account_type: account.account_type, is_active: Number(account.is_active), allow_posting: Number(account.allow_posting),
      }))
  } catch (error) {
    expenseAccounts.value = []
    toast.error(getApiErrorMessage(error, 'Gagal memuat akun beban dari Accounting.'))
  }
}

async function loadProducts(): Promise<void> {
  if (products.value.length > 0 || loadingProducts.value) return
  loadingProducts.value = true
  try {
    const response = await productService.getAll({ page: 1, per_page: 500, is_active: 1 })
    products.value = response.data?.data?.items ?? []
  } catch (error) {
    products.value = []
    toast.error(getApiErrorMessage(error, 'Gagal memuat katalog produk untuk invoice manual.'))
  } finally {
    loadingProducts.value = false
  }
}

function openStockManualForm(): void {
  showCreateForm.value = false
  showExpenseCreateForm.value = false
  showStockManualForm.value = true
  showPaymentForm.value = false
  void loadProducts()
}

function closeStockManualForm(): void {
  if (saving.value) return
  showStockManualForm.value = false
}

async function submitManualStockInvoice(payload: CreatePurchaseInvoicePayload): Promise<void> {
  if (saving.value) return
  saving.value = true
  try {
    const created = await purchaseInvoiceService.create(payload)
    if (!created?.id || !created.invoice_number) throw new Error('Draft invoice barang tidak berhasil dibuat.')
    toast.success('Draft invoice barang ' + created.invoice_number + ' berhasil dibuat. Hubungkan ke GR sebelum verifikasi.')
    showStockManualForm.value = false
    await loadInvoices(1)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membuat draft invoice barang manual.'))
  } finally {
    saving.value = false
  }
}

function openExpenseCreateForm(): void {
  showCreateForm.value = false
  showExpenseCreateForm.value = true
  showPaymentForm.value = false
  if (expenseAccounts.value.length === 0) void loadExpenseAccounts()
}

function closeExpenseCreateForm(): void {
  if (saving.value) return
  showExpenseCreateForm.value = false
}

async function submitExpenseInvoice(payload: CreatePurchaseInvoicePayload): Promise<void> {
  if (saving.value) return
  saving.value = true
  try {
    const created = await purchaseInvoiceService.create(payload)
    if (!created?.id || !created.invoice_number) throw new Error('Invoice biaya tidak berhasil dibuat atau respons server tidak valid.')
    toast.success(`Draft invoice biaya ${created.invoice_number} berhasil dibuat.`)
    showExpenseCreateForm.value = false
    await loadInvoices(1)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membuat invoice biaya non-stok.'))
  } finally {
    saving.value = false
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
        quantity: quantity.toFixed(6),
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

async function openInvoiceDetail(invoice: PurchaseInvoice): Promise<void> {
  loadingDetail.value = true
  try {
    detailInvoice.value = await purchaseInvoiceService.getById(invoice.id)
    showDetailForm.value = true
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat detail invoice.'))
  } finally {
    loadingDetail.value = false
  }
}

async function linkInvoiceToAvailableReceipts(): Promise<void> {
  const invoice = detailInvoice.value
  if (!invoice || invoice.status !== 'draft' || invoice.source_type === 'expense' || linkingReceipts.value) return
  const confirmed = await confirm({
    title: 'Hubungkan Invoice ke GR',
    message: 'Sistem akan mencocokkan produk dan satuan, lalu mengalokasikan kuantitas ke GR posted tertua yang masih memiliki sisa. Lanjutkan?',
    confirmText: 'Hubungkan ke GR',
    cancelText: 'Batal',
    variant: 'primary',
    closeOnBackdrop: false,
  })
  if (!confirmed) return
  linkingReceipts.value = true
  try {
    const candidates = await purchaseInvoiceService.getAvailableReceipts(invoice.supplier_id)
    const remainingByGrItem = new Map<number, number>()
    const candidateItems = (candidates ?? [])
      .filter(receipt => !invoice.purchase_order_id || Number(receipt.purchase_order_id) === Number(invoice.purchase_order_id))
      .sort((a, b) => a.received_date.localeCompare(b.received_date) || a.id - b.id)
      .flatMap(receipt => (receipt.items ?? []).map(item => ({ receipt, item })))
      .filter(({ item }) => Number(item.remaining_quantity_base) > 0)
    const mappings = (invoice.items ?? []).map(line => {
      let remaining = Number(line.quantity_base ?? (Number(line.quantity) * Number(line.conversion_factor)))
      const allocations: Array<{ goods_receipt_item_id: number; quantity_base_allocated: string }> = []
      for (const { item } of candidateItems) {
        if (remaining <= 0.000001) break
        if (Number(item.product_id) !== Number(line.product_id) || Number(item.unit_id) !== Number(line.unit_id)) continue
        if (invoice.source_type === 'purchase_order' && Number(item.purchase_order_item_id) !== Number(line.purchase_order_item_id)) continue
        const itemId = Number(item.goods_receipt_item_id)
        const available = remainingByGrItem.has(itemId)
          ? remainingByGrItem.get(itemId) as number
          : Number(item.remaining_quantity_base)
        const allocated = Math.min(remaining, available)
        if (allocated <= 0.000001) continue
        allocations.push({ goods_receipt_item_id: itemId, quantity_base_allocated: allocated.toFixed(3) })
        remainingByGrItem.set(itemId, available - allocated)
        remaining -= allocated
      }
      if (remaining > 0.0005) {
        throw new Error(`Belum cukup kuantitas GR posted untuk item ${line.product_name || line.product_id}. Sisa belum tertaut: ${remaining.toFixed(3)}.`)
      }
      if (!line.id) throw new Error('ID baris invoice tidak tersedia.')
      return { purchase_invoice_item_id: line.id, receipt_allocations: allocations }
    })
    const updated = await purchaseInvoiceService.linkReceipts(invoice.id, { items: mappings })
    detailInvoice.value = updated
    toast.success('Invoice ' + invoice.invoice_number + ' berhasil dihubungkan ke Goods Receipt.')
    await loadInvoices(pagination.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal menghubungkan invoice ke Goods Receipt.'))
  } finally {
    linkingReceipts.value = false
  }
}

async function payFromInvoiceDetail(): Promise<void> {
  const invoice = detailInvoice.value
  if (!invoice) return
  showDetailForm.value = false
  await openPaymentForm(invoice)
}

async function openPaymentForm(invoice: PurchaseInvoice): Promise<void> {
  if (invoice.status !== 'posted' || Number(invoice.outstanding_amount) <= 0 || paymentInvoicesLoading.value) return
  selectedInvoice.value = invoice
  invoicePaymentIdempotencyKey.value = crypto.randomUUID()
  showPaymentForm.value = true
  showCreateForm.value = false
  paymentInvoicesLoading.value = true
  paymentInvoices.value = []
  selectedPaymentInvoiceIds.value = []
  invoicePaymentDraft.payment_date = localToday()
  invoicePaymentDraft.amount = ''
  invoicePaymentDraft.payment_method = 'transfer'
  invoicePaymentDraft.reference_number = ''
  invoicePaymentDraft.notes = ''

  try {
    const first = await purchaseInvoiceService.getAll({
      supplier_id: invoice.supplier_id,
      status: 'posted',
      page: 1,
      per_page: 100,
    })
    const rows = [...(first?.items ?? [])]
    const lastPage = Math.max(1, Number(first?.pagination?.total_pages ?? 1))

    for (let page = 2; page <= lastPage; page += 1) {
      const next = await purchaseInvoiceService.getAll({
        supplier_id: invoice.supplier_id,
        status: 'posted',
        page,
        per_page: 100,
      })
      rows.push(...(next?.items ?? []))
    }

    paymentInvoices.value = rows.filter((row) =>
      row.status === 'posted'
      && Number(row.supplier_id) === Number(invoice.supplier_id)
      && Number(row.outstanding_amount) > 0
    )

    if (!paymentInvoices.value.some((row) => row.id === invoice.id)) {
      paymentInvoices.value.unshift(invoice)
    }
    selectedPaymentInvoiceIds.value = paymentInvoices.value.map((row) => row.id)
    invoicePaymentDraft.amount = selectedPaymentOutstanding.value.toFixed(2)
  } catch (error) {
    paymentInvoices.value = [invoice]
    selectedPaymentInvoiceIds.value = [invoice.id]
    invoicePaymentDraft.amount = Number(invoice.outstanding_amount).toFixed(2)
    toast.error(getApiErrorMessage(error, 'Gagal memuat seluruh invoice supplier. Hanya invoice yang sedang dibuka yang tersedia.'))
  } finally {
    paymentInvoicesLoading.value = false
  }
}

function closeInvoicePaymentForm(): void {
  if (invoicePaymentSaving.value || paymentInvoicesLoading.value) return
  showPaymentForm.value = false
  selectedInvoice.value = null
  paymentInvoices.value = []
  selectedPaymentInvoiceIds.value = []
}

async function submitInvoicePayment(): Promise<void> {
  const invoice = selectedInvoice.value
  const amountRaw = invoicePaymentDraft.amount.trim()
  const amount = Number(amountRaw)
  if (!invoice || invoicePaymentSaving.value) return
  if (!Number.isFinite(amount) || amount <= 0) {
    toast.error('Nominal pembayaran harus lebih besar dari nol.')
    return
  }
  if (selectedPaymentInvoiceIds.value.length === 0 || paymentAllocationPreview.value.length === 0) {
    toast.error('Pilih minimal satu invoice yang masih memiliki sisa tagihan.')
    return
  }

  invoicePaymentSaving.value = true
  try {
    const result = await purchaseInvoiceService.createPaymentForInvoices({
      supplier_id: invoice.supplier_id,
      payment_date: invoicePaymentDraft.payment_date,
      amount: amountRaw,
      payment_method: invoicePaymentDraft.payment_method,
      idempotency_key: invoicePaymentIdempotencyKey.value,
      allocations: paymentAllocationPreview.value.map(({ purchase_invoice_id, amount: allocationAmount }) => ({
        purchase_invoice_id,
        amount: allocationAmount,
      })),
      reference_number: invoicePaymentDraft.reference_number.trim() || null,
      notes: invoicePaymentDraft.notes.trim() || null,
    })
    toast.success(`Pembayaran ${result?.payment_number ?? ''} berhasil dicatat dan dialokasikan ke ${result?.allocations?.length ?? 0} invoice.`)
    showPaymentForm.value = false
    selectedInvoice.value = null
    paymentInvoices.value = []
    selectedPaymentInvoiceIds.value = []
    await loadInvoices(pagination.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal mencatat pembayaran invoice.'))
  } finally {
    invoicePaymentSaving.value = false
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
    await printerConfigurationService.printPdfForPurpose('invoice', blob, printWindow)
  } catch (error) {
    printWindow.close()
    toast.error(getApiErrorMessage(error, 'Gagal menyiapkan PDF invoice pembelian.'))
  } finally {
    exporting.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadSuppliers(), loadInvoices(1), loadExpenseAccounts()])
  const requestedInvoiceId = Number(route.query.open_invoice)
  if (Number.isInteger(requestedInvoiceId) && requestedInvoiceId > 0) {
    await openInvoiceDetail({ id: requestedInvoiceId } as PurchaseInvoice)
    const nextQuery = { ...route.query }
    delete nextQuery.open_invoice
    await router.replace({ query: nextQuery })
  }
})
</script>

<template>
  <div class="min-w-0">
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
          Dari GR
        </button>
        <button
          type="button"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          :disabled="loading || exporting || saving || loadingProducts"
          @click="openStockManualForm"
        >
          Barang Manual
        </button>
        <button
          type="button"
          class="rounded-lg border border-primary-200 bg-primary-50 px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-100 disabled:opacity-50 dark:border-primary-900 dark:bg-primary-950/30 dark:text-primary-300"
          :disabled="loading || exporting || saving"
          @click="openExpenseCreateForm"
        >
          Invoice Biaya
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
                    v-if="invoice.status === 'posted' && Number(invoice.outstanding_amount) > 0"
                    type="button"
                    class="rounded-lg bg-primary-50 px-2.5 py-1.5 text-xs font-semibold text-primary-700 transition hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-primary-500/10 dark:text-primary-300 dark:hover:bg-primary-500/20"
                    :disabled="paymentInvoicesLoading || invoicePaymentSaving"
                    @click="openPaymentForm(invoice)"
                  >
                    Bayar
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    :disabled="loadingDetail"
                    @click="openInvoiceDetail(invoice)"
                  >
                    Detail
                  </button>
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

    <PurchaseStockInvoiceCreateModal
      :show="showStockManualForm"
      :suppliers="suppliers"
      :products="products"
      :loading-products="loadingProducts"
      :saving="saving"
      :format-currency="formatCurrency"
      @close="closeStockManualForm"
      @submit="submitManualStockInvoice"
    />
    <PurchaseExpenseInvoiceCreateModal
      :show="showExpenseCreateForm"
      :suppliers="suppliers"
      :accounts="expenseAccounts"
      :saving="saving"
      :format-currency="formatCurrency"
      @close="closeExpenseCreateForm"
      @submit="submitExpenseInvoice"
    />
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
  <BaseModal
    :open="showPaymentForm"
    title="Bayar Supplier"
    description="Pembayaran baru akan langsung dialokasikan ke invoice ini."
    max-width="lg"
    :centered="true"
    :close-on-backdrop="false"
    :close-on-escape="false"
    :busy="invoicePaymentSaving"
    @close="closeInvoicePaymentForm"
  >
    <form class="space-y-4" @submit.prevent="submitInvoicePayment">
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/60">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><div class="text-xs text-slate-500">Supplier</div><div class="mt-1 font-semibold">{{ selectedInvoice?.supplier_name || '-' }}</div></div>
          <div><div class="text-xs text-slate-500">Invoice pemicu</div><div class="mt-1 font-semibold">{{ selectedInvoice?.invoice_number || '-' }}</div></div>
          <div><div class="text-xs text-slate-500">Invoice dipilih</div><div class="mt-1 font-semibold">{{ selectedPaymentInvoiceIds.length }}</div></div>
          <div><div class="text-xs text-slate-500">Total outstanding terpilih</div><div class="mt-1 font-semibold text-primary-700 dark:text-primary-300">{{ formatCurrency(selectedPaymentOutstanding) }}</div></div>
        </div>
        <div class="mt-4 flex items-center justify-between gap-2">
          <div>
            <div class="font-semibold">Invoice supplier yang akan dibayar</div>
            <div class="mt-1 text-xs text-slate-500">Supplier sudah dikunci mengikuti invoice yang dibuka.</div>
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-primary-700 dark:text-primary-300">
            <input type="checkbox" :checked="paymentInvoices.length > 0 && selectedPaymentInvoiceIds.length === paymentInvoices.length" :disabled="paymentInvoicesLoading || paymentInvoices.length === 0 || invoicePaymentSaving" class="rounded border-slate-300 text-primary-600 focus:ring-primary-500" @change="toggleAllPaymentInvoices(($event.target as HTMLInputElement).checked)" />
            Pilih semua
          </label>
        </div>
        <div v-if="paymentInvoicesLoading" class="py-4 text-center text-sm text-slate-500">Memuat seluruh invoice supplier...</div>
        <div v-else-if="paymentInvoices.length === 0" class="py-4 text-center text-sm text-slate-500">Tidak ada invoice outstanding untuk supplier ini.</div>
        <div v-else class="mt-3 max-h-52 space-y-2 overflow-y-auto">
          <label v-for="candidate in paymentInvoices" :key="candidate.id" class="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
            <input v-model="selectedPaymentInvoiceIds" type="checkbox" :value="candidate.id" :disabled="invoicePaymentSaving" class="mt-1 rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-medium">{{ candidate.invoice_number }}</span>
                <span class="font-semibold">{{ formatCurrency(candidate.outstanding_amount ?? 0) }}</span>
              </span>
              <span class="mt-1 block text-xs text-slate-500">Invoice {{ candidate.invoice_date }} · Jatuh tempo {{ candidate.due_date || '-' }}</span>
            </span>
          </label>
        </div>
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Tanggal pembayaran
          <input v-model="invoicePaymentDraft.payment_date" type="date" required :disabled="invoicePaymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Nominal pembayaran (Rp)
          <input v-model="invoicePaymentDraft.amount" type="number" min="0.01" step="0.01" required :disabled="invoicePaymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Metode pembayaran
          <select v-model="invoicePaymentDraft.payment_method" required :disabled="invoicePaymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
            <option value="transfer">Transfer bank</option><option value="cash">Tunai</option><option value="debit">Debit</option><option value="credit">Kartu kredit</option>
          </select>
        </label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Nomor referensi
          <input v-model="invoicePaymentDraft.reference_number" type="text" maxlength="100" :disabled="invoicePaymentSaving" placeholder="Nomor bukti transfer (opsional)" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        </label>
      </div>
      <BaseTextarea v-model="invoicePaymentDraft.notes" label="Catatan" placeholder="Catatan pembayaran (opsional)" :rows="2" :disabled="invoicePaymentSaving" :maxlength="500" />
      <div class="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <p>Supplier otomatis mengikuti invoice yang dibuka. Nomor pembayaran dibuat oleh server. Alokasi mengikuti jatuh tempo terdekat, kemudian tanggal invoice.</p>
        <p class="mt-1">Total dialokasikan: <strong>{{ formatCurrency(paymentAllocatedTotal) }}</strong>.</p>
        <p v-if="paymentAdvanceAmount > 0" class="mt-1 text-amber-700 dark:text-amber-300">Sisa {{ formatCurrency(paymentAdvanceAmount) }} akan dicatat sebagai uang muka supplier.</p>
      </div>
      <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
        <BaseButton variant="secondary" :disabled="invoicePaymentSaving" @click="closeInvoicePaymentForm">Batal</BaseButton>
        <BaseButton type="submit" :loading="invoicePaymentSaving" :disabled="paymentInvoicesLoading || selectedPaymentInvoiceIds.length === 0 || !invoicePaymentDraft.payment_date || Number(invoicePaymentDraft.amount) <= 0">Simpan Pembayaran</BaseButton>
      </div>
    </form>
  </BaseModal>
  <BaseModal
    :open="showDetailForm"
    title="Detail Invoice Pembelian"
    description="Rincian tagihan dan pembayaran supplier."
    max-width="xl"
    :centered="true"
    :close-on-backdrop="false"
    @close="showDetailForm = false"
  >
    <div v-if="detailInvoice" class="space-y-4">
      <div class="flex justify-end"><PrintDocumentButton :renderer="renderProcurementDocument" :document="printInvoiceDocument" purpose="invoice" label="Cetak invoice" /></div>
      <div class="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/60 sm:grid-cols-2">
        <div><div class="text-xs text-slate-500">Nomor invoice</div><div class="mt-1 font-semibold">{{ detailInvoice.invoice_number }}</div></div>
        <div><div class="text-xs text-slate-500">Supplier</div><div class="mt-1 font-semibold">{{ detailInvoice.supplier_name || '-' }}</div></div>
        <div><div class="text-xs text-slate-500">Tanggal invoice</div><div class="mt-1">{{ detailInvoice.invoice_date }}</div></div>
        <div><div class="text-xs text-slate-500">Jatuh tempo</div><div class="mt-1">{{ detailInvoice.due_date || '-' }}</div></div>
        <div><div class="text-xs text-slate-500">Total invoice</div><div class="mt-1 font-semibold">{{ formatCurrency(detailInvoice.total_amount) }}</div></div>
        <div><div class="text-xs text-slate-500">Sudah dibayar</div><div class="mt-1">{{ formatCurrency(detailInvoice.allocated_payment_amount ?? 0) }}</div></div>
        <div><div class="text-xs text-slate-500">Kredit retur</div><div class="mt-1 font-semibold text-amber-700 dark:text-amber-300">{{ formatCurrency(detailInvoice.return_credit_amount ?? 0) }}</div></div>
        <div><div class="text-xs text-slate-500">Sisa tagihan</div><div class="mt-1 font-semibold text-primary-700 dark:text-primary-300">{{ formatCurrency(detailInvoice.outstanding_amount ?? 0) }}</div></div>
        <div><div class="text-xs text-slate-500">Status</div><div class="mt-1 font-semibold">{{ detailInvoice.status }}</div></div>
      </div>
      <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 text-left dark:bg-slate-800">
            <tr><th class="px-3 py-2">Akun / Item</th><th class="px-3 py-2 text-right">Qty</th><th class="px-3 py-2 text-right">Harga</th><th class="px-3 py-2 text-right">Total</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="(line, index) in detailInvoice.items || []" :key="line.id ?? index">
              <td class="px-3 py-2"><div class="font-medium">{{ line.line_type === 'expense' ? (line.account_code ? line.account_code + ' · ' : '') + (line.account_name || 'Akun beban') : (line.product_name || ('Produk #' + line.product_id)) }}</div><div class="text-xs text-slate-500">{{ line.line_type === 'expense' ? (line.description || line.notes || '-') : (line.unit_name || '-') }}</div><div v-if="line.receipt_allocations?.length" class="mt-1 flex flex-wrap gap-1"><span v-for="allocation in line.receipt_allocations" :key="allocation.id ?? allocation.goods_receipt_item_id" class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ allocation.receipt_number || ('GR #' + allocation.goods_receipt_id) }} · {{ formatNumber(allocation.quantity_base_allocated) }}</span></div></td>
              <td class="px-3 py-2 text-right">{{ line.line_type === 'expense' ? '-' : formatNumber(line.quantity) }}</td>
              <td class="px-3 py-2 text-right">{{ formatCurrency(line.unit_price) }}</td>
              <td class="px-3 py-2 text-right">{{ formatCurrency(line.total_amount ?? 0) }}</td>
            </tr>
            <tr v-if="!detailInvoice.items?.length"><td colspan="4" class="px-3 py-5 text-center text-slate-500">Detail item tidak tersedia.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
    <template #footer>
      <BaseButton
        v-if="detailInvoice?.status === 'draft' && detailInvoice.source_type !== 'expense' && (detailInvoice.items?.length ?? 0) > 0 && !detailInvoice.items?.some(item => (item.receipt_allocations?.length ?? 0) > 0)"
        variant="secondary"
        :loading="linkingReceipts"
        :disabled="linkingReceipts"
        @click="linkInvoiceToAvailableReceipts"
      >
        Hubungkan ke GR (otomatis)
      </BaseButton>
      <BaseButton variant="secondary" @click="showDetailForm = false">Tutup</BaseButton>
      <BaseButton v-if="detailInvoice?.status === 'posted' && Number(detailInvoice.outstanding_amount) > 0" @click="payFromInvoiceDetail">
        Bayar Supplier
      </BaseButton>
    </template>
  </BaseModal>
  </div>
</template>
