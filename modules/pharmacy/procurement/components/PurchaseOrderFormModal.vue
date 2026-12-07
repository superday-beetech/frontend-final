<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { http as api } from '@/core/api/client'
import { getApiErrorMessage } from '@/core/api/errors'

// FIX #1: BaseInput & BaseTextarea dipakai di template tapi sebelumnya tidak di-import.
// Sesuaikan path jika komponen ini terdaftar di lokasi lain / sudah global.
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import DiscountInput from '@/shared/components/ui/form/DiscountInput.vue'

import { useDiscount, type DiscountMode } from '@/shared/composables/useDiscount'
import type { OptionItem } from '@/shared/composables/useOption'

import type { CreatePurchaseOrderPayload, PurchaseOrder, PurchaseOrderItem } from '../types/purchaseOrder'

import { RefreshCw, Pencil, ShoppingCart, Trash2, AlertTriangle, Save, Package, Search } from 'lucide-vue-next'
import { useModal } from '@/shared/composables/useModal'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'
// TODO: pindahkan formatCurrency ke shared/utils agar modul procurement tidak bergantung pada modul sales.
import { formatCurrency } from '@/modules/sales/utils/format'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

const modalStore = useModal()
const isBusy = computed(() => modalStore.state.busy)

// ==================================================
// Konstanta (disamakan dengan ProcurementService di backend)
// ==================================================

const MONEY_SCALE = 2
const COST_SCALE = 4
const QTY_SCALE = 4

/**
 * true  = product.purchase_price adalah harga per SATUAN DASAR -> dikali conversion_factor satuan pembelian.
 * false = product.purchase_price sudah harga per satuan pembelian.
 * PASTIKAN nilai ini sesuai dengan data master produk Anda.
 */
const PURCHASE_PRICE_IS_PER_BASE_UNIT = true

// ==================================================
// Interfaces
// ==================================================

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
  selling_price?: number | string
}

interface ProductUnitOption {
  unit_id: number
  unit_name: string
  abbreviation?: string
  conversion_factor: number | string
  is_purchase_unit: number | string | boolean
  is_active: number | string | boolean
}

interface FormItem {
  _key: string
  product_id: number | ''
  unit_id: number | ''
  quantity: number
  unit_cost: number
  /** true jika harga sudah diubah/ditetapkan manual (jangan ditimpa saat ganti satuan). */
  cost_manual: boolean
  discount_amount: number
  discount_mode: DiscountMode
  notes: string
}

type NumberMode = 'auto' | 'manual'

interface PurchaseOrderFormState {
  order_number: string
  supplier_id: number | ''
  order_date: string
  expected_date: string
  purchase_mode: 'delivery' | 'pickup'
  discount_amount: number
  tax_amount: number
  notes: string
  items: FormItem[]
}

// ==================================================
// Props & Emits
// ==================================================

const props = defineProps<{
  suppliers: SupplierOption[]
  products: ProductOption[]
  order?: PurchaseOrder
}>()

const emit = defineEmits<{
  select: [payload: CreatePurchaseOrderPayload]
  close: []
}>()

// ==================================================
// Composables
// ==================================================

const { calculateDiscount, isDiscountValid } = useDiscount()

// ==================================================
// Helpers
// ==================================================

