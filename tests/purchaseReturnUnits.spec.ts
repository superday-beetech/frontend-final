import { describe, expect, it } from 'vitest'
import {
  fromPurchaseReturnBaseQuantity,
  maxPurchaseReturnReceiptQuantity,
  toPurchaseReturnBaseQuantity,
} from '../modules/returns/utils/purchaseReturnUnits'

describe('purchase return unit conversion', () => {
  it('keeps base-unit products unchanged', () => {
    expect(toPurchaseReturnBaseQuantity(3.25, 1)).toBe(3.25)
    expect(fromPurchaseReturnBaseQuantity(3.25, 1)).toBe(3.25)
  })

  it('converts entered receipt quantities into base quantities for the API', () => {
    expect(toPurchaseReturnBaseQuantity(2, 12)).toBe(24)
    expect(toPurchaseReturnBaseQuantity(0.125, 8)).toBe(1)
  })

  it('converts available batch balance back to the receipt unit for the form', () => {
    expect(fromPurchaseReturnBaseQuantity(30, 12)).toBe(2.5)
    expect(maxPurchaseReturnReceiptQuantity(30, 4, 12)).toBe(2.5)
    expect(maxPurchaseReturnReceiptQuantity(60, 4, 12)).toBe(4)
  })

  it('rejects invalid quantities and conversion factors', () => {
    expect(() => toPurchaseReturnBaseQuantity(-1, 12)).toThrow(RangeError)
    expect(() => toPurchaseReturnBaseQuantity(1, 0)).toThrow(RangeError)
    expect(() => fromPurchaseReturnBaseQuantity(Number.NaN, 1)).toThrow(RangeError)
  })
})
