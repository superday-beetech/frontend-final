export type Numeric = number | string
export type InvoiceStatus = 'draft' | 'verified' | 'posted' | 'void'

export interface ReceiptInvoiceCandidateItem {
  goods_receipt_item_id: number
  purchase_order_item_id: number | null
  product_id: number
  unit_id: number
  product_name: string
  sku?: string | null
  unit_name?: string | null
  quantity_received: Numeric
  conversion_factor: Numeric
  quantity_base: Numeric
  unit_cost: Numeric
  billed_quantity_base: Numeric
  remaining_quantity_base: Numeric
}

export interface ReceiptInvoiceCandidate {
  id: number
  receipt_number: string
  received_date: string
  supplier_id: number
  supplier_name: string
  purchase_order_id: number
  order_number: string
  items: ReceiptInvoiceCandidateItem[]
}

export interface PurchaseInvoiceReceiptAllocation {
  id?: number
  goods_receipt_item_id: number
  quantity_base_allocated: Numeric
  receipt_number?: string
  goods_receipt_id?: number
  receipt_status?: string
}

export interface PurchaseInvoiceItem {
  id?: number
  purchase_order_item_id: number | null
  product_id: number
  unit_id: number
  product_name?: string
  sku?: string
  unit_name?: string
  quantity: Numeric
  conversion_factor: Numeric
  quantity_base?: Numeric
  unit_price: Numeric
  discount_amount: Numeric
  tax_amount: Numeric
  subtotal?: Numeric
  total_amount?: Numeric
  notes?: string | null
  receipt_allocations?: PurchaseInvoiceReceiptAllocation[]
}

export interface PurchaseInvoice {
  id: number
  invoice_number: string
  supplier_invoice_number?: string | null
  supplier_id: number
  supplier_name?: string
  source_type: 'purchase_order' | 'direct'
  purchase_order_id: number | null
  order_number?: string | null
  invoice_date: string
  due_date?: string | null
  subtotal: Numeric
  discount_amount: Numeric
  tax_amount: Numeric
  other_charges: Numeric
  total_amount: Numeric
  receipt_verification_status: 'pending' | 'verified' | 'rejected'
  status: InvoiceStatus
  allocated_payment_amount?: Numeric
  outstanding_amount?: Numeric
  notes?: string | null
  void_reason?: string | null
  items?: PurchaseInvoiceItem[]
}

export interface CreatePurchaseInvoicePayload {
  source_type: 'purchase_order'
  purchase_order_id: number
  supplier_id: number
  supplier_invoice_number?: string | null
  invoice_date: string
  due_date?: string | null
  discount_amount: Numeric
  tax_amount: Numeric
  other_charges: Numeric
  notes?: string | null
  items: Array<{
    purchase_order_item_id: number
    product_id: number
    unit_id: number
    quantity: Numeric
    conversion_factor: Numeric
    unit_price: Numeric
    discount_amount: Numeric
    tax_amount: Numeric
    receipt_allocations: Array<{
      goods_receipt_item_id: number
      quantity_base_allocated: Numeric
    }>
  }>
}

export interface SupplierPayablesSummary {
  supplier_id: number
  supplier_name: string
  posted_invoice_total: Numeric
  allocated_payment_total: Numeric
  approved_return_credit_total: Numeric
  outstanding_amount: Numeric
}

export interface AvailableSupplierPayment {
  id: number
  payment_number: string
  supplier_id: number
  payment_date: string
  amount: Numeric
  payment_method: string
  reference_number?: string | null
  allocated_amount: Numeric
  remaining_amount: Numeric
}
