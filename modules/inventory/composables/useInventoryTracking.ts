import { computed, unref, type MaybeRef } from 'vue'
import type { ProductInventoryPolicy } from '../types/inventory'

export function useInventoryTracking(policy: MaybeRef<ProductInventoryPolicy | null | undefined>) {
  const current = computed(() => unref(policy) ?? null)
  const trackingMethod = computed(() => current.value?.tracking_method ?? 'lot')
  const isLotTracked = computed(() => trackingMethod.value === 'lot')
  const isSerialTracked = computed(() => trackingMethod.value === 'serial')
  const isUntracked = computed(() => trackingMethod.value === 'none')
  const requiresExpiry = computed(() => Number(current.value?.requires_expiry ?? 0) === 1)
  const stockManaged = computed(() => Number(current.value?.stock_managed ?? 1) === 1)
  const issueStrategy = computed(() => current.value?.issue_strategy ?? null)
  const costingMethod = computed(() => current.value?.costing_method ?? 'fifo')
  const allowNegativeStock = computed(() => Number(current.value?.allow_negative_stock ?? 0) === 1)

  function validateQuantity(quantity: number): string | null {
    if (!Number.isFinite(quantity) || quantity <= 0) return 'Kuantitas harus lebih besar dari nol.'
    if (isSerialTracked.value && !Number.isInteger(quantity)) return 'Produk berserial harus menggunakan kuantitas bilangan bulat.'
    if (isSerialTracked.value && quantity !== 1) return 'Setiap baris serial mewakili satu unit.'
    return null
  }

  function validateIdentity(identity: { batchId?: number | null; serialNumber?: string | null }): string | null {
    if (isLotTracked.value && !(Number(identity.batchId) > 0)) return 'Batch wajib dipilih untuk produk dengan tracking lot.'
    if (isSerialTracked.value && !identity.serialNumber?.trim()) return 'Nomor serial wajib diisi.'
    if (isUntracked.value && (identity.batchId || identity.serialNumber))
      return 'Produk tanpa tracking tidak menerima identitas batch/serial.'
    return null
  }

  function validateExpiry(expiryDate?: string | null): string | null {
    if (requiresExpiry.value && !expiryDate) return 'Tanggal kedaluwarsa wajib diisi.'
    return null
  }

  return {
    current,
    trackingMethod,
    isLotTracked,
    isSerialTracked,
    isUntracked,
    requiresExpiry,
    stockManaged,
    issueStrategy,
    costingMethod,
    allowNegativeStock,
    validateQuantity,
    validateIdentity,
    validateExpiry,
  }
}
