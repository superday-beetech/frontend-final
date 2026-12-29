/**
 * Shared types for the generic Inventory module.
 *
 * Notes:
 * - NumericValue follows the existing API, which may return numbers or strings.
 * - Tracking policy is product-level configuration.
 * - Expiry is independent from the tracking method.
 * - Generic payload types do not imply that every backend endpoint supports
 *   every tracking method yet.
 */

export type NumericValue = number | string

export interface InventoryPolicyConfigurationField {
  name: string
  key: string
  type: 'string' | 'integer' | 'float' | 'boolean' | 'json'
  scope: 'organization' | 'unit'
  input: string
  label: string
  description: string
  options: Array<{ label: string; value: string | number | boolean }>
  default: unknown
  values: {
    global: unknown
    organization: unknown
    unit: unknown
  }
}

export interface InventoryPolicyConfigurationResponse {
  fields: InventoryPolicyConfigurationField[]
  values: {
    global: Record<string, unknown>
    organization: Record<string, unknown>
    unit: Record<string, unknown>
  }
}

export type InventoryTrackingMethod = 'none' | 'lot' | 'serial'

export type InventoryCostingMethod = 'fifo' | 'weighted_average'

export type InventoryIssueStrategy = 'fifo' | 'fefo' | 'manual'

export type InventoryExpiryPolicy = 'required' | 'optional' | 'not_required'

export type InventoryRecordStatus = 'draft' | 'posted' | 'cancelled' | 'active' | 'inactive' | 'closed'

export type InventoryMovementType =
  | 'in'
  | 'out'
  | 'receipt'
  | 'sale'
  | 'transfer_in'
  | 'transfer_out'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'return_in'
  | 'return_out'
  | 'opening'
  | 'other'

export type InventoryLocationType = 'warehouse' | 'zone' | 'aisle' | 'rack' | 'bin' | 'store' | 'transit' | 'other'

