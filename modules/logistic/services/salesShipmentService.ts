import { apiGet, apiPost } from '@/core/api/request'

export interface SalesShipment {
  id: number
  delivery_number: string
  sales_fulfillment_id: number
  fulfillment_number: string
  order_number: string
  customer_id: number
  delivery_date: string
  status: 'draft' | 'in_transit' | 'delivered' | 'cancelled'
  recipient_name?: string | null
  recipient_phone?: string | null
  shipping_address?: string | null
  carrier_name?: string | null
  tracking_number?: string | null
  received_by?: string | null
  proof_of_delivery?: string | null
  shipped_at?: string | null
  delivered_at?: string | null
  notes?: string | null
}
export interface SalesShipmentDetail {
  delivery: SalesShipment
  items: Array<{ id: number; sales_fulfillment_item_id: number; product_id: number; product_name?: string | null; sku?: string | null; batch_id?: number | null; quantity_dispatched: number; unit_price: number }>
  events: Array<{ id: number; action: string; from_status?: string | null; to_status: string; actor_id: number; notes?: string | null; created_at: string }>
}
const BASE = '/logistic/sales-fulfillment-delivery-api'
export const salesShipmentService = {
  list(params: { page?: number; per_page?: number; status?: string } = {}) {
    return apiGet<{ items: SalesShipment[]; pagination: { page: number; per_page: number; total: number; last_page: number } }>(BASE, { params })
  },
  detail(id: number) {
    return apiGet<SalesShipmentDetail>(BASE + '/' + id)
  },
  create(fulfillmentId: number, payload: { delivery_date?: string; recipient_name: string; recipient_phone?: string; shipping_address: string; carrier_name?: string; tracking_number?: string; notes?: string; idempotency_key: string; items: Array<{ sales_fulfillment_item_id: number; quantity: number }> }) {
    return apiPost<{ id: number }>(BASE + '/create/' + fulfillmentId, payload)
  },
  ship(id: number, payload: { carrier_name: string; tracking_number?: string }) {
    return apiPost<SalesShipment>(BASE + '/ship/' + id, payload)
  },
  deliver(id: number, payload: { received_by: string; proof_of_delivery?: string }) {
    return apiPost<SalesShipment>(BASE + '/deliver/' + id, payload)
  },
  cancel(id: number) {
    return apiPost<SalesShipment>(BASE + '/cancel/' + id, {})
  },
}
