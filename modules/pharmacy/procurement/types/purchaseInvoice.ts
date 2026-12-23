export type Numeric = number | string

export type InvoiceStatus = 'draft' | 'verified' | 'posted' | 'void'

export type PurchaseSourceType = 'purchase_order' | 'direct' | 'expense'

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
  pending_invoice_quantity_base?: Numeric
  posted_invoice_quantity_base?: Numeric
  returned_quantity_base?: Numeric
  remaining_quantity_base: Numeric
}

export interface ReceiptInvoiceCandidate {
  id: number
  receipt_number: string
  received_date: string
  supplier_id: number
  supplier_name: string
  purchase_order_id: number | null
  order_number: string | null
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
  line_type?: 'inventory' | 'expense'
  account_id?: number | null
  account_code?: string | null
  account_name?: string | null
  description?: string | null
  purchase_order_item_id: number | null
  product_id: number | null
  unit_id: number | null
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
  source_type: PurchaseSourceType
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
  return_credit_amount?: Numeric
  outstanding_amount?: Numeric
  notes?: string | null
  void_reason?: string | null
  items?: PurchaseInvoiceItem[]
}

export interface CreateInventoryPurchaseInvoiceItemPayload {
  purchase_order_item_id: number | null
  product_id: number
  unit_id: number
  quantity: Numeric
  conversion_factor: Numeric
  unit_price: Numeric
  discount_amount: Numeric
  tax_amount: Numeric
  notes?: string | null
  receipt_allocations?: Array<{
    goods_receipt_item_id: number
    quantity_base_allocated: Numeric
  }>
}

export interface CreateExpensePurchaseInvoiceItemPayload {
  account_id: number
  description: string
  amount: Numeric
  tax_amount: Numeric
}

export type CreatePurchaseInvoiceItemPayload =
  | CreateInventoryPurchaseInvoiceItemPayload
  | CreateExpensePurchaseInvoiceItemPayload

export interface CreatePurchaseInvoicePayload {
  source_type: PurchaseSourceType
  purchase_order_id: number | null
  supplier_id: number
  supplier_invoice_number?: string | null
  invoice_date: string
  due_date?: string | null
  discount_amount: Numeric
  tax_amount: Numeric
  other_charges: Numeric
  notes?: string | null
  items: CreatePurchaseInvoiceItemPayload[]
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

export interface PurchaseInvoiceListParams {
  search?: string
  status?: InvoiceStatus | ''
  supplier_id?: number
  page?: number
  per_page?: number
}

export interface PurchaseInvoiceListResult {
  items: PurchaseInvoice[]
  pagination: {
    page: number
    per_page: number
    total: number
    total_pages: number
  }
}

export interface AllocateSupplierPaymentPayload {
  supplier_payment_id: number
  allocated_amount: Numeric
  allocation_date: string
  notes?: string | null
}

export interface InvoiceDraft {
  supplier_id: string
  supplier_invoice_number: string
  invoice_date: string
  due_date: string
  discount_amount: string
  tax_amount: string
  other_charges: string
  notes: string
}

export interface InvoiceDraftLine {
  key: string
  receipt: ReceiptInvoiceCandidate
  item: ReceiptInvoiceCandidateItem
  selected: boolean
  quantityBase: number | null
}
