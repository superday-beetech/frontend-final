<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ArrowLeft, CalendarDays, ClipboardList, PackageCheck } from '@lucide/vue'

import { useModal } from '@/shared/composables/useModal'
import type { OptionItem } from '@/shared/composables/useOption'
import { getApiErrorMessage } from '@/core/api/errors'

import purchaseOrderService from '../../../services/purchaseOrderService'
import goodsReceiptService from '../../../services/goodsReceiptService'

import type { PurchaseOrder, PurchaseOrderDetail, PurchaseOrderDetailItem } from '../../../types/purchaseOrder'

import type { GoodsReceipt, GoodsReceiptPayload } from '../../../types/goodsReceipt'
import { getLocalDate } from '../../../utils/purchaseOrderMath'

import GoodsReceiptNumberField from './GoodsReceiptNumberField.vue'
import GoodsReceiptOrderSelector from './GoodsReceiptOrderSelector.vue'
import GoodsReceiptItemsForm from './GoodsReceiptItemsForm.vue'
import GoodsReceiptNotesField from './GoodsReceiptNotesField.vue'

interface PurchaseOrderOption {
  id: number
  order_number: string
  supplier_name?: string
  status: string
  can_receive: true
}

interface ReceiptFormItem {
  purchase_order_item_id: number
  product_id: number
  product_name: string
  sku: string
  quantity_ordered: number
  quantity_received_total: number
  quantity_reserved: number
  quantity_remaining: number
  quantity_received: number
  unit_cost: number
  notes: string
}

type NumberMode = 'auto' | 'manual'

const props = defineProps<{
  initialPurchaseOrderId?: number
  onOpenReceipt?: (receiptId: number) => void | Promise<void>
  returnToPurchaseOrder?: () => void | Promise<void>
}>()

const emit = defineEmits<{
  select: [payload: GoodsReceiptPayload]
  close: []
}>()

const modalStore = useModal()
const isBusy = computed(() => modalStore.state.busy)
const returningToPurchaseOrder = ref(false)

async function returnToPurchaseOrder(): Promise<void> {
  if (!props.returnToPurchaseOrder || returningToPurchaseOrder.value || isBusy.value) return

  returningToPurchaseOrder.value = true
  try {
    await props.returnToPurchaseOrder()
  } finally {
    returningToPurchaseOrder.value = false
  }
}

const loadingOrders = ref(false)
const loadingOrderDetail = ref(false)
const loadingNumberPreview = ref(false)

const loadOrdersError = ref('')
const loadDetailError = ref('')
const numberPreviewError = ref('')

const purchaseOrders = ref<PurchaseOrderOption[]>([])
const selectedOrder = ref<PurchaseOrderDetail | null>(null)
const receiptHistory = ref<GoodsReceipt[]>([])
const loadingReceiptHistory = ref(false)
const receiptHistoryError = ref('')

const form = reactive({
  number_mode: 'auto' as NumberMode,
  receipt_number: '',
  purchase_order_id: 0,
  received_date: getLocalDate(),
  supplier_delivery_number: '',
  notes: '',
  items: [] as ReceiptFormItem[],
})

let orderRequestSequence = 0
let receiptHistoryRequestSequence = 0
let numberPreviewSequence = 0

function numberValue(value: unknown): number {
  if (value === null || value === undefined) return Number.NaN
  if (typeof value === 'string' && value.trim() === '') return Number.NaN

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const [year, month, day] = value.split('-').map(Number)

  if (!year || month < 1 || month > 12 || day < 1) return false

  return day <= new Date(year, month, 0).getDate()
}

function isValidReceiptDate(value: string): boolean {
  if (!isValidDate(value)) return false
  if (value > getLocalDate()) return false

  if (selectedOrder.value && value < selectedOrder.value.order_date) {
    return false
  }

  return true
}

function isValidReceiptNumber(value: string): boolean {
  const number = value.trim()
  return number.length > 0 && number.length <= 50
}

function getErrorMessage(error: unknown, fallback: string): string {
  return getApiErrorMessage(error, fallback)
}

/**
 * Validasi progres PO:
 * ordered = received + reserved + remaining
 */
