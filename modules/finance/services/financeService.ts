import { http as api } from "@/core/api/client";

import type { CashTransferPayload, CustomerPaymentPayload, CreateFinanceResponse, ExpensePayload, FinanceDateFilter, OutstandingResponse, SupplierPaymentPayload } from "../types/finance";

const BASE_URL = "/finance";

function notifyFinanceUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('finance:data-updated'));
  }
}

async function fetchAllRows(
  endpoint: string,
  params: FinanceDateFilter = {},
  alternateKeys: string[] = [],
): Promise<any[]> {
  const pageSize = 200;
  const firstResponse = await api.get(endpoint, {
    params: { ...params, page: 1, per_page: pageSize },
  });
  const firstBody = firstResponse?.data?.data ?? firstResponse?.data ?? firstResponse;
  const getRows = (body: any): any[] => {
    if (Array.isArray(body)) return body;
    for (const key of ['items', ...alternateKeys]) {
      if (Array.isArray(body?.[key])) return body[key];
    }
    return [];
  };

  const rows = getRows(firstBody);
  const lastPage = Math.max(1, Number(firstBody?.pagination?.last_page ?? 1));

  for (let page = 2; page <= lastPage; page += 1) {
    const response = await api.get(endpoint, {
      params: { ...params, page, per_page: pageSize },
    });
    const body = response?.data?.data ?? response?.data ?? response;
    rows.push(...getRows(body));
  }

  return rows;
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
  async exportCashTransfers(format: 'csv' | 'excel' | 'pdf', params: FinanceDateFilter = {}) {
    return api.get<Blob>(`${BASE_URL}/cash-transfers-export-${format}`, { params, responseType: 'blob' }).then((r) => r.data);
  },
  // Supplier Payments
  async getSupplierPayments(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/supplier-payments`, { params });
  },
  async getAllSupplierPayments(params: FinanceDateFilter = {}) {
    return fetchAllRows(`${BASE_URL}/supplier-payments`, params, ['payments']);
  },

  async createSupplierPayment(payload: SupplierPaymentPayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-supplier-payments`, payload);
    notifyFinanceUpdated();
    return response;
  },

  async voidSupplierPayment(id: number, reason: string) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/void-supplier-payments/${id}`, { reason });
    notifyFinanceUpdated();
    return response;
  },

  // Customer Payments
  async getCustomerPayments(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/customer-payments`, { params });
  },
  async getAllCustomerPayments(params: FinanceDateFilter = {}) {
    return fetchAllRows(`${BASE_URL}/customer-payments`, params, ['payments']);
  },

  async createCustomerPayment(payload: CustomerPaymentPayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-customer-payments`, payload);
    notifyFinanceUpdated();
    return response;
  },

  // Expenses
  async getExpenses(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/expenses`, { params });
  },
  async getAllExpenses(params: FinanceDateFilter = {}) {
    return fetchAllRows(`${BASE_URL}/expenses`, params, ['expenses']);
  },

  async createExpense(payload: ExpensePayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-expenses`, payload);
    notifyFinanceUpdated();
    return response;
  },

  // Cash Transfers
  async getCashTransfers(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/cash-transfers`, { params });
  },
  async getAllCashTransfers(params: FinanceDateFilter = {}) {
    return fetchAllRows(`${BASE_URL}/cash-transfers`, params, ['transfers']);
  },
  async createCashTransfer(payload: CashTransferPayload) {
    const response = await api.post<CreateFinanceResponse>(`${BASE_URL}/create-cash-transfers`, payload);
    notifyFinanceUpdated();
    return response;
  },

  // Cash Transactions
  async getCashTransactions(params: FinanceDateFilter = {}) {
    return api.get(`${BASE_URL}/cash-transactions`, { params });
  },
  async getAllCashTransactions(params: FinanceDateFilter = {}) {
    return fetchAllRows(`${BASE_URL}/cash-transactions`, params, ['transactions']);
  },

  // Outstanding
  async getOutstanding(type: "supplier" | "customer", referenceId: number) {
    return api.get<OutstandingResponse>(`${BASE_URL}/outstandings/${type}/${referenceId}`);
  },
};

export default financeService;
