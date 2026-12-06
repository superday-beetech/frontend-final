import { apiGet, apiPut, apiPost } from '@/core/api/request'

import type {
  OrganizationSettingDeletePayload,
  OrganizationSettingSavePayload,
  OrganizationSettingScope,
  OrganizationSettingsResult,
  OrganizationSettingUploadResult,
} from '../types/organization-settings.types'

const BASE_URL = '/core/organization-settings'

export const organizationSettingsApi = {
  index(): Promise<OrganizationSettingsResult> {
    return apiGet<OrganizationSettingsResult>(BASE_URL)
  },

  /** Upsert by name (idempoten). Idealnya POST, tapi backend pakai PUT. */
  save(payload: OrganizationSettingSavePayload): Promise<{ id: number }> {
    return apiPut<{ id: number }>(`${BASE_URL}/save`, payload)
  },

  /**
   * Pakai POST, bukan DELETE — body DELETE sering dibuang proxy/WAF
   * (lihat insiden body kosong di update-order).
   */
  deleteSetting(payload: OrganizationSettingDeletePayload): Promise<void> {
    return apiPost<void>(`${BASE_URL}/delete-setting`, payload)
  },

  upload(settingName: string, file: File, scope: OrganizationSettingScope): Promise<OrganizationSettingUploadResult> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('setting_name', settingName)
    formData.append('scope', scope)

    return apiPost<OrganizationSettingUploadResult>(`${BASE_URL}/upload`, formData, {
      headers: { 'Content-Type': undefined },
    })
  },
}
