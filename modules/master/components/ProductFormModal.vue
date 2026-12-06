<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Package, Boxes, Save, X } from 'lucide-vue-next'

import { useToast } from '@/shared/composables/useToast'
import { useCurrencyInput } from '@/shared/composables/useCurrencyInput'
import { useMasterOptions } from '../composables/useMasterOptions'
import { useProductForm } from './composables/useProductForm'

import type { InfoRow, PharmacyForm, UnitConversionRow } from './composables/useProductForm'

import productService, { type Product, type ProductPayload } from '../services/productService'

import ProductCoreTab from './product-form/ProductCoreTab.vue'
import ProductAttributesTab from './product-form/ProductAttributesTab.vue'
import { INFO_TYPE_OPTIONS, STATUS_OPTIONS } from './constants/product.ts'

const props = defineProps<{
  product?: Product | null
}>()

const emit = defineEmits<{
  select: [value: Product]
  close: []
}>()

// ------------------------------------------------------
// Master options
// ------------------------------------------------------

const toast = useToast()

const {
  categoryOptions,
  unitOptions,
  dosageFormOptions,
  loading: loadingOptions,
  loaded: optionsLoaded,
  load: loadMasterOptions,
} = useMasterOptions()

// ------------------------------------------------------
// Product form state
// ------------------------------------------------------

const editableProduct = ref<Product | null>(null)

const purchasePrice = ref<number | string>(0)
const sellingPrice = ref<number | string>(0)

const purchasePriceInput = useCurrencyInput(purchasePrice)
const sellingPriceInput = useCurrencyInput(sellingPrice)

const productForm = useProductForm({
  product: editableProduct,
  dosageFormOptions,
  onError: (message) => toast.error(message),
  onSuccess: (message) => toast.success(message),
  onWarning: (message) => toast.warning(message),
})

const {
  activeTab,
  saving,
  form,
  pharmacyForm,
  unitConversions,
  productInfos,
  sku,
  images,
  selectedDosageFormId,
  onDosageFormChange,
  reset,
  save,
  loadAttributes,
  attributesLoaded,
  skuMode,
  setSkuMode,
} = productForm

// ------------------------------------------------------
// UI state
// ------------------------------------------------------

const loadingProduct = ref(false)

const isEditing = computed(() => Boolean(props.product?.id))

const isBusy = computed(() => loadingProduct.value || loadingOptions.value || saving.value)

const canSave = computed(() => {
  if (isBusy.value || !optionsLoaded.value) {
    return false
  }

  if (!isEditing.value) {
    return true
  }

  return Boolean(editableProduct.value && attributesLoaded.value)
})

const tabs = [
  {
    key: 'product',
    label: 'Informasi Produk',
    icon: Package,
  },
  {
    key: 'attributes',
    label: 'Atribut Produk',
    icon: Boxes,
  },
] as const

// ------------------------------------------------------
// Request lifecycle
// ------------------------------------------------------

let productLoadVersion = 0

function isCurrentProductRequest(version: number): boolean {
  return version === productLoadVersion
}

onBeforeUnmount(() => {
  productLoadVersion++
})

// ------------------------------------------------------
// Currency synchronization
// ------------------------------------------------------

function toSafeNumber(value: number | string | null | undefined): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function getGeneralBasePrice(product: Product): number {
  const price = product.prices?.find(
    (item) =>
      Number(item.unit_id) === Number(product.unit_id) &&
      item.customer_type == null &&
      Number(item.min_qty) === 1 &&
      Number(item.is_active ?? 1) === 1
  )

  return toSafeNumber(price?.price ?? product.selling_price)
}

function syncCurrency(product: Product | null): void {
  purchasePrice.value = toSafeNumber(product?.purchase_price)
  sellingPrice.value = product ? getGeneralBasePrice(product) : 0
}

watch(purchasePrice, (value) => {
  form.value.purchase_price = toSafeNumber(value)
})

watch(sellingPrice, (value) => {
  form.value.selling_price = toSafeNumber(value)
})

// ------------------------------------------------------
// Product loading
// ------------------------------------------------------

function clearProductForm(): void {
  editableProduct.value = null
  reset(null)
  syncCurrency(null)
}

/**
 * Memuat detail lengkap sebelum form edit dapat digunakan.
 *
 * Detail list tidak digunakan sebagai sumber data edit.
 * Relasi units dan prices wajib tersedia karena backend
 * memperlakukan payload update sebagai full-state.
 */
