<script setup lang="ts">
import { Plus, Search, Eye, Pencil, Trash2, CheckCircle2, FileText, RefreshCw, MoreHorizontal } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import { http as api } from '@/core/api/client'
import { useToast } from '@/shared/composables/useToast'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useModal } from '@/shared/composables/useModal'
import { createEnvelopeError, getApiErrorMessage } from '@/core/api/errors'
import purchaseOrderService from '../services/purchaseOrderService'
import goodsReceiptService from '../services/goodsReceiptService'
import GoodsReceiptFormModal from '../components/GoodsReceiptFormModal.vue'
import GoodsReceiptDetailModal from '../components/good-receipt/GoodsReceiptDetailModal.vue'

import PurchaseOrderFormModal from '../components/PurchaseOrderFormModal.vue'
import PurchaseOrderDetailModal from '../components/PurchaseOrderDetailModal.vue'
import WorkflowConfigModal from '../components/WorkflowConfigModal.vue'

import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import ExportDropdown from '@/shared/components/ui/data/ExportDropdown.vue'
import type { OptionItem } from '@/shared/composables/useOption'

import type { CreatePurchaseOrderPayload, PurchaseOrder, PurchaseOrderDetail, PurchaseOrderPagination } from '../types/purchaseOrder'
import type { GoodsReceiptPayload } from '../types/goodsReceipt'
import { formatDate } from '@/core/utils/formatter.ts'
import { formatCurrency } from '@/modules/sales/utils/format.ts'
import { useAuthStore } from '@/modules/auth/stores/auth.store'

const router = useRouter()
const authStore = useAuthStore()
function hasPoPermission(permission: string | string[]): boolean {
  return authStore.isSuperadmin || authStore.hasPermission(permission)
}

const toast = useToast()
const { confirm } = useConfirm()

interface SupplierOption {
  id: number
  name: string
  code?: string
}

interface ProductOption {
  id: number
  name: string
  sku?: string
  purchase_price?: number | string
}

const modalStore = useModal()

const orders = ref<PurchaseOrder[]>([])
const suppliers = ref<SupplierOption[]>([])
const products = ref<ProductOption[]>([])

const loading = ref(false)
const saving = ref(false)
const exporting = ref(false)

const filters = reactive({
  search: '',
  status: '',
  supplier_id: '',
})

const pagination = ref<PurchaseOrderPagination>({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 0,
  has_next: false,
  has_prev: false,
})

// Perbaikan: Ekstrak data list API dengan aman
function extractList<T>(response: any): T[] {
  const data = response?.data?.data ?? response?.data ?? response
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.data)) return data.data
  return []
}

// Perbaikan: Tambahkan fallback || [] untuk mencegah error .map()
const supplierFilterOptions = computed<OptionItem[]>(() => [
  {
    value: '',
    label: 'Semua Supplier',
  },
  ...(suppliers.value || []).map((supplier) => ({
    value: String(supplier.id),
    label: supplier.name,
    description: supplier.code ?? undefined,
    keywords: supplier.code ?? '',
  })),
])

