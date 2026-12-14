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

    return response.data.data
  },

  async create(payload: CreatePurchaseOrderPayload): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}`, payload)

    return response.data
  },

  async update(id: number, payload: CreatePurchaseOrderPayload): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.put<ApiResponse<PurchaseOrder>>(`${BASE_URL}/${id}`, payload)

    return response.data
  },

  async approve(id: number): Promise<ApiResponse<PurchaseOrder>> {
    const response = await api.post<ApiResponse<PurchaseOrder>>(`${BASE_URL}/approve/${id}`)
    return response.data
  },

  async delete(id: number): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`${BASE_URL}/${id}`)

    return response.data
  },
}

export default purchaseOrderService
