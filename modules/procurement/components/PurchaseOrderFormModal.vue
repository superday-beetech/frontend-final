<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'

import { useModal } from '@/shared/composables/useModal'
import { getApiErrorMessage } from '@/core/api/errors'
import type { OptionItem } from '@/shared/composables/useOption'

import type { CreatePurchaseOrderPayload, PurchaseOrder, PurchaseOrderItem } from '../types/purchaseOrder'
import type { FormItem, NumberMode, PurchaseOrderFormState, SupplierOption, ProductOption } from '../types/purchaseOrderForm'

import {
  COST_SCALE,
  MONEY_SCALE,
  QTY_SCALE,
  createItemKey,
  getLocalDate,
  roundTo,
  stableStringify,
  toNumber,
} from '../utils/purchaseOrderMath'

import { usePurchaseOrderItems } from '../composables/purchase-order/usePurchaseOrderItems'
import { usePurchaseOrderCalculation } from '../composables/purchase-order/usePurchaseOrderCalculation'
import { usePurchaseOrderValidation } from '../composables/purchase-order/usePurchaseOrderValidation'
import purchaseOrderService from '../services/purchaseOrderService'

import PurchaseOrderInfoSection from './purchase-order/PurchaseOrderInfoSection.vue'
import PurchaseOrderItemsSection from './purchase-order/PurchaseOrderItemsSection.vue'
import PurchaseOrderSummary from './purchase-order/PurchaseOrderSummary.vue'
import PurchaseOrderFormActions from './purchase-order/PurchaseOrderFormActions.vue'

// ==================================================
// Modal State
// ==================================================

const modalStore = useModal()
const isBusy = computed(() => modalStore.state.busy)

// ==================================================
// Props & Emits
// ==================================================

const props = defineProps<{
  suppliers: SupplierOption[]
  products: ProductOption[]
  order?: PurchaseOrder
  initialSupplierId?: number
  initialItems?: Array<{ product_id: number; unit_id: number; quantity: number; unit_cost: number }>
}>()

const emit = defineEmits<{
  select: [payload: CreatePurchaseOrderPayload]
  close: []
}>()

// ==================================================
// Form State
// ==================================================

const isEdit = computed(() => Boolean(props.order))

const numberMode = ref<NumberMode>(props.order ? 'manual' : 'auto')
const loadingNumberPreview = ref(false)
const numberPreviewError = ref('')
let numberPreviewSequence = 0

function buildFormState(order?: PurchaseOrder): PurchaseOrderFormState {
  return {
    order_number: order?.order_number ?? '',
    supplier_id: order?.supplier_id ?? props.initialSupplierId ?? '',
    order_date: order?.order_date?.slice(0, 10) ?? getLocalDate(),
    expected_date: order?.expected_date?.slice(0, 10) ?? '',
    purchase_mode: order?.purchase_mode === 'pickup' ? 'pickup' : 'delivery',
    discount_amount: toNumber(order?.discount_amount),
    discount_mode: 'amount',
    tax_amount: toNumber(order?.tax_amount),
    notes: order?.notes ?? '',

    items: order?.items?.length
      ? order.items.map((item: PurchaseOrderItem): FormItem => ({
          _key: createItemKey(),
          product_id: Number(item.product_id),
          unit_id: Number(item.unit_id) || '',
          quantity: toNumber(item.quantity),
          unit_cost: toNumber(item.unit_cost),

          // Harga PO historis tidak boleh ditimpa otomatis.
          cost_manual: true,

          discount_amount: toNumber(item.discount_amount),
          discount_mode: 'amount',
          notes: item.notes ?? '',
        }))
      : (props.initialItems ?? []).map((item): FormItem => ({
          _key: createItemKey(),
          product_id: Number(item.product_id),
          unit_id: Number(item.unit_id) || '',
          quantity: toNumber(item.quantity),
          unit_cost: toNumber(item.unit_cost),
          cost_manual: true,
          discount_amount: 0,
          discount_mode: 'amount',
          notes: 'Rekomendasi defekta',
        })),
  }
}

const form = reactive<PurchaseOrderFormState>(buildFormState(props.order))

// ==================================================
// Supplier Options
// ==================================================

const supplierOptions = computed<OptionItem[]>(() =>
  props.suppliers.map((supplier) => ({
    value: Number(supplier.id),
    label: supplier.name,
    description: supplier.code ? `Kode: ${supplier.code}` : undefined,
    keywords: supplier.code ?? '',
  }))
)