const statusFilterOptions: OptionItem[] = [
  { value: '', label: 'Semua Status' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Menunggu Persetujuan' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'ordered', label: 'Dipesan' },
  { value: 'partial', label: 'Diterima Sebagian' },
  { value: 'received', label: 'Diterima' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
]

async function loadMasterOptions() {
  try {
    const [supplierResponse, productResponse] = await Promise.all([
      api.get('/master/supplier-api'),
      api.get('/master/product-api', {
        params: { per_page: 100 },
      }),
    ])

    suppliers.value = extractList<SupplierOption>(supplierResponse)
    products.value = extractList<ProductOption>(productResponse)
  } catch (error) {
    console.error('Gagal memuat supplier dan produk:', error)
    toast.error('Gagal memuat pilihan supplier dan produk.')
    // Perbaikan: Pastikan tetap array jika gagal
    suppliers.value = []
    products.value = []
  }
}

const activeActionMenu = ref<HTMLDetailsElement | null>(null)
const actionMenuStyle = ref<Record<string, string>>({})
function updateActionMenuPosition(): void {
  const menu = activeActionMenu.value
  const trigger = menu?.querySelector<HTMLElement>('summary')
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const width = 190
  const padding = 8
  const height = Math.min(420, window.innerHeight * 0.65)
  const below = window.innerHeight - rect.bottom - padding
  const above = rect.top - padding
  const placeAbove = below < Math.min(height, 220) && above > below
  const left = Math.min(Math.max(padding, rect.right - width), window.innerWidth - width - padding)
  actionMenuStyle.value = {
    position: 'fixed',
    left: left + 'px',
    width: width + 'px',
    zIndex: '10070',
    maxHeight: height + 'px',
    ...(placeAbove ? { bottom: window.innerHeight - rect.top + 4 + 'px' } : { top: rect.bottom + 4 + 'px' }),
  }
}
function handleActionMenuReposition(): void { if (activeActionMenu.value?.open) updateActionMenuPosition() }

function closeActionMenus(except?: HTMLDetailsElement): void {
  if (!except) activeActionMenu.value = null;
  document.querySelectorAll<HTMLDetailsElement>('details[data-row-actions][open]').forEach((menu) => {
    if (menu !== except) menu.open = false
  })
}

function handleActionMenuToggle(event: Event): void {
  const menu = event.currentTarget as HTMLDetailsElement | null
  if (menu?.open) {
    closeActionMenus(menu)
    activeActionMenu.value = menu
    updateActionMenuPosition()
  } else if (activeActionMenu.value === menu) {
    activeActionMenu.value = null
  }
}

function handleActionMenuPointerDown(event: PointerEvent): void {
  const target = event.target
  if (target instanceof Element && (target.closest('details[data-row-actions]') || target.closest('[data-row-action-panel]'))) return
  closeActionMenus()
}

function handleActionMenuKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeActionMenus()
}

let listRequestSequence = 0

async function loadOrders(page = 1): Promise<boolean> {
  const requestId = ++listRequestSequence
  const params = {
    search: filters.search.trim() || undefined,
    status: filters.status || undefined,
    supplier_id: filters.supplier_id ? Number(filters.supplier_id) : undefined,
    page,
    per_page: pagination.value.per_page,
  }

  loading.value = true
  try {
    const response = await purchaseOrderService.getAll(params)

    // Respons request lama tidak boleh menimpa hasil filter atau halaman terbaru.
    if (requestId !== listRequestSequence) return false

    if (response.error) {
      throw createEnvelopeError(response.message)
    }

    if (!response.data?.pagination || !Array.isArray(response.data.items)) {
      throw createEnvelopeError('Format data Purchase Order dari server tidak valid.')
    }

    orders.value = response.data.items
    pagination.value = response.data.pagination
    return true
  } catch (error) {
    if (requestId !== listRequestSequence) return false
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal mengambil data Purchase Order.'))
    return false
  } finally {
    if (requestId === listRequestSequence) {
      loading.value = false
    }
  }
}

function searchOrders() {
  loadOrders(1)
}

function resetFilters() {
  filters.search = ''
  filters.status = ''
  filters.supplier_id = ''
  loadOrders(1)
}

// Perbaikan: Pastikan props tidak undefined (fallback || [])
function openCreateModal() {
  modalStore.open({
    title: 'Buat Purchase Order',
    component: PurchaseOrderFormModal,
    size: 'xl',
    centered: true,
    props: {
      suppliers: suppliers.value || [],
      products: products.value || [],
    },
    onSelect: async (value: unknown) => {
      const payload = value as CreatePurchaseOrderPayload
      await createOrder(payload)
    },
  })
}

async function createOrder(payload: CreatePurchaseOrderPayload) {
  if (saving.value) return
  saving.value = true
  modalStore.setBusy(true)
  try {
    const response = await purchaseOrderService.create(payload)
    if (response.error) throw createEnvelopeError(response.message)
    const created = response.data
    if (!created || !Number.isInteger(Number(created.id))) {
      throw createEnvelopeError('PO tersimpan tetapi detail PO tidak diterima dari server.')
    }
    toast.success('Purchase Order tersimpan sebagai Draft.')
    await loadOrders(1)
    await openDetailById(Number(created.id))
  } catch (error) {
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal membuat Purchase Order.'))
  } finally {
    saving.value = false
    modalStore.setBusy(false)
  }
}

async function updateOrder(id: number, payload: CreatePurchaseOrderPayload) {
  if (saving.value) return
  saving.value = true
  modalStore.setBusy(true)
  try {
    const response = await purchaseOrderService.update(id, payload)
    if (response.error) throw createEnvelopeError(response.message)
    toast.success('Purchase Order berhasil diperbarui.')
    await loadOrders(pagination.value.page)
    await openDetailById(id)
  } catch (error) {
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal memperbarui Purchase Order.'))
  } finally {
    saving.value = false
    modalStore.setBusy(false)
  }
}

async function openDetailById(id: number): Promise<void> {
  const response = await purchaseOrderService.getById(id)
  if (response.error || !response.data) throw createEnvelopeError(response.message || 'Detail Purchase Order tidak tersedia.')

  const detail = response.data
  const firstReceiptPage = await goodsReceiptService.getAll({
    purchase_order_id: Number(detail.id),
    page: 1,
    per_page: 100,
  })
  if (!firstReceiptPage) {
    throw createEnvelopeError('Riwayat Goods Receipt tidak dapat dimuat.')
  }

  const receiptHistory = [...firstReceiptPage.items]
  // Ambil seluruh halaman agar riwayat PO tidak terpotong pada 100 GR.
  for (let page = 2; page <= firstReceiptPage.pagination.total_pages; page += 1) {
    const nextPage = await goodsReceiptService.getAll({
      purchase_order_id: Number(detail.id),
      page,
      per_page: 100,
    })
    if (!nextPage) {
      throw createEnvelopeError(`Halaman ${page} riwayat Goods Receipt gagal dimuat.`)
    }
    receiptHistory.push(...nextPage.items)
  }
  await modalStore.open({
    title: `Purchase Order - ${detail.order_number}`,
    component: PurchaseOrderDetailModal,
    size: 'xl',
    centered: true,
    props: {
      order: detail,
      receiptHistory,
      openReceiptHandler: async (receiptId: number) => {
        try {
          await openGoodsReceiptDetail(receiptId, Number(detail.id))
        } catch (error) {
          toast.error(getApiErrorMessage(error, 'Gagal membuka detail Goods Receipt.'))
        }
      },
    },
    onSelect: async (action: unknown) => {
      if (action === 'edit') {
        await openEditModal(detail)
      } else if (action === 'submit') {
        await submitOrder(detail)
      } else if (action === 'approve') {
        await approveOrder(detail)
      } else if (action === 'reject') {
        await rejectOrder(detail)
      } else if (action === 'receive') {
        await openGoodsReceipt(detail)
      } else if (action === 'cancel') {
        await cancelOrder(detail)
      }
    },
  })
}

async function openDetail(order: PurchaseOrder): Promise<void> {
  try {
    await openDetailById(Number(order.id))
  } catch (error) {
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal mengambil detail Purchase Order.'))
  }
}

function handleNavigateDetail(order: PurchaseOrder): void {
  closeActionMenus()
  const id = Number(order.id)
  if (!Number.isInteger(id) || id <= 0) {
    toast.error('ID Purchase Order tidak valid.')
    return
  }

  // Gunakan URL kanonis agar navigasi tetap kompatibel ketika route name
  // belum tersinkron pada runtime hasil deployment/cache lama.
  void router.push(`/procurement/purchase-orders/${id}`).catch((error: unknown) => {
    console.error('[Purchase Order] Gagal membuka halaman detail:', error)
    toast.error('Halaman detail Purchase Order belum tersedia. Muat ulang aplikasi dan pastikan frontend terbaru sudah terpasang.')
  })
}

function handleOpenDetail(order: PurchaseOrder): void {
  closeActionMenus()
  void openDetail(order)
}

function handleSubmitOrder(order: PurchaseOrder): void {
  closeActionMenus()
  void submitOrder(order)
}

function handleApproveOrder(order: PurchaseOrder): void {
  closeActionMenus()
  void approveOrder(order)
}

function handleRejectOrder(order: PurchaseOrder): void {
  closeActionMenus()
  void rejectOrder(order)
}

function handleEditOrder(order: PurchaseOrder): void {
  closeActionMenus()
  void openEditModal(order)
}

function handleDeleteOrder(order: PurchaseOrder): void {
  closeActionMenus()
  void deleteOrder(order)
}

function statusClass(status: string): string {
  const classes: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-700 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/20',
    pending: 'bg-amber-50 text-amber-700 ring-amber-500/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
    approved: 'bg-sky-50 text-sky-700 ring-sky-500/15 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20',
    ordered: 'bg-indigo-50 text-indigo-700 ring-indigo-500/15 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-400/20',
    partial: 'bg-amber-50 text-amber-700 ring-amber-500/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
    received: 'bg-emerald-50 text-emerald-700 ring-emerald-500/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20',
    rejected: 'bg-rose-50 text-rose-700 ring-rose-500/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20',
    cancelled: 'bg-rose-50 text-rose-700 ring-rose-500/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20',
  }

  return classes[status] ?? 'bg-slate-100 text-slate-700 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/20'
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    pending: 'Menunggu Persetujuan',
    approved: 'Disetujui',
    ordered: 'Dipesan',
    partial: 'Diterima Sebagian',
    received: 'Diterima',
    rejected: 'Ditolak',
    cancelled: 'Dibatalkan',
  }

  return labels[status] ?? status
}