async function loadProduct(product: Product | null | undefined): Promise<void> {
  const requestVersion = ++productLoadVersion
  const productId = Number(product?.id)

  clearProductForm()

  if (!Number.isInteger(productId) || productId <= 0) {
    loadingProduct.value = false
    return
  }

  loadingProduct.value = true

  try {
    const response = await productService.getById(productId)

    if (!isCurrentProductRequest(requestVersion)) {
      return
    }

    const result = response.data

    if (result.error || !result.data) {
      throw new Error(typeof result.message === 'string' ? result.message : 'Gagal memuat detail produk.')
    }

    const detail = result.data

    if (!Array.isArray(detail.units) || !Array.isArray(detail.prices)) {
      throw new Error('Detail produk belum memuat data satuan dan harga. Penyimpanan dibatalkan.')
    }

    editableProduct.value = detail
    reset(detail)
    syncCurrency(detail)

    await loadAttributes()

    if (!isCurrentProductRequest(requestVersion)) {
      return
    }

    if (!attributesLoaded.value) {
      throw new Error('Atribut produk belum berhasil dimuat. Penyimpanan dibatalkan.')
    }
  } catch (error: unknown) {
    if (!isCurrentProductRequest(requestVersion)) {
      return
    }

    clearProductForm()

    toast.error(error instanceof Error ? error.message : 'Gagal memuat detail produk.')
  } finally {
    if (isCurrentProductRequest(requestVersion)) {
      loadingProduct.value = false
    }
  }
}

watch(
  () => props.product?.id,
  () => {
    void loadProduct(props.product)
  },
  { immediate: true }
)

// ------------------------------------------------------
// Form updates
// ------------------------------------------------------

function updateForm(value: ProductPayload): void {
  if (value.sku !== form.value.sku) {
    sku.setManual(value.sku)
  }

  form.value = value
}

function updatePharmacyForm(value: PharmacyForm): void {
  pharmacyForm.value = value
}

function updateUnitConversions(rows: UnitConversionRow[]): void {
  unitConversions.value = rows
}

function updateProductInfos(rows: InfoRow[]): void {
  productInfos.value = rows
}

// ------------------------------------------------------
// Unit conversions
// ------------------------------------------------------

function addUnitConversion(): void {
  if (saving.value) return

  unitConversions.value.push({
    unit_id: null,
    qty: null,
    selling_price: null,
    is_purchase_unit: 0,
    is_sale_unit: 0,
  })
}

function removeUnitConversion(index: number): void {
  if (saving.value) return
  if (index < 0 || index >= unitConversions.value.length) return

  unitConversions.value.splice(index, 1)
}

// ------------------------------------------------------
// Product information
// ------------------------------------------------------

function addProductInfo(): void {
  if (saving.value) return

  productInfos.value.push({
    group: 'indication',
    title: '',
    content: '',
  })
}

function removeProductInfo(index: number): void {
  if (saving.value) return
  if (index < 0 || index >= productInfos.value.length) return

  productInfos.value.splice(index, 1)
}

// ------------------------------------------------------
// Currency input handlers
// ------------------------------------------------------

function updatePurchasePrice(value: string): void {
  purchasePriceInput.update(value)
}

function updateSellingPrice(value: string): void {
  sellingPriceInput.update(value)
}

// ------------------------------------------------------
// SKU
// ------------------------------------------------------

async function generateSkuManual(): Promise<void> {
  if (isEditing.value || saving.value || loadingProduct.value || sku.generating.value) {
    return
  }

  const categoryId = Number(form.value.category_id)
  const dosageForm = pharmacyForm.value.dosage_form.trim()

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    toast.warning('Silakan pilih kategori terlebih dahulu.')
    activeTab.value = 'product'
    return
  }

  if (!dosageForm) {
    toast.warning('Silakan pilih bentuk sediaan terlebih dahulu.')
    activeTab.value = 'attributes'
    return
  }

  const result = await sku.generate(categoryId, dosageForm)

  if (result) {
    toast.success('SKU berhasil dibuat.')
  }
}

// ------------------------------------------------------
// Save
// ------------------------------------------------------