function toNumber(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function roundTo(value: number, scale: number): number {
  const factor = 10 ** scale
  return Math.round((value + Number.EPSILON) * factor) / factor
}

function getLocalDate(): string {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Catatan: nomor ini hanya usulan. Penjaga sebenarnya adalah UNIQUE INDEX di database.
 * Idealnya nomor dibuat di server (per organisasi) agar berurutan dan bebas bentrok.
 */
function generateOrderNumber(): string {
  const date = getLocalDate().replaceAll('-', '')
  const suffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')
  return `PO-${date}-${suffix}`
}

function createItemKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function createEmptyItem(): FormItem {
  return {
    _key: createItemKey(),
    product_id: '',
    unit_id: '',
    quantity: 1,
    unit_cost: 0,
    cost_manual: false,
    discount_amount: 0,
    discount_mode: 'percent',
    notes: '',
  }
}

// ==================================================
// Form State
// ==================================================

const isEdit = computed(() => Boolean(props.order))
const numberMode = ref<NumberMode>(props.order ? 'manual' : 'auto')

function buildFormState(order?: PurchaseOrder): PurchaseOrderFormState {
  return {
    order_number: order?.order_number ?? generateOrderNumber(),
    supplier_id: order?.supplier_id ?? '',
    order_date: order?.order_date?.slice(0, 10) ?? getLocalDate(),
    expected_date: order?.expected_date?.slice(0, 10) ?? '',
    purchase_mode: order?.purchase_mode === 'pickup' ? 'pickup' : 'delivery',
    discount_amount: toNumber(order?.discount_amount),
    tax_amount: toNumber(order?.tax_amount),
    notes: order?.notes ?? '',
    items: order?.items?.length
      ? order.items.map((item: PurchaseOrderItem): FormItem => ({
          _key: createItemKey(),
          product_id: Number(item.product_id),
          unit_id: Number(item.unit_id) || '',
          quantity: toNumber(item.quantity),
          unit_cost: toNumber(item.unit_cost),
          // Harga tersimpan di PO lama tidak boleh ditimpa otomatis.
          cost_manual: true,
          discount_amount: toNumber(item.discount_amount),
          discount_mode: 'amount',
          notes: item.notes ?? '',
        }))
      : [],
  }
}

const form = reactive<PurchaseOrderFormState>(buildFormState(props.order))

// FIX: sinkronkan SELURUH form (bukan hanya numberMode) saat props.order berubah (modal dipakai ulang).
watch(
  () => props.order,
  async (order) => {
    Object.assign(form, buildFormState(order))
    numberMode.value = order ? 'manual' : 'auto'
    unitWarnings.value = []
    addProductError.value = ''
    await hydrateItemUnits()
  }
)

// ==================================================
// Supplier Selection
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
// Product Selection
// ==================================================

const productToAdd = ref<number | ''>('')
const productUnits = ref<Record<number, ProductUnitOption[]>>({})
const loadingProductUnits = ref<Record<number, boolean>>({})
const productUnitErrors = ref<Record<number, string>>({})
const unitPromises = new Map<number, Promise<ProductUnitOption[]>>()
const addProductError = ref('')
const unitWarnings = ref<string[]>([])

function extractList<T>(response: any): T[] {
  const data = response?.data?.data ?? response?.data ?? response
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  return []
}

function loadPurchaseUnits(productId: number): Promise<ProductUnitOption[]> {
  const cached = productUnits.value[productId]
  if (cached?.length) return Promise.resolve(cached)
  const existing = unitPromises.get(productId)
  if (existing) return existing

  loadingProductUnits.value[productId] = true
  delete productUnitErrors.value[productId]

  const promise = (async (): Promise<ProductUnitOption[]> => {
    try {
      const response = await api.get(`/master/product-api/purchaseUnits/${productId}`)
      const units = extractList<ProductUnitOption>(response).filter(
        (unit) =>
          Number(unit.is_active) === 1 &&
          Number(unit.is_purchase_unit) === 1 &&
          Number(unit.unit_id) > 0 &&
          Number(unit.conversion_factor) > 0
      )
      // Hanya cache hasil yang berisi; hasil kosong tidak di-cache supaya bisa dicoba lagi
      // (mis. admin baru menambahkan satuan pembelian).
      if (units.length > 0) {
        productUnits.value[productId] = units
      } else {
        productUnitErrors.value[productId] = 'Produk belum memiliki satuan pembelian aktif.'
      }
      return units
    } catch (error) {
      productUnitErrors.value[productId] = getApiErrorMessage(error, 'Gagal memuat satuan pembelian produk.')
      return []
    } finally {
      loadingProductUnits.value[productId] = false
      unitPromises.delete(productId)
    }
  })()

  unitPromises.set(productId, promise)
  return promise
}

const selectedProductIds = computed<number[]>(() =>
  form.items.filter((item) => item.product_id !== '').map((item) => Number(item.product_id))
)

const availableProducts = computed<OptionItem[]>(() =>
  props.products
    .filter((product) => !selectedProductIds.value.includes(Number(product.id)))
    .map((product) => ({
      value: Number(product.id),
      label: product.name,
      description: product.sku ? `SKU: ${product.sku}` : undefined,
      keywords: product.sku ?? '',
    }))
)

function getProduct(productId: number | ''): ProductOption | undefined {
  if (productId === '') return undefined
  return props.products.find((product) => Number(product.id) === Number(productId))
}

function getProductName(productId: number | ''): string {
  return getProduct(productId)?.name ?? 'Produk tidak ditemukan'
}

function getProductSku(productId: number | ''): string {
  return getProduct(productId)?.sku ?? '-'
}

/** Harga default per satuan terpilih (memperhitungkan conversion_factor). */
function priceForUnit(productId: number, unitId: number | ''): number {
  const base = toNumber(getProduct(productId)?.purchase_price)
  if (!PURCHASE_PRICE_IS_PER_BASE_UNIT) return roundTo(base, COST_SCALE)

  const unit = productUnits.value[productId]?.find((u) => Number(u.unit_id) === Number(unitId))
  const factor = toNumber(unit?.conversion_factor)
  return roundTo(base * (factor > 0 ? factor : 1), COST_SCALE)
}

async function addProduct(productIdValue: string | number | null): Promise<void> {
  if (productIdValue === '' || productIdValue === null) return
  const productId = Number(productIdValue)
  productToAdd.value = ''
  addProductError.value = ''
  if (!Number.isInteger(productId) || productId <= 0) return
  const product = props.products.find((item) => Number(item.id) === productId)
  if (!product || selectedProductIds.value.includes(productId)) return

  const units = await loadPurchaseUnits(productId)

  if (units.length === 0) {
    addProductError.value = `${product.name}: ${productUnitErrors.value[productId] ?? 'Produk belum memiliki satuan pembelian aktif.'}`
    return
  }

  // FIX: cek ulang setelah await (user bisa memilih produk yang sama saat satuan masih dimuat).
  if (selectedProductIds.value.includes(productId)) return

  const unitId = Number(units[0].unit_id)
  form.items.push({
    ...createEmptyItem(),
    product_id: productId,
    unit_id: unitId,
    unit_cost: priceForUnit(productId, unitId),
  })
}

function removeItem(index: number): void {
  if (index < 0 || index >= form.items.length) return
  form.items.splice(index, 1)
}

function onUnitChange(item: FormItem, unitId: string | number | null): void {
  if (item.cost_manual || item.product_id === '') return
  item.unit_cost = priceForUnit(Number(item.product_id), Number(unitId) || '')
}

// ==================================================
// Purchase Order Number
// ==================================================

function useAutomaticNumber(): void {
  if (isEdit.value) return
  numberMode.value = 'auto'
  form.order_number = generateOrderNumber()
}

function useManualNumber(): void {
  if (isEdit.value) return
  numberMode.value = 'manual'
}

// ==================================================
// Item Calculations (dibulatkan sama seperti backend)
// ==================================================

function getItemGross(item: FormItem): number {
  return roundTo(Math.max(0, toNumber(item.quantity) * toNumber(item.unit_cost)), MONEY_SCALE)
}

function getItemDiscount(item: FormItem): number {
  const gross = getItemGross(item)
  const discount = roundTo(calculateDiscount(gross, item.discount_amount, item.discount_mode), MONEY_SCALE)
  return Math.min(gross, discount)
}

function getItemNet(item: FormItem): number {
  return roundTo(getItemGross(item) - getItemDiscount(item), MONEY_SCALE)
}

// ==================================================
// Purchase Order Calculations
// ==================================================

const subtotal = computed(() =>
  roundTo(
    form.items.reduce((sum, item) => sum + getItemNet(item), 0),
    MONEY_SCALE
  )
)

const invalidItemDiscount = computed(() =>
  form.items.some((item) => !isDiscountValid(getItemGross(item), item.discount_amount, item.discount_mode))
)

const invalidOrderDiscount = computed(() => {
  const discount = toNumber(form.discount_amount)
  return discount < 0 || discount > subtotal.value
})

const invalidTax = computed(() => toNumber(form.tax_amount) < 0)

const duplicateProducts = computed(() => {
  const selected = selectedProductIds.value
  return selected.length !== new Set(selected).size
})

const invalidExpectedDate = computed(() => Boolean(form.expected_date) && form.expected_date < form.order_date)

const invalidItems = computed(
  () =>
    form.items.length === 0 ||
    form.items.some((item) => {
      const quantity = toNumber(item.quantity)
      const unitCost = toNumber(item.unit_cost)
      const units = productUnits.value[Number(item.product_id)] ?? []

      return (
        item.product_id === '' ||
        !Number.isInteger(Number(item.unit_id)) ||
        Number(item.unit_id) <= 0 ||
        !units.some((unit) => Number(unit.unit_id) === Number(item.unit_id)) ||
        quantity <= 0 ||
        unitCost < 0
      )
    })
)

const total = computed(() => {
  const discount = Math.max(0, toNumber(form.discount_amount))
  const tax = Math.max(0, toNumber(form.tax_amount))
  return roundTo(Math.max(0, subtotal.value - discount + tax), MONEY_SCALE)
})

// ==================================================
// Submit Validation
// ==================================================

const canSubmit = computed(
  () =>
    !isBusy.value &&
    Boolean(form.order_number.trim()) &&
    Boolean(form.supplier_id) &&
    Boolean(form.order_date) &&
    form.items.length > 0 &&
    !invalidExpectedDate.value &&
    !duplicateProducts.value &&
    !invalidItemDiscount.value &&
    !invalidOrderDiscount.value &&
    !invalidTax.value &&
    !invalidItems.value
)

// ==================================================
// Submit
// ==================================================

function submit(): void {
  if (!canSubmit.value) return

  const payload: CreatePurchaseOrderPayload = {
    order_number: form.order_number.trim(),
    supplier_id: Number(form.supplier_id),
    order_date: form.order_date,
    expected_date: form.expected_date || null,
    purchase_mode: form.purchase_mode,
    discount_amount: roundTo(toNumber(form.discount_amount), MONEY_SCALE),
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

function handleClose(): void {
  if (isBusy.value) return
  emit('close')
}

// Mengubah data productUnits menjadi opsi select berdasarkan product_id baris
function getUnitOptions(productId: number | ''): { label: string; value: number }[] {
  if (!productId) return []
  const units = productUnits.value[Number(productId)] || []
  return units.map((u) => ({
    label: u.abbreviation || u.unit_name,
    value: u.unit_id,
  }))
}

/**
 * Muat satuan pembelian semua item (mode edit).
 * FIX: satuan yang sudah tidak aktif TIDAK lagi diganti diam-diam ke satuan pertama;
 * dikosongkan dan user diminta memilih ulang.
 */
async function hydrateItemUnits(): Promise<void> {
  const warnings: string[] = []

  await Promise.all(
    form.items.map(async (item) => {
      if (item.product_id === '') return
      const units = await loadPurchaseUnits(Number(item.product_id))
      if (units.length === 0) return // gagal muat / belum ada satuan: pesan error tampil di baris
      if (!units.some((unit) => Number(unit.unit_id) === Number(item.unit_id))) {
        item.unit_id = ''
        warnings.push(getProductName(item.product_id))
      }
    })
  )

  unitWarnings.value = warnings
}

onMounted(hydrateItemUnits)
</script>

<template>
  <form id="po-form" @submit.prevent="submit" class="space-y-6">
    <!-- ============================================ -->
    <!-- SECTION 1: INFORMASI PO                      -->
    <!-- ============================================ -->
    <section class="space-y-4">
      <div class="flex items-center gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
        <Package class="h-5 w-5 text-primary-600" />
        <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Informasi Purchase Order</h3>
      </div>

      <div class="grid grid-cols-12 gap-4">
        <!-- PO NUMBER -->
        <div class="col-span-12">
          <div class="flex items-end gap-2">
            <div class="flex-1">
              <BaseInput
                v-model="form.order_number"
                label="Nomor Purchase Order"
                placeholder="PO-20261109-123456"
                :maxlength="50"
                :readonly="isEdit || numberMode === 'auto'"
                required
                :disabled="isBusy"
              />
            </div>
            <!-- Nomor PO yang sudah tersimpan tidak boleh diganti/di-generate ulang -->
            <div
              v-if="!isEdit"
              class="mb-0.5 flex rounded-lg border border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                class="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors"
                :class="
                  numberMode === 'auto' ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:text-slate-700'
                "
                @click="useAutomaticNumber"
              >
                <RefreshCw class="h-3.5 w-3.5" />
                Otomatis
              </button>
              <button
                type="button"
                class="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors"
                :class="
                  numberMode === 'manual' ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:text-slate-700'
                "
                @click="useManualNumber"
              >
                <Pencil class="h-3.5 w-3.5" />
                Manual
              </button>
            </div>
          </div>
        </div>

        <!-- SUPPLIER -->
        <div class="col-span-12 md:col-span-6">
          <label class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Supplier
            <span class="text-rose-600">*</span>
          </label>
          <OptionSelect
            v-model="form.supplier_id"
            :options="supplierOptions"
            placeholder="Pilih supplier..."
            search-placeholder="Cari supplier..."
            :disabled="isBusy"
          />
        </div>

        <!-- PURCHASE MODE -->
        <div class="col-span-12 md:col-span-6">
          <label class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembelian</label>
          <OptionSelect
            v-model="form.purchase_mode"
            :options="[
              { label: 'Diantar Supplier', value: 'delivery' },
              { label: 'Diambil Sendiri', value: 'pickup' },
            ]"
            placeholder="Pilih metode..."
            :searchable="false"
            :disabled="isBusy"
          />
        </div>

        <!-- ORDER DATE -->
        <div class="col-span-12 md:col-span-6">
          <BaseInput v-model="form.order_date" type="date" label="Tanggal Order" required :disabled="isBusy" />
        </div>

        <!-- EXPECTED DATE -->
        <div class="col-span-12 md:col-span-6">
          <BaseInput
            v-model="form.expected_date"
            type="date"
            label="Estimasi Kedatangan"
            :min="form.order_date"
            :error="invalidExpectedDate ? 'Tidak boleh sebelum tanggal order.' : undefined"
            :disabled="isBusy"
          />
        </div>
      </div>
    </section>

    <!-- ============================================ -->
    <!-- SECTION 2: ITEM PO                           -->
    <!-- ============================================ -->
    <section class="space-y-4">
      <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
        <div class="flex items-center gap-2">
          <ShoppingCart class="h-5 w-5 text-primary-600" />
          <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Item Purchase Order</h3>
        </div>
        <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {{ form.items.length }} item
        </span>
      </div>

      <!-- PRODUCT SEARCH (Enter di sini tidak boleh men-submit form PO) -->
      <div @keydown.enter.prevent>
        <label class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          <Search class="mr-1 inline h-3.5 w-3.5" />
          Cari dan Tambahkan Produk
        </label>
        <OptionSelect
          v-model="productToAdd"
          :options="availableProducts"
          placeholder="Cari nama produk atau SKU..."
          search-placeholder="Ketik nama produk atau SKU..."
          empty-text="Produk tidak ditemukan atau sudah dipilih"
          :disabled="isBusy"
          @update:model-value="addProduct"
        />
        <p v-if="addProductError" class="mt-1.5 text-xs text-rose-600">{{ addProductError }}</p>
      </div>

      <!-- TABLE ITEMS -->
      <div class="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <div class="w-full overflow-x-auto">
          <table class="w-full min-w-[760px] border-collapse text-xs">
            <colgroup>
              <col class="w-[24%]" />
              <!-- Produk -->
              <col class="w-[14%]" />
              <!-- Qty -->
              <col class="w-[12%]" />
              <!-- Satuan -->
              <col class="w-[18%]" />
              <!-- Harga -->
              <col class="w-[16%]" />
              <!-- Diskon -->
              <col class="w-[12%]" />
              <!-- Subtotal -->
              <col class="w-[4%]" />
              <!-- Hapus -->
            </colgroup>
            <thead class="bg-slate-50 dark:bg-slate-800/50">
              <tr>
                <th class="px-3 py-2 text-left font-semibold text-slate-500">Produk</th>
                <th class="px-3 py-2 text-center font-semibold text-slate-500">Qty</th>
                <th class="px-3 py-2 text-center font-semibold text-slate-500">Satuan</th>
                <th class="px-3 py-2 text-center font-semibold text-slate-500">Harga</th>
                <th class="px-3 py-2 text-center font-semibold text-slate-500">Diskon</th>
                <th class="px-3 py-2 text-right font-semibold text-slate-500">Subtotal</th>
                <th class="px-1 py-2"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-if="form.items.length === 0">
                <td colspan="7" class="px-4 py-8 text-center text-slate-500">Belum ada produk. Silakan cari dan tambahkan di atas.</td>
              </tr>
              <tr v-for="(item, index) in form.items" :key="item._key" class="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <!-- PRODUK -->
                <td class="px-3 py-2 align-top">
                  <div class="font-semibold text-slate-800 dark:text-slate-200" :title="getProductName(item.product_id)">
                    {{ getProductName(item.product_id) }}
                  </div>
                  <div class="text-[10px] text-slate-500">SKU: {{ getProductSku(item.product_id) }}</div>
                </td>
                <!-- QTY -->
                <td class="px-3 py-2 align-top">
                  <BaseButtonSpin v-model="item.quantity" :min="1" :step="1" size="sm" :disabled="isBusy" />
                </td>
                <!-- SATUAN -->
                <td class="px-2 py-2 align-top">
                  <BaseSelect
                    v-model="item.unit_id"
                    :options="getUnitOptions(item.product_id)"
                    :placeholder="loadingProductUnits[Number(item.product_id)] ? 'Memuat...' : 'Pilih'"
                    :searchable="false"
                    size="sm"
                    :disabled="isBusy || loadingProductUnits[Number(item.product_id)] || !productUnits[Number(item.product_id)]?.length"
                    @update:model-value="(value: string | number | null) => onUnitChange(item, value)"
                  />
                  <p v-if="productUnitErrors[Number(item.product_id)]" class="mt-1 text-[10px] text-rose-600">
                    {{ productUnitErrors[Number(item.product_id)] }}
                  </p>
                </td>
                <!-- HARGA -->
                <td class="px-2 py-2 align-top">
                  <CurrencyInput
                    v-model="item.unit_cost"
                    :min="0"
                    size="sm"
                    placeholder="0"
                    :disabled="isBusy"
                    @update:model-value="item.cost_manual = true"
                  />
                </td>
                <!-- DISKON -->
                <td class="px-2 py-2 align-top">
                  <DiscountInput v-model="item.discount_amount" v-model:mode="item.discount_mode" :disabled="isBusy" />
                </td>
                <!-- SUBTOTAL -->
                <td class="px-3 py-2 text-right align-top">
                  <div class="whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">
                    {{ formatCurrency(getItemNet(item)) }}
                  </div>
                </td>
                <!-- HAPUS -->
                <td class="px-1 py-2 text-center align-top">
                  <button
                    type="button"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
                    title="Hapus produk"
                    :disabled="isBusy"
                    @click="removeItem(index)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- VALIDATION MESSAGES -->
      <div class="space-y-2">
        <div
          v-if="unitWarnings.length > 0"
          class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>Satuan pembelian berikut sudah tidak aktif, pilih satuan baru: {{ unitWarnings.join(', ') }}.</span>
        </div>
        <!-- Hanya tampil setelah ada item (state kosong sudah punya petunjuk sendiri di tabel) -->
        <div
          v-if="form.items.length > 0 && invalidItems"
          class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>Periksa satuan, kuantitas, dan harga setiap item.</span>
        </div>
        <div
          v-if="duplicateProducts"
          class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>Produk yang sama tidak boleh dimasukkan lebih dari satu kali.</span>
        </div>
        <div
          v-if="invalidOrderDiscount"
          class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>Diskon PO tidak boleh melebihi subtotal.</span>
        </div>
      </div>
    </section>

    <!-- ============================================ -->
    <!-- SECTION 3: RINGKASAN & CATATAN               -->
    <!-- ============================================ -->
    <section class="grid grid-cols-12 gap-4">
      <!-- NOTES -->
      <div class="col-span-12 lg:col-span-7">
        <BaseTextarea v-model="form.notes" label="Catatan PO" placeholder="Catatan tambahan untuk PO..." :rows="6" :disabled="isBusy" />
      </div>

      <!-- SUMMARY -->
      <div class="col-span-12 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/30 lg:col-span-5">
        <div class="space-y-3">
          <div class="flex items-center justify-between text-sm">
            <span class="text-slate-600 dark:text-slate-400">Subtotal</span>
            <strong class="text-slate-800 dark:text-slate-100">{{ formatCurrency(subtotal) }}</strong>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Diskon PO</label>
            <CurrencyInput v-model="form.discount_amount" :min="0" size="sm" :disabled="isBusy" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Pajak</label>
            <CurrencyInput v-model="form.tax_amount" :min="0" size="sm" :disabled="isBusy" />
          </div>
          <div class="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-700">
            <span class="font-semibold text-slate-800 dark:text-slate-100">Total PO</span>
            <span class="text-xl font-bold text-primary-600 dark:text-primary-400">{{ formatCurrency(total) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ============================================ -->
    <!-- ACTIONS (Footer)                             -->
    <!-- ============================================ -->
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      <BaseButton type="button" variant="secondary" :disabled="isBusy" @click="handleClose">Batal</BaseButton>
      <BaseButton type="submit" :disabled="!canSubmit">
        <span v-if="isBusy" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
        <Save v-else class="h-4 w-4" />
        {{ isBusy ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Purchase Order' }}
      </BaseButton>
    </div>
  </form>
</template>