function changePerPage(value: number): void {
  if (!Number.isInteger(value) || value < 1 || value === pagination.value.per_page) return
  pagination.value.per_page = value
  void loadOrders(1)
}

// Perbaikan: Pastikan props tidak undefined (fallback || [])
async function openEditModal(order: PurchaseOrder) {
  if (order.status !== 'draft') {
    toast.warning('Hanya PO draft yang dapat diedit.')
    return
  }

  try {
    const response = await purchaseOrderService.getById(order.id)
    if (response.error) throw createEnvelopeError(response.message)

    modalStore.open({
      title: `Edit Purchase Order - ${order.order_number}`,
      component: PurchaseOrderFormModal,
      size: 'xl',
      centered: true,
      props: {
        suppliers: suppliers.value || [],
        products: products.value || [],
        order: response.data,
      },
      onSelect: async (value: unknown) => {
        await updateOrder(order.id, value as CreatePurchaseOrderPayload)
      },
    })
  } catch (error) {
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal mengambil data Purchase Order.'))
  }
}

async function openWorkflowSettings(): Promise<void> {
  if (!hasPoPermission('procurement.workflow.manage')) {
    toast.error('Anda tidak memiliki izin mengelola workflow Purchase Order.')
    return
  }
  try {
    const response = await api.get('/procurement/purchase-api/workflowConfig')
    const data = response.data?.data
    if (!data?.config || !Array.isArray(data.permissions)) {
      throw new Error('Format konfigurasi workflow dari server tidak valid.')
    }
    modalStore.open({
      title: 'Pengaturan Workflow Purchase Order',
      component: WorkflowConfigModal,
      size: 'xl',
      centered: true,
      props: {
        config: data.config,
        permissions: data.permissions,
      },
      onSelect: async (payload: unknown) => {
        try {
          const result = await api.post('/procurement/purchase-api/workflowConfig', payload)
          if (result.data?.error) throw createEnvelopeError(result.data.message)
          toast.success('Workflow PO berhasil diaktifkan. PO yang sudah diajukan tetap memakai snapshot sebelumnya.')
          modalStore.close()
        } catch (error) {
          toast.error(getApiErrorMessage(error, 'Gagal menyimpan konfigurasi workflow Purchase Order.'))
        }
      },
    })
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat pengaturan workflow Purchase Order.'))
  }
}