async function handleSave(): Promise<void> {
  if (isBusy.value) return

  if (!optionsLoaded.value) {
    toast.warning('Data opsi belum berhasil dimuat.')
    return
  }

  if (isEditing.value) {
    if (!editableProduct.value) {
      toast.warning('Detail produk belum berhasil dimuat. Silakan coba kembali.')
      return
    }

    if (!attributesLoaded.value) {
      toast.warning('Atribut produk belum berhasil dimuat. Penyimpanan dibatalkan.')
      return
    }
  }

  const saved = await save()

  if (!saved) return

  editableProduct.value = saved

  emit('select', saved)
  emit('close')
}

// ------------------------------------------------------
// Initialization
// ------------------------------------------------------

onMounted(() => {
  void loadMasterOptions()
})
</script>

<template>
  <div class="w-full space-y-4">
    <!-- Tab navigation -->
    <nav class="flex gap-1 border-b border-slate-200 dark:border-slate-800" role="tablist" aria-label="Form produk">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.key"
        :aria-controls="`product-form-panel-${tab.key}`"
        class="-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-0.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 sm:px-4 sm:text-sm"
        :class="
          activeTab === tab.key
            ? 'border-primary-600 text-primary-700 dark:text-primary-400'
            : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
        "
        @click="activeTab = tab.key"
      >
        <component :is="tab.icon" class="h-4 w-4" aria-hidden="true" />
        {{ tab.label }}
      </button>
    </nav>

    <!-- Form content -->
    <form class="space-y-4" novalidate @submit.prevent="handleSave">
      <!-- Product tab -->
      <section v-show="activeTab === 'product'" id="product-form-panel-product" role="tabpanel" aria-label="Informasi produk">
        <ProductCoreTab
          :form="form"
          :category-options="categoryOptions"
          :unit-options="unitOptions"
          :status-options="STATUS_OPTIONS"
          :saving="saving"
          :loading-options="loadingOptions"
          :generating-sku="sku.generating.value"
          :is-editing="isEditing"
          :sku-mode="skuMode"
          :purchase-price-formatted="purchasePriceInput.formattedValue.value"
          :selling-price-formatted="sellingPriceInput.formattedValue.value"
          @update:form="updateForm"
          @update:sku-mode="setSkuMode"
          @update:purchase-price="updatePurchasePrice"
          @update:selling-price="updateSellingPrice"
          @generate-sku="generateSkuManual"
        />
      </section>

      <!-- Attributes tab -->
      <section v-show="activeTab === 'attributes'" id="product-form-panel-attributes" role="tabpanel" aria-label="Atribut farmasi">
        <ProductAttributesTab
          :pharmacy-form="pharmacyForm"
          :unit-conversions="unitConversions"
          :product-infos="productInfos"
          :images="images.images.value"
          :image-uploading="images.uploading.value"
          :dosage-form-options="dosageFormOptions"
          :unit-options="unitOptions"
          :info-type-options="INFO_TYPE_OPTIONS"
          :selected-dosage-form-id="selectedDosageFormId"
          :saving="saving"
          :loading-options="loadingOptions"
          @update:pharmacy-form="updatePharmacyForm"
          @update:unit-conversions="updateUnitConversions"
          @update:product-infos="updateProductInfos"
          @dosage-form-change="onDosageFormChange"
          @add-unit-conversion="addUnitConversion"
          @remove-unit-conversion="removeUnitConversion"
          @add-product-info="addProductInfo"
          @remove-product-info="removeProductInfo"
          @add-image="images.add"
          @remove-image="images.remove"
          @set-primary-image="images.setPrimary"
        />
      </section>

      <!-- Footer actions -->
      <footer
        class="relative bottom-0 z-10 -mx-6 -mb-6 mt-4 flex flex-col-reverse gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:flex-row sm:items-center sm:justify-between sm:px-6"
      >
        <p class="text-center text-xs text-slate-500 sm:text-left">
          <template v-if="activeTab === 'product'">
            Field bertanda
            <span class="font-semibold text-rose-600">*</span>
            wajib diisi.
          </template>

          <template v-else>Atribut farmasi, satuan, dan informasi tambahan.</template>
        </p>

        <div class="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:flex-none sm:text-sm"
            :disabled="isBusy"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
            Batal
          </button>

          <button
            type="submit"
            class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:text-sm"
            :disabled="!canSave"
          >
            <span v-if="saving" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />

            <Save v-else class="h-4 w-4" aria-hidden="true" />

            {{ saving ? 'Menyimpan...' : 'Simpan' }}
          </button>
        </div>
      </footer>
    </form>
  </div>
</template>
