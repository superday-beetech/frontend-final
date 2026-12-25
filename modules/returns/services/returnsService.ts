import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'
import type { ReturnReportResult } from '../types/returns'

function unwrap<T>(response: { data: ApiResponse<T> }, fallback: string): T {
  if (response.data.error || response.data.data == null) {
    const message = response.data.message
    throw new Error(Array.isArray(message) ? message.join(', ') : typeof message === 'string' ? message : fallback)
  }
  return response.data.data
}

export const returnsService = {
  async listPurchase() {
    return api.get('/return/returns-api/list-purchase')
  },
  async showPurchase(id: number) {
    return api.get(`/return/returns-api/show-purchase/${id}`)
  },
  async createPurchase(payload: unknown) {
    return api.post('/return/returns-api/create-purchase', payload)
  },
  async postPurchase(id: number) {
    return api.post(`/return/returns-api/post-purchase/${id}`)
  },
  async listSales() {
    return api.get('/return/returns-api/list-sales')
  },
  async showSales(id: number) {
    return api.get(`/return/returns-api/show-sales/${id}`)
  },
  async createSales(payload: unknown) {
    return api.post('/return/returns-api/create-sales', payload)
  },
  async postSales(id: number) {
    return api.post(`/return/returns-api/post-sales/${id}`)
  },
  async report(params: Record<string, string | number | undefined>) {
    const response = await api.get<ApiResponse<ReturnReportResult>>('/return/returns-api/report', { params })
    return unwrap(response, 'Gagal memuat laporan retur.')
  },
}

export default returnsService
