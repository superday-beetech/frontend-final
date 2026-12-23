export type GoodsReceiptStatus = 'draft' | 'posted' | 'cancelled'

export interface GoodsReceiptBatch {
  id: number
  goods_receipt_item_id: number
  lot_code?: string
  batch_number: string | null
  serial_number?: string | null
  expired_at: string | null
  received_quantity: number
  quantity_remaining: number
  unit_cost: number
  status: string
}

export interface GoodsReceiptItem {
  id: number
  goods_receipt_id: number
  purchase_order_item_id: number
  product_id: number
  product_name?: string
  sku?: string
  barcode?: string
  tracking_method?: 'none' | 'lot' | 'serial'
  requires_expiry?: boolean
  stock_managed?: boolean

  // Kuantitas pada dokumen GR, memakai satuan item GR.
  quantity_received: number
  unit_id?: number
  unit_name?: string
  unit_abbreviation?: string
  conversion_factor?: number
  quantity_base?: number
  unit_cost: number
  notes?: string | null

  // Kuantitas asli pada item PO.
  ordered_quantity?: number
  ordered_quantity_base?: number

  // Akumulasi progres PO.
  quantity_received_total?: number
  quantity_reserved_total?: number
  quantity_remaining?: number

  // Batch tersimpan dalam satuan dasar produk.
  batches?: GoodsReceiptBatch[]
}

export interface GoodsReceipt {
  id: number
  receipt_number: string
  purchase_order_id: number
  order_number?: string
  supplier_name?: string
  supplier_phone?: string
  received_date: string
  supplier_delivery_number?: string | null
  status: GoodsReceiptStatus
  notes?: string | null
  items: GoodsReceiptItem[]
  /** Summary values returned by the Goods Receipt list endpoint. */
  total_quantity?: number | string
  /** Human-readable totals grouped by the original receipt unit (e.g. "12 pcs · 2 box"). */
  quantity_summary?: string | null
  item_count?: number | string
  created_by?: number
  updated_by?: number
  created_at?: string
  updated_at?: string
}

export interface GoodsReceiptPayload {
  number_mode: string
  receipt_number: string
  purchase_order_id: number
  received_date: string
  supplier_delivery_number?: string | null
  notes?: string | null
  items: Array<{
    purchase_order_item_id: number
    quantity_received: number
    notes?: string | null
  }>
}

export interface GoodsReceiptListParams {
  page?: number
  per_page?: number
  search?: string
  status?: GoodsReceiptStatus | ''
  purchase_order_id?: number
}

export interface GoodsReceiptPagination {
  page: number
  per_page: number
  total: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface GoodsReceiptListResult {
  items: GoodsReceipt[]
  pagination: GoodsReceiptPagination
}