const approvingOrderIds = ref(new Set<number>())

async function submitOrder(order: PurchaseOrder) {
  const orderId = Number(order.id)
  if (!['draft', 'rejected'].includes(order.status) || !hasPoPermission('procurement.purchase-api.submit') || approvingOrderIds.value.has(orderId)) return
  const confirmed = await confirm({
    title: order.status === 'rejected' ? 'Ajukan Ulang Purchase Order' : 'Ajukan Purchase Order',
    message: order.status === 'rejected'
      ? `Ajukan ulang PO ${order.order_number} untuk diperiksa?`
      : `Ajukan PO ${order.order_number} kepada approver? Setelah diajukan, PO tidak dapat diedit.`,
    confirmText: order.status === 'rejected' ? 'Ajukan Ulang' : 'Ajukan PO',
    variant: 'primary',
    closeOnBackdrop: false,
  })
  if (!confirmed) return
  approvingOrderIds.value = new Set(approvingOrderIds.value).add(orderId)
  modalStore.close()
  try {
    const response = await purchaseOrderService.submit(orderId)
    if (response.error) throw createEnvelopeError(response.message)
    toast.success('Purchase Order berhasil diajukan untuk persetujuan.')
    await loadOrders(pagination.value.page)
    await openDetailById(orderId)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal mengajukan Purchase Order.'))
    try { await openDetailById(orderId) } catch (detailError) { console.error(detailError) }
  } finally {
    const next = new Set(approvingOrderIds.value)
    next.delete(orderId)
    approvingOrderIds.value = next
  }
}

