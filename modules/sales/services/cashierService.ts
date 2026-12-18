import { apiGet, apiPost } from '@/core/api/request'

export interface CashierShiftTotals {
  cash_in: number
  cash_out: number
  non_cash_in: number
  non_cash_out: number
}

export interface CashierShift {
  id: number
  shift_number: string
  cashier_user_id: number
  status: 'open' | 'closed'
  opened_at: string
  opening_cash: number | string
  closed_at?: string | null
  closing_cash?: number | string | null
  expected_cash?: number | string | null
  cash_difference?: number | string | null
  expected_cash_live: number
  totals: CashierShiftTotals
  sales_summary?: { transaction_count: number; sales_total: number; paid_total: number; receivable_total: number }
  expenses?: Array<{ id: number; expense_number: string; category: string; description: string; amount: number | string; payment_method: string }>
}

export interface CashierDailySales {
  report_date: string
  transaction_count: number
  sales_total: number | string
  paid_total: number | string
  receivable_total: number | string
}

export interface CashierDailyStock {
  report_date: string
  quantity_in: number | string
  quantity_out: number | string
  net_quantity: number | string
}

export interface CashierShiftReport {
  items: CashierShift[]
  daily_sales: CashierDailySales[]
  daily_stock_movements: CashierDailyStock[]
  date_from: string
  date_to: string
  total: number
}

export interface CashierShiftResponse {
  shift: CashierShift | null
}

export const cashierService = {
  getCurrent(): Promise<CashierShiftResponse> {
    return apiGet<CashierShiftResponse>('/sales/sales-api/cashier-shift')
  },
  open(payload: { opening_cash: number; opening_note?: string | null }): Promise<CashierShiftResponse> {
    return apiPost<CashierShiftResponse>('/sales/sales-api/open-cashier-shift', payload)
  },
  close(payload: { shift_id: number; closing_cash: number; closing_note?: string | null }): Promise<CashierShiftResponse> {
    return apiPost<CashierShiftResponse>('/sales/sales-api/close-cashier-shift', payload)
  },
  report(params: { date_from: string; date_to: string }): Promise<CashierShiftReport> {
    return apiGet<CashierShiftReport>('/sales/sales-api/cashier-shift-report', { params })
  },
  movement(payload: { shift_id: number; transaction_type: 'in' | 'out'; payment_method: string; amount: number; description: string }): Promise<CashierShiftResponse> {
    return apiPost<CashierShiftResponse>('/sales/sales-api/cashier-shift-movement', payload)
  },
}

export default cashierService
