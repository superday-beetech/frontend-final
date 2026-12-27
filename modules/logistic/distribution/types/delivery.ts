import type { NumericValue, DistributionItem } from '@/modules/sales/distribution/types/distribution'

export type DeliveryStatus = 'draft' | 'posted' | 'cancelled'

export interface Delivery {
  id: NumericValue
  delivery_number: string
  distribution_order_id: NumericValue
  delivery_date: string
  status: DeliveryStatus | string
  recipient_name: string | null
  recipient_phone: string | null
  shipping_address: string | null
  notes: string | null
  created_by: NumericValue
  updated_by: NumericValue | null
  created_at?: string
  updated_at?: string
}

export interface DeliveryItem {
  id: NumericValue
  delivery_id: NumericValue
  distribution_item_id: NumericValue
  batch_id: NumericValue
  batch_number?: string
  sku?: string
  product_id?: NumericValue
  product_name?: string
  quantity_dispatched: NumericValue
  unit_price: NumericValue
}

export interface CreateDeliveryPayload {
  distribution_order_id: number
  delivery_date: string
  recipient_name?: string | null
  recipient_phone?: string | null
  shipping_address?: string | null
  notes?: string | null
}

export interface DeliveryAllocation {
  batch_id: number
  quantity: number
}

export interface DeliveryAllocationPayload {
  [distributionItemId: number]: DeliveryAllocation[]
}

export interface PostDeliveryResult {
  delivery_id: number
  status: DeliveryStatus
  order_status: string
  total_dispatched: NumericValue
}

export interface DeliveryListResponse {
  items: Delivery[]
  pagination?: {
    page: number
    per_page: number
    total: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}

export interface DeliveryDetailResponse {
  delivery: Delivery
  order_items: DistributionItem[]
  items: DeliveryItem[]
}

export interface DeliveryFilters {
  search?: string
  status?: string
  distribution_order_id?: number
  page?: number
  per_page?: number
}
