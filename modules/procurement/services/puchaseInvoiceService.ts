import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

import type {
  AllocateSupplierPaymentPayload,
  AvailableSupplierPayment,
  CreatePurchaseInvoicePayload,
  PurchaseInvoice,
  PurchaseInvoiceListParams,
  PurchaseInvoiceListResult,
  ReceiptInvoiceCandidate,
  SupplierPayablesSummary,
} from '../types/purchaseInvoice'

const BASE_URL = '/procurement/purchase-invoice-api'

const purchaseInvoiceService = {

  async exportCsv(params: { search?: string; status?: string; supplier_id?: number } = {}): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE_URL}/export-csv`, { params, responseType: 'blob' })
    return response.data
  },

  async exportExcel(params: { search?: string; status?: string; supplier_id?: number } = {}): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE_URL}/export-excel`, { params, responseType: 'blob' })
    return response.data
  },

  async exportPdf(params: { search?: string; status?: string; supplier_id?: number } = {}): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE_URL}/export-pdf`, { params, responseType: 'blob' })
    return response.data
  },


  async getAll(params: PurchaseInvoiceListParams = {}) {
    const response = await api.get<ApiResponse<PurchaseInvoiceListResult>>(BASE_URL, { params })

    return response.data.data
  },

  async getById(id: number) {
    const response = await api.get<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/show/${id}`)

    return response.data.data
  },

  async create(payload: CreatePurchaseInvoicePayload) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(BASE_URL, payload)

    return response.data.data
  },

  async linkReceipts(id: number, payload: {
    items: Array<{
      purchase_invoice_item_id: number
      receipt_allocations: Array<{ goods_receipt_item_id: number; quantity_base_allocated: string }>
    }>
  }) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/link-receipts/${id}`, payload)
    return response.data.data
  },

  async verify(id: number) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/verify/${id}`)

    return response.data.data
  },

  async post(id: number) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/post/${id}`)

    return response.data.data
  },

  async void(id: number, reason: string) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/void/${id}`, { reason })

    return response.data.data
  },

  async getInvoicesForReceipt(receiptId: number, search?: string) {
    const response = await api.get<ApiResponse<Array<{
      id: number
      invoice_number: string
      supplier_invoice_number?: string | null
      supplier_id: number
      supplier_name: string
      invoice_date: string
      due_date?: string | null
      status: 'draft' | 'verified' | 'posted' | 'void'
      total_amount: string | number
      allocated_quantity_base: string | number
    }>>>(`${BASE_URL}/receipt-invoices/${receiptId}`, {
      params: search?.trim() ? { search: search.trim() } : {},
    })
    return response.data.data
  },

  async getAvailableReceipts(supplierId?: number) {
    const response = await api.get<ApiResponse<ReceiptInvoiceCandidate[]>>(`${BASE_URL}/available-receipts`, {
      params: supplierId ? { supplier_id: supplierId } : {},
    })

    return response.data.data
  },

  async getAvailablePayments(supplierId: number) {
    const response = await api.get<ApiResponse<AvailableSupplierPayment[]>>(`${BASE_URL}/available-payments`, {
      params: { supplier_id: supplierId },
    })

    return response.data.data
  },

  async getSupplierPayables(supplierId: number) {
    const response = await api.get<ApiResponse<SupplierPayablesSummary>>(`${BASE_URL}/supplier-payables/${supplierId}`)

    return response.data.data
  },

  async createPaymentForInvoice(invoiceId: number, payload: {
    supplier_id: number
    payment_date: string
    amount: string | number
    payment_method: string
    idempotency_key?: string
    reference_number?: string | null
    notes?: string | null
  }) {
    const response = await api.post<ApiResponse<{
      payment_id: number
      payment_number: string
      allocation_id: number
      invoice_id: number
      allocated_amount: string
      outstanding_amount: string
    }>>(`/finance/create-supplier-payments`, { ...payload, idempotency_key: payload.idempotency_key ?? crypto.randomUUID(), purchase_invoice_id: invoiceId })

    return response.data.data
  },

  async createPaymentForInvoices(payload: {
    supplier_id: number
    payment_date: string
    amount: string | number
    payment_method: string
    idempotency_key: string
    allocations: Array<{ purchase_invoice_id: number; amount: string | number }>
    reference_number?: string | null
    notes?: string | null
  }) {
    const response = await api.post<ApiResponse<{
      payment_id: number
      payment_number: string
      amount: string
      allocated_amount: string
      advance_amount: string
      allocations: Array<{
        invoice_id: number
        invoice_number: string
        amount: string
        outstanding_after: string
      }>
    }>>('/finance/create-supplier-payments', payload)

    return response.data.data
  },

  async allocatePayment(invoiceId: number, payload: AllocateSupplierPaymentPayload) {
    const response = await api.post<ApiResponse<{ id: number; invoice: PurchaseInvoice }>>(
      `${BASE_URL}/allocate-payment/${invoiceId}`,
      payload
    )

    return response.data.data
  },
}

export default purchaseInvoiceService
