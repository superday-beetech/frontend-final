import type { Delivery } from '@/modules/logistic/distribution/types/delivery'

export type NumericValue = number | string

export type DistributionOrderStatus = 'draft' | 'partially_delivered' | 'completed' | 'cancelled'

export interface DistributionOrder {
  id: NumericValue
  order_number: string
  customer_id: NumericValue
  customer_name?: string
  order_date: string
  requested_delivery_date: string | null
  status: DistributionOrderStatus | string
  subtotal: NumericValue
  discount_amount: NumericValue
  tax_amount: NumericValue
  total_amount: NumericValue
  notes: string | null
  created_by: NumericValue
  updated_by: NumericValue | null
  created_at?: string
  updated_at?: string
}

export interface DistributionItem {
  id: NumericValue
  distribution_order_id: NumericValue
  product_id: NumericValue
  product_name?: string
  sku?: string
  quantity: NumericValue
  unit_price: NumericValue
  discount_amount: NumericValue
  subtotal: NumericValue
  notes: string | null
}

export interface DistributionOrderDetail {
  order: DistributionOrder
  items: DistributionItem[]
  deliveries: Delivery[]
}

export interface DistributionOrderPayload {
  number_mode?: 'automatic' | 'manual'
  order_number?: string
  customer_id: number
  order_date: string
  requested_delivery_date?: string | null
  discount_amount?: number
  tax_amount?: number
  notes?: string | null
  items: DistributionOrderItemPayload[]
}

export interface DistributionOrderItemPayload {
  product_id: number
  quantity: number
  unit_price: number
  discount_amount?: number
  notes?: string | null
}

export interface DistributionListResponse {
  items: DistributionOrder[]
  pagination?: {
    page: number
    per_page: number
    total: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}

export interface DistributionFilters {
  search?: string
  status?: string
  customer_id?: number | null
  page?: number
  per_page?: number
}
