import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'
import type {
  AvailableSupplierPayment,
  CreatePurchaseInvoicePayload,
  PurchaseInvoice,
  ReceiptInvoiceCandidate,
  SupplierPayablesSummary,
} from '../types/purchaseInvoice'

const BASE_URL = '/procurement/purchase-invoice'

export interface PurchaseInvoiceListParams {
  search?: string
  status?: string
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

const purchaseInvoiceService = {
  async getAll(params: PurchaseInvoiceListParams = {}) {
    const response = await api.get<ApiResponse<PurchaseInvoiceListResult>>(BASE_URL, { params })
    return response.data
  },

  async getById(id: number) {
    const response = await api.get<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/${id}`)
    return response.data
  },

  async create(payload: CreatePurchaseInvoicePayload) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(BASE_URL, payload)
    return response.data
  },

  async verify(id: number) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/${id}/verify`)
    return response.data
  },

  async post(id: number) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/${id}/post`)
    return response.data
  },

  async void(id: number, reason: string) {
    const response = await api.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/${id}/void`, { reason })
    return response.data
  },

  async getAvailableReceipts(supplierId: number) {
    const response = await api.get<ApiResponse<ReceiptInvoiceCandidate[]>>(`${BASE_URL}/available-receipts`, {
      params: { supplier_id: supplierId },
    })
    return response.data
  },

  async getAvailablePayments(supplierId: number) {
    const response = await api.get<ApiResponse<AvailableSupplierPayment[]>>(`${BASE_URL}/available-payments`, {
      params: { supplier_id: supplierId },
    })
    return response.data
  },

  async getSupplierPayables(supplierId: number) {
    const response = await api.get<ApiResponse<SupplierPayablesSummary>>(`${BASE_URL}/supplier-payables/${supplierId}`)
    return response.data
  },

  async allocatePayment(
    invoiceId: number,
    payload: {
      supplier_payment_id: number
      allocated_amount: string | number
      allocation_date: string
      notes?: string | null
    }
  ) {
    const response = await api.post<ApiResponse<{ id: number; invoice: PurchaseInvoice }>>(
      `${BASE_URL}/${invoiceId}/allocate-payment`,
      payload
    )
    return response.data
  },
}

export default purchaseInvoiceService
