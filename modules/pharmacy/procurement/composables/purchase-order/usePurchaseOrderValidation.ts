import { computed } from 'vue'
import type { ComputedRef } from 'vue'

import type { FormItem, NumberMode, ProductUnitOption, PurchaseOrderFormState } from '../../types/purchaseOrderForm'
import { toNumber } from '../../utils/purchaseOrderMath'

interface UsePurchaseOrderValidationOptions {
  getForm: () => PurchaseOrderFormState
  getNumberMode: () => NumberMode
  getProductUnits: () => Record<number, ProductUnitOption[]>

  subtotal: ComputedRef<number>
  invalidItemDiscount: ComputedRef<boolean>
  isBusy: ComputedRef<boolean>
}

export function usePurchaseOrderValidation(options: UsePurchaseOrderValidationOptions) {
  const getForm = options.getForm
  const getNumberMode = options.getNumberMode
  const getProductUnits = options.getProductUnits

  const subtotal = options.subtotal
  const invalidItemDiscount = options.invalidItemDiscount
  const isBusy = options.isBusy

  const duplicateProducts = computed(() => {
    const selected = getForm()
      .items.filter((item) => item.product_id !== '')
      .map((item) => Number(item.product_id))

    return selected.length !== new Set(selected).size
  })

  const invalidItems = computed(() => {
    const items = getForm().items
    const productUnits = getProductUnits()

    if (items.length === 0) return true

    return items.some((item: FormItem) => {
      const quantity = toNumber(item.quantity)
      const unitCost = toNumber(item.unit_cost)
      const productId = Number(item.product_id)
      const unitId = Number(item.unit_id)

      const units = productUnits[productId] ?? []

      return (
        item.product_id === '' ||
        !Number.isInteger(unitId) ||
        unitId <= 0 ||
        !units.some((unit) => Number(unit.unit_id) === unitId) ||
        quantity <= 0 ||
        unitCost < 0
      )
    })
  })

  const invalidExpectedDate = computed(() => {
    const form = getForm()

    return Boolean(form.expected_date) && form.expected_date < form.order_date
  })

  const invalidOrderDiscount = computed(() => {
    const form = getForm()
    const value = toNumber(form.discount_amount)

    if (value < 0) return true

    if (form.discount_mode === 'percent') return value > 100

    return value > subtotal.value
  })

  const invalidTax = computed(() => toNumber(getForm().tax_amount) < 0)

  const canSubmit = computed(() => {
    const form = getForm()

    return (
      !isBusy.value &&
      (getNumberMode() === 'auto' || Boolean(form.order_number.trim())) &&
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
  })

  return {
    duplicateProducts,
    invalidItems,
    invalidExpectedDate,
    invalidOrderDiscount,
    invalidTax,
    canSubmit,
  }
}
