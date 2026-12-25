export type ReturnType = 'purchase' | 'sales'
export interface ReturnReportRow {
  id: number
  return_number: string
  return_date: string
  status: string
  reason: string | null
  total_amount: number
  return_type: ReturnType
  counterparty_name: string | null
  source_number: string | null
  total_items: number
  total_quantity: number
}
export interface ReturnReportResult {
  items: ReturnReportRow[]
  summary: {
    total_returns: number
    total_amount: number
    total_quantity: number
    purchase_amount: number
    sales_amount: number
    purchase_count: number
    sales_count: number
  }
  pagination: { page: number; per_page: number; total: number; total_pages: number }
}