async function rejectOrder(order: PurchaseOrder) {
  const orderId = Number(order.id)
  if (order.status !== 'pending' || !hasPoPermission('procurement.purchase-api.reject') || approvingOrderIds.value.has(orderId)) return
  try {
    const detail = await purchaseOrderService.getById(orderId)
    const activeStep = detail.data?.workflow_steps?.find((step) => step.status === 'waiting')
    const requiredPermission = activeStep?.required_permission || 'procurement.purchase-api.approve'
    if (!hasPoPermission(requiredPermission)) {
      toast.error('Anda tidak memiliki permission untuk menolak pada tahap aktif ini.')
      return
    }
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memeriksa kewenangan tahap workflow.'))
    return
  }
  modalStore.close()
  const reason = window.prompt(`Alasan penolakan PO ${order.order_number} (wajib):`)
  if (!reason?.trim()) {
    toast.warning('Penolakan dibatalkan karena alasan belum diisi.')
    await openDetailById(orderId)
    return
  }
  approvingOrderIds.value = new Set(approvingOrderIds.value).add(orderId)
  try {
    const response = await purchaseOrderService.reject(orderId, reason.trim())
    if (response.error) throw createEnvelopeError(response.message)
    toast.success('Purchase Order ditolak dan alasannya tersimpan.')
    await loadOrders(pagination.value.page)
    await openDetailById(orderId)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal menolak Purchase Order.'))
    try { await openDetailById(orderId) } catch (detailError) { console.error(detailError) }
  } finally {
    const next = new Set(approvingOrderIds.value)
    next.delete(orderId)
    approvingOrderIds.value = next
  }
}

async function approveOrder(order: PurchaseOrder) {
  const orderId = Number(order.id)
  if (order.status !== 'pending' || approvingOrderIds.value.has(orderId)) return

  // ConfirmDialog adalah dialog global terpisah dari ModalHost. Tutup detail PO
  // terlebih dahulu agar backdrop/z-index modal detail tidak menutupi konfirmasi.
  approvingOrderIds.value = new Set(approvingOrderIds.value).add(orderId)
  modalStore.close()

  let confirmed = false
  try {
    confirmed = await confirm({
      title: 'Setujui Purchase Order',
      message: `Proses tahap persetujuan aktif untuk PO ${order.order_number}? Status PO akan berubah sesuai tahapan workflow yang masih tersisa.`,
      confirmText: 'Ya, Setujui',
      variant: 'primary',
      closeOnBackdrop: false,
    })

    if (!confirmed) {
      await openDetailById(orderId)
      return
    }

    const detailResponse = await purchaseOrderService.getById(orderId)
    const activeStep = detailResponse.data?.workflow_steps?.find((step) => step.status === 'waiting')
    const requiredPermission = activeStep?.required_permission || 'procurement.purchase-api.approve'
    if (!hasPoPermission(requiredPermission)) {
      toast.error('Anda tidak memiliki permission untuk tahap persetujuan aktif.')
      await openDetailById(orderId)
      return
    }
    const response = await purchaseOrderService.approve(orderId, activeStep?.id ? Number(activeStep.id) : undefined)
    if (response.error) throw createEnvelopeError(response.message)

    toast.success('Tahap persetujuan Purchase Order berhasil diproses.')
    await loadOrders(pagination.value.page)
    await openDetailById(orderId)
  } catch (error) {
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal menyetujui Purchase Order.'))
    // Jika request gagal, kembalikan detail agar pengguna dapat mencoba lagi.
    try {
      await openDetailById(orderId)
    } catch (detailError) {
      console.error('Gagal memulihkan detail Purchase Order:', detailError)
    }
  } finally {
    const next = new Set(approvingOrderIds.value)
    next.delete(orderId)
    approvingOrderIds.value = next
  }
}

async function cancelOrder(order: PurchaseOrderDetail): Promise<void> {
  const orderId = Number(order.id)
  const cancellableStatuses = ['draft', 'pending', 'rejected', 'approved', 'ordered', 'partial']
  if (!Number.isInteger(orderId) || orderId <= 0 || !cancellableStatuses.includes(order.status)) return

  const hasReceivedGoods = ['approved', 'ordered', 'partial'].includes(order.status)
  const actionLabel = hasReceivedGoods ? 'Batalkan Sisa PO' : 'Batalkan PO'

  modalStore.close()
  const confirmed = await confirm({
    title: actionLabel,
    message: hasReceivedGoods
      ? `Batalkan sisa kuantitas PO ${order.order_number}? Riwayat GR yang sudah posted tetap dipertahankan.`
      : `Batalkan PO ${order.order_number}? Tidak ada penerimaan barang yang akan dihapus dan riwayat persetujuan tetap tercatat.`,
    confirmText: hasReceivedGoods ? 'Ya, Batalkan Sisa' : 'Ya, Batalkan PO',
    variant: 'danger',
    closeOnBackdrop: false,
  })
  if (!confirmed) {
    await openDetailById(orderId)
    return
  }
  const reason = window.prompt('Masukkan alasan pembatalan sisa Purchase Order:')
  if (!reason?.trim()) {
    toast.warning('Pembatalan dibatalkan karena alasan belum diisi.')
    await openDetailById(orderId)
    return
  }
  try {
    const response = await purchaseOrderService.cancel(orderId, reason.trim())
    if (response.error) throw createEnvelopeError(response.message)
    toast.success(hasReceivedGoods ? 'Sisa Purchase Order berhasil dibatalkan.' : 'Purchase Order berhasil dibatalkan.')
    await loadOrders(pagination.value.page)
    await openDetailById(orderId)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membatalkan sisa Purchase Order.'))
    await openDetailById(orderId)
  }
}

