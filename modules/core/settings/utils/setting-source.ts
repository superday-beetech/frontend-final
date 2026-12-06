import type { OrganizationSetting } from '../types/organization-settings.types'

export type SourceKind = 'Global' | 'Organization' | 'Unit'

export function sourceOf(item: OrganizationSetting): SourceKind {
  if (item.organization_id === null) return 'Global'
  if (item.unit_id !== null) return 'Unit'
  return 'Organization'
}

export const sourceBadgeClass: Record<SourceKind, string> = {
  Unit: 'bg-violet-50 text-violet-700 ring-violet-100',
  Organization: 'bg-blue-50 text-blue-700 ring-blue-100',
  Global: 'bg-slate-100 text-slate-600 ring-slate-200',
}

export const sourceDescription: Record<SourceKind, string> = {
  Unit: 'Nilai khusus unit',
  Organization: 'Nilai khusus organisasi',
  Global: 'Nilai bawaan global',
}
