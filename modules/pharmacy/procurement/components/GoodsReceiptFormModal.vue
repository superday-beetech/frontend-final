<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { useModal } from '@/shared/composables/useModal'
import type { OptionItem } from '@/shared/composables/useOption'

import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import { getApiErrorMessage } from '@/core/api/errors'
import { formatNumber } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'

import purchaseOrderService from '../services/purchaseOrderService'
import goodsReceiptService from '../services/goodsReceiptService'

import type { PurchaseOrder, PurchaseOrderDetail, PurchaseOrderDetailItem } from '../types/purchaseOrder'

import type { GoodsReceiptPayload } from '../types/goodsReceipt'
import { getLocalDate } from '../utils/purchaseOrderMath'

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

const emit = defineEmits<{
  select: [payload: GoodsReceiptPayload]
  close: []
}>()

const modalStore = useModal()

const isBusy = computed(() => modalStore.state.busy)

const loadingOrders = ref(false)
const loadingOrderDetail = ref(false)
const loadingNumberPreview = ref(false)

const loadOrdersError = ref('')
const loadDetailError = ref('')
const numberPreviewError = ref('')

const purchaseOrders = ref<PurchaseOrderOption[]>([])
const selectedOrder = ref<PurchaseOrderDetail | null>(null)

const form = reactive({
  number_mode: 'auto' as NumberMode,
  receipt_number: '',
  purchase_order_id: 0,
  received_date: getLocalDate(),
  supplier_delivery_number: '',
  notes: '',
  items: [] as ReceiptFormItem[],
})

/**
 * Request sequence mencegah respons lama menimpa pilihan terbaru.
 */
let orderRequestSequence = 0
let numberPreviewSequence = 0

/**
 * Helpers
 */

function numberValue(value: unknown): number {
  if (value === null || value === undefined) {
    return Number.NaN
  }

  if (typeof value === 'string' && value.trim() === '') {
    return Number.NaN
  }

  const parsed = Number(value)

  return Number.isFinite(parsed) ? parsed : Number.NaN
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const [year, month, day] = value.split('-').map(Number)

  if (!year || month < 1 || month > 12 || day < 1) {
    return false
  }

  const daysInMonth = new Date(year, month, 0).getDate()

  return day <= daysInMonth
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
 * Memastikan data progres PO lengkap dan konsisten.
 *
 * quantity_ordered =
 * quantity_received_total +
 * quantity_reserved +
 * quantity_remaining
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

  if (received + reserved > ordered + tolerance) {
    return null
  }

  if (Math.abs(ordered - received - reserved - remaining) > tolerance) {
    return null
  }

  return {
    ordered,
    received,
    reserved,
    remaining,
  }
}

/**
 * Nomor dokumen
 */

async function loadNumberPreview(): Promise<void> {
  if (form.number_mode !== 'auto') {
    return
  }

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
  if (form.number_mode === mode && mode === 'manual') {
    return
  }

  form.number_mode = mode

  if (mode === 'auto') {
    void loadNumberPreview()
    return
  }

  // Invalidasi request preview yang masih berjalan.
  numberPreviewSequence++

  loadingNumberPreview.value = false
  numberPreviewError.value = ''
  form.receipt_number = ''
}

/**
 * Purchase Order
 */

