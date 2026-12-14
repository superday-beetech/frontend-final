import { http as api } from "@/core/api/client";

import type { CustomerPaymentPayload, CreateFinanceResponse, ExpensePayload, FinanceDateFilter, OutstandingResponse, SupplierPaymentPayload } from "../types/finance";

const BASE_URL = "/finance";

function notifyFinanceUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('finance:data-updated'));
  }
}

const financeService = {
  async exportSupplierPayments(format: 'csv' | 'excel' | 'pdf', params: FinanceDateFilter = {}) {
    return api.get<Blob>(`${BASE_URL}/supplier-payments-export-${format}`, { params, responseType: 'blob' }).then((r) => r.data);
  },
  async exportCustomerPayments(format: 'csv' | 'excel' | 'pdf', params: FinanceDateFilter = {}) {
    return api.get<Blob>(`${BASE_URL}/customer-payments-export-${format}`, { params, responseType: 'blob' }).then((r) => r.data);
  },
  async exportExpenses(format: 'csv' | 'excel' | 'pdf', params: FinanceDateFilter = {}) {
    return api.get<Blob>(`${BASE_URL}/expenses-export-${format}`, { params, responseType: 'blob' }).then((r) => r.data);
  },
  async exportCashTransactions(format: 'csv' | 'excel' | 'pdf', params: FinanceDateFilter = {}) {
    return api.get<Blob>(`${BASE_URL}/cash-transactions-export-${format}`, { params, responseType: 'blob' }).then((r) => r.data);
  },
  // Supplier Payments
  async getSupplierPayments(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/supplier-payments`, {
      params,
    });
  },

  async createSupplierPayment(payload: SupplierPaymentPayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-supplier-payments`, payload);
    notifyFinanceUpdated();
    return response;
  },

  // Customer Payments
  async getCustomerPayments(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/customer-payments`, {
      params,
    });
  },

  async createCustomerPayment(payload: CustomerPaymentPayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-customer-payments`, payload);
    notifyFinanceUpdated();
    return response;
  },

  // Expenses
  async getExpenses(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/expenses`, {
      params,
    });
  },

  async createExpense(payload: ExpensePayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-expenses`, payload);
    notifyFinanceUpdated();
    return response;
  },

  // Cash Transactions
  async getCashTransactions(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/cash-transactions`, {
      params,
    });
  },

  // Outstanding
  async getOutstanding(type: "supplier" | "customer", referenceId: number) {
    return api.get<OutstandingResponse>(`${BASE_URL}/outstandings/${type}/${referenceId}`);
  },
};

export default financeService;