// Saving a GR from this flow creates a draft only; stock changes after the separate posting action.
async function openGoodsReceiptDetail(receiptId: number, purchaseOrderId: number, startPosting = false): Promise<void> {
  if (!Number.isInteger(receiptId) || receiptId <= 0) return

  const receipt = await goodsReceiptService.getById(receiptId)
  if (!receipt || Number(receipt.purchase_order_id) !== purchaseOrderId) {
    throw createEnvelopeError('Goods Receipt tidak sesuai dengan Purchase Order yang sedang dibuka.')
  }

  await modalStore.open({
    title: `Detail Goods Receipt - ${receipt.receipt_number}`,
    component: GoodsReceiptDetailModal,
    size: 'xl',
    centered: true,
    props: {
      receiptId,
      startPosting,
      onBack: async () => {
        await loadOrders(pagination.value.page)
        await openDetailById(purchaseOrderId)
      },
    },
    onSelect: async () => {
      await loadOrders(pagination.value.page)
      // Kembali ke konteks PO setelah posting, dengan progres penerimaan terbaru.
      await openDetailById(purchaseOrderId)
    },
  })
}

async function openGoodsReceipt(order: PurchaseOrderDetail): Promise<void> {
  await modalStore.open({
    title: `Goods Receipt - ${order.order_number}`,
    component: GoodsReceiptFormModal,
    size: 'xl',
    centered: true,
    props: {
      initialPurchaseOrderId: Number(order.id),
      returnToPurchaseOrder: async () => {
        await loadOrders(pagination.value.page)
        await openDetailById(Number(order.id))
      },
      onOpenReceipt: async (receiptId: number) => {
        try {
          await openGoodsReceiptDetail(receiptId, Number(order.id), true)
        } catch (error) {
          toast.error(getApiErrorMessage(error, 'Gagal membuka detail Goods Receipt.'))
        }
      },
    },
    onSelect: async (value: unknown) => {
      if (saving.value) return
      saving.value = true
      modalStore.setBusy(true)
      try {
        const receipt = await goodsReceiptService.create(value as GoodsReceiptPayload)
        if (!receipt || !Number.isInteger(Number(receipt.id))) {
          throw createEnvelopeError('Goods Receipt tidak berhasil dikonfirmasi server.')
        }
        toast.success('Goods Receipt tersimpan sebagai Draft. Stok belum berubah sampai GR diposting.')
        await loadOrders(pagination.value.page)
        await openGoodsReceiptDetail(Number(receipt.id), Number(order.id))
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Gagal membuat Goods Receipt.'))
      } finally {
        saving.value = false
        modalStore.setBusy(false)
      }
    },
  })
}

async function deleteOrder(order: PurchaseOrder) {
  if (order.status !== 'draft') {
    toast.warning('Hanya PO draft yang dapat dihapus.')
    return
  }

  const confirmed = await confirm({
    title: 'Konfirmasi Hapus',
    message: `Hapus Purchase Order ${order.order_number}? Tindakan ini tidak dapat dibatalkan.`,
    confirmText: 'Ya, Hapus',
    variant: 'danger',
  })

  if (!confirmed) return

  try {
    const response = await purchaseOrderService.delete(order.id)
    if (response.error) throw createEnvelopeError(response.message)

    toast.success('Purchase Order berhasil dihapus.')

    const currentPage = orders.value.length === 1 && pagination.value.page > 1 ? pagination.value.page - 1 : pagination.value.page

    await loadOrders(currentPage)
  } catch (error) {
    console.error(error)
    toast.error(getApiErrorMessage(error, 'Gagal menghapus Purchase Order.'))
  }
}


async function downloadReport(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value) return
  exporting.value = true
  try {
    const params = {
      search: filters.search.trim() || undefined,
      status: filters.status || undefined,
      supplier_id: filters.supplier_id ? Number(filters.supplier_id) : undefined,
    }
    const blob = format === 'csv'
      ? await purchaseOrderService.exportCsv(params)
      : await purchaseOrderService.exportExcel(params)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `purchase-order.${format === 'csv' ? 'csv' : 'xlsx'}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success(`Ekspor Purchase Order ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal mengekspor Purchase Order.'))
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
    printWindow.document.write('<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan laporan Purchase Order...</body></html>')
    printWindow.document.close()
    const blob = await purchaseOrderService.exportPdf({
      search: filters.search.trim() || undefined,
      status: filters.status || undefined,
      supplier_id: filters.supplier_id ? Number(filters.supplier_id) : undefined,
    })
    printWindow.location.href = URL.createObjectURL(blob)
  } catch (error) {
    printWindow.close()
    toast.error(getApiErrorMessage(error, 'Gagal menyiapkan PDF Purchase Order.'))
  } finally {
    exporting.value = false
  }
}

