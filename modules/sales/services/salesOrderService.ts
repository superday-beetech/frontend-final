import { apiGet, apiPost } from '@/core/api/request'

const BASE_URL = '/sales/sales-order-api'

export type SalesOrderStatus = 'draft' | 'approved' | 'rejected' | 'partially_fulfilled' | 'fulfilled' | 'cancelled'
export interface SalesOrderItemPayload { product_id: number; unit_id: number; quantity: number; unit_price: number; discount_amount?: number; notes?: string | null }
export interface CreateSalesOrderPayload {
  customer_id: number
  location_id: number
  order_date?: string
  requested_delivery_date?: string | null
  discount_amount?: number
  tax_amount?: number
  notes?: string | null
  items: SalesOrderItemPayload[]
}
export interface SalesOrder {
  id: number
  order_number: string
  customer_id: number
  customer_name?: string | null
  location_id: number
  location_name?: string | null
  order_date: string
  requested_delivery_date: string | null
  status: SalesOrderStatus
  subtotal: number
  discount_amount: number
  tax_amount: number
  total_amount: number
  fulfilled_amount: number
  notes: string | null
  items?: Array<SalesOrderItemPayload & { id: number; fulfilled_quantity: number; subtotal: number; product_name?: string | null; sku?: string | null }>
  approvals?: Array<{ id: number; action: string; actor_id: number; notes: string | null; created_at: string }>
}
export interface SalesOrderListResponse {
  items: SalesOrder[]
  pagination: { page: number; per_page: number; total: number; last_page: number }
}
export const salesOrderService = {
  list(params: { page?: number; per_page?: number; search?: string; status?: SalesOrderStatus | '' } = {}) {
    return apiGet<SalesOrderListResponse>(BASE_URL, { params })
  },
  detail(id: number) { return apiGet<SalesOrder>(`${BASE_URL}/show/${id}`) },
  create(payload: CreateSalesOrderPayload) { return apiPost<SalesOrder>(`${BASE_URL}/create`, payload) },
  approve(id: number) { return apiPost<SalesOrder>(`${BASE_URL}/${id}/approve`, {}) },
  reject(id: number, reason: string) { return apiPost<SalesOrder>(`${BASE_URL}/${id}/reject`, { reason }) },
  cancel(id: number, reason = '') { return apiPost<SalesOrder>(`${BASE_URL}/${id}/cancel`, { reason }) },
}
