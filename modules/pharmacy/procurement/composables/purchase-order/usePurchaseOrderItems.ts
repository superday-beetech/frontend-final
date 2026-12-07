import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'

import { http as api } from '@/core/api/client'
import { getApiErrorMessage } from '@/core/api/errors'
import type { OptionItem } from '@/shared/composables/useOption'

import type { FormItem, ProductOption, ProductUnitOption } from '../../types/purchaseOrderForm'
import { COST_SCALE, createItemKey, roundTo, toNumber } from '../../utils/purchaseOrderMath'

interface UsePurchaseOrderItemsOptions {
  getItems: () => FormItem[]
  products: ComputedRef<ProductOption[]>
}

/**
 * true  = purchase_price adalah harga satuan dasar (dikali conversion_factor satuan pembelian).
 * false = purchase_price sudah harga per satuan pembelian.
 *
 * Jangan ubah sebelum semantik harga master produk dipastikan.
 */
const PURCHASE_PRICE_IS_PER_BASE_UNIT = true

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

function extractList<T>(response: unknown): T[] {
  const root = response as {
    data?:
      | {
          data?: unknown
          items?: unknown
        }
      | unknown
  }

  const outer = root?.data
  const data = outer && typeof outer === 'object' && 'data' in outer ? (outer as { data?: unknown }).data : (outer ?? response)

  if (Array.isArray(data)) {
    return data as T[]
  }

  if (data && typeof data === 'object' && 'items' in data) {
    const items = (data as { items?: unknown }).items
    return Array.isArray(items) ? (items as T[]) : []
  }

  return []
}

