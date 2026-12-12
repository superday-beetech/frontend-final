import type { InventoryLocation } from '../types/inventory'

export const INVENTORY_TRACKING_METHODS = [
  { value: 'none', label: 'Tanpa lot/serial' },
  { value: 'lot', label: 'Lot / batch' },
  { value: 'serial', label: 'Nomor serial' },
] as const

export type InventoryTrackingMethod = (typeof INVENTORY_TRACKING_METHODS)[number]['value']

// Nilai diselaraskan dengan enum product_inventory_settings pada database.
export const INVENTORY_COSTING_METHODS = [
  { value: 'fifo', label: 'FIFO' },
  { value: 'weighted_average', label: 'Rata-rata tertimbang' },
] as const

export const INVENTORY_LOCATION_TYPES = [
  { value: 'warehouse', label: 'Gudang' },
  { value: 'store', label: 'Toko' },
  { value: 'rack', label: 'Rak' },
  { value: 'transit', label: 'Transit' },
  { value: 'other', label: 'Lainnya' },
] as const

export const INVENTORY_MOVEMENT_LABELS: Record<string, string> = {
  in: 'Stok masuk',
  out: 'Stok keluar',
  transfer_in: 'Transfer masuk',
  transfer_out: 'Transfer keluar',
  adjustment: 'Penyesuaian',
  return: 'Retur',
}

export const INVENTORY_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  posted: 'Diposting',
  cancelled: 'Dibatalkan',
  available: 'Tersedia',
  expired: 'Kedaluwarsa',
  recalled: 'Ditarik',
  hold: 'Ditahan',
}

export function getInventoryLocationLabel(location: InventoryLocation): string {
  return `${location.location_name} (${location.location_code})`
}
