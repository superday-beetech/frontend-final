import { ref, type Ref } from 'vue'

import type { DiscountMode, PosCartItem, ProductSearchResult, ProductUnitOption } from '../../types/sales'

import { itemDiscountAmount, itemGross, roundMoney, toNumber } from '../../utils/posMath'

export interface PosCartOptions {
  items?: Ref<PosCartItem[]>
  ensureEditable?: () => void
}

export function usePosCart(options: PosCartOptions = {}) {
  const cart = options.items ?? ref<PosCartItem[]>([])

  // ============================================
  // GUARD
  // ============================================
  function ensureEditable(): void {
    options.ensureEditable?.()
  }

  // ============================================
  // VALIDATION
  // ============================================
  function validateQuantity(quantity: number, productName: string): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`Kuantitas ${productName} tidak valid.`)
    }
  }

  /**
   * Stok disimpan dalam satuan dasar.
   * Qty penjualan dikalikan faktor konversi satuan.
   */
  function validateStock(item: PosCartItem, quantity: number): void {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return
    }

    if (item.available_stock === undefined) return

    const factor = toNumber(item.unit_conversion_factor ?? 1)
    const requiredStock = quantity * factor
    const availableStock = toNumber(item.available_stock)

    if (requiredStock > availableStock) {
      throw new Error(`Stok ${item.product_name} tidak mencukupi. ` + `Dibutuhkan: ${requiredStock}, tersedia: ${availableStock}.`)
    }
  }

  // ============================================
  // DISCOUNT
  // ============================================
  function syncItemDiscount(item: PosCartItem): void {
    const mode = item.discount_mode ?? 'amount'

    if (mode === 'amount') {
      item.discount_value = Math.min(roundMoney(itemGross(item)), toNumber(item.discount_value ?? item.discount_amount))
    }

    item.discount_amount = roundMoney(itemDiscountAmount(item))
  }

  // ============================================
  // FIND CART ITEM
  // ============================================
  function findItem(productId: number, unitId: number): PosCartItem | undefined {
    return cart.value.find((item) => item.product_id === productId && item.unit_id === unitId)
  }

  // ============================================
  // RESOLVE UNIT
  // ============================================
  /**
   * Menentukan satuan penjualan.
   * Jika unitId tidak diberikan, gunakan satuan default produk.
   */
  function resolveUnit(product: ProductSearchResult, selectedUnitId?: number): ProductUnitOption {
    const units = product.units ?? []
    const unitId = selectedUnitId ?? product.unit_id

    const unit = units.find((item) => Number(item.unit_id) === Number(unitId))

    if (unit) {
      const conversionFactor = toNumber(unit.conversion_factor)

      if (
        unit.selling_price === null ||
        unit.selling_price === undefined ||
        !Number.isFinite(Number(unit.selling_price)) ||
        Number(unit.selling_price) < 0
      ) {
        throw new Error(`Harga satuan ${unit.unit_name} belum tersedia atau tidak valid.`)
      }

      if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
        throw new Error(`Konversi satuan ${unit.unit_name} tidak valid.`)
      }

      return unit
    }

    // Kompatibilitas produk lama tanpa units[].
    if (Number(unitId) === Number(product.unit_id) && units.length === 0) {
      const price = Number(product.selling_price)

      if (!Number.isFinite(price) || price < 0) {
        throw new Error('Harga jual produk tidak valid.')
      }

      return {
        unit_id: product.unit_id,
        unit_name: product.unit_name ?? 'Satuan',
        abbreviation: product.unit_abbreviation ?? '',
        conversion_factor: 1,
        selling_price: price,
        barcode: product.barcode,
      }
    }

    throw new Error('Satuan produk tidak ditemukan atau tidak aktif.')
  }

  // ============================================
  // ADD PRODUCT
  // ============================================
  /**
   * Identitas item adalah product_id + unit_id.
   * Produk sama dengan satuan berbeda menjadi baris berbeda.
   */
  function addProduct(product: ProductSearchResult, selectedUnitId?: number): void {
    ensureEditable()

    if (!product.is_active) {
      throw new Error('Produk tidak aktif.')
    }

    const unit = resolveUnit(product, selectedUnitId)

    const price = toNumber(unit.selling_price)
    const conversionFactor = toNumber(unit.conversion_factor)

    if (!Number.isFinite(price) || price < 0) {
      throw new Error(`Harga satuan ${unit.unit_name} tidak valid.`)
    }

    if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
      throw new Error(`Konversi satuan ${unit.unit_name} tidak valid.`)
    }

    const existing = findItem(product.id, unit.unit_id)

    if (existing) {
      const nextQuantity = existing.quantity + 1

      validateStock(existing, nextQuantity)

      existing.quantity = nextQuantity
      syncItemDiscount(existing)

      return
    }

    const item: PosCartItem = {
      product_id: product.id,
      unit_id: unit.unit_id,

      sku: product.sku,
      barcode: unit.barcode ?? product.barcode ?? null,

      product_name: product.name,
      unit_name: unit.unit_name,

      quantity: 1,
      unit_price: roundMoney(price),
      unit_conversion_factor: conversionFactor,

      discount_amount: 0,
      discount_mode: 'amount',
      discount_value: 0,

      available_stock: product.stock_available === undefined ? undefined : toNumber(product.stock_available),
    }

    validateStock(item, item.quantity)

    cart.value.push(item)
  }

  // ============================================
  // UPDATE QUANTITY
  // ============================================
  function updateQuantity(productId: number, unitId: number, quantity: number): void {
    ensureEditable()

    const item = findItem(productId, unitId)

    if (!item) return

    if (!Number.isFinite(quantity) || quantity <= 0) {
      removeProduct(productId, unitId)
      return
    }

    validateQuantity(quantity, item.product_name)
    validateStock(item, quantity)

    item.quantity = quantity

    syncItemDiscount(item)
  }

  // ============================================
  // UPDATE UNIT PRICE
  // ============================================
  function updateUnitPrice(productId: number, unitId: number, price: number): void {
    ensureEditable()

    const item = findItem(productId, unitId)

    if (!item) return

    if (!Number.isFinite(price) || price < 0) {
      throw new Error('Harga jual tidak valid.')
    }

    item.unit_price = roundMoney(price)

    syncItemDiscount(item)
  }

  // ============================================
  // UPDATE DISCOUNT
  // ============================================

  function updateItemDiscount(productId: number, unitId: number, mode: DiscountMode, value: number): void {
    ensureEditable()

    const item = findItem(productId, unitId)

    if (!item) return

    if (!Number.isFinite(value) || value < 0) {
      throw new Error('Nilai diskon tidak valid.')
    }

    item.discount_mode = mode

    item.discount_value = mode === 'percent' ? Math.min(100, value) : Math.min(itemGross(item), value)

    syncItemDiscount(item)
  }

  // ============================================
  // UPDATE NOTES
  // ============================================
  function updateItemNotes(productId: number, unitId: number, value: string): void {
    ensureEditable()

    const item = findItem(productId, unitId)

    if (!item) return

    item.notes = value.trim() || null
  }

  // ============================================
  // REMOVE PRODUCT
  // ============================================
  function removeProduct(productId: number, unitId: number): void {
    ensureEditable()

    cart.value = cart.value.filter((item) => !(item.product_id === productId && item.unit_id === unitId))
  }

  // ============================================
  // CLEAR CART
  // ============================================
  function clearCart(): void {
    ensureEditable()

    cart.value = []
  }

  // ============================================
  // RETURN
  // ============================================
  return {
    cart,

    validateQuantity,
    validateStock,
    syncItemDiscount,

    addProduct,
    updateQuantity,
    updateUnitPrice,
    updateItemDiscount,
    updateItemNotes,
    removeProduct,
    clearCart,
  }
}
