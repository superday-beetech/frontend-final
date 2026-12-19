import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export interface PrescriptionItemPayload {
  product_id: number
  unit_id: number
  quantity: number
  conversion_factor: number
  dosage_instruction?: string
  usage_instruction?: string
  notes?: string
}

export interface PrescriptionPayload {
  patient_name: string
  patient_age?: string
  patient_gender?: string
  customer_id?: number | null
  doctor_id?: number | null
  prescription_date: string
  notes?: string
  items: PrescriptionItemPayload[]
}

export interface PrescriptionItem {
  id: number
  product_id: number
  product_name: string
  sku: string
  unit_id: number
  unit_name: string | null
  quantity: number | string
  quantity_base: number | string
  dosage_instruction: string | null
  usage_instruction: string | null
  sale_item_id: number | null
}

export interface PrescriptionEvent {
  id: number
  event_type: string
  from_status: string | null
  to_status: string | null
  sale_id: number | null
  actor_id: number | null
  notes: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface Prescription {
  id: number
  prescription_number: string
  prescription_date: string
  status: 'pending' | 'reviewed' | 'rejected' | 'dispensed' | string
  patient_name: string
  patient_age: string | null
  patient_gender: string | null
  doctor_name: string | null
  doctor_sip_number?: string | null
  sale_id: number | null
  notes?: string | null
  review_notes?: string | null
  items: PrescriptionItem[]
  events?: PrescriptionEvent[]
  interaction_warnings?: Array<{
    product_a: string
    product_b: string
    ingredient_a: string
    ingredient_b: string
    severity: string
    description: string
    management: string | null
    source: string | null
  }>
}

export interface PrescriptionListData {
  items: Prescription[]
  pagination: { current_page: number; per_page: number; total: number; total_pages: number }
}

const BASE_URL = '/pharmacy/pharmacy-api'

const prescriptionService = {
  list(params: { page?: number; per_page?: number; search?: string; status?: string } = {}) {
    return api.get<ApiResponse<PrescriptionListData>>(`${BASE_URL}/prescriptions`, { params })
  },
  detail(id: number) {
    return api.get<ApiResponse<Prescription>>(`${BASE_URL}/prescription/${id}`)
  },
  create(payload: PrescriptionPayload) {
    return api.post<ApiResponse<Prescription>>(`${BASE_URL}/create-prescription`, payload)
  },
  review(id: number, payload: { decision: 'reviewed' | 'rejected'; review_notes?: string }) {
    return api.post<ApiResponse<Prescription>>(`${BASE_URL}/review-prescription/${id}`, payload)
  },
  dispense(id: number, saleId: number) {
    return api.post<ApiResponse<Prescription>>(`${BASE_URL}/dispense-prescription/${id}`, { sale_id: saleId })
  },
}

export default prescriptionService