export interface InventoryPagination {
  page: number
  per_page: number
  total: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface PaginatedData<T> {
  items: T[]
  pagination: InventoryPagination
}

/**
 * Product inventory policy.
 * Expiry configuration is intentionally separate from tracking_method.
 */
export interface InventoryTrackingPolicy {
  product_id: NumericValue
  tracking_method: InventoryTrackingMethod
  requires_expiry: boolean
  expiry_policy?: InventoryExpiryPolicy
  allow_negative_stock: boolean
  costing_method: InventoryCostingMethod
  issue_strategy?: InventoryIssueStrategy
  stock_managed: boolean
}

/**
 * Location-level stock balance.
 * batch_id is nullable for products that do not use lot tracking.
 */
export interface InventoryBalance {
  id?: NumericValue
  organization_id?: NumericValue
  unit_id?: NumericValue
  location_id: NumericValue
  product_id: NumericValue
  batch_id: NumericValue | null
  quantity_on_hand: NumericValue
  quantity_reserved: NumericValue
  quantity_available: NumericValue
  unit_cost: NumericValue
  location_code?: string
  location_name?: string
  sku?: string
  product_name?: string
  batch_number?: string | null
  updated_at?: string
}

/**
 * Aggregate product stock across locations.
 */
export interface StockValuationSummary {
  product_count: number
  quantity_on_hand: NumericValue
  quantity_available: NumericValue
  stock_value: NumericValue
  fifo_stock_value: NumericValue
  weighted_average_stock_value: NumericValue
  fifo_product_count: number
  weighted_average_product_count: number
}

export interface StockOverviewResult extends PaginatedData<StockOverview> {
  summary: StockValuationSummary
}

export interface StockValuationRow {
  balance_id: NumericValue
  product_id: NumericValue
  sku: string
  barcode: string | null
  product_name: string
  location_id: NumericValue
  location_code: string
  location_name: string
  batch_id: NumericValue | null
  batch_number: string | null
  lot_code: string | null
  serial_number: string | null
  expired_at: string | null
  batch_status: string | null
  tracking_method: InventoryTrackingMethod
  issue_strategy: InventoryIssueStrategy
  costing_method: InventoryCostingMethod
  quantity_on_hand: NumericValue
  quantity_reserved: NumericValue
  quantity_available: NumericValue
  unit_cost: NumericValue
  stock_value: NumericValue
  layer_quantity: NumericValue
  layer_value: NumericValue
  layer_count: number
  quantity_reconciliation_difference: NumericValue
  valuation_status: 'reconciled' | 'needs_reconciliation'
  updated_at: string
}

export interface StockValuationResult extends PaginatedData<StockValuationRow> {
  summary: StockValuationSummary
}

export interface StockOverview {
  product_id: NumericValue
  sku: string
  barcode: string | null
  product_name: string
  available_stock: NumericValue
  expired_stock: NumericValue
  batch_count: NumericValue
  tracking_method?: InventoryTrackingMethod
  stock_managed?: boolean
  costing_method?: InventoryCostingMethod
  stock_value?: NumericValue
  unit?: string | null
  locations?: InventoryBalance[]
}

export interface ProductBatch {
  id: NumericValue
  product_id: NumericValue
  goods_receipt_item_id: NumericValue
  lot_code?: string
  batch_number: string | null
  serial_number?: string | null
  expired_at: string | null
  received_quantity: NumericValue
  quantity_remaining: NumericValue
  location_quantity?: NumericValue
  location_available?: NumericValue
  unit_cost: NumericValue
  status: string
  sku: string
  barcode: string | null
  product_name: string
  created_at?: string
  updated_at?: string
  location_balances?: Array<{
    location_id: NumericValue
    location_code: string
    location_name: string
    quantity_on_hand: NumericValue
    quantity_reserved: NumericValue
    quantity_available: NumericValue
    unit_cost: NumericValue
  }>
}

export interface StockMovement {
  id: NumericValue
  product_id: NumericValue
  batch_id: NumericValue | null
  lot_code?: string | null
  movement_date: string
  movement_type: string
  reference_type: string
  reference_id: NumericValue
  quantity_in: NumericValue
  quantity_out: NumericValue
  unit_cost: NumericValue
  notes: string | null
  created_by: NumericValue
  sku: string
  product_name: string
  batch_number: string | null
  location_id?: NumericValue | null
  location_code?: string | null
  location_name?: string | null
  serial_number?: string | null
}

export interface StockOpname {
  id: NumericValue
  opname_number: string
  location_id?: NumericValue | null
  location_name?: string | null
  location_code?: string | null
  opname_date: string
  status: string
  notes: string | null
  created_by: NumericValue
  updated_by: NumericValue | null
  created_at?: string
  updated_at?: string
}

export interface StockOpnameItem {
  id: NumericValue
  stock_opname_id: NumericValue
  product_id: NumericValue
  batch_id: NumericValue | null
  system_quantity: NumericValue
  counted_quantity: NumericValue | null
  difference_quantity: NumericValue | null
  notes: string | null
  sku?: string
  product_name?: string
  batch_number?: string | null
  expired_at?: string | null
  tracking_method?: InventoryTrackingMethod
  serial_number?: string | null
}

export interface StockOpnameDetail {
  opname: StockOpname
  items: StockOpnameItem[]
}

export interface InventoryLocation {
  id: number
  location_code: string
  location_name: string
  location_type: string
  parent_location_id?: NumericValue | null
  parent_location_code?: string | null
  parent_location_name?: string | null
  is_default: boolean | number
  is_active: boolean | number
  address?: string | null
  notes?: string | null
}

/**
 * Existing persisted transfer header response.
 */
export interface InventoryTransfer {
  id: number
  transfer_number: string
  from_location_id: number
  to_location_id: number
  from_location_code?: string
  from_location_name?: string
  to_location_code?: string
  to_location_name?: string
  status: 'draft' | 'posted' | 'in_transit' | 'received' | 'cancelled'
  transfer_date: string
  notes?: string | null
}

/**
 * Transfer item API contract. Untracked products send batch_id=null;
 * tracked products reference their lot or serial through a positive batch_id.
 */
export interface InventoryTransferItem {
  product_id?: number
  batch_id: number | null
  quantity: number
  notes?: string | null
}

export interface InventoryTransferDraftPayload {
  from_location_id: number
  to_location_id: number
  notes?: string | null
  items: InventoryTransferItem[]
}

/**
 * Generic stock adjustment.
 */
export interface InventoryAdjustment {
  id: NumericValue
  adjustment_number: string
  location_id: NumericValue
  adjustment_date: string
  status: InventoryRecordStatus
  reason?: string | null
  notes?: string | null
  location_code?: string
  location_name?: string
  total_gain_value?: NumericValue
  total_loss_value?: NumericValue
  created_by?: NumericValue
  created_at?: string
  updated_at?: string
}

export type InventoryAdjustmentItem =
  | {
      tracking_method: 'none'
      product_id: number
      quantity: number
      direction: 'in' | 'out'
      batch_id?: null
      serial_number?: null
      unit_cost?: number
      notes?: string | null
    }
  | {
      tracking_method: 'lot'
      product_id: number
      batch_id: number
      quantity: number
      direction: 'in' | 'out'
      serial_number?: null
      unit_cost?: number
      notes?: string | null
    }
  | {
      tracking_method: 'serial'
      product_id: number
      serial_number: string
      quantity: 1
      direction: 'in' | 'out'
      batch_id?: null
      unit_cost?: number
      notes?: string | null
    }

export interface InventoryAdjustmentPayload {
  adjustment_number: string
  location_id: number
  adjustment_date: string
  reason: string
  notes?: string | null
  items: InventoryAdjustmentItem[]
}

export interface InventoryAdjustmentDetail {
  adjustment: InventoryAdjustment & {
    location_code?: string
    location_name?: string
    total_gain_value?: NumericValue
    total_loss_value?: NumericValue
    posted_by?: NumericValue | null
    posted_at?: string | null
  }
  items: Array<{
    id: NumericValue
    product_id: NumericValue
    batch_id: NumericValue | null
    serial_number?: string | null
    tracking_method: InventoryTrackingMethod
    direction: 'in' | 'out'
    quantity: NumericValue
    unit_cost: NumericValue | null
    cost_amount: NumericValue
    notes?: string | null
    sku?: string
    product_name?: string
    batch_number?: string | null
    lot_code?: string | null
    expired_at?: string | null
  }>
}

export interface InventoryAdjustmentResult {
  id: number
}

export interface InventoryListParams {
  page?: NumericValue
  per_page?: NumericValue
  search?: string
  product_id?: NumericValue
  status?: string
  movement_type?: string
  reference_type?: string
  reference_id?: NumericValue
  date_from?: string
  date_to?: string
  location_id?: NumericValue
  exact_location?: boolean
  tracking_method?: InventoryTrackingMethod
}

/**
 * Existing stock opname API payloads.
 * Kept unchanged for compatibility with the current backend.
 */
export interface CreateStockOpnamePayload {
  location_id?: number
  opname_number: string
  opname_date: string
  notes?: string | null
}

export interface StockOpnameCountItem {
  item_id: number
  counted_quantity: number
  notes?: string | null
}

export interface SaveStockOpnameCountsPayload {
  items: StockOpnameCountItem[]
}

export interface StockOpnameResult {
  id: number
}

/**
 * Location form payloads.
 */
export interface CreateInventoryLocationPayload {
  location_code: string
  location_name: string
  location_type?: string
  parent_location_id?: number | null
  is_default?: boolean
  address?: string | null
  notes?: string | null
}

export interface UpdateInventoryLocationPayload {
  location_name?: string
  location_type?: string
  is_default?: boolean
  is_active?: boolean
  address?: string | null
  notes?: string | null
}

/**
 * Kompatibilitas dengan useInventoryTracking.ts.
 * Nilai boolean | number mengikuti respons API/database saat ini.
 */
export interface ProductInventoryPolicy {
  product_id: NumericValue
  tracking_method: InventoryTrackingMethod
  requires_expiry: boolean | number
  allow_negative_stock: boolean | number
  costing_method: InventoryCostingMethod
  issue_strategy?: InventoryIssueStrategy
  stock_managed: boolean | number
}

/**
 * Draft UI saja. Belum merupakan payload endpoint backend.
 */
export interface InventoryAdjustmentDraftItem {
  product_id: number
  batch_id?: number | null
  quantity_in?: number
  quantity_out?: number
  notes?: string | null
}

export interface InventoryAdjustmentDraft {
  location_id: number
  reason: string
  notes?: string | null
  items: InventoryAdjustmentDraftItem[]
}
