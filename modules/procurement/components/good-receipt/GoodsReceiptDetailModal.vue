<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, AlertCircle, Package, RefreshCw, StickyNote, Wallet, LoaderCircle } from '@lucide/vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

import GoodsReceiptHeader from './detail/GoodsReceiptHeader.vue'
import GoodsReceiptSummary from './detail/GoodsReceiptSummary.vue'
import GoodsReceiptInfoSection from './detail/GoodsReceiptInfoSection.vue'
import GoodsReceiptItemsTable from './detail/GoodsReceiptItemsTable.vue'
import GoodsReceiptBatchList from './detail/GoodsReceiptBatchList.vue'
import GoodsReceiptBatchModal from '../GoodsReceiptBatchModal.vue'

import goodsReceiptService, { type GoodsReceiptPostPayload } from '../../services/goodsReceiptService'
import purchaseOrderService from '../../services/purchaseOrderService'
import purchaseInvoiceService from '../../services/puchaseInvoiceService'

import type { GoodsReceipt } from '../../types/goodsReceipt'
import type { PurchaseInvoice } from '../../types/purchaseInvoice'

import { useToast } from '@/shared/composables/useToast'
import { useConfirm } from '@/shared/composables/useConfirm'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderProcurementDocument } from '@/modules/procurement/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()
const { confirm } = useConfirm()

const props = defineProps<{
  receiptId: number
  startPosting?: boolean
  onBack?: () => void | Promise<void>
}>()

const emit = defineEmits<{
  select: [id: number]
  close: []
}>()

const receipt = ref<GoodsReceipt | null>(null)
const loading = ref(false)
const posting = ref(false)
const creatingInvoice = ref(false)
const supplierInvoiceNumber = ref('')
const createdInvoice = ref<{
  id: number
  invoice_number: string
  supplier_invoice_number: string
  status: 'draft'
} | null>(null)
const linkedInvoices = ref<Array<{
  id: number
  invoice_number: string
  supplier_invoice_number?: string | null
  supplier_name: string
  invoice_date: string
  due_date?: string | null
  status: 'draft' | 'verified' | 'posted' | 'void'
  total_amount: string | number
  allocated_quantity_base: string | number
  relevant_item_count?: number
}>>([])
const invoiceSearch = ref('')
const invoiceLookupOpen = ref(false)
const invoiceLookupLoading = ref(false)
let linkedInvoiceRequestSequence = 0

const invoiceAvailability = ref<'loading' | 'available' | 'pending' | 'exhausted' | 'error'>('loading')
let invoiceAvailabilityRequestSequence = 0
const returning = ref(false)
const showBatchForm = ref(false)
const loadError = ref('')

interface PurchaseOrderFinancialSummary {
  id: number
  supplier_id: number
  supplier_name: string
  received_amount: string
  invoiced_amount: string
  paid_amount: string
  outstanding_amount: string
  unbilled_received_amount: string
}

const financial = ref<PurchaseOrderFinancialSummary | null>(null)
const financialLoading = ref(false)
const financialError = ref('')
const showPaymentForm = ref(false)
const paymentInvoicesLoading = ref(false)
const paymentSaving = ref(false)
const paymentIdempotencyKey = ref(crypto.randomUUID())
const paymentInvoices = ref<PurchaseInvoice[]>([])
const selectedPaymentInvoiceIds = ref<number[]>([])
const paymentDraft = ref({ payment_date: '', amount: '', payment_method: 'transfer', reference_number: '', notes: '' })
let requestSequence = 0
let financialRequestSequence = 0
let paymentRequestSequence = 0

watch(
  () => [
    paymentDraft.value.payment_date,
    paymentDraft.value.amount,
    paymentDraft.value.payment_method,
    paymentDraft.value.reference_number,
    paymentDraft.value.notes,
    selectedPaymentInvoiceIds.value.join(','),
  ],
  () => {
    if (!paymentSaving.value) paymentIdempotencyKey.value = crypto.randomUUID()
  }
)

