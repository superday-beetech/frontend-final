import { computed, unref, type MaybeRef } from 'vue'
import type { InventoryBalance, NumericValue } from '../types/inventory'

function toNumber(value: NumericValue | null | undefined): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

export function useInventoryBalance(source: MaybeRef<InventoryBalance[] | null | undefined>) {
  const balances = computed(() => unref(source) ?? [])

  const summary = computed(() => {
    return balances.value.reduce(
      (result, balance) => {
        result.quantityOnHand += toNumber(balance.quantity_on_hand)
        result.quantityReserved += toNumber(balance.quantity_reserved)
        result.quantityAvailable += toNumber(balance.quantity_available)
        result.totalValue += toNumber(balance.quantity_on_hand) * toNumber(balance.unit_cost)

        return result
      },
      {
        quantityOnHand: 0,
        quantityReserved: 0,
        quantityAvailable: 0,
        totalValue: 0,
      }
    )
  })

  const quantityOnHand = computed(() => summary.value.quantityOnHand)
  const quantityReserved = computed(() => summary.value.quantityReserved)
  const quantityAvailable = computed(() => summary.value.quantityAvailable)
  const totalValue = computed(() => summary.value.totalValue)

  const hasStock = computed(() => quantityOnHand.value > 0)
  const hasAvailableStock = computed(() => quantityAvailable.value > 0)
  const isNegativeStock = computed(() => quantityOnHand.value < 0)

  function getLocationBalance(locationId: NumericValue) {
    const matching = balances.value.filter((balance) => Number(balance.location_id) === Number(locationId))

    return matching.reduce(
      (result, balance) => {
        result.quantityOnHand += toNumber(balance.quantity_on_hand)
        result.quantityReserved += toNumber(balance.quantity_reserved)
        result.quantityAvailable += toNumber(balance.quantity_available)
        result.totalValue += toNumber(balance.quantity_on_hand) * toNumber(balance.unit_cost)

        return result
      },
      {
        quantityOnHand: 0,
        quantityReserved: 0,
        quantityAvailable: 0,
        totalValue: 0,
      }
    )
  }

  function getAvailableAtLocation(locationId: NumericValue): number {
    return getLocationBalance(locationId).quantityAvailable
  }

  function canFulfill(quantity: NumericValue, locationId?: NumericValue | null): boolean {
    const requested = toNumber(quantity)

    if (requested <= 0) return false

    const available = locationId == null ? quantityAvailable.value : getAvailableAtLocation(locationId)

    return requested <= available
  }

  return {
    balances,
    summary,
    quantityOnHand,
    quantityReserved,
    quantityAvailable,
    totalValue,
    hasStock,
    hasAvailableStock,
    isNegativeStock,
    getLocationBalance,
    getAvailableAtLocation,
    canFulfill,
  }
}
