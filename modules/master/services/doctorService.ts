import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export interface Doctor {
  id: number
  name: string
  sip_number: string | null
  specialization: string | null
  phone: string | null
  address: string | null
  notes: string | null
  is_active?: number | boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface DoctorPayload {
  name: string
  sip_number: string
  specialization: string
  phone: string
  address: string
  notes: string
}

export interface DoctorPagination {
  current_page: number
  per_page: number
  total: number
  total_pages: number
}

export interface DoctorListData {
  items: Doctor[]
  pagination: DoctorPagination
}

const BASE_URL = '/master/doctor-api'

const doctorService = {
  getAll(params?: { page?: number; per_page?: number; search?: string; active_only?: boolean | number }) {
    return api.get<ApiResponse<DoctorListData>>(BASE_URL, { params })
  },
  getById(id: number) {
    return api.get<ApiResponse<Doctor>>(`${BASE_URL}/show/${id}`)
  },
  create(payload: DoctorPayload) {
    return api.post<ApiResponse<Doctor>>( `${BASE_URL}/create`, payload)
  },
  update(id: number, payload: DoctorPayload) {
    return api.put<ApiResponse<Doctor>>(`${BASE_URL}/update/${id}`, payload)
  },
  delete(id: number) {
    return api.delete<ApiResponse<{ id: number; is_active: number }>>(`${BASE_URL}/delete/${id}`)
  },
}

export default doctorService