function resolveQuantityProgress(item: PurchaseOrderDetailItem): {
  ordered: number
  received: number
  reserved: number
  remaining: number
} | null {
  const ordered = numberValue(item.quantity)
  const received = numberValue(item.quantity_received)
  const reserved = numberValue(item.quantity_reserved)
  const remaining = numberValue(item.quantity_remaining)

  if (!Number.isFinite(ordered) || !Number.isFinite(received) || !Number.isFinite(reserved) || !Number.isFinite(remaining)) {
    return null
  }

  if (ordered <= 0 || received < 0 || reserved < 0 || remaining < 0) {
    return null
  }

  const tolerance = 0.0001

  if (received + reserved > ordered + tolerance) return null

  if (Math.abs(ordered - received - reserved - remaining) > tolerance) {
    return null
  }

  return { ordered, received, reserved, remaining }
}

/**
 * Nomor dokumen
 */
async function loadNumberPreview(): Promise<void> {
  if (form.number_mode !== 'auto') return

  const requestId = ++numberPreviewSequence

  loadingNumberPreview.value = true
  numberPreviewError.value = ''
  form.receipt_number = ''

  try {
    const response = await goodsReceiptService.numberPreview()

    if (requestId !== numberPreviewSequence || form.number_mode !== 'auto') {
      return
    }

    const receiptNumber = response?.receipt_number

    if (typeof receiptNumber !== 'string' || !isValidReceiptNumber(receiptNumber)) {
      throw new Error('Nomor preview tidak tersedia atau tidak valid.')
    }

    form.receipt_number = receiptNumber.trim()
  } catch (error) {
    if (requestId === numberPreviewSequence && form.number_mode === 'auto') {
      numberPreviewError.value = getErrorMessage(error, 'Gagal mengambil nomor penerimaan.')
      form.receipt_number = ''
    }
  } finally {
    if (requestId === numberPreviewSequence) {
      loadingNumberPreview.value = false
    }
  }
}

function setNumberMode(mode: NumberMode): void {
  if (form.number_mode === mode && mode === 'manual') return

  form.number_mode = mode

  if (mode === 'auto') {
    void loadNumberPreview()
    return
  }

  numberPreviewSequence++
  loadingNumberPreview.value = false
  numberPreviewError.value = ''
  form.receipt_number = ''
}

function updateReceiptNumber(value: string): void {
  form.receipt_number = value
}

/**
 * Purchase Order
 */
function clearSelectedOrder(): void {
  selectedOrder.value = null
  form.items = []
  loadDetailError.value = ''
  receiptHistory.value = []
  receiptHistoryError.value = ''
  receiptHistoryRequestSequence++
  loadingReceiptHistory.value = false
}

async function loadReceiptHistory(purchaseOrderId: number): Promise<void> {
  const requestId = ++receiptHistoryRequestSequence
  loadingReceiptHistory.value = true
  receiptHistoryError.value = ''

  try {
    const result = await goodsReceiptService.getAll({
      purchase_order_id: purchaseOrderId,
      page: 1,
      per_page: 100,
    })

    if (requestId !== receiptHistoryRequestSequence || form.purchase_order_id !== purchaseOrderId) return

    // Endpoint index hanya mengembalikan header GR; kuantitas item tersedia
    // pada endpoint detail. Ambil detail tiap dokumen agar total tidak terbaca 0.
    const headers = (result?.items ?? [])
      .filter((receipt) => Number(receipt.purchase_order_id) === purchaseOrderId)

    const detailedReceipts = await Promise.all(
      headers.map(async (receipt) => {
        const detail = await goodsReceiptService.getById(Number(receipt.id))
        return detail
      })
    )

    if (requestId !== receiptHistoryRequestSequence || form.purchase_order_id !== purchaseOrderId) return

    receiptHistory.value = detailedReceipts
      .filter(
        (receipt): receipt is GoodsReceipt =>
          receipt !== null && Number(receipt.purchase_order_id) === purchaseOrderId
      )
      .sort((a, b) => {
        const dateA = new Date(a.received_date || a.created_at || 0).getTime()
        const dateB = new Date(b.received_date || b.created_at || 0).getTime()
        return dateB - dateA
      })
  } catch (error) {
    if (requestId === receiptHistoryRequestSequence) {
      receiptHistory.value = []
      receiptHistoryError.value = getErrorMessage(error, 'Riwayat penerimaan tidak dapat dimuat.')
    }
  } finally {
    if (requestId === receiptHistoryRequestSequence) loadingReceiptHistory.value = false
  }
}

