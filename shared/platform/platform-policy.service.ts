import { apiGet } from '@/core/api/request'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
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

const CACHE_PREFIX = 'acn:platform:tenant-policy:v1:'
let memoryCacheKey = ''
let memoryCache: PlatformPolicyOverrides = {}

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

function getActiveScope(): { key: string; organizationId: number; unitId: number } | null {
  const store = useOrganizationStore()
  const organizationId = Number(store.activeOrganization?.id ?? 0)
  const unitId = Number(store.activeUnit?.id ?? 0)
  if (!Number.isSafeInteger(organizationId) || organizationId <= 0
    || !Number.isSafeInteger(unitId) || unitId <= 0) return null
  return { key: organizationId + ':' + unitId, organizationId, unitId }
}

function readCachedPolicy(scopeKey: string): PlatformPolicyOverrides | null {
  if (memoryCacheKey === scopeKey) return memoryCache
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + scopeKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { overrides?: PlatformPolicyOverrides }
    if (!parsed.overrides || typeof parsed.overrides !== 'object') return null
    memoryCacheKey = scopeKey
    memoryCache = parsed.overrides
    return memoryCache
  } catch {
    return null
  }
}

function cachePolicy(scopeKey: string, overrides: PlatformPolicyOverrides): void {
  memoryCacheKey = scopeKey
  memoryCache = overrides
  try {
    localStorage.setItem(CACHE_PREFIX + scopeKey, JSON.stringify({
      savedAt: new Date().toISOString(),
      overrides,
    }))
  } catch {
    // In-memory policy remains available for the current session.
  }
}

/**
 * Reads the resolved tenant setting using the existing tenant-scoped API.
 * The backend resolves the active organization/unit; no tenant ID is accepted
 * from the browser. A same-scope last-known policy supports local POS features
 * when the device temporarily loses its network connection.
 */
export async function loadOrganizationPlatformPolicy(force = false): Promise<PlatformPolicyOverrides> {
  const scope = getActiveScope()
  if (!scope) return {}

  if (!force) {
    const cached = readCachedPolicy(scope.key)
    if (cached) return cached
  }

  try {
    const result = await apiGet<OrganizationSettingsResponse>('/core/organization-settings')
    const setting = result.settings?.find((item) => item.name === 'platform.runtimePolicy')
    if (!setting) {
      cachePolicy(scope.key, {})
      return {}
    }

    const policy = parsePolicy(setting.value)
    if (!policy) {
      cachePolicy(scope.key, {})
      return {}
    }

    const overrides: PlatformPolicyOverrides = setting.unit_id !== null
      ? { unit: policy }
      : setting.organization_id !== null
        ? { organization: policy }
        : {}
    cachePolicy(scope.key, overrides)
    return overrides
  } catch (error) {
    const cached = readCachedPolicy(scope.key)
    if (cached) return cached
    throw error
  }
}
