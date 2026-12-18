import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export type PharmacyOperatingMode = 'distribution' | 'patient' | 'hybrid'

export interface PharmacyOperatingSettings {
  default_mode: PharmacyOperatingMode
  patient_service_enabled: boolean
  distribution_enabled: boolean
  require_pharmacist_review: boolean
  available_modes: PharmacyOperatingMode[]
  mode_labels: Record<PharmacyOperatingMode, string>
}

const BASE_URL = '/pharmacy/pharmacy-api'

const pharmacyOperatingSettingsService = {
  get() {
    return api.get<ApiResponse<PharmacyOperatingSettings>>(`${BASE_URL}/operating-settings`)
  },
  save(payload: Pick<PharmacyOperatingSettings,
    'default_mode' | 'patient_service_enabled' | 'distribution_enabled' | 'require_pharmacist_review'
  >) {
    return api.post<ApiResponse<PharmacyOperatingSettings>>(
      `${BASE_URL}/save-operating-settings`,
      payload,
    )
  },
}

export default pharmacyOperatingSettingsService