const receiptItems = computed(() => receipt.value?.items ?? [])
const printDocument = computed<PrintDocumentData>(() => ({
  title: 'Goods Receipt',
  number: receipt.value?.receipt_number ?? '—',
  date: receipt.value?.received_date ?? '—',
  status: receipt.value?.status ?? '—',
  partyLabel: 'Supplier',
  partyName: receipt.value?.supplier_name ?? '—',
  metadata: [
    { label: 'Nomor PO', value: receipt.value?.order_number ?? '—' },
    { label: 'Nomor surat supplier', value: receipt.value?.supplier_delivery_number ?? '—' },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' },
    { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Barang' },
    { key: 'quantity', label: 'Diterima', align: 'right' },
    { key: 'unit', label: 'Satuan' },
    { key: 'cost', label: 'Harga satuan', align: 'right' },
  ],
  rows: receiptItems.value.map((item, index) => ({
    no: index + 1, sku: item.sku ?? '—', product: item.product_name ?? '—',
    quantity: item.quantity_received, unit: item.unit_abbreviation ?? item.unit_name ?? '—',
    cost: formatMoney(item.unit_cost),
  })),
  notes: receipt.value?.notes,
}))

const isDraft = computed(() => receipt.value?.status === 'draft')
const selectedPaymentInvoices = computed(() => {
  const selected = new Set(selectedPaymentInvoiceIds.value)
  return paymentInvoices.value.filter((invoice) => selected.has(invoice.id))
    .sort((a, b) => (a.due_date || a.invoice_date).localeCompare(b.due_date || b.invoice_date) || a.id - b.id)
})
const paymentAllocationPreview = computed(() => {
  let remaining = Math.max(0, Math.round((Number(paymentDraft.value.amount) || 0) * 100))
  return selectedPaymentInvoices.value.flatMap((invoice) => {
    const outstanding = Math.max(0, Math.round(Number(invoice.outstanding_amount || 0) * 100))
    const allocated = Math.min(outstanding, remaining)
    remaining -= allocated
    return allocated > 0 ? [{ purchase_invoice_id: invoice.id, amount: (allocated / 100).toFixed(2) }] : []
  })
})
const paymentAllocatedCents = computed(() => paymentAllocationPreview.value.reduce((total, item) => total + Math.round(Number(item.amount) * 100), 0))
const financialStatus = computed(() => {
  if (!financial.value) return 'unknown'
  const invoiced = Number(financial.value.invoiced_amount || 0)
  const received = Number(financial.value.received_amount || 0)
  const unbilledReceived = Number(financial.value.unbilled_received_amount || 0)
  const paid = Number(financial.value.paid_amount || 0)
  const outstanding = Number(financial.value.outstanding_amount || 0)

  // Invoice yang sudah lunas tidak menutup penerimaan PO yang belum ditagihkan.
  if (unbilledReceived > 0 && invoiced > 0) return 'partially_invoiced'
  if (invoiced <= 0) return received > 0 ? 'not_invoiced' : 'not_received'
  if (outstanding <= 0) return 'paid'
  return paid > 0 ? 'partial' : 'unpaid'
})
const financialStatusLabel = computed(() => ({
  unknown: 'Tidak tersedia',
  not_received: 'Belum ada penerimaan',
  not_invoiced: 'Menunggu invoice',
  partially_invoiced: 'Sebagian belum ditagihkan',
  unpaid: 'Belum dibayar',
  partial: 'DP / Dibayar sebagian',
  paid: 'Lunas',
}[financialStatus.value] ?? 'Tidak tersedia'))
const formatMoney = (value: string | number | null | undefined): string => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(Number(value || 0))
const localToday = (): string => { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 10) }

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (
      error as {
        response?: {
          data?: {
            message?: string
          }
        }
      }
    ).response

    if (response?.data?.message) {
      return response.data.message
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

async function loadDetail(): Promise<void> {
  const currentRequest = ++requestSequence

  loading.value = true
  loadError.value = ''

  try {
    const result = await goodsReceiptService.getById(props.receiptId)

    if (currentRequest !== requestSequence) return

    receipt.value = result ?? null

    if (!receipt.value) {
      showBatchForm.value = false
      loadError.value = 'Data Goods Receipt tidak ditemukan.'
      return
    }

    // Aksi dari riwayat PO langsung membuka alokasi lot/serial setelah detail valid.
    showBatchForm.value = Boolean(
      props.startPosting &&
      receipt.value.status === 'draft' &&
      receipt.value.items?.length
    )
    void loadFinancialSummary()
    void loadInvoiceAvailability()
  } catch (error: unknown) {
    if (currentRequest !== requestSequence) return

    receipt.value = null
    loadError.value = getErrorMessage(error, 'Gagal memuat detail Goods Receipt.')

    toast.error(loadError.value)
  } finally {
    if (currentRequest === requestSequence) {
      loading.value = false
    }
  }
}

async function loadFinancialSummary(): Promise<void> {
  const currentRequest = ++financialRequestSequence
  const orderId = receipt.value?.purchase_order_id
  financial.value = null
  financialError.value = ''
  if (!orderId) return
  financialLoading.value = true
  try {
    const result = await purchaseOrderService.getPaymentMonitoringDetail(orderId)
    if (currentRequest !== financialRequestSequence) return
    financial.value = result ? {
      id: result.id, supplier_id: result.supplier_id, supplier_name: result.supplier_name,
      received_amount: result.received_amount, invoiced_amount: result.invoiced_amount,
      paid_amount: result.paid_amount, outstanding_amount: result.outstanding_amount,
      unbilled_received_amount: result.unbilled_received_amount,
    } : null
    if (!financial.value) financialError.value = 'Ringkasan keuangan PO tidak tersedia.'
  } catch (error: unknown) {
    if (currentRequest !== financialRequestSequence) return
    financialError.value = getErrorMessage(error, 'Gagal memuat status keuangan PO.')
  } finally {
    if (currentRequest === financialRequestSequence) financialLoading.value = false
  }
}

async function loadLinkedInvoices(search = ''): Promise<void> {
  const current = receipt.value
  const requestId = ++linkedInvoiceRequestSequence
  linkedInvoices.value = []
  if (!current) return
  invoiceLookupLoading.value = true
  try {
    const rows = await purchaseInvoiceService.getInvoicesForReceipt(current.id, search)
    if (requestId !== linkedInvoiceRequestSequence || Number(receipt.value?.id) !== Number(current.id)) return
    linkedInvoices.value = rows ?? []
  } catch (error: unknown) {
    if (requestId === linkedInvoiceRequestSequence) toast.error(getErrorMessage(error, 'Gagal memuat invoice supplier terkait GR.'))
  } finally {
    if (requestId === linkedInvoiceRequestSequence) invoiceLookupLoading.value = false
  }
}

function closeInvoiceLookup(): void {
  invoiceLookupOpen.value = false
}

type InvoiceProcessStep = 'verify' | 'post'
type InvoiceProcessState = 'idle' | 'running' | 'success' | 'error'

const invoiceActionId = ref<number | null>(null)
const invoiceProcessOpen = ref(false)
const invoiceProcessState = ref<InvoiceProcessState>('idle')
const invoiceProcessStep = ref<InvoiceProcessStep>('verify')
const invoiceProcessInvoice = ref<(typeof linkedInvoices.value)[number] | null>(null)
const invoiceProcessError = ref('')

async function refreshInvoiceContext(invoiceId: number): Promise<void> {
  const currentReceiptId = receipt.value?.id
  if (!currentReceiptId) throw new Error('Detail Goods Receipt tidak tersedia untuk memuat ulang status invoice.')

  const rows = await purchaseInvoiceService.getInvoicesForReceipt(currentReceiptId, invoiceSearch.value)
  linkedInvoices.value = rows ?? []
  const refreshedInvoice = linkedInvoices.value.find(item => Number(item.id) === Number(invoiceId))
  if (refreshedInvoice?.status !== 'posted') {
    throw new Error('Posting sudah dikirim, tetapi status posted belum terkonfirmasi dari server. Muat ulang daftar invoice sebelum mencoba kembali.')
  }

  await Promise.all([
    loadDetail(),
    loadFinancialSummary(),
    loadInvoiceAvailability(),
  ])
}

function closeInvoiceProcess(): void {
  if (invoiceProcessState.value === 'running') return
  invoiceProcessOpen.value = false
  invoiceProcessInvoice.value = null
  invoiceProcessError.value = ''
  invoiceProcessState.value = 'idle'
}

async function advanceLinkedInvoice(invoice: (typeof linkedInvoices.value)[number]): Promise<void> {
  if (invoiceActionId.value !== null || invoiceProcessOpen.value) return
  if (invoice.status !== 'draft' && invoice.status !== 'verified') return

  const confirmed = await confirm({
    title: 'Gunakan Nomor & Posting Invoice',
    message: `Lanjutkan proses invoice ${invoice.supplier_invoice_number || invoice.invoice_number}? Invoice draft akan diverifikasi terlebih dahulu, lalu langsung diposting. Setelah posting, invoice masuk ke hutang supplier dan pencatatan akuntansi sesuai konfigurasi.`,
    confirmText: 'Proses & Posting',
    cancelText: 'Periksa Kembali',
    variant: 'primary',
    closeOnBackdrop: false,
  })
  if (!confirmed) return

  invoiceActionId.value = invoice.id
  invoiceProcessInvoice.value = invoice
  invoiceProcessStep.value = invoice.status === 'draft' ? 'verify' : 'post'
  invoiceProcessState.value = 'running'
  invoiceProcessError.value = ''
  invoiceProcessOpen.value = true

  try {
    if (invoice.status === 'draft') {
      await purchaseInvoiceService.verify(invoice.id)
      invoiceProcessStep.value = 'post'
    }

    await purchaseInvoiceService.post(invoice.id)
    await refreshInvoiceContext(invoice.id)
    // Biarkan hasil akhir tetap tampil sampai pengguna mengonfirmasi untuk kembali ke GR.
    invoiceProcessState.value = 'success'
  } catch (error: unknown) {
    invoiceProcessError.value = getErrorMessage(error, 'Proses invoice gagal.')
    invoiceProcessState.value = 'error'
    await Promise.all([loadLinkedInvoices(invoiceSearch.value), loadDetail(), loadFinancialSummary(), loadInvoiceAvailability()])
  } finally {
    invoiceActionId.value = null
  }
}

function toggleInvoiceLookup(): void {
  invoiceLookupOpen.value = !invoiceLookupOpen.value
  if (invoiceLookupOpen.value) {
    void loadLinkedInvoices(invoiceSearch.value)
  }
}

function searchLinkedInvoices(): void {
  if (!invoiceLookupLoading.value) void loadLinkedInvoices(invoiceSearch.value)
}

async function loadInvoiceAvailability(): Promise<void> {
  const currentRequest = ++invoiceAvailabilityRequestSequence
  const current = receipt.value
  invoiceAvailability.value = 'loading'
  if (!current || current.status !== 'posted') {
    invoiceAvailability.value = 'exhausted'
    return
  }
  const supplierId = Number((current as GoodsReceipt & { supplier_id?: number }).supplier_id)
  if (!Number.isInteger(supplierId) || supplierId < 1) {
    invoiceAvailability.value = 'error'
    return
  }
  try {
    const candidates = await purchaseInvoiceService.getAvailableReceipts(supplierId)
    if (currentRequest !== invoiceAvailabilityRequestSequence || Number(receipt.value?.id) !== Number(current.id)) return
    const candidate = (candidates ?? []).find(item => Number(item.id) === Number(current.id))
    const items = candidate?.items ?? []
    const hasRemaining = items.some(item => Number(item.remaining_quantity_base) > 0)
    const hasPendingInvoiceAllocation = items.some(item => Number(item.pending_invoice_quantity_base ?? 0) > 0)
    const hasPostedInvoiceAllocation = items.some(item => Number(item.posted_invoice_quantity_base ?? 0) > 0)
    invoiceAvailability.value = hasRemaining
      ? 'available'
      : hasPendingInvoiceAllocation
        ? 'pending'
        : hasPostedInvoiceAllocation
          ? 'exhausted'
          : 'exhausted'
  } catch {
    if (currentRequest === invoiceAvailabilityRequestSequence) invoiceAvailability.value = 'error'
  }
}

async function openSupplierPayment(): Promise<void> {
  const summary = financial.value
  if (!receipt.value || receipt.value.status !== 'posted' || !summary || Number(summary.outstanding_amount) <= 0 || paymentInvoicesLoading.value || paymentSaving.value) return
  const currentRequest = ++paymentRequestSequence
  paymentIdempotencyKey.value = crypto.randomUUID()
  showPaymentForm.value = true
  paymentInvoicesLoading.value = true
  paymentInvoices.value = []
  selectedPaymentInvoiceIds.value = []
  paymentDraft.value = { payment_date: localToday(), amount: '', payment_method: 'transfer', reference_number: '', notes: '' }
  try {
    const first = await purchaseInvoiceService.getAll({ supplier_id: summary.supplier_id, status: 'posted', page: 1, per_page: 100 })
    if (currentRequest !== paymentRequestSequence) return
    const rows = [...(first?.items ?? [])]
    const lastPage = Math.max(1, Number(first?.pagination?.total_pages ?? 1))
    for (let page = 2; page <= lastPage; page += 1) {
      const next = await purchaseInvoiceService.getAll({ supplier_id: summary.supplier_id, status: 'posted', page, per_page: 100 })
      if (currentRequest !== paymentRequestSequence) return
      rows.push(...(next?.items ?? []))
    }
    paymentInvoices.value = rows.filter((invoice) => invoice.purchase_order_id === summary.id && invoice.status === 'posted' && Number(invoice.outstanding_amount || 0) > 0)
    selectedPaymentInvoiceIds.value = paymentInvoices.value.map((invoice) => invoice.id)
    const cents = paymentInvoices.value.reduce((total, invoice) => total + Math.max(0, Math.round(Number(invoice.outstanding_amount || 0) * 100)), 0)
    paymentDraft.value.amount = (cents / 100).toFixed(2)
    if (paymentInvoices.value.length === 0) {
      showPaymentForm.value = false
      toast.error('Belum ada invoice PO yang sudah diposting dan memiliki sisa tagihan. Buat serta posting invoice terlebih dahulu.')
    }
  } catch (error: unknown) {
    if (currentRequest !== paymentRequestSequence) return
    showPaymentForm.value = false
    toast.error(getErrorMessage(error, 'Gagal memuat invoice untuk pembayaran supplier.'))
  } finally {
    if (currentRequest === paymentRequestSequence) paymentInvoicesLoading.value = false
  }
}

function closeSupplierPayment(): void {
  if (paymentSaving.value || paymentInvoicesLoading.value) return
  paymentRequestSequence += 1
  showPaymentForm.value = false
  paymentInvoices.value = []
  selectedPaymentInvoiceIds.value = []
}

async function createInvoiceFromReceipt(): Promise<void> {
  const current = receipt.value
  if (!current || current.status !== 'posted' || creatingInvoice.value) return
  const supplierId = Number((current as GoodsReceipt & { supplier_id?: number }).supplier_id)
  if (!Number.isInteger(supplierId) || supplierId < 1) {
    toast.error('Supplier pada Goods Receipt tidak tersedia. Muat ulang detail GR terlebih dahulu.')
    return
  }
  const externalInvoiceNumber = supplierInvoiceNumber.value.trim()
  if (!externalInvoiceNumber) {
    toast.error('Nomor invoice asli dari supplier wajib diisi sebelum membuat draft invoice.')
    return
  }
  creatingInvoice.value = true
  try {
    const candidates = await purchaseInvoiceService.getAvailableReceipts(supplierId)
    const candidate = (candidates ?? []).find(item => Number(item.id) === Number(current.id))
    const items = (candidate?.items ?? []).filter(item => Number(item.remaining_quantity_base) > 0)
    if (!candidate || items.length === 0) {
      toast.error('Tidak ada kuantitas GR yang tersisa untuk ditagihkan. GR mungkin sudah seluruhnya ditautkan ke invoice.')
      return
    }
    const invoiceDate = localToday()
    const created = await purchaseInvoiceService.create({
      source_type: candidate.purchase_order_id ? 'purchase_order' : 'direct',
      purchase_order_id: candidate.purchase_order_id,
      supplier_id: supplierId,
      supplier_invoice_number: externalInvoiceNumber,
      invoice_date: invoiceDate,
      discount_amount: '0',
      tax_amount: '0',
      other_charges: '0',
      notes: 'Draft dibuat dari Goods Receipt ' + current.receipt_number,
      items: items.map(item => {
        const factor = Number(item.conversion_factor) || 1
        const quantityBase = Number(item.remaining_quantity_base)
        return {
          purchase_order_item_id: item.purchase_order_item_id,
          product_id: item.product_id,
          unit_id: item.unit_id,
          quantity: (quantityBase / factor).toFixed(3),
          conversion_factor: String(factor),
          unit_price: String(item.unit_cost),
          discount_amount: '0',
          tax_amount: '0',
          receipt_allocations: [{
            goods_receipt_item_id: item.goods_receipt_item_id,
            quantity_base_allocated: quantityBase.toFixed(3),
          }],
        }
      }),
    })
    if (!created?.id || !created.invoice_number) throw new Error('Server tidak mengembalikan draft invoice yang valid.')
    supplierInvoiceNumber.value = ''
    createdInvoice.value = {
      id: Number(created.id),
      invoice_number: created.invoice_number,
      supplier_invoice_number: externalInvoiceNumber,
      status: 'draft',
    }

    // Keep the operator in this GR context. Refresh every dependent projection
    // so the newly-created allocation is immediately visible and cannot be
    // mistaken for a failed or unfinished submission.
    invoiceSearch.value = externalInvoiceNumber
    invoiceLookupOpen.value = true
    await loadDetail()
    await Promise.all([
      loadLinkedInvoices(externalInvoiceNumber),
      loadFinancialSummary(),
      loadInvoiceAvailability(),
    ])
    toast.success('Draft invoice ' + created.invoice_number + ' berhasil dibuat dan sudah ditautkan ke GR ini. Lanjutkan verifikasi di menu Invoice Pembelian.')
  } catch (error: unknown) {
    toast.error(getErrorMessage(error, 'Gagal membuat draft invoice dari Goods Receipt.'))
  } finally {
    creatingInvoice.value = false
  }
}

async function submitSupplierPayment(): Promise<void> {
  const summary = financial.value
  const cents = Math.round((Number(paymentDraft.value.amount) || 0) * 100)
  if (!summary || paymentSaving.value) return
  if (!paymentDraft.value.payment_date || !Number.isSafeInteger(cents) || cents <= 0) {
    toast.error('Tanggal dan nominal pembayaran wajib diisi dengan benar.')
    return
  }
  if (selectedPaymentInvoiceIds.value.length === 0 || paymentAllocationPreview.value.length === 0 || paymentAllocatedCents.value !== cents) {
    toast.error('Nominal pembayaran melebihi total sisa invoice yang dipilih atau belum ada invoice yang dipilih.')
    return
  }
  paymentSaving.value = true
  try {
    const result = await purchaseInvoiceService.createPaymentForInvoices({
      supplier_id: summary.supplier_id, payment_date: paymentDraft.value.payment_date,
      amount: (cents / 100).toFixed(2), payment_method: paymentDraft.value.payment_method,
      idempotency_key: paymentIdempotencyKey.value,
      allocations: paymentAllocationPreview.value,
      reference_number: paymentDraft.value.reference_number.trim() || null,
      notes: paymentDraft.value.notes.trim() || null,
    })
    if (!result?.payment_id) throw new Error('Server tidak mengembalikan bukti pembayaran.')
    toast.success('Pembayaran ' + result.payment_number + ' berhasil dicatat dan diproses melalui Finance serta jurnal akuntansi.')
    showPaymentForm.value = false
    paymentInvoices.value = []
    selectedPaymentInvoiceIds.value = []
    await loadFinancialSummary()
  } catch (error: unknown) {
    toast.error(getErrorMessage(error, 'Gagal mencatat pembayaran supplier.'))
  } finally {
    paymentSaving.value = false
  }
}
async function handleBack(): Promise<void> {
  if (posting.value || returning.value) return

  if (showBatchForm.value) {
    closeBatchForm()
    return
  }

  if (!props.onBack) return

  returning.value = true

  try {
    await props.onBack()
  } catch (error: unknown) {
    toast.error(getErrorMessage(error, 'Gagal kembali ke tampilan sebelumnya.'))
  } finally {
    returning.value = false
  }
}

function openBatchForm(): void {
  if (!receipt.value || receipt.value.status !== 'draft' || !receipt.value.items?.length || posting.value) {
    return
  }

  showBatchForm.value = true
}

function closeBatchForm(): void {
  if (posting.value) return

  showBatchForm.value = false
}

async function handleBatchPosting(payload: GoodsReceiptPostPayload): Promise<void> {
  if (!receipt.value || receipt.value.status !== 'draft' || posting.value) {
    return
  }

  posting.value = true

  try {
    await goodsReceiptService.post(props.receiptId, payload)

    toast.success('Goods Receipt berhasil diposting.')

    showBatchForm.value = false

    // Tetap di detail GR setelah posting agar user dapat memeriksa hasilnya.
    // Navigasi kembali ke PO hanya dilakukan melalui tombol Kembali ke PO.
    await loadDetail()
  } catch (error: unknown) {
    toast.error(getErrorMessage(error, 'Gagal mem-post Goods Receipt.'))
  } finally {
    posting.value = false
  }
}

watch(
  () => props.receiptId,
  () => {
    showBatchForm.value = false
    showPaymentForm.value = false
    paymentRequestSequence += 1
    financialRequestSequence += 1
    financial.value = null
    invoiceAvailabilityRequestSequence += 1
    linkedInvoiceRequestSequence += 1
    linkedInvoices.value = []
    invoiceSearch.value = ''
    invoiceLookupOpen.value = false
    createdInvoice.value = null
    invoiceAvailability.value = 'loading'
    receipt.value = null
    void loadDetail()
  }
)

onMounted(() => {
  void loadDetail()
})
</script>

<template>
  <div class="space-y-5" tabindex="-1" data-autofocus>
    <!-- Loading -->
    <div
      v-if="loading"
      class="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="relative flex h-11 w-11 items-center justify-center">
        <div
          class="absolute inset-0 animate-spin rounded-full border-[3px] border-slate-200 border-t-primary-600 dark:border-slate-700 dark:border-t-primary-400"
        />
        <Package :size="19" class="text-slate-500" />
      </div>

      <div class="text-center">
        <p class="text-sm font-semibold text-slate-800 dark:text-slate-200">Memuat detail penerimaan</p>
        <p class="mt-1 text-xs text-slate-500">Sedang mengambil informasi Goods Receipt...</p>
      </div>
    </div>

    <!-- Error -->
    <div
      v-else-if="loadError || !receipt"
      class="flex flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-12 text-center dark:border-amber-900/50 dark:bg-amber-900/10"
    >
      <div
        class="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300"
      >
        <AlertCircle :size="24" />
      </div>

      <h3 class="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">Detail penerimaan tidak tersedia</h3>

      <p class="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
        {{ loadError || 'Data Goods Receipt tidak ditemukan.' }}
      </p>

      <button
        type="button"
        class="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700"
        @click="loadDetail"
      >
        <RefreshCw :size="15" />
        Coba Lagi
      </button>
    </div>

    <!-- Detail -->
    <template v-else>
      <div class="flex justify-end"><PrintDocumentButton :renderer="renderProcurementDocument" :document="printDocument" purpose="document" label="Cetak GR" /></div>
      <GoodsReceiptHeader :receipt-number="receipt.receipt_number" :status="receipt.status" />

      <GoodsReceiptSummary :items="receiptItems" />

      <GoodsReceiptInfoSection :receipt="receipt" />

      <GoodsReceiptItemsTable :items="receiptItems" />

      <!-- Catatan -->
      <section
        v-if="receipt.notes"
        class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <StickyNote :size="17" class="text-slate-500" />
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Catatan Penerimaan</h3>
        </div>

        <div class="p-4">
          <p class="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {{ receipt.notes }}
          </p>
        </div>
      </section>

      <GoodsReceiptBatchList :items="receiptItems" :status="receipt.status" />

      <!-- Ringkasan keuangan diambil dari invoice dan pembayaran PO terkait. -->
      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div class="flex items-center gap-2"><Wallet :size="17" class="text-slate-500" /><h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Status Keuangan PO Terkait</h3></div>
          <button type="button" class="text-xs font-semibold text-primary-700 hover:underline disabled:opacity-50 dark:text-primary-300" :disabled="financialLoading" @click="loadFinancialSummary">Perbarui</button>
        </div>
        <div v-if="financialLoading" class="flex items-center gap-2 px-4 py-5 text-sm text-slate-500"><LoaderCircle :size="16" class="animate-spin" /> Memuat status keuangan...</div>
        <div v-else-if="financialError" class="px-4 py-4 text-sm text-amber-700 dark:text-amber-300">{{ financialError }}</div>
        <div v-else-if="financial" class="space-y-4 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div><p class="text-xs text-slate-500">Supplier · PO {{ receipt.order_number || financial.id }}</p><p class="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{{ financial.supplier_name }}</p></div>
            <span class="rounded-full px-3 py-1 text-xs font-semibold" :class="financialStatus === 'paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : financialStatus === 'partial' ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300' : ['not_invoiced', 'partially_invoiced'].includes(financialStatus) ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'">{{ financialStatusLabel }}</span>
          </div>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70"><p class="text-[11px] text-slate-500">Nilai diterima</p><p class="mt-1 text-sm font-semibold tabular-nums">{{ formatMoney(financial.received_amount) }}</p></div>
            <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70"><p class="text-[11px] text-slate-500">Nilai invoice</p><p class="mt-1 text-sm font-semibold tabular-nums">{{ formatMoney(financial.invoiced_amount) }}</p></div>
            <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70"><p class="text-[11px] text-slate-500">Sudah dibayar</p><p class="mt-1 text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{{ formatMoney(financial.paid_amount) }}</p></div>
            <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70"><p class="text-[11px] text-slate-500">Sisa tagihan</p><p class="mt-1 text-sm font-semibold tabular-nums">{{ formatMoney(financial.outstanding_amount) }}</p></div>
          </div>
          <p v-if="Number(financial.unbilled_received_amount) > 0" class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Penerimaan senilai {{ formatMoney(financial.unbilled_received_amount) }} belum memiliki invoice posted.</p>
          <p class="text-[11px] leading-relaxed text-slate-500">Angka ini merupakan akumulasi seluruh GR dan invoice pada PO terkait, bukan alokasi eksklusif untuk GR ini. Pembayaran yang belum dialokasikan ke invoice tidak mengurangi sisa tagihan.</p>
          <div v-if="receipt.status === 'draft'" class="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/10 dark:text-amber-300">GR masih draft. Status keuangan PO tetap ditampilkan, tetapi pembayaran dari halaman ini baru tersedia setelah GR diposting.</div>
          <div v-else-if="financialStatus === 'not_invoiced'" class="text-xs text-slate-500">Belum ada invoice posted untuk PO ini. Buat invoice dari Goods Receipt terlebih dahulu sebelum melakukan pembayaran.</div>
          <div v-else-if="Number(financial.outstanding_amount) > 0" class="flex justify-end"><BaseButton size="sm" :disabled="paymentInvoicesLoading || paymentSaving" @click="openSupplierPayment">Bayar Supplier</BaseButton></div>
        </div>
        <div v-else class="px-4 py-4 text-sm text-slate-500">Belum ada ringkasan keuangan untuk PO ini.</div>
      </section>

      <section v-if="createdInvoice" class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-900/10">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Invoice berhasil dibuat</p>
            <p class="mt-1 break-all text-sm font-semibold text-emerald-950 dark:text-emerald-100">{{ createdInvoice.invoice_number }}</p>
            <p class="mt-1 text-xs text-emerald-800 dark:text-emerald-200">Nomor supplier: {{ createdInvoice.supplier_invoice_number }} · Status: Draft</p>
            <p class="mt-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-200">Invoice sudah ditautkan ke penerimaan ini. Langkah berikutnya adalah memeriksa dan memverifikasi invoice pada menu Invoice Pembelian sebelum diposting.</p>
          </div>
          <BaseButton size="sm" variant="secondary" @click="invoiceLookupOpen = true; void loadLinkedInvoices(createdInvoice?.supplier_invoice_number || '')">Lihat invoice pada GR</BaseButton>
        </div>
      </section>

      <!-- Status dan instruksi -->
      <section
        v-if="isDraft && !showBatchForm"
        class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-900/10"
      >
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        >
          <Package :size="18" />
        </div>

        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-amber-900 dark:text-amber-200">Penerimaan belum diposting</h3>
          <p class="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            Periksa rincian barang, lalu lanjutkan untuk melengkapi rincian lot atau serial sesuai kebijakan produk.
          </p>
        </div>
      </section>

      <section
        v-else-if="receipt.status === 'posted'"
        class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-900/10"
      >
        <h3 class="text-sm font-semibold text-emerald-900 dark:text-emerald-200">Penerimaan telah diposting</h3>
        <p class="mt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
          Dokumen ini telah melewati proses posting. Rincian penerimaan ditampilkan dalam mode baca.
        </p>
      </section>

      <!-- Form pembagian batch -->
      <section
        v-if="showBatchForm && isDraft"
        class="overflow-hidden rounded-xl border border-primary-200 bg-white shadow-sm dark:border-primary-900/60 dark:bg-slate-900"
      >
        <div class="border-b border-primary-100 bg-primary-50/60 px-4 py-3 dark:border-primary-900/50 dark:bg-primary-900/20">
          <h3 class="text-sm font-semibold text-primary-900 dark:text-primary-200">Rincian Tracking Penerimaan</h3>
          <p class="mt-1 text-xs text-primary-800 dark:text-primary-300">Lengkapi rincian lot atau serial sesuai jumlah penerimaan dan kebijakan produk.</p>
        </div>

        <div class="p-4">
          <GoodsReceiptBatchModal :items="receiptItems" :loading="posting" @select="handleBatchPosting" @close="closeBatchForm" />
        </div>
      </section>

      <!-- Actions -->
      <div class="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <button
          v-if="props.onBack || showBatchForm"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          :disabled="posting || returning"
          @click="handleBack"
        >
          <span v-if="returning" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-r-slate-700" />
          <ArrowLeft v-if="!returning" :size="16" aria-hidden="true" />
          {{ returning ? 'Memuat...' : receipt.status === 'posted' ? 'Kembali ke PO' : 'Kembali' }}
        </button>
        <div class="ml-auto flex flex-wrap justify-end gap-2">
          <BaseButton
            v-if="receipt.status === 'posted'"
            size="sm"
            variant="ghost"
            :disabled="invoiceLookupLoading || loading"
            @click="toggleInvoiceLookup"
          >Cari Invoice</BaseButton>
          <label v-if="receipt.status === 'posted' && invoiceAvailability === 'available'" class="flex min-w-56 flex-col gap-1 text-left">
            <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Nomor invoice supplier <span class="text-rose-600">*</span></span>
            <input
              v-model.trim="supplierInvoiceNumber"
              type="text"
              maxlength="120"
              autocomplete="off"
              placeholder="Contoh: INV-SUP/12/2026"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          <BaseButton
            v-if="receipt.status === 'posted'"
            size="sm"
            variant="secondary"
            :loading="creatingInvoice || invoiceAvailability === 'loading'"
            :disabled="creatingInvoice || posting || invoiceAvailability !== 'available' || !supplierInvoiceNumber.trim()"
            @click="createInvoiceFromReceipt"
          >
            {{ invoiceAvailability === 'exhausted' ? 'GR Sudah Ditagihkan' : invoiceAvailability === 'pending' ? 'Menunggu Posting Invoice' : 'Buat Draft Invoice' }}
          </BaseButton>
          <span v-if="receipt.status === 'posted' && invoiceAvailability === 'pending'" class="self-center text-xs text-amber-700 dark:text-amber-300">Seluruh kuantitas GR sudah dialokasikan ke invoice draft atau menunggu verifikasi. Posting invoice terlebih dahulu.</span><span v-else-if="receipt.status === 'posted' && invoiceAvailability === 'exhausted'" class="self-center text-xs text-slate-500">Seluruh kuantitas GR sudah tercakup dalam invoice posted.</span>
          <span v-else-if="receipt.status === 'posted' && invoiceAvailability === 'error'" class="self-center text-xs text-amber-700 dark:text-amber-300">Sisa kuantitas invoice gagal dimuat. Muat ulang detail GR.</span>
          <button
            v-if="isDraft && !showBatchForm"
            type="button"
            class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="posting || !receiptItems.length"
            @click="openBatchForm"
          >
            Lanjutkan Posting
          </button>

          <button
            type="button"
            class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
            :disabled="posting"
            @click="emit('close')"
          >
            Tutup
          </button>
        </div>
      </div>
      <section v-if="invoiceLookupOpen && receipt.status === 'posted'" class="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div>
            <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Invoice Supplier Terkait</h3>
            <p class="mt-0.5 text-xs text-slate-500">Hanya invoice dari PO asal dan item yang terkait dengan penerimaan GR ini. Invoice supplier lain tidak ditampilkan.</p>
          </div>
          <button type="button" class="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200" @click="closeInvoiceLookup">Tutup</button>
        </div>
        <div class="flex gap-2 border-b border-slate-100 p-3 dark:border-slate-800">
          <input v-model="invoiceSearch" type="search" maxlength="100" placeholder="Cari nomor invoice terkait GR ini..." class="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" @keyup.enter="searchLinkedInvoices" />
          <BaseButton size="sm" variant="secondary" :loading="invoiceLookupLoading" :disabled="invoiceLookupLoading" @click="searchLinkedInvoices">Cari</BaseButton>
        </div>
        <div v-if="invoiceLookupLoading" class="px-4 py-5 text-center text-sm text-slate-500">Memuat invoice...</div>
        <div v-else-if="linkedInvoices.length" class="divide-y divide-slate-100 dark:divide-slate-800">
          <div v-for="invoice in linkedInvoices" :key="invoice.id" class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div class="min-w-0 flex-1">
              <p class="break-all text-sm font-semibold text-slate-900 dark:text-slate-100">{{ invoice.supplier_invoice_number || invoice.invoice_number }}</p>
              <p class="mt-0.5 text-xs text-slate-500">Dokumen {{ invoice.invoice_number }} · {{ invoice.invoice_date }} · {{ invoice.status }}</p>
              <p class="mt-1 text-[11px] text-slate-500">Item terkait {{ Number(invoice.relevant_item_count || 0).toLocaleString('id-ID') }} · Alokasi GR {{ Number(invoice.allocated_quantity_base || 0).toLocaleString('id-ID') }} unit dasar</p>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-2">
              <p class="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">{{ formatMoney(invoice.total_amount) }}</p>
              <div class="flex flex-wrap justify-end gap-2">
                <BaseButton
                  v-if="invoice.status === 'draft' || invoice.status === 'verified'"
                  size="sm"
                  variant="secondary"
                  :loading="invoiceActionId === invoice.id"
                  :disabled="invoiceActionId !== null"
                  @click="advanceLinkedInvoice(invoice)"
                >Gunakan nomor & Posting</BaseButton>
                <BaseButton
                  v-else-if="invoice.status === 'posted'"
                  size="sm"
                  variant="secondary"
                  disabled
                >Sudah diposting</BaseButton>
                <span v-else-if="invoice.status === 'void'" class="self-center rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">Void</span>
              </div>
            </div>
          </div>
        </div>
        <p v-else class="px-4 py-5 text-center text-sm text-slate-500">Belum ada invoice pada PO asal yang memiliki item terkait dengan GR ini.</p>
      </section>
    </template>
  </div>

  <BaseModal
    :open="invoiceProcessOpen"
    title="Proses Invoice Supplier"
    :description="`Invoice ${invoiceProcessInvoice?.invoice_number || ''}`"
    max-width="md"
    :centered="true"
    :close-on-backdrop="false"
    :close-on-escape="false"
    :busy="invoiceProcessState === 'running'"
    @close="closeInvoiceProcess"
  >
    <div class="space-y-4">
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
        <p class="text-xs text-slate-500">Nomor invoice supplier</p>
        <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">{{ invoiceProcessInvoice?.supplier_invoice_number || invoiceProcessInvoice?.invoice_number }}</p>
        <p class="mt-1 text-xs text-slate-500">Dokumen {{ invoiceProcessInvoice?.invoice_number }}</p>
      </div>

      <div class="space-y-3">
        <div class="flex items-center gap-3 rounded-lg border px-3 py-3" :class="invoiceProcessStep === 'post' || invoiceProcessState === 'success' ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-900/10' : invoiceProcessState === 'error' && invoiceProcessStep === 'verify' ? 'border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-900/10' : 'border-primary-200 bg-primary-50/60 dark:border-primary-900/50 dark:bg-primary-900/10'">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" :class="invoiceProcessStep === 'post' || invoiceProcessState === 'success' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300'">
            <span v-if="invoiceProcessStep === 'verify' && invoiceProcessState === 'running'" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
            <span v-else-if="invoiceProcessStep === 'post' || invoiceProcessState === 'success'">✓</span>
            <span v-else>1</span>
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Verifikasi invoice</p>
            <p class="text-xs text-slate-500">{{ invoiceProcessInvoice?.status === 'verified' ? 'Sudah diverifikasi sebelumnya' : invoiceProcessStep === 'post' || invoiceProcessState === 'success' ? 'Verifikasi selesai' : 'Memeriksa dan mengesahkan invoice' }}</p>
          </div>
          <span v-if="invoiceProcessStep === 'post' || invoiceProcessState === 'success'" class="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Selesai</span>
          <span v-else-if="invoiceProcessState === 'running'" class="text-xs font-semibold text-primary-700 dark:text-primary-300">Proses</span>
        </div>

        <div class="flex items-center gap-3 rounded-lg border px-3 py-3" :class="invoiceProcessState === 'success' ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-900/10' : invoiceProcessStep === 'post' && invoiceProcessState === 'running' ? 'border-primary-200 bg-primary-50/60 dark:border-primary-900/50 dark:bg-primary-900/10' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" :class="invoiceProcessState === 'success' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'">
            <span v-if="invoiceProcessStep === 'post' && invoiceProcessState === 'running'" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
            <span v-else-if="invoiceProcessState === 'success'">✓</span>
            <span v-else>2</span>
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Posting invoice</p>
            <p class="text-xs text-slate-500">{{ invoiceProcessState === 'success' ? 'Invoice sudah masuk ke hutang supplier' : invoiceProcessStep === 'post' && invoiceProcessState === 'running' ? 'Mencatat hutang dan jurnal sesuai konfigurasi' : 'Menunggu verifikasi selesai' }}</p>
          </div>
          <span v-if="invoiceProcessState === 'success'" class="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Selesai</span>
          <span v-else-if="invoiceProcessStep === 'post' && invoiceProcessState === 'running'" class="text-xs font-semibold text-primary-700 dark:text-primary-300">Proses</span>
        </div>
      </div>

      <p v-if="invoiceProcessState === 'running'" class="text-center text-xs text-slate-500">Mohon tunggu. Jangan tutup halaman selama proses berlangsung.</p>
      <p v-else-if="invoiceProcessState === 'success'" class="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">Invoice berhasil diposting. Status pada detail GR sudah diperbarui.</p>
      <p v-else-if="invoiceProcessState === 'error'" class="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:bg-rose-900/20 dark:text-rose-200">{{ invoiceProcessError }} Status terakhir sudah dimuat ulang; periksa status invoice pada modal GR sebelum mencoba kembali.</p>
      <div v-if="invoiceProcessState !== 'running'" class="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-700">
        <BaseButton @click="closeInvoiceProcess">
          {{ invoiceProcessState === 'success' ? 'Gunakan' : 'Kembali ke Goods Receipt' }}
        </BaseButton>
      </div>
    </div>
  </BaseModal>

  <BaseModal
    :open="showPaymentForm"
    title="Bayar Supplier"
    description="Pembayaran dialokasikan hanya ke invoice posted pada PO ini dan diproses melalui Finance serta jurnal akuntansi."
    max-width="lg"
    :centered="true"
    :close-on-backdrop="false"
    :close-on-escape="false"
    :busy="paymentSaving"
    @close="closeSupplierPayment"
  >
    <form class="space-y-4" @submit.prevent="submitSupplierPayment">
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
        <p class="text-xs text-slate-500">Invoice outstanding pada PO ini</p>
        <div v-if="paymentInvoicesLoading" class="py-4 text-center text-sm text-slate-500">Memuat invoice...</div>
        <div v-else class="mt-2 max-h-48 space-y-2 overflow-y-auto">
          <label v-for="invoice in paymentInvoices" :key="invoice.id" class="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
            <input v-model="selectedPaymentInvoiceIds" type="checkbox" :value="invoice.id" :disabled="paymentSaving" class="mt-1 rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
            <span class="min-w-0 flex-1"><span class="flex justify-between gap-2 text-sm"><strong>{{ invoice.invoice_number }}</strong><strong>{{ formatMoney(invoice.outstanding_amount) }}</strong></span><span class="mt-1 block text-xs text-slate-500">Tanggal {{ invoice.invoice_date }} · Jatuh tempo {{ invoice.due_date || '-' }}</span></span>
          </label>
          <p v-if="paymentInvoices.length === 0" class="py-3 text-center text-sm text-slate-500">Tidak ada invoice yang dapat dibayar.</p>
        </div>
      </div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Tanggal pembayaran<input v-model="paymentDraft.payment_date" type="date" required :disabled="paymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Nominal pembayaran (Rp)<input v-model="paymentDraft.amount" type="number" min="0.01" step="0.01" required :disabled="paymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Metode<select v-model="paymentDraft.payment_method" required :disabled="paymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="transfer">Transfer bank</option><option value="cash">Tunai</option><option value="debit">Debit</option><option value="credit">Kartu kredit</option></select></label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Nomor referensi<input v-model="paymentDraft.reference_number" type="text" maxlength="100" :disabled="paymentSaving" placeholder="Opsional" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
      </div>
      <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Catatan<textarea v-model="paymentDraft.notes" rows="2" maxlength="500" :disabled="paymentSaving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
      <div class="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">Alokasi otomatis mengikuti jatuh tempo terdekat. Nominal harus seluruhnya teralokasi ke invoice terpilih; uang muka tanpa invoice tidak dibuat dari sini.</div>
      <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700"><BaseButton variant="secondary" :disabled="paymentSaving || paymentInvoicesLoading" @click="closeSupplierPayment">Batal</BaseButton><BaseButton type="submit" :loading="paymentSaving" :disabled="paymentInvoicesLoading || selectedPaymentInvoiceIds.length === 0 || !paymentDraft.payment_date || paymentAllocatedCents !== Math.round((Number(paymentDraft.amount) || 0) * 100)">Simpan Pembayaran</BaseButton></div>
    </form>
  </BaseModal>
</template>