// ==================================================
// Purchase Order Items
// ==================================================

const {
  productToAdd,
  productUnits,
  loadingProductUnits,
  productUnitErrors,
  addProductError,
  unitWarnings,

  availableProducts,

  getProductName,
  getProductSku,
  getUnitOptions,

  addProduct,
  removeItem,
  onUnitChange,
  hydrateItemUnits,
} = usePurchaseOrderItems({
  getItems: () => form.items,
  products: computed(() => props.products),
})

// ==================================================
// Purchase Order Calculations
// ==================================================

const { subtotal, total, orderDiscountAmount, invalidItemDiscount, getItemGross, getItemDiscount, getItemNet } =
  usePurchaseOrderCalculation({
    getItems: () => form.items,
    getOrderDiscount: () => form.discount_amount,
    getOrderDiscountMode: () => form.discount_mode,
    getTax: () => form.tax_amount,
  })

// ==================================================
// Purchase Order Validation
// ==================================================

const { duplicateProducts, invalidItems, invalidExpectedDate, invalidOrderDiscount, canSubmit } = usePurchaseOrderValidation({
  getForm: () => form,
  getNumberMode: () => numberMode.value,
  getProductUnits: () => productUnits.value,
  subtotal,
  invalidItemDiscount,
  isBusy,
})

// ==================================================
// Purchase Order Number
// ==================================================

async function loadNumberPreview(): Promise<void> {
  if (numberMode.value !== 'auto' || isEdit.value) return

  const requestId = ++numberPreviewSequence
  loadingNumberPreview.value = true
  numberPreviewError.value = ''
  form.order_number = ''

  try {
    const response = await purchaseOrderService.numberPreview()
    if (requestId !== numberPreviewSequence || numberMode.value !== 'auto') return

    const orderNumber = response?.order_number
    if (typeof orderNumber !== 'string' || orderNumber.trim() === '' || orderNumber.length > 50) {
      throw new Error('Nomor preview tidak tersedia atau tidak valid.')
    }

    form.order_number = orderNumber.trim()
  } catch (error) {
    if (requestId === numberPreviewSequence && numberMode.value === 'auto') {
      numberPreviewError.value = getApiErrorMessage(error, 'Gagal mengambil preview nomor Purchase Order.')
      form.order_number = ''
    }
  } finally {
    if (requestId === numberPreviewSequence) loadingNumberPreview.value = false
  }
}

function setAutomaticNumber(): void {
  if (isEdit.value || isBusy.value) return

  numberMode.value = 'auto'
  void loadNumberPreview()
}

function setManualNumber(): void {
  if (isEdit.value || isBusy.value) return

  numberMode.value = 'manual'
  numberPreviewSequence++
  loadingNumberPreview.value = false
  numberPreviewError.value = ''
  form.order_number = ''
}

// ==================================================
// Item Price Handling
// ==================================================

function onItemPriceChanged(item: FormItem): void {
  item.cost_manual = true
}

// ==================================================
// Keyboard
// ==================================================

/**
 * Enter di kolom input teks/angka (qty, harga, diskon, tanggal, ...) tidak boleh menyimpan PO.
 * Input pencarian (search) pada BaseSelect dibiarkan agar Enter tetap bisa memilih opsi.
 * Textarea dan tombol tidak terpengaruh.
 */
function preventEnterSubmit(event: KeyboardEvent): void {
  const el = event.target as HTMLInputElement | null

  if (!el || el.tagName !== 'INPUT') return

  const blockedTypes = ['text', 'number', 'email', 'tel', 'url', 'date']

  if (blockedTypes.includes(el.type)) {
    event.preventDefault()
  }
}

// ==================================================
// Submit
// ==================================================

function submit(): void {
  if (!canSubmit.value) return

  const payload: CreatePurchaseOrderPayload = {
    order_number: form.order_number.trim(),
    number_mode: numberMode.value,
    supplier_id: Number(form.supplier_id),
    order_date: form.order_date,
    expected_date: form.expected_date || null,
    purchase_mode: form.purchase_mode,

    discount_amount: orderDiscountAmount.value,
    tax_amount: roundTo(toNumber(form.tax_amount), MONEY_SCALE),

    notes: form.notes.trim() || null,

    items: form.items.map((item) => ({
      product_id: Number(item.product_id),
      unit_id: Number(item.unit_id),

      quantity: roundTo(toNumber(item.quantity), QTY_SCALE),
      unit_cost: roundTo(toNumber(item.unit_cost), COST_SCALE),

      discount_amount: getItemDiscount(item),

      notes: item.notes.trim() || null,
    })),
  }

  emit('select', payload)
}

