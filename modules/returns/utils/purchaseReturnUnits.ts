/**
 * Purchase Return quantities are entered in the Goods Receipt unit by the user,
 * while batch balances and the return stock ledger use the product base unit.
 */

export function toPurchaseReturnBaseQuantity(quantityInReceiptUnit: number, conversionFactor: number): number {
  if (!Number.isFinite(quantityInReceiptUnit) || quantityInReceiptUnit < 0) {
    throw new RangeError('Kuantitas retur tidak valid.')
  }
  if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    throw new RangeError('Faktor konversi satuan tidak valid.')
  }

  return Number((quantityInReceiptUnit * conversionFactor).toFixed(3))
}

export function fromPurchaseReturnBaseQuantity(quantityInBaseUnit: number, conversionFactor: number): number {
  if (!Number.isFinite(quantityInBaseUnit) || quantityInBaseUnit < 0) {
    throw new RangeError('Saldo batch tidak valid.')
  }
  if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    throw new RangeError('Faktor konversi satuan tidak valid.')
  }

  return Number((quantityInBaseUnit / conversionFactor).toFixed(3))
}

export function maxPurchaseReturnReceiptQuantity(
  quantityRemainingBase: number,
  receivedQuantityReceiptUnit: number,
  conversionFactor: number,
): number {
  return Math.min(
    fromPurchaseReturnBaseQuantity(quantityRemainingBase, conversionFactor),
    receivedQuantityReceiptUnit,
  )
}
