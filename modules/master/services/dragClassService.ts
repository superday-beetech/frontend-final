import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export interface DragClassServ {
  id: number
  code: string
  label: string
  sort_order: number
  is_active: number
  created_at?: string | null
  updated_at?: string | null
}

export interface DragClassPayload {
  code: string
  label: string
  is_active: number
}

export interface DragClassPagination {
  current_page: number
  per_page: number
  total: number
  total_pages: number
}

export interface DragClassListData {
  items: DragClassServ[]
  pagination: DragClassPagination
}
export interface DragClassParams {
  page?: number
  per_page?: number
  search?: string
  is_active?: 0 | 1
}
const BASE_URL = '/master/drag-class-api'

const DragClassService = {
  getAll(params?: DragClassParams) {
    return api.get<ApiResponse<DragClassListData>>(BASE_URL, { params })
  },

  getById(id: number) {
    return api.get<ApiResponse<DragClassServ>>(`${BASE_URL}/show/${id}`)
  },

  create(payload: DragClassPayload) {
    return api.post<ApiResponse<DragClassServ>>(`${BASE_URL}/create`, payload)
  },

  update(id: number, payload: Partial<DragClassPayload>) {
    return api.put<ApiResponse<DragClassServ>>(`${BASE_URL}/update/${id}`, payload)
  },

  delete(id: number) {
    return api.delete<ApiResponse<{ id: number }>>(`${BASE_URL}/delete/${id}`)
  },
}

export default DragClassService
