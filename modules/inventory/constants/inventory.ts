import type {
  InventoryCostingMethod,
  InventoryExpiryPolicy,
  InventoryLocationType,
  InventoryMovementType,
  InventoryRecordStatus,
  InventoryTrackingMethod,
} from '../types/inventory'

export const INVENTORY_TRACKING_METHODS = [
  {
    value: 'none',
    label: 'Tanpa pelacakan',
    description: 'Stok dikelola berdasarkan produk dan lokasi.',
  },
  {
    value: 'lot',
    label: 'Lot / Batch',
    description: 'Stok dilacak berdasarkan nomor lot atau batch.',
  },
  {
    value: 'serial',
    label: 'Nomor serial',
    description: 'Setiap unit memiliki nomor serial tersendiri.',
  },
] as const satisfies ReadonlyArray<{
  value: InventoryTrackingMethod
  label: string
  description: string
}>

export const INVENTORY_EXPIRY_POLICIES = [
  {
    value: 'not_required',
    label: 'Tidak diwajibkan',
  },
  {
    value: 'optional',
    label: 'Opsional',
  },
  {
    value: 'required',
    label: 'Wajib diisi',
  },
] as const satisfies ReadonlyArray<{
  value: InventoryExpiryPolicy
  label: string
}>

export const INVENTORY_COSTING_METHODS = [
  { value: 'fifo', label: 'FIFO' },
  { value: 'weighted_average', label: 'Rata-rata tertimbang' },
] as const

export const INVENTORY_LOCATION_TYPES = [
  { value: 'warehouse', label: 'Gudang' },
  { value: 'zone', label: 'Zona' },
  { value: 'aisle', label: 'Lorong' },
  { value: 'rack', label: 'Rak' },
  { value: 'bin', label: 'Bin / Slot' },
  { value: 'store', label: 'Toko' },
  { value: 'transit', label: 'Transit' },
  { value: 'other', label: 'Lainnya' },
] as const satisfies ReadonlyArray<{
  value: InventoryLocationType
  label: string
}>

export const INVENTORY_MOVEMENT_TYPES = [
  { value: 'in', label: 'Stok masuk' },
  { value: 'out', label: 'Stok keluar' },
  { value: 'receipt', label: 'Penerimaan' },
  { value: 'sale', label: 'Penjualan' },
  { value: 'transfer_in', label: 'Transfer masuk' },
  { value: 'transfer_out', label: 'Transfer keluar' },
  { value: 'adjustment_in', label: 'Penyesuaian masuk' },
  { value: 'adjustment_out', label: 'Penyesuaian keluar' },
  { value: 'return_in', label: 'Retur masuk' },
  { value: 'return_out', label: 'Retur keluar' },
  { value: 'opening', label: 'Saldo awal' },
  { value: 'other', label: 'Lainnya' },
] as const satisfies ReadonlyArray<{
  value: InventoryMovementType
  label: string
}>

export const INVENTORY_RECORD_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'posted', label: 'Diposting' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Tidak aktif' },
  { value: 'closed', label: 'Ditutup' },
] as const satisfies ReadonlyArray<{
  value: InventoryRecordStatus
  label: string
}>

export const INVENTORY_DEFAULTS = {
  page: 1,
  perPage: 15,
  minimumQuantity: 0,
  defaultTrackingMethod: 'none' as InventoryTrackingMethod,
  defaultExpiryPolicy: 'not_required' as InventoryExpiryPolicy,
  defaultCostingMethod: 'fifo' as InventoryCostingMethod,
} as const

export const INVENTORY_MOVEMENT_LABELS: Record<InventoryMovementType, string> = {
  in: 'Stok masuk',
  out: 'Stok keluar',
  receipt: 'Penerimaan',
  sale: 'Penjualan',
  transfer_in: 'Transfer masuk',
  transfer_out: 'Transfer keluar',
  adjustment_in: 'Penyesuaian masuk',
  adjustment_out: 'Penyesuaian keluar',
  return_in: 'Retur masuk',
  return_out: 'Retur keluar',
  opening: 'Saldo awal',
  other: 'Lainnya',
}

export const INVENTORY_STATUS_LABELS: Record<InventoryRecordStatus, string> = {
  draft: 'Draft',
  posted: 'Diposting',
  cancelled: 'Dibatalkan',
  active: 'Aktif',
  inactive: 'Tidak aktif',
  closed: 'Ditutup',
}

/**
 * Centralized helpers for tracking-dependent UI.
 * These helpers only describe policy; they do not replace backend validation.
 */
export function requiresBatchTracking(method: InventoryTrackingMethod): boolean {
  return method === 'lot'
}

export function requiresSerialTracking(method: InventoryTrackingMethod): boolean {
  return method === 'serial'
}

export function requiresTrackingIdentity(method: InventoryTrackingMethod): boolean {
  return method !== 'none'
}