// ==================================================
// Close
// ==================================================

function handleClose(): void {
  if (isBusy.value) return

  emit('close')
}

// ==================================================
// Edit / Modal Reuse Synchronization
// ==================================================

/**
 * Form hanya di-reset saat konten PO yang ditampilkan benar-benar berbeda.
 * Content hash mendeteksi perubahan detail (qty, harga, supplier, dll.)
 * meskipun `updated_at` tidak berubah dan jumlah item tetap.
 * Refetch yang mengembalikan data identik (referensi baru, isi sama)
 * tidak menimpa ketikan user.
 *
 * Catatan: untuk membuka modal "PO baru" berulang kali, beri parent `:key`
 * yang berubah setiap modal dibuka agar nomor PO dan isi form selalu segar.
 */
const orderSyncKey = computed(() => {
  const order = props.order
  if (!order) return 'new'

  const contentHash = stableStringify({
    order_number: order.order_number,
    supplier_id: order.supplier_id,
    order_date: order.order_date,
    expected_date: order.expected_date,
    purchase_mode: order.purchase_mode,
    discount_amount: order.discount_amount,
    tax_amount: order.tax_amount,
    notes: order.notes,
    items: (order.items ?? []).map((item) => ({
      product_id: item.product_id,
      unit_id: item.unit_id,
      quantity: item.quantity,
      unit_cost: item.unit_cost,
      discount_amount: item.discount_amount,
      notes: item.notes,
    })),
  })

  return `${order.id}:${contentHash}`
})

watch(orderSyncKey, async () => {
  Object.assign(form, buildFormState(props.order))

  numberMode.value = props.order ? 'manual' : 'auto'

  productToAdd.value = ''
  unitWarnings.value = []
  addProductError.value = ''

  await hydrateItemUnits()
  if (!props.order) void loadNumberPreview()
})

// ==================================================
// Lifecycle
// ==================================================

onMounted(() => {
  void hydrateItemUnits()
  if (!props.order) void loadNumberPreview()
})
</script>

<template>
  <form id="po-form" class="space-y-6" novalidate @submit.prevent="submit" @keydown.enter="preventEnterSubmit">
    <!-- SECTION 1: INFORMASI PURCHASE ORDER -->
    <PurchaseOrderInfoSection
      :form="form"
      :is-edit="isEdit"
      :number-mode="numberMode"
      :number-preview-loading="loadingNumberPreview"
      :number-preview-error="numberPreviewError"
      :supplier-options="supplierOptions"
      :invalid-expected-date="invalidExpectedDate"
      :is-busy="isBusy"
      @automatic-number="setAutomaticNumber"
      @manual-number="setManualNumber"
    />

    <!-- SECTION 2: ITEM PURCHASE ORDER -->
    <PurchaseOrderItemsSection
      :items="form.items"
      :product-to-add="productToAdd"
      :available-products="availableProducts"
      :product-units="productUnits"
      :loading-product-units="loadingProductUnits"
      :product-unit-errors="productUnitErrors"
      :add-product-error="addProductError"
      :unit-warnings="unitWarnings"
      :invalid-items="invalidItems"
      :invalid-item-discount="invalidItemDiscount"
      :duplicate-products="duplicateProducts"
      :is-busy="isBusy"
      :get-product-name="getProductName"
      :get-product-sku="getProductSku"
      :get-unit-options="getUnitOptions"
      :get-item-gross="getItemGross"
      :get-item-net="getItemNet"
      @update:product-to-add="productToAdd = $event"
      @add-product="addProduct"
      @remove-item="removeItem"
      @unit-change="onUnitChange"
      @price-changed="onItemPriceChanged"
    />

    <!-- SECTION 3: CATATAN DAN RINGKASAN -->
    <PurchaseOrderSummary
      :form="form"
      :subtotal="subtotal"
      :total="total"
      :invalid-order-discount="invalidOrderDiscount"
      :is-busy="isBusy"
    />

    <!-- FORM ACTIONS -->
    <PurchaseOrderFormActions :is-busy="isBusy" :is-edit="isEdit" :can-submit="canSubmit" @close="handleClose" />
  </form>
</template>