function clearSelectedOrder(): void {
  selectedOrder.value = null
  form.items = []
  loadDetailError.value = ''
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

    /**
     * Kelayakan penerimaan harus berasal dari backend.
     * Tidak melakukan fallback berdasarkan status PO.
     */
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

    if (requestId !== orderRequestSequence) {
      return
    }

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

    if (requestId !== orderRequestSequence) {
      return
    }

    selectedOrder.value = order
    form.items = mappedItems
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
 * Form validation
 */

const isNumberReady = computed(() => {
  if (!isValidReceiptNumber(form.receipt_number)) {
    return false
  }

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
  if (!canSubmit.value) {
    return
  }

  const items = form.items
    .filter((item) => item.quantity_received > 0)
    .map((item) => ({
      purchase_order_item_id: item.purchase_order_item_id,
      quantity_received: item.quantity_received,
      notes: item.notes.trim() || null,
    }))

  if (items.length === 0) {
    return
  }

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

/**
 * Lifecycle
 */

onMounted(() => {
  void loadPurchaseOrders()
  void loadNumberPreview()
})
</script>

<template>
  <div class="space-y-4">
    <!-- Nomor penerimaan -->
    <div>
      <label class="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
        Nomor Penerimaan
        <span class="text-rose-600">*</span>
      </label>

      <div class="mb-2 flex gap-2">
        <button
          type="button"
          class="rounded-lg px-3 py-2 text-sm font-medium transition"
          :class="
            form.number_mode === 'auto'
              ? 'bg-primary-600 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
          "
          :disabled="isBusy"
          @click="setNumberMode('auto')"
        >
          Otomatis
        </button>

        <button
          type="button"
          class="rounded-lg px-3 py-2 text-sm font-medium transition"
          :class="
            form.number_mode === 'manual'
              ? 'bg-primary-600 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
          "
          :disabled="isBusy"
          @click="setNumberMode('manual')"
        >
          Manual
        </button>
      </div>

      <div class="relative">
        <input
          v-model="form.receipt_number"
          type="text"
          maxlength="50"
          autocomplete="off"
          :disabled="isBusy || form.number_mode === 'auto' || loadingNumberPreview"
          :placeholder="form.number_mode === 'auto' ? 'Nomor otomatis' : 'Masukkan nomor penerimaan'"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
        />

        <span v-if="loadingNumberPreview" class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">Memuat...</span>
      </div>

      <p
        v-if="form.number_mode === 'auto' && !numberPreviewError && !loadingNumberPreview && form.receipt_number"
        class="mt-1 text-xs text-slate-500"
      >
        Nomor ini merupakan preview. Nomor final dialokasikan backend ketika disimpan.
      </p>

      <div
        v-if="numberPreviewError"
        class="mt-2 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-300"
      >
        <span>{{ numberPreviewError }}</span>

        <button type="button" class="shrink-0 font-medium underline" :disabled="isBusy || loadingNumberPreview" @click="loadNumberPreview">
          Coba lagi
        </button>
      </div>
    </div>

    <!-- Purchase Order dan tanggal -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Purchase Order
          <span class="text-rose-600">*</span>
        </label>

        <BaseSelect
          :model-value="form.purchase_order_id"
          :options="purchaseOrderOptions"
          :placeholder="loadingOrders ? 'Memuat PO...' : 'Pilih PO'"
          search-placeholder="Cari nomor PO atau supplier..."
          :disabled="loadingOrders || loadingOrderDetail || isBusy"
          @update:model-value="handlePurchaseOrderChange"
        />

        <p v-if="loadingOrders" class="mt-1 text-xs text-slate-500">Memuat daftar PO...</p>

        <p v-else-if="loadOrdersError" class="mt-1 text-xs text-rose-600">
          {{ loadOrdersError }}
        </p>

        <p v-else-if="purchaseOrders.length === 0" class="mt-1 text-xs text-slate-500">Tidak ada PO yang diizinkan menerima barang.</p>
      </div>

      <div>
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Tanggal Penerimaan
          <span class="text-rose-600">*</span>
        </label>

        <input
          v-model="form.received_date"
          type="date"
          :disabled="isBusy"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>
    </div>

    <!-- Surat jalan supplier -->
    <div>
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Surat Jalan Supplier</label>

      <input
        v-model="form.supplier_delivery_number"
        type="text"
        maxlength="50"
        :disabled="isBusy"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        placeholder="Nomor surat jalan"
      />
    </div>

    <!-- Ringkasan PO -->
    <div v-if="selectedOrder" class="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nomor PO</p>

          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ selectedOrder.order_number }}
          </p>
        </div>

        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Supplier</p>

          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ selectedOrder.supplier_name || '-' }}
          </p>
        </div>
      </div>
    </div>

    <!-- Loading detail PO -->
    <div
      v-if="loadingOrderDetail"
      class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"
    >
      <span class="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-r-primary-600" />
      Memuat detail PO...
    </div>

    <!-- Error detail PO -->
    <div
      v-else-if="loadDetailError"
      class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-200"
    >
      {{ loadDetailError }}
    </div>

    <!-- Item penerimaan -->
    <template v-else-if="form.items.length > 0">
      <div>
        <div class="mb-2 flex items-center justify-between gap-3">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Item Penerimaan</h3>

          <span class="text-xs text-slate-500">{{ form.items.length }} item</span>
        </div>

        <div
          v-if="totalRemaining <= 0"
          class="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-200"
        >
          Semua item pada Purchase Order ini sudah diterima atau dialokasikan penuh.
        </div>

        <div class="overflow-x-auto rounded-lg ring-1 ring-slate-200 dark:ring-slate-800">
          <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead class="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th class="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Produk</th>

                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Qty PO</th>

                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Sudah Diterima</th>

                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Draft GR</th>

                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Sisa</th>

                <th class="w-32 px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Qty Diterima</th>

                <th class="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Harga Satuan</th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
              <tr
                v-for="item in form.items"
                :key="item.purchase_order_item_id"
                :class="item.quantity_remaining <= 0 ? 'bg-slate-50/40 dark:bg-slate-800/20' : ''"
              >
                <td class="px-4 py-2.5">
                  <p class="font-medium text-slate-900 dark:text-slate-100">
                    {{ item.product_name }}
                  </p>

                  <p class="text-xs text-slate-500">
                    {{ item.sku }}
                  </p>
                </td>

                <td class="px-3 py-2.5 text-right tabular-nums">
                  {{ formatNumber(item.quantity_ordered) }}
                </td>

                <td class="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                  {{ formatNumber(item.quantity_received_total) }}
                </td>

                <td class="px-3 py-2.5 text-right tabular-nums text-amber-700 dark:text-amber-400">
                  {{ formatNumber(item.quantity_reserved) }}
                </td>

                <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {{ formatNumber(item.quantity_remaining) }}
                </td>

                <td class="px-4 py-2.5">
                  <input
                    :value="item.quantity_received"
                    type="number"
                    min="0"
                    :max="item.quantity_remaining"
                    step="1"
                    :disabled="isBusy || item.quantity_remaining <= 0"
                    class="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    @input="updateReceivedQuantity(item, ($event.target as HTMLInputElement).value)"
                  />

                  <p v-if="!Number.isFinite(item.quantity_received) || item.quantity_received < 0" class="mt-1 text-[10px] text-rose-600">
                    Jumlah tidak valid.
                  </p>

                  <p v-else-if="item.quantity_received > item.quantity_remaining" class="mt-1 text-[10px] text-rose-600">
                    Melebihi sisa kuantitas.
                  </p>

                  <p v-else-if="item.quantity_remaining <= 0" class="mt-1 text-[10px] text-slate-400">Tidak ada sisa penerimaan.</p>
                </td>

                <td class="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                  {{ formatCurrency(item.unit_cost) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="mt-2 space-y-1 text-xs text-slate-500">
          <p>Isi jumlah aktual yang diterima. Item dengan jumlah nol tidak dikirim.</p>

          <p>Harga satuan mengikuti harga Purchase Order.</p>
        </div>
      </div>
    </template>

    <!-- PO tanpa item -->
    <div
      v-else-if="form.purchase_order_id > 0 && !loadingOrderDetail && !loadDetailError"
      class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      Tidak ada item yang dapat diterima pada Purchase Order ini.
    </div>

    <!-- Catatan -->
    <div>
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</label>

      <textarea
        v-model="form.notes"
        rows="2"
        :disabled="isBusy"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        placeholder="Catatan penerimaan..."
      />
    </div>

    <!-- Actions -->
    <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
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
</template>
