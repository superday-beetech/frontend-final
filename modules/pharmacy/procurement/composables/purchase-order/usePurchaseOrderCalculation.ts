import { computed } from 'vue'

import { useDiscount } from '@/shared/composables/useDiscount'

import type { FormItem } from '../../types/purchaseOrderForm'
import { MONEY_SCALE, roundTo, toNumber } from '../../utils/purchaseOrderMath'

interface UsePurchaseOrderCalculationOptions {
  getItems: () => FormItem[]
  getOrderDiscount: () => number
  getTax: () => number
}

export function usePurchaseOrderCalculation(options: UsePurchaseOrderCalculationOptions) {
  const { calculateDiscount, isDiscountValid } = useDiscount()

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

  const subtotal = computed(() =>
    roundTo(
      options.getItems().reduce((sum, item) => sum + getItemNet(item), 0),
      MONEY_SCALE
    )
  )

  const total = computed(() => {
    const discount = Math.max(0, toNumber(options.getOrderDiscount()))

    const tax = Math.max(0, toNumber(options.getTax()))

    return roundTo(Math.max(0, subtotal.value - discount + tax), MONEY_SCALE)
  })

  const invalidItemDiscount = computed(() =>
    options.getItems().some((item) => !isDiscountValid(getItemGross(item), item.discount_amount, item.discount_mode))
  )

  return {
    subtotal,
    total,
    invalidItemDiscount,

    getItemGross,
    getItemDiscount,
    getItemNet,
  }
}
