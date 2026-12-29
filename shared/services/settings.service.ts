import api from '@/core/api/client'
import type { SettingField, SettingType } from '@/modules/backend/types/settings'

export interface AppSettingItem {
  property: string
  type: SettingType
  value: unknown
  field?: SettingField | null
}

export interface AppSettingGroup {
  class: string
  context?: string | null
  items: AppSettingItem[]
}

interface SettingsResponse {
  status: number
  error: boolean
  message: string
  data: {
    groups: AppSettingGroup[]
  }
}

export const settingsService = {
  async getAll(): Promise<AppSettingGroup[]> {
    const response = await api.get<SettingsResponse>('/backend/setting-api')

    return response.data.data.groups ?? []
  },
}
