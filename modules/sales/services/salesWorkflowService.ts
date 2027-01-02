import { apiGet, apiPost } from '@/core/api/request'

export interface SalesFulfillment {
  id: number
  sales_order_id: number
  fulfillment_number: string
  status: string
  fulfilled_at: string
  notes?: string | null
  remaining_delivery?: boolean
  items?: Array<{ id: number; product_id: number; product_name?: string | null; sku?: string | null; batch_id?: number | null; quantity: number; dispatched_quantity: number; remaining_quantity: number; unit_price: number }>
}
export interface SalesInvoice {
  id: number
  sales_order_id: number
  sales_fulfillment_id: number
  invoice_number: string
  customer_id: number
  customer_name?: string | null
  invoice_date: string
  due_date: string | null
  status: 'unpaid' | 'partial' | 'paid'
  subtotal: number
  discount_amount: number
  tax_amount: number
  total_amount: number
  paid_amount: number
  order_number?: string
  items?: Array<{ id: number; product_id: number; product_name?: string | null; sku?: string | null; quantity: number; unit_price: number; discount_amount: number; subtotal: number }>
  payments?: Array<{ id: number; payment_number: string; payment_date: string; allocated_amount: number; payment_method: string }>
}
export interface SalesInvoiceListResponse {
  items: SalesInvoice[]
  pagination: { page: number; per_page: number; total: number; last_page: number }
  summary: { invoiced_total: number; paid_total: number; outstanding_total: number; open_count: number }
}

export const salesFulfillmentService = {
  list(params: { page?: number; per_page?: number; sales_order_id?: number } = {}) {
    return apiGet<{ items: SalesFulfillment[]; pagination: SalesInvoiceListResponse['pagination'] }>('/sales/sales-fulfillment-api', { params })
  },
  create(orderId: number, payload: { idempotency_key: string; notes?: string; due_date?: string | null; items: Array<{ sales_order_item_id: number; quantity: number }> }) {
    return apiPost<{ fulfillment_id: number; invoice_id: number; invoice_number: string; fulfillment_number: string }>('/sales/sales-fulfillment-api/create/' + orderId, payload)
  },
}

export const salesInvoiceService = {
  list(params: { page?: number; per_page?: number; search?: string; status?: string } = {}) {
    return apiGet<SalesInvoiceListResponse>('/sales/sales-invoice-api', { params })
  },
  detail(id: number) {
    return apiGet<SalesInvoice>('/sales/sales-invoice-api/show/' + id)
  },
}