onMounted(async () => {
  document.addEventListener('pointerdown', handleActionMenuPointerDown)
  document.addEventListener('keydown', handleActionMenuKeydown)
  window.addEventListener('resize', handleActionMenuReposition)
  window.addEventListener('scroll', handleActionMenuReposition, true)
  await Promise.all([loadMasterOptions(), loadOrders()])
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleActionMenuPointerDown)
  document.removeEventListener('keydown', handleActionMenuKeydown)
  window.removeEventListener('resize', handleActionMenuReposition)
  window.removeEventListener('scroll', handleActionMenuReposition, true)
})
</script>

<template>
  <div class="min-w-0 space-y-5">
    <PageHeader
      title="Purchase Order"
      subtitle="Kelola pesanan pembelian, persetujuan, dan penerimaan barang dari supplier."
    >
      <template #actions>
        <BaseButton v-if="hasPoPermission('procurement.workflow.manage')" variant="secondary" :disabled="loading || exporting" @click="openWorkflowSettings">
          Atur Workflow
        </BaseButton>
        <ExportDropdown :disabled="loading" :loading="exporting" @select="format => format === 'pdf' ? printReport() : downloadReport(format)" />
        <BaseButton :disabled="loading || exporting || saving" @click="openCreateModal">
          <Plus class="h-4 w-4" />
          Buat Purchase Order
        </BaseButton>
      </template>
    </PageHeader>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Filter Purchase Order</h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Cari berdasarkan nomor PO, supplier, atau status.</p>
        </div>
        <span class="text-xs text-slate-500 dark:text-slate-400">Filter dapat dikombinasikan</span>
      </div>

      <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-[minmax(240px,1.5fr)_minmax(200px,1fr)_minmax(180px,1fr)_auto]">
        <BaseInput
          v-model="filters.search"
          label="Pencarian"
          placeholder="Nomor PO atau nama supplier"
          :icon="Search"
          clearable
          @keyup.enter="searchOrders"
        />

        <div>
          <label class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Supplier</label>
          <OptionSelect
            v-model="filters.supplier_id"
            :options="supplierFilterOptions"
            placeholder="Semua Supplier"
            search-placeholder="Cari supplier..."
            empty-text="Supplier tidak ditemukan"
          />
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Status</label>
          <OptionSelect
            v-model="filters.status"
            :options="statusFilterOptions"
            placeholder="Semua Status"
            :searchable="false"
          />
        </div>

        <div class="flex flex-wrap gap-2">
          <BaseButton :disabled="loading" :loading="loading" @click="searchOrders">
            <Search class="h-4 w-4" />
            Cari
          </BaseButton>
          <BaseButton variant="secondary" :disabled="loading" @click="resetFilters">
            Reset
          </BaseButton>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Daftar Purchase Order</h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pantau status pesanan dan tindak lanjut setiap transaksi.</p>
        </div>
        <div class="flex items-center gap-3">
          <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {{ pagination.total }} PO
          </span>
          <BaseButton
            variant="ghost"
            size="sm"
            icon-only
            title="Muat ulang daftar"
            aria-label="Muat ulang daftar Purchase Order"
            :disabled="loading"
            :loading="loading"
            @click="loadOrders(pagination.page)"
          >
            <RefreshCw class="h-4 w-4" />
          </BaseButton>
        </div>
      </div>

      <div class="w-full overflow-x-auto">
        <table class="w-full min-w-[850px] border-collapse text-sm">
          <thead class="bg-slate-50/90 dark:bg-slate-800/60">
            <tr class="border-b border-slate-200 dark:border-slate-700">
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nomor PO</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Supplier</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tanggal Order</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Estimasi</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total</th>
              <th class="w-20 px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Aksi</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading && orders.length === 0">
              <td colspan="7" class="px-4 py-14 text-center">
                <span class="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <span class="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-r-primary-600" />
                  Memuat Purchase Order...
                </span>
              </td>
            </tr>

            <tr v-else-if="orders.length === 0">
              <td colspan="7" class="px-4 py-14 text-center">
                <div class="mx-auto flex max-w-sm flex-col items-center">
                  <span class="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                    <FileText class="h-5 w-5" />
                  </span>
                  <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">Purchase Order tidak ditemukan</p>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Ubah kata kunci atau filter, atau buat Purchase Order baru.</p>
                  <BaseButton class="mt-3" size="sm" variant="secondary" :disabled="loading" @click="resetFilters">Reset filter</BaseButton>
                </div>
              </td>
            </tr>

            <tr
              v-for="order in orders"
              v-else
              :key="order.id"
              class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
            >
              <td class="px-4 py-3.5">
                <button
                  type="button"
                  class="text-left font-semibold text-primary-700 transition hover:text-primary-800 hover:underline dark:text-primary-300 dark:hover:text-primary-200"
                  @click="handleOpenDetail(order)"
                >
                  {{ order.order_number }}
                </button>
                <p class="mt-0.5 text-[11px] text-slate-400">ID #{{ order.id }}</p>
              </td>
              <td class="px-4 py-3.5">
                <span class="font-medium text-slate-700 dark:text-slate-200">{{ order.supplier_name || '-' }}</span>
              </td>
              <td class="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">{{ formatDate(order.order_date) }}</td>
              <td class="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">{{ formatDate(order.expected_date) }}</td>
              <td class="px-4 py-3.5">
                <span class="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset" :class="statusClass(order.status)">
                  {{ statusLabel(order.status) }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {{ formatCurrency(order.total_amount) }}
              </td>
              <td class="px-4 py-3.5 text-center">
                <details data-row-actions :data-row-id="order.id" class="group relative inline-block text-left" @toggle="handleActionMenuToggle">
                  <summary
                    class="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 [&::-webkit-details-marker]:hidden"
                    :aria-label="'Aksi untuk ' + order.order_number"
                    title="Aksi lainnya"
                  >
                    <MoreHorizontal class="h-5 w-5" />
                  </summary>
                  <Teleport to="body">
                  <div v-if="activeActionMenu?.dataset.rowId === String(order.id)" :style="actionMenuStyle" data-row-action-panel class="max-h-[min(65vh,420px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl shadow-slate-900/20 dark:border-slate-700 dark:bg-slate-900" @click="closeActionMenus()">
                    <button type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800" @click="handleNavigateDetail(order)">
                      <Eye class="h-4 w-4 text-slate-400" />
                      Lihat detail
                    </button>
                    <button v-if="['draft', 'rejected'].includes(order.status) && hasPoPermission('procurement.purchase-api.submit')" type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800" @click="handleSubmitOrder(order)">
                      <CheckCircle2 class="h-4 w-4 text-sky-600" />
                      {{ order.status === 'rejected' ? 'Ajukan Ulang PO' : 'Ajukan Persetujuan' }}
                    </button>
                    <button v-if="order.status === 'pending' && hasPoPermission(['procurement.purchase-api.approve', 'procurement.purchase-api.review', 'procurement.purchase-api.final-approve'])" type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10" @click="handleApproveOrder(order)">
                      <CheckCircle2 class="h-4 w-4" />
                      Setujui PO
                    </button>
                    <button v-if="order.status === 'pending' && hasPoPermission('procurement.purchase-api.reject') && hasPoPermission(['procurement.purchase-api.approve', 'procurement.purchase-api.review', 'procurement.purchase-api.final-approve'])" type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10" @click="handleRejectOrder(order)">
                      <Trash2 class="h-4 w-4" />
                      Tolak PO
                    </button>
                    <button v-if="order.status === 'draft'" type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800" @click="handleEditOrder(order)">
                      <Pencil class="h-4 w-4 text-amber-600" />
                      Edit PO
                    </button>
                    <div v-if="order.status === 'draft'" class="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button v-if="order.status === 'draft'" type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10" @click="handleDeleteOrder(order)">
                      <Trash2 class="h-4 w-4" />
                      Hapus PO
                    </button>
                  </div>
                  </Teleport>
                </details>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="loading && orders.length > 0" class="h-0.5 overflow-hidden bg-slate-100 dark:bg-slate-800">
        <div class="h-full w-1/3 animate-pulse bg-primary-500" />
      </div>

      <div class="px-4 py-4 sm:px-5">
        <TablePaginationBar
          :current-page="pagination.page"
          :total-pages="pagination.total_pages"
          :total-items="pagination.total"
          :per-page="pagination.per_page"
          :loading="loading"
          item-label="Purchase Order"
          @update:page="loadOrders"
          @update:per-page="changePerPage"
        />
      </div>
    </section>
  </div>
</template>