function formatHistoryDate(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function historyQuantity(receipt: GoodsReceipt): number {
  return (receipt.items ?? []).reduce((total, item) => total + Number(item.quantity_received || 0), 0)
}

function historyStatusLabel(status: GoodsReceipt['status']): string {
  if (status === 'posted') return 'Diposting'
  if (status === 'draft') return 'Draft / Reservasi'
  return 'Dibatalkan'
}

async function loadPurchaseOrders(): Promise<void> {
  loadingOrders.value = true
  loadOrdersError.value = ''

  try {
    const response = await purchaseOrderService.getAll({
      page: 1,
      per_page: 100,
    })

    const orders = response.data?.items ?? []

    // Kelayakan penerimaan wajib berasal dari backend.
    purchaseOrders.value = orders
      .filter(
        (order): order is PurchaseOrder & { can_receive: true } =>
          order.can_receive === true && Number.isInteger(Number(order.id)) && Number(order.id) > 0
      )
      .map((order) => ({
        id: Number(order.id),
        order_number: order.order_number,
        supplier_name: order.supplier_name,
        status: order.status,
        can_receive: true,
      }))
  } catch (error) {
    purchaseOrders.value = []
    loadOrdersError.value = getErrorMessage(error, 'Gagal memuat Purchase Order.')
  } finally {
    loadingOrders.value = false
  }
}

function mapPurchaseOrderItems(items: PurchaseOrderDetailItem[]): ReceiptFormItem[] {
  const mappedItems: ReceiptFormItem[] = []

  for (const item of items) {
    const progress = resolveQuantityProgress(item)

    if (!progress) {
      throw new Error(
        `Progres penerimaan produk ${item.product_name ?? item.id ?? ''} tidak lengkap atau tidak konsisten. Periksa data PO di backend.`
      )
    }

    const itemId = Number(item.id)
    const productId = Number(item.product_id)
    const unitCost = numberValue(item.unit_cost)

    if (
      !Number.isInteger(itemId) ||
      itemId <= 0 ||
      !Number.isInteger(productId) ||
      productId <= 0 ||
      !Number.isFinite(unitCost) ||
      unitCost < 0
    ) {
      throw new Error('Data item Purchase Order tidak valid.')
    }

    mappedItems.push({
      purchase_order_item_id: itemId,
      product_id: productId,
      product_name: item.product_name ?? '-',
      sku: item.sku ?? '-',
      quantity_ordered: progress.ordered,
      quantity_received_total: progress.received,
      quantity_reserved: progress.reserved,
      quantity_remaining: progress.remaining,
      quantity_received: 0,
      unit_cost: unitCost,
      notes: '',
    })
  }

  return mappedItems
}

async function selectPurchaseOrder(value?: number): Promise<void> {
  const requestId = ++orderRequestSequence
  const requestedId = Number(value ?? 0)

  clearSelectedOrder()

  if (!Number.isInteger(requestedId) || requestedId <= 0) {
    form.purchase_order_id = 0
    loadingOrderDetail.value = false
    return
  }

  form.purchase_order_id = requestedId
  loadingOrderDetail.value = true

  try {
    const response = await purchaseOrderService.getById(requestedId)

    if (requestId !== orderRequestSequence) return

    const order = response.data

    if (!order || Number(order.id) !== requestedId) {
      throw new Error('Detail Purchase Order tidak valid.')
    }

    if (order.can_receive !== true) {
      throw new Error('Purchase Order ini tidak diizinkan menerima barang.')
    }

    if (!Array.isArray(order.items) || order.items.length === 0) {
      throw new Error('Purchase Order tidak memiliki item penerimaan.')
    }

    const mappedItems = mapPurchaseOrderItems(order.items)

    if (requestId !== orderRequestSequence) return

    selectedOrder.value = order
    form.items = mappedItems
    void loadReceiptHistory(requestedId)
  } catch (error) {
    if (requestId === orderRequestSequence) {
      clearSelectedOrder()
      loadDetailError.value = getErrorMessage(error, 'Gagal memuat detail Purchase Order.')
    }
  } finally {
    if (requestId === orderRequestSequence) {
      loadingOrderDetail.value = false
    }
  }
}

function handlePurchaseOrderChange(value: string | number | null): void {
  void selectPurchaseOrder(value === null ? undefined : Number(value))
}

/**
 * Kuantitas penerimaan
 */
function updateReceivedQuantity(item: ReceiptFormItem, value: string): void {
  if (value.trim() === '') {
    item.quantity_received = 0
    return
  }

  const parsed = Number(value)
  item.quantity_received = Number.isFinite(parsed) ? parsed : Number.NaN
}

const invalidItems = computed(() =>
  form.items.filter((item) => {
    const quantity = numberValue(item.quantity_received)

    return !Number.isFinite(quantity) || quantity < 0 || quantity > item.quantity_remaining
  })
)

const hasAnyReceipt = computed(() =>
  form.items.some((item) => {
    const quantity = numberValue(item.quantity_received)
    return Number.isFinite(quantity) && quantity > 0
  })
)

const totalRemaining = computed(() => form.items.reduce((total, item) => total + item.quantity_remaining, 0))

const hasValidItems = computed(
  () =>
    form.items.length > 0 &&
    form.items.every(
      (item) =>
        Number.isInteger(item.purchase_order_item_id) &&
        item.purchase_order_item_id > 0 &&
        Number.isInteger(item.product_id) &&
        item.product_id > 0 &&
        Number.isFinite(item.quantity_ordered) &&
        item.quantity_ordered > 0 &&
        Number.isFinite(item.quantity_received_total) &&
        item.quantity_received_total >= 0 &&
        Number.isFinite(item.quantity_reserved) &&
        item.quantity_reserved >= 0 &&
        Number.isFinite(item.quantity_remaining) &&
        item.quantity_remaining >= 0 &&
        Number.isFinite(item.unit_cost) &&
        item.unit_cost >= 0
    )
)

/**
 * Validasi form
 */
const isNumberReady = computed(() => {
  if (!isValidReceiptNumber(form.receipt_number)) return false

  if (form.number_mode === 'auto') {
    return !loadingNumberPreview.value && !numberPreviewError.value
  }

  return true
})

const canSubmit = computed(
  () =>
    !isBusy.value &&
    !loadingOrders.value &&
    !loadingOrderDetail.value &&
    !loadingNumberPreview.value &&
    !loadOrdersError.value &&
    !loadDetailError.value &&
    isNumberReady.value &&
    form.purchase_order_id > 0 &&
    isValidReceiptDate(form.received_date) &&
    selectedOrder.value !== null &&
    hasValidItems.value &&
    hasAnyReceipt.value &&
    invalidItems.value.length === 0 &&
    totalRemaining.value > 0
)

/**
 * Submit
 */
function submit(): void {
  if (!canSubmit.value) return

  const items = form.items
    .filter((item) => item.quantity_received > 0)
    .map((item) => ({
      purchase_order_item_id: item.purchase_order_item_id,
      quantity_received: item.quantity_received,
      notes: item.notes.trim() || null,
    }))

  if (items.length === 0) return

  const payload: GoodsReceiptPayload = {
    number_mode: form.number_mode,
    receipt_number: form.receipt_number.trim(),
    purchase_order_id: form.purchase_order_id,
    received_date: form.received_date,
    supplier_delivery_number: form.supplier_delivery_number.trim() || null,
    notes: form.notes.trim() || null,
    items,
  }

  emit('select', payload)
}

/**
 * Select options
 */
const purchaseOrderOptions = computed<OptionItem[]>(() =>
  purchaseOrders.value.map((order) => ({
    value: order.id,
    label: order.order_number,
    description: order.supplier_name,
    keywords: `${order.order_number} ${order.supplier_name ?? ''}`,
  }))
)

onMounted(async () => {
  await loadPurchaseOrders()

  if (props.initialPurchaseOrderId) {
    await selectPurchaseOrder(props.initialPurchaseOrderId)
  }

  void loadNumberPreview()
})
</script>

<template>
  <div class="space-y-4">
    <GoodsReceiptNumberField
      :mode="form.number_mode"
      :receipt-number="form.receipt_number"
      :busy="isBusy"
      :loading="loadingNumberPreview"
      :error="numberPreviewError"
      @update:receipt-number="updateReceiptNumber"
      @set-mode="setNumberMode"
      @retry="loadNumberPreview"
    />

    <GoodsReceiptOrderSelector
      :purchase-order-id="form.purchase_order_id"
      :purchase-order-options="purchaseOrderOptions"
      :received-date="form.received_date"
      :supplier-delivery-number="form.supplier_delivery_number"
      :selected-order="selectedOrder"
      :loading-orders="loadingOrders"
      :loading-order-detail="loadingOrderDetail"
      :load-orders-error="loadOrdersError"
      :purchase-order-count="purchaseOrders.length"
      :busy="isBusy"
      @select-order="handlePurchaseOrderChange"
      @update:received-date="form.received_date = $event"
      @update:supplier-delivery-number="form.supplier_delivery_number = $event"
    />

    <!-- Riwayat GR untuk PO terpilih -->
    <section
      v-if="form.purchase_order_id > 0"
      class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div class="flex items-center gap-2">
          <ClipboardList :size="17" class="text-slate-500" />
          <div>
            <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Riwayat Penerimaan Sebelumnya</h3>
            <p class="text-xs text-slate-500">Tanggal dan kuantitas dari dokumen GR terkait PO ini.</p>
          </div>
        </div>
        <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {{ receiptHistory.length }} dokumen
        </span>
      </div>

      <div v-if="loadingReceiptHistory" class="flex items-center gap-2 px-4 py-4 text-sm text-slate-500">
        <span class="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-r-primary-600" />
        Memuat riwayat penerimaan...
      </div>

      <div v-else-if="receiptHistoryError" class="px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
        {{ receiptHistoryError }} Riwayat tidak memblokir pembuatan GR baru.
      </div>

      <div v-else-if="receiptHistory.length === 0" class="px-4 py-4 text-sm text-slate-500">
        Belum ada dokumen penerimaan sebelumnya untuk PO ini.
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[560px] text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70">
            <tr>
              <th class="px-4 py-2.5 text-left font-semibold">Tanggal diterima</th>
              <th class="px-4 py-2.5 text-left font-semibold">Nomor GR</th>
              <th class="px-4 py-2.5 text-right font-semibold">Kuantitas</th>
              <th class="px-4 py-2.5 text-left font-semibold">Status</th>
              <th class="px-4 py-2.5 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="receipt in receiptHistory" :key="receipt.id">
              <td class="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                <span class="inline-flex items-center gap-1.5">
                  <CalendarDays :size="14" class="text-slate-400" />
                  {{ formatHistoryDate(receipt.received_date) }}
                </span>
              </td>
              <td class="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">{{ receipt.receipt_number }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                <span class="inline-flex items-center justify-end gap-1.5">
                  <PackageCheck :size="14" class="text-slate-400" />
                  {{ historyQuantity(receipt).toLocaleString('id-ID', { maximumFractionDigits: 4 }) }}
                </span>
              </td>
              <td class="px-4 py-3">
                <span
                  class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                  :class="receipt.status === 'posted'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                    : receipt.status === 'draft'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'"
                >
                  {{ historyStatusLabel(receipt.status) }}
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="props.onOpenReceipt"
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
                  :class="receipt.status === 'draft'
                    ? 'bg-primary-50 text-primary-700 hover:bg-primary-100 dark:bg-primary-900/30 dark:text-primary-200 dark:hover:bg-primary-900/50'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'"
                  :disabled="isBusy"
                  @click="props.onOpenReceipt(Number(receipt.id))"
                >
                  <PackageCheck :size="13" />
                  {{ receipt.status === 'draft' ? 'Lanjutkan Posting' : 'Lihat Detail' }}
                </button>
                <span v-else class="text-xs text-slate-400">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div
      v-if="loadingOrderDetail"
      class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"
    >
      <span class="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-r-primary-600" />
      Memuat detail PO...
    </div>

    <div
      v-else-if="loadDetailError"
      class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-200"
    >
      {{ loadDetailError }}
    </div>

    <GoodsReceiptItemsForm
      v-else-if="form.items.length > 0"
      :items="form.items"
      :busy="isBusy"
      :total-remaining="totalRemaining"
      @update-quantity="updateReceivedQuantity"
    />

    <div
      v-else-if="form.purchase_order_id > 0 && !loadingOrderDetail && !loadDetailError"
      class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      Tidak ada item yang dapat diterima pada Purchase Order ini.
    </div>

    <GoodsReceiptNotesField v-model="form.notes" :busy="isBusy" />

    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <button
        v-if="props.initialPurchaseOrderId && props.returnToPurchaseOrder"
        type="button"
        class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        :disabled="isBusy || returningToPurchaseOrder"
        @click="returnToPurchaseOrder"
      >
        <span v-if="returningToPurchaseOrder" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-r-slate-700" />
        <ArrowLeft v-else :size="16" aria-hidden="true" />
        {{ returningToPurchaseOrder ? 'Membuka PO...' : 'Kembali' }}
      </button>

      <div class="ml-auto flex flex-wrap justify-end gap-2">
        <button
          type="button"
          class="rounded-lg bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200"
          :disabled="isBusy"
          @click="emit('close')"
        >
          Batal
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canSubmit"
          @click="submit"
        >
          <span v-if="isBusy" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-r-white" />
          Simpan Draft
        </button>
      </div>
    </div>
  </div>
</template>
