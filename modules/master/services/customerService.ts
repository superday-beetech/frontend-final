import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export interface Customer {
  id: number
  code: string
  member_number: string | null
  barcode: string | null
  name: string
  customer_type: string | null
  customer_type_id: number | null
  phone: string | null
  email: string | null
  address: string | null
  is_active: number
  created_by?: number | null
  updated_by?: number | null
  created_at?: string | null
  updated_at?: string | null
}

export interface CustomerPayload {
  code_auto?: boolean

  code: string
  member_number?: string | null
  barcode?: string | null
  name: string
  customer_type_id: number | null
  customer_type?: string | null
  phone: string | null
  email: string | null
  address: string | null
  is_active?: number
}

export interface CustomerType {
  id: number
  organization_id: number | null
  code: string
  name: string
  description: string | null
  is_system: number
  is_active: number
  can_manage?: boolean
}

export interface CustomerPagination {
  current_page: number
  per_page: number
  total: number
  total_pages: number
}

export interface CustomerListData {
  items: Customer[]
  pagination: CustomerPagination
}

export interface CustomerSearchParams {
  page?: number
  per_page?: number
  search?: string
  customer_type?: string
  customer_type_id?: number
  is_active?: number
}

const BASE_URL = '/master/customer-api'

const customerService = {
  getAll(params: CustomerSearchParams = {}) {
    return api.get<ApiResponse<CustomerListData>>(BASE_URL, {
      params,
    })
  },

  getById(id: number) {
    return api.get<ApiResponse<Customer>>(`${BASE_URL}/show/${id}`)
  },

  create(payload: CustomerPayload) {
    return api.post<ApiResponse<Customer>>(`${BASE_URL}/create`, payload)
  },

  update(id: number, payload: CustomerPayload) {
    return api.put<ApiResponse<Customer>>(`${BASE_URL}/update/${id}`, payload)
  },

  getTypes(includeInactive = false) {
    return api.get<ApiResponse<CustomerType[]>>('/master/customer-type-api', {
      params: includeInactive ? { include_inactive: 1 } : undefined,
    })
  },

  createType(payload: { code?: string; name: string; description?: string | null }) {
    return api.post<ApiResponse<CustomerType>>('/master/customer-type-api/create', payload)
  },

  updateType(id: number, payload: { name?: string; description?: string | null; is_active?: number }) {
    return api.put<ApiResponse<CustomerType>>(`/master/customer-type-api/update/${id}`, payload)
  },

  deleteType(id: number) {
    return api.delete<ApiResponse<null>>(`/master/customer-type-api/delete/${id}`)
  },

  delete(id: number) {
    return api.delete<ApiResponse<null>>(`${BASE_URL}/delete/${id}`)
  },
}

export default customerService
