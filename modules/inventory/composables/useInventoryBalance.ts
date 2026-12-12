import { computed, unref, type MaybeRef } from 'vue'
import type { InventoryBalance, NumericValue } from '../types/inventory'

const numberOf = (value: NumericValue | null | undefined): number => Number(value ?? 0) || 0

export function useInventoryBalance(balances: MaybeRef<InventoryBalance[]>) {
  const rows = computed(() => unref(balances))
  const quantityOnHand = computed(() => rows.value.reduce((sum, row) => sum + numberOf(row.quantity_on_hand), 0))
  const quantityReserved = computed(() => rows.value.reduce((sum, row) => sum + numberOf(row.quantity_reserved), 0))
  const quantityAvailable = computed(() => rows.value.reduce((sum, row) => sum + numberOf(row.quantity_available), 0))
  const inventoryValue = computed(() => rows.value.reduce((sum, row) => sum + numberOf(row.quantity_on_hand) * numberOf(row.unit_cost), 0))

  function getLocationBalance(locationId: number): InventoryBalance[] {
    return rows.value.filter(row => Number(row.location_id) === locationId)
  }

  function canFulfill(quantity: number, locationId?: number): boolean {
    if (!Number.isFinite(quantity) || quantity < 0) return false
    const available = locationId == null
      ? quantityAvailable.value
      : getLocationBalance(locationId).reduce((sum, row) => sum + numberOf(row.quantity_available), 0)
    return available >= quantity
  }

  return { rows, quantityOnHand, quantityReserved, quantityAvailable, inventoryValue, getLocationBalance, canFulfill }
}
