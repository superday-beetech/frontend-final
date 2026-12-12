import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useInventoryTracking } from '../modules/inventory/composables/useInventoryTracking'
import type { ProductInventoryPolicy } from '../modules/inventory/types/inventory'

function policy(overrides: Partial<ProductInventoryPolicy> = {}): ProductInventoryPolicy {
  return {
    product_id: 1,
    tracking_method: 'lot',
    requires_expiry: 0,
    allow_negative_stock: 0,
    costing_method: 'fifo',
    issue_strategy: null,
    stock_managed: 1,
    ...overrides,
  }
}

describe('useInventoryTracking', () => {
  it('requires a lot identity only for lot-tracked products', () => {
    const lot = useInventoryTracking(ref(policy({ tracking_method: 'lot' })))
    const untracked = useInventoryTracking(ref(policy({ tracking_method: 'none' })))

    expect(lot.validateIdentity({ batchId: null })).toContain('Batch wajib')
    expect(lot.validateIdentity({ batchId: 12 })).toBeNull()
    expect(untracked.validateIdentity({ batchId: null, serialNumber: null })).toBeNull()
    expect(untracked.validateIdentity({ batchId: 12 })).toContain('tanpa tracking')
  })

  it('requires one unit per serial identity', () => {
    const serial = useInventoryTracking(ref(policy({ tracking_method: 'serial' })))

    expect(serial.validateQuantity(2)).toContain('Setiap baris serial')
    expect(serial.validateIdentity({ serialNumber: 'SN-001' })).toBeNull()
    expect(serial.validateIdentity({ serialNumber: '  ' })).toContain('Nomor serial')
  })

  it('keeps expiry policy independent from tracking method', () => {
    const untrackedWithExpiry = useInventoryTracking(
      ref(policy({ tracking_method: 'none', requires_expiry: 1 })),
    )

    expect(untrackedWithExpiry.requiresExpiry.value).toBe(true)
    expect(untrackedWithExpiry.validateExpiry(null)).toContain('Tanggal kedaluwarsa')
    expect(untrackedWithExpiry.validateExpiry('2027-01-01')).toBeNull()
  })

  it('exposes costing and issue strategy without inventing a strategy', () => {
    const tracking = useInventoryTracking(
      ref(policy({ costing_method: 'weighted_average', issue_strategy: 'manual', allow_negative_stock: 1 })),
    )

    expect(tracking.costingMethod.value).toBe('weighted_average')
    expect(tracking.issueStrategy.value).toBe('manual')
    expect(tracking.allowNegativeStock.value).toBe(true)
  })
})
