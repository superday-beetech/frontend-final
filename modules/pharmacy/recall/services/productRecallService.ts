import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export interface ProductRecall {
  id: number
  recall_number: string
  severity: 'low' | 'medium' | 'high' | 'critical' | string
  reason: string
  source: string | null
  status: 'open' | 'closed' | string
  recalled_at: string
  closed_at: string | null
  notes: string | null
  total_products: number
  total_batches: number
}
export interface RecallBatch {
  id: number
  batch_id: number
  product_id: number
  product_name: string
  sku: string
  batch_number: string | null
  expired_at: string | null
  quantity_remaining: number | string
  quantity_at_recall: number | string
  action_taken: string | null
  batch_status: string
}
export interface ProductRecallDetail extends ProductRecall {
  products: Array<{ product_id: number; product_name: string; sku: string; notes: string | null }>
  batches: RecallBatch[]
}
export interface RecallList {
  items: ProductRecall[]
  pagination: { page: number; per_page: number; total: number; total_pages: number }
}
const BASE = '/inventory/inventory-api'
function data<T>(response: { data: ApiResponse<T> }, fallback: string): T {
  if (response.data.error || response.data.data == null) {
    const message = response.data.message
    const errorMessage = Array.isArray(message)
      ? message.filter((item): item is string => typeof item === 'string').join(', ')
      : typeof message === 'string'
        ? message
        : fallback

    throw new Error(errorMessage || fallback)
  }

  return response.data.data
}
export const productRecallService = {
  async list(params: { page?: number; per_page?: number; search?: string; status?: string; severity?: string } = {}) {
    return data(await api.get<ApiResponse<RecallList>>(`${BASE}/product-recalls`, { params }), 'Gagal memuat daftar recall.')
  },
  async detail(id: number) {
    return data(await api.get<ApiResponse<ProductRecallDetail>>(`${BASE}/product-recall/${id}`), 'Gagal memuat detail recall.')
  },
  async create(payload: { recall_number: string; reason: string; severity: string; source?: string; notes?: string; batch_ids: number[] }) {
    return data(await api.post<ApiResponse<{ id: number }>>(`${BASE}/create-product-recall`, payload), 'Gagal membuat recall.')
  },
  async apply(id: number) {
    return data(await api.post<ApiResponse<unknown>>(`${BASE}/apply-product-recall/${id}`), 'Gagal menerapkan karantina recall.')
  },
  async close(id: number) {
    return data(await api.post<ApiResponse<unknown>>(`${BASE}/close-product-recall/${id}`), 'Gagal menutup recall.')
  },
}
