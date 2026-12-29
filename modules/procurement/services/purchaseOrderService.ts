import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'
import type {
  CreatePurchaseOrderPayload,
  PurchaseOrder,
  PurchaseOrderDetail,
  PurchaseOrderListParams,
  PurchaseOrderListResult,
} from '../types/purchaseOrder'

const BASE_URL = '/procurement/purchase-api'

export const purchaseOrderService = {

  async getPolicyConfiguration(): Promise<{
    fields: Array<{
      name: string
      key: string
      type: 'float'
      scope: 'unit'
      input: string
      label: string
      description: string
      min: number | null
      max: number | null
      default: number
      values: { global: number; organization: number; unit: number }
    }>
    values: {
      global: Record<string, number>
      organization: Record<string, number>
      unit: Record<string, number>
    }
  }> {
    const response = await api.get<ApiResponse<{
      fields: Array<{
        name: string; key: string; type: 'float'; scope: 'unit'; input: string
        label: string; description: string; min: number | null; max: number | null
        default: number; values: { global: number; organization: number; unit: number }
      }>
      values: {
        global: Record<string, number>
        organization: Record<string, number>
        unit: Record<string, number>
      }
    }>>(`${BASE_URL}/policyConfiguration`)
    const data = response.data?.data
    if (!data) {
      throw new Error('Konfigurasi kebijakan pengadaan tidak tersedia.')
    }

    return data
  },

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


  async getPaymentMonitoring(params: { search?: string; page?: number; per_page?: number } = {}) {
    const response = await api.get<ApiResponse<{
      items: Array<{
        id: number; order_number: string; order_date: string; expected_date?: string | null;
        order_status: string; order_amount: string; supplier_id: number; supplier_name: string;
        received_amount: string; invoiced_amount: string; return_credit_amount: string; uninvoiced_return_amount: string; unbilled_received_amount: string; paid_amount: string;
        outstanding_amount: string; overdue_amount: string;
        payment_status: 'not_received' | 'not_invoiced' | 'unpaid' | 'partial' | 'paid';
      }>
      summary: {
        total_orders: number; received_amount: string; invoiced_amount: string; return_credit_amount: string; uninvoiced_return_amount: string; unbilled_received_amount: string;
        paid_amount: string; outstanding_amount: string; overdue_amount: string;
      }
      pagination: { page: number; per_page: number; total: number; total_pages: number }
      allocation_method: string
    }>>(`${BASE_URL}/payment-monitoring`, { params })
    return response.data.data
  },

  async getPaymentMonitoringDetail(purchaseOrderId: number) {
    const response = await api.get<ApiResponse<{
      id: number; order_number: string; supplier_id: number; supplier_name: string;
      order_amount: string; received_amount: string; invoiced_amount: string; return_credit_amount: string;
      uninvoiced_return_amount: string; paid_amount: string; outstanding_amount: string; unbilled_received_amount: string;
      payments: Array<{ id: number; payment_number: string; payment_date: string; payment_method: string; reference_number?: string | null; invoice_number: string; allocated_amount: string; allocation_date: string }>
      items: Array<{
        purchase_order_item_id: number; product_id: number; sku?: string;
        product_name: string; unit_name?: string; invoice_numbers?: string | null; ordered_quantity: string;
        received_quantity: string; received_amount: string; invoiced_amount: string; return_credit_amount: string;
        uninvoiced_return_amount: string; paid_amount: string; outstanding_amount: string; unbilled_received_amount: string;
        payment_status: 'not_received' | 'not_invoiced' | 'unpaid' | 'partial' | 'paid';
      }>
    }>>(`${BASE_URL}/payment-monitoring`, { params: { purchase_order_id: purchaseOrderId } })
    return response.data.data
  },

  async getAll(params: PurchaseOrderListParams = {}): Promise<ApiResponse<PurchaseOrderListResult>> {
    const response = await api.get<ApiResponse<PurchaseOrderListResult>>(`${BASE_URL}`, { params })

    return response.data
  },

  async getById(id: number): Promise<ApiResponse<PurchaseOrderDetail>> {
    const response = await api.get<ApiResponse<PurchaseOrderDetail>>(`${BASE_URL}/detail/${id}`)

    return response.data
  },

  async numberPreview(): Promise<{ order_number: string }> {
    const response = await api.get<ApiResponse<{ order_number: string }>>(`${BASE_URL}/number-preview`)

    const data = response.data.data
    if (!data?.order_number) {
      throw new Error('Nomor PO belum dapat dibuat.')
    }

    return data
  },

  async create(payload: CreatePurchaseOrderPayload): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}`, payload)

    return response.data
  },

  async update(id: number, payload: CreatePurchaseOrderPayload): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.put<ApiResponse<PurchaseOrder>>(`${BASE_URL}/${id}`, payload)

    return response.data
  },

  async submit(id: number): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}/submit/${id}`)
    return response.data
  },

  async reject(id: number, reason: string): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}/reject/${id}`, { reason })
    return response.data
  },

  async approve(id: number, workflowStepId?: number): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}/approve/${id}`, workflowStepId ? { workflow_step_id: workflowStepId } : {})
    return response.data
  },

  async cancel(id: number, reason: string): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}/cancel/${id}`, { reason })
    return response.data
  },

  async delete(id: number): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`${BASE_URL}/${id}`)

    return response.data
  },
}

export default purchaseOrderService
