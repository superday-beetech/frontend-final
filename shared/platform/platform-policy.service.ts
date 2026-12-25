import { apiGet } from '@/core/api/request'
import type { PlatformPolicyOverrides, PlatformRuntimePolicy } from './types'

interface OrganizationPlatformSetting {
  name: string
  value: string | null
  organization_id: number | null
  unit_id: number | null
}

interface OrganizationSettingsResponse {
  settings?: OrganizationPlatformSetting[]
}

function parsePolicy(value: string | null): PlatformRuntimePolicy | null {
  if (!value) return null
  try {
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const candidate = parsed as PlatformRuntimePolicy
    return {
      ...(Array.isArray(candidate.enabledRuntimeIds)
        ? { enabledRuntimeIds: candidate.enabledRuntimeIds.filter((item): item is string => typeof item === 'string') }
        : {}),
      disabledCapabilities: Array.isArray(candidate.disabledCapabilities)
        ? candidate.disabledCapabilities.filter((item): item is string => typeof item === 'string')
        : [],
      requiredCapabilities: Array.isArray(candidate.requiredCapabilities)
        ? candidate.requiredCapabilities.filter((item): item is string => typeof item === 'string')
        : [],
    }
  } catch {
    return null
  }
}

/**
 * Reads the resolved tenant setting using the existing tenant-scoped API.
 * The backend resolves the active organization/unit; no tenant ID is accepted
 * from the browser.
 */
export async function loadOrganizationPlatformPolicy(): Promise<PlatformPolicyOverrides> {
  const result = await apiGet<OrganizationSettingsResponse>('/core/organization-settings')
  const setting = result.settings?.find((item) => item.name === 'platform.runtimePolicy')
  if (!setting) return {}

  const policy = parsePolicy(setting.value)
  if (!policy) return {}

  if (setting.unit_id !== null) return { unit: policy }
  if (setting.organization_id !== null) return { organization: policy }
  return {}
}
