import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'
import type { GoodsReceipt, GoodsReceiptListParams, GoodsReceiptListResult, GoodsReceiptPayload } from '../types/goodsReceipt'

const BASE_URL = '/procurement/goods-receipt-api'

export interface GoodsReceiptBatchRow {
  batch_number: string
  quantity: number
  expired_at: string | null
}

export interface GoodsReceiptSerialRow {
  serial_number: string
  expired_at: string | null
}

export interface GoodsReceiptPostPayload {
  batch_breakdown?: Record<number, GoodsReceiptBatchRow[]>
  serial_breakdown?: Record<number, GoodsReceiptSerialRow[]>
}

export interface GoodsReceiptPostResult {
  receipt_id: number
  receipt_number: string
  status: 'posted'
  purchase_order_id: number
  purchase_order_status: 'partial' | 'received'
  batch_ids: number[]
}

const goodsReceiptService = {
  async exportCsv(params: { search?: string; status?: string } = {}): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE_URL}/export-csv`, { params, responseType: 'blob' })
    return response.data
  },

  async exportExcel(params: { search?: string; status?: string } = {}): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE_URL}/export-excel`, { params, responseType: 'blob' })
    return response.data
  },

  async exportPdf(params: { search?: string; status?: string } = {}): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE_URL}/export-pdf`, { params, responseType: 'blob' })
    return response.data
  },

  async getAll(params: GoodsReceiptListParams = {}) {
    const response = await api.get<ApiResponse<GoodsReceiptListResult>>(`${BASE_URL}`, {
      params,
    })

    return response.data.data
  },

  async getById(id: number) {
    const response = await api.get<ApiResponse<GoodsReceipt>>(`${BASE_URL}/show/${id}`)

    return response.data.data
  },

  async create(payload: GoodsReceiptPayload) {
    const response = await api.post<ApiResponse<GoodsReceipt>>(`${BASE_URL}/create-goods-receipt`, payload)

    return response.data.data
  },

  async post(id: number, payload: GoodsReceiptPostPayload) {
    const response = await api.post<ApiResponse<GoodsReceiptPostResult>>(`${BASE_URL}/post-goods-receipt/${id}`, payload)

    return response.data.data
  },

  async deleteDraft(id: number) {
    const response = await api.delete<ApiResponse<null>>(`${BASE_URL}/delete-goods-receipt/${id}`)
    return response.data
  },

  async voidPosted(id: number, reason: string) {
    const response = await api.post<ApiResponse<{ receipt_id: number; status: string }>>(`${BASE_URL}/void-goods-receipt/${id}`, { reason })
    return response.data
  },

  async numberPreview() {
    const response = await api.get<ApiResponse<{ receipt_number: string }>>(`${BASE_URL}/number-preview`)

    return response.data.data
  },
}

export default goodsReceiptService
