export interface FinanceDateFilter {
  date_from?: string;
  date_to?: string;
  search?: string;
  selected_ids?: number[];
}

export interface SupplierPaymentAllocationPayload {
  purchase_invoice_id: number;
  amount: number;
}

export interface SupplierPaymentPayload {
  supplier_id: number;
  purchase_invoice_id?: number | null;
  allocations?: SupplierPaymentAllocationPayload[];
  idempotency_key?: string;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference_number?: string | null;
  notes?: string | null;
}

export interface CashTransferPayload {
  idempotency_key?: string;
  transfer_date: string;
  from_payment_method: string;
  to_payment_method: string;
  amount: number;
  fee_amount?: number;
  fee_payment_method?: string | null;
  reference_number?: string | null;
  notes?: string | null;
}

export interface CustomerPaymentPayload {
  customer_id: number;
  cashier_shift_id?: number | null;
  distribution_order_id?: number | null;
  sale_id?: number | null;
  sales_invoice_id?: number | null;
  idempotency_key?: string;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference_number?: string | null;
  notes?: string | null;
}

export interface ExpensePayload {
  cashier_shift_id?: number | null
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  reference_number?: string | null;
  notes?: string | null;
}

export interface OutstandingResponse {
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
}

export interface CreateFinanceResponse {
  id: number;
  message?: string;
}
