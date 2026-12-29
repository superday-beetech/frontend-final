import type { OrganizationSettingInputType, OrganizationSettingScope } from './configuration.types'

export type { OrganizationSettingInputType, OrganizationSettingScope } from './configuration.types'

export interface OrganizationSetting {
  id: number
  name: string
  organization_id: number | null
  unit_id: number | null
  input_type: OrganizationSettingInputType
  options: string | null
  is_type: string | null
  show_editor: '0' | '1'
  label: string
  value: string | null
  class: string
  help_text: string | null
  validation: string
  sort_order: number
  type: string
  file?: OrganizationSettingFile | null
  deleted: number
}

export interface OrganizationSettingsResult {
  organization: {
    id: number
    name?: string
    [key: string]: unknown
  }
  unit: {
    id: number
    name?: string
    [key: string]: unknown
  } | null
  settings: OrganizationSetting[]
}

export interface OrganizationSettingSavePayload {
  name: string
  value: string | boolean
  scope: OrganizationSettingScope
  label?: string
  type?: string
  input_type?: OrganizationSettingInputType
  options?: string | null
  is_type?: string | null
  show_editor?: '0' | '1'
  class?: string
  help_text?: string | null
  validation?: string
  sort_order?: number
}

export interface OrganizationSettingDeletePayload {
  name: string
  scope: OrganizationSettingScope
}

export interface OrganizationSettingFile {
  id: number
  original_name: string
  mime_type: string
  size: number
  preview_url?: string | null
}

export interface OrganizationSettingUploadResult {
  name: string
  file_id: number
  organization_id: number
  unit_id: number | null
  original_name: string
  mime_type: string
  size: number
  visibility: string
}
