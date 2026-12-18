import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export interface ReplenishmentItem {
  product_id: number
  unit_id: number
  sku: string
  barcode: string | null
  product_name: string
  unit_abbreviation: string | null
  available_stock: number
  incoming_quantity: number
  projected_stock: number
  demand_quantity: number
  average_daily_demand: number
  days_of_cover: number | null
  minimum_stock: number
  safety_stock: number
  lead_time_days: number
  target_cover_days: number
  reorder_point: number
  suggested_order_quantity: number
  purchase_price: number
  estimated_order_value: number
  preferred_supplier_id: number | null
  preferred_supplier_name: string | null
  urgency: 'out_of_stock' | 'critical' | 'reorder'
}

export interface ReplenishmentResult {
  parameters: {
    history_days: number
    default_lead_time_days: number
    default_target_cover_days: number
    demand_sources: string[]
  }
  summary: {
    product_count: number
    needs_reorder: number
    out_of_stock: number
    estimated_order_value: number
  }
  items: ReplenishmentItem[]
}

export interface ReplenishmentFilters {
  search?: string
  history_days?: number
  lead_time_days?: number
  target_cover_days?: number
}

export interface ReplenishmentSettingsPayload {
  product_id: number
  minimum_stock: number
  safety_stock: number
  lead_time_days: number
  target_cover_days: number
  preferred_supplier_id?: number | null
}

const BASE_URL = '/pharmacy/pharmacy-api'

function requireData<T>(response: ApiResponse<T>, fallback: string): T {
  if (response.error || response.data == null) {
    const message = response.message
    const text = Array.isArray(message)
      ? message.filter((value): value is string => typeof value === 'string').join(', ')
      : typeof message === 'string' ? message : fallback
    throw new Error(text || fallback)
  }
  return response.data
}

export const replenishmentService = {
  async getRecommendations(params: ReplenishmentFilters = {}): Promise<ReplenishmentResult> {
    const response = await api.get<ApiResponse<ReplenishmentResult>>(`${BASE_URL}/replenishment`, { params })
    return requireData(response.data, 'Gagal memuat rekomendasi pengadaan.')
  },

  async saveSettings(payload: ReplenishmentSettingsPayload): Promise<void> {
    const response = await api.post<ApiResponse<unknown>>(`${BASE_URL}/save-replenishment-settings`, payload)
    requireData(response.data, 'Gagal menyimpan pengaturan pengadaan.')
  },
}

export default replenishmentService
