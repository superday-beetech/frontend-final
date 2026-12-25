export type Numeric = number | string

export type PurchaseOrderStatus = 'draft' | 'pending' | 'approved' | 'ordered' | 'partial' | 'received' | 'cancelled' | 'rejected'

export interface PurchaseOrderItem {
  id?: number
  purchase_order_id?: number
  product_id: number
  unit_id: number
  conversion_factor?: Numeric
  unit_name?: string
  unit_abbreviation?: string
  sku?: string
  product_name?: string
  barcode?: string

  // Kuantitas asli yang dipesan. Jangan ditimpa oleh jumlah GR.
  quantity: Numeric

  unit_cost: Numeric
  discount_amount: Numeric
  subtotal: Numeric
  notes?: string | null

  // Progres penerimaan kumulatif dari GR.
  quantity_received?: Numeric | null
  quantity_reserved?: Numeric | null
  quantity_remaining?: Numeric | null
}

export interface PurchaseOrderDetailItem extends PurchaseOrderItem {
  id: number
  quantity_received: Numeric
  quantity_reserved: Numeric
  quantity_remaining: Numeric
}

export interface PurchaseOrder {
  id: number
  order_number: string
  supplier_id: number
  purchase_mode?: 'delivery' | 'pickup'
  supplier_name?: string
  supplier_phone?: string
  supplier_email?: string
  supplier_address?: string
  order_date: string
  expected_date?: string | null
  status: PurchaseOrderStatus

  // Dikirim backend berdasarkan status dan kebijakan penerimaan.
  can_receive?: boolean

  subtotal: Numeric
  discount_amount: Numeric
  tax_amount: Numeric
  total_amount: Numeric
  notes?: string | null
  created_at?: string
  updated_at?: string
  items?: PurchaseOrderItem[]
}

export interface PurchaseOrderApprovalEvent {
  id: number
  purchase_order_id: number
  event_type: 'submitted' | 'resubmitted' | 'approved' | 'step_approved' | 'rejected' | 'cancelled'
  from_status: PurchaseOrderStatus
  to_status: PurchaseOrderStatus
  actor_id?: number | null
  reason?: string | null
  created_at: string
}

export interface PurchaseOrderWorkflowStep {
  id: number
  workflow_round: number
  step_order: number
  step_key: 'approve' | 'review' | 'final_approve'
  step_label: string
  required_permission?: string | null
  status: 'queued' | 'waiting' | 'approved' | 'rejected' | 'skipped'
  actor_id?: number | null
  acted_at?: string | null
  reason?: string | null
}

export interface PurchaseOrderDetail extends PurchaseOrder {
  can_receive: boolean
  items: PurchaseOrderDetailItem[]
  approval_events?: PurchaseOrderApprovalEvent[]
  workflow_round?: number
  workflow_steps?: PurchaseOrderWorkflowStep[]
  workflow_complete?: boolean
}

export interface PurchaseOrderPagination {
  page: number
  per_page: number
  total: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface PurchaseOrderListResult {
  items: PurchaseOrder[]
  pagination: PurchaseOrderPagination
}

export interface PurchaseOrderListParams {
  search?: string
  status?: string
  supplier_id?: number
  page?: number
  per_page?: number
}

export interface CreatePurchaseOrderPayload {
  order_number: string
  number_mode: 'auto' | 'manual'
  supplier_id: number
  purchase_mode: 'delivery' | 'pickup'
  order_date: string
  expected_date?: string | null
  discount_amount: number
  tax_amount: number
  notes?: string | null
  items: Array<{
    product_id: number
    unit_id: number
    quantity: number
    unit_cost: number
    discount_amount: number
    notes?: string | null
  }>
}