export function usePurchaseOrderItems(options: UsePurchaseOrderItemsOptions) {
  const getItems = options.getItems
  const products = options.products

  const productToAdd = ref<number | ''>('')

  const productUnits = ref<Record<number, ProductUnitOption[]>>({})
  const loadingProductUnits = ref<Record<number, boolean>>({})
  const productUnitErrors = ref<Record<number, string>>({})

  const addProductError = ref('')
  const unitWarnings = ref<string[]>([])

  const unitPromises = new Map<number, Promise<ProductUnitOption[]>>()

  // 🔒 Produk yang sedang diproses addProduct (menunggu request satuan).
  // Mencegah duplikasi ketika user klik/Enter dua kali sebelum request selesai.
  const addingProductIds = new Set<number>()

  // ==================================================
  // Product Selection
  // ==================================================

  const selectedProductIds = computed<number[]>(() =>
    getItems()
      .filter((item) => item.product_id !== '')
      .map((item) => Number(item.product_id))
  )

  const availableProducts = computed<OptionItem[]>(() =>
    products.value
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

    return products.value.find((product) => Number(product.id) === Number(productId))
  }

  function getProductName(productId: number | ''): string {
    return getProduct(productId)?.name ?? 'Produk tidak ditemukan'
  }

  function getProductSku(productId: number | ''): string {
    return getProduct(productId)?.sku ?? '-'
  }

  // ==================================================
  // Purchase Units
  // ==================================================

  function loadPurchaseUnits(productId: number): Promise<ProductUnitOption[]> {
    const cached = productUnits.value[productId]

    if (cached?.length) {
      return Promise.resolve(cached)
    }

    const existingPromise = unitPromises.get(productId)

    if (existingPromise) {
      return existingPromise
    }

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

        // Hanya cache hasil berisi; hasil kosong tidak di-cache agar bisa dicoba lagi.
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

  // ==================================================
  // Product Price
  // ==================================================

  function priceForUnit(productId: number, unitId: number | ''): number {
    const basePrice = toNumber(getProduct(productId)?.purchase_price)

    if (!PURCHASE_PRICE_IS_PER_BASE_UNIT) {
      return roundTo(basePrice, COST_SCALE)
    }

    const unit = productUnits.value[productId]?.find((item) => Number(item.unit_id) === Number(unitId))

    // Satuan belum termuat / tidak dikenal: jangan asumsikan conversion_factor = 1,
    // karena harga per satuan pembelian bisa jauh berbeda dari harga dasar.
    if (!unit) {
      return roundTo(basePrice, COST_SCALE)
    }

    const conversionFactor = toNumber(unit.conversion_factor)

    return roundTo(basePrice * (conversionFactor > 0 ? conversionFactor : 1), COST_SCALE)
  }

  // ==================================================
  // Add Product
  // ==================================================

  async function addProduct(productIdValue: string | number | null): Promise<void> {
    if (productIdValue === '' || productIdValue === null) {
      return
    }

    const productId = Number(productIdValue)

    productToAdd.value = ''
    addProductError.value = ''

    if (!Number.isInteger(productId) || productId <= 0) {
      return
    }

    // 🔒 Cegah pemrosesan ganda untuk produk yang sama sebelum request selesai.
    if (addingProductIds.has(productId)) {
      return
    }

    const product = products.value.find((item) => Number(item.id) === productId)

    if (!product) return

    if (selectedProductIds.value.includes(productId)) {
      return
    }

    addingProductIds.add(productId)

    try {
      // Simpan referensi array item saat ini: form bisa diganti (modal dipakai ulang)
      // selama menunggu request.
      const items = getItems()
      const units = await loadPurchaseUnits(productId)

      if (items !== getItems()) {
        return
      }

      if (units.length === 0) {
        addProductError.value = `${product.name}: ${productUnitErrors.value[productId] ?? 'Produk belum memiliki satuan pembelian aktif.'}`

        return
      }

      // Cek ulang karena request satuan berjalan secara asynchronous.
      if (selectedProductIds.value.includes(productId)) {
        return
      }

      const unitId = Number(units[0].unit_id)

      items.push({
        ...createEmptyItem(),
        product_id: productId,
        unit_id: unitId,
        unit_cost: priceForUnit(productId, unitId),
      })
    } finally {
      addingProductIds.delete(productId)
    }
  }

  // ==================================================
  // Remove Product
  // ==================================================

  function removeItem(index: number): void {
    const items = getItems()

    if (index < 0 || index >= items.length) {
      return
    }

    const [removed] = items.splice(index, 1)

    // Bersihkan error/warning terkait produk yang dihapus (jika tidak dipakai baris lain).
    const productId = removed?.product_id

    if (productId !== '' && productId !== undefined) {
      const stillUsed = getItems().some((item) => Number(item.product_id) === Number(productId))

      if (!stillUsed) {
        addProductError.value = ''
      }
    }
  }

  // ==================================================
  // Unit Change
  // ==================================================

  /**
   * Ganti satuan = harga per satuan baru, sehingga harga dihitung ulang dari master
   * dan `cost_manual` dilepas. User tetap bisa override manual setelahnya.
   */
  function onUnitChange(item: FormItem, unitId: string | number | null): void {
    if (item.product_id === '') {
      return
    }

    const nextUnitId = Number(unitId)

    if (!Number.isInteger(nextUnitId) || nextUnitId <= 0) {
      return
    }

    item.cost_manual = false
    item.unit_cost = priceForUnit(Number(item.product_id), nextUnitId)

    // Warning satuan historis sudah tidak relevan setelah user memilih satuan valid.
    if (unitWarnings.value.length > 0) {
      const productName = getProductName(item.product_id)

      unitWarnings.value = unitWarnings.value.filter((name) => name !== productName)
    }
  }

  // ==================================================
  // Unit Options
  // ==================================================

  function getUnitOptions(productId: number | ''): { label: string; value: number }[] {
    if (!productId) return []

    const units = productUnits.value[Number(productId)] ?? []

    return units.map((unit) => ({
      label: unit.abbreviation || unit.unit_name,
      value: Number(unit.unit_id),
    }))
  }

  // ==================================================
  // Hydrate Existing Purchase Order
  // ==================================================

  async function hydrateItemUnits(): Promise<void> {
    const currentItems = getItems()
    const warnings: string[] = []

    await Promise.all(
      currentItems.map(async (item) => {
        if (item.product_id === '') return

        const productId = Number(item.product_id)
        const units = await loadPurchaseUnits(productId)

        if (units.length === 0) return

        const unitExists = units.some((unit) => Number(unit.unit_id) === Number(item.unit_id))

        if (!unitExists) {
          // Satuan historis tidak boleh diganti otomatis.
          item.unit_id = ''

          const productName = getProductName(item.product_id)

          if (!warnings.includes(productName)) {
            warnings.push(productName)
          }
        }
      })
    )

    // Jangan biarkan proses lama menimpa warning dari proses baru.
    if (currentItems === getItems()) {
      unitWarnings.value = warnings
    }
  }

  return {
    productToAdd,
    productUnits,
    loadingProductUnits,
    productUnitErrors,
    addProductError,
    unitWarnings,

    selectedProductIds,
    availableProducts,

    getProduct,
    getProductName,
    getProductSku,
    getUnitOptions,

    loadPurchaseUnits,
    addProduct,
    removeItem,
    onUnitChange,
    hydrateItemUnits,
  }
}
