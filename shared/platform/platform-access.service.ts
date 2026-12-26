import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { platformAdapterRegistry } from './adapter-registry'
import { mergePlatformPolicies } from './policy'
import { loadOrganizationPlatformPolicy } from './platform-policy.service'
import type { PlatformRuntimePolicy, ResolvedPlatform } from './types'

const DEFAULT_POLICY: PlatformRuntimePolicy = {
  enabledRuntimeIds: ['web'],
  disabledCapabilities: [],
  requiredCapabilities: [],
}
const GLOBAL_POLICY_CACHE_KEY = 'acn:platform:global-policy:v1'

function normalizePolicy(value: unknown): PlatformRuntimePolicy {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return DEFAULT_POLICY
  const candidate = value as PlatformRuntimePolicy
  return {
    enabledRuntimeIds: Array.isArray(candidate.enabledRuntimeIds)
      ? candidate.enabledRuntimeIds.filter((item): item is string => typeof item === 'string')
      : DEFAULT_POLICY.enabledRuntimeIds,
    disabledCapabilities: Array.isArray(candidate.disabledCapabilities)
      ? candidate.disabledCapabilities.filter((item): item is string => typeof item === 'string')
      : [],
    requiredCapabilities: Array.isArray(candidate.requiredCapabilities)
      ? candidate.requiredCapabilities.filter((item): item is string => typeof item === 'string')
      : [],
    ...(typeof candidate.defaultPrinterAdapterId === 'string'
      ? { defaultPrinterAdapterId: candidate.defaultPrinterAdapterId }
      : {}),
  }
}

function readCachedGlobalPolicy(): PlatformRuntimePolicy | null {
  try {
    const value = localStorage.getItem(GLOBAL_POLICY_CACHE_KEY)
    return value ? normalizePolicy(JSON.parse(value)) : null
  } catch {
    return null
  }
}

function writeCachedGlobalPolicy(policy: PlatformRuntimePolicy): void {
  try {
    localStorage.setItem(GLOBAL_POLICY_CACHE_KEY, JSON.stringify(policy))
  } catch {
    // The in-memory settings store remains authoritative while online.
  }
}

/**
 * Runtime capability enforcement for service-layer operations.
 *
 * Global and tenant policy are resolved once and cached by scope. The
 * organization cache is scope-keyed, so a previously active tenant policy
 * cannot be reused after the active organization/unit changes.
 */
export async function requirePlatformCapability(
  capability: string,
  runtimeId?: string,
): Promise<ResolvedPlatform> {
  const organizationStore = useOrganizationStore()
  const settingsStore = useSettingsStore()

  await organizationStore.initialize()

  let globalPolicy: PlatformRuntimePolicy
  if (settingsStore.initialized) {
    globalPolicy = normalizePolicy(settingsStore.get<unknown>('Platform.runtimePolicy', DEFAULT_POLICY))
    writeCachedGlobalPolicy(globalPolicy)
  } else {
    try {
      await settingsStore.initialize()
      globalPolicy = normalizePolicy(settingsStore.get<unknown>('Platform.runtimePolicy', DEFAULT_POLICY))
      writeCachedGlobalPolicy(globalPolicy)
    } catch (error) {
      const cached = readCachedGlobalPolicy()
      if (!cached) throw error
      globalPolicy = cached
    }
  }

  const overrides = await loadOrganizationPlatformPolicy()
  const effectivePolicy = mergePlatformPolicies(globalPolicy, overrides)
  const selectedRuntimeId = runtimeId ?? platformAdapterRegistry.getActiveRuntimeId() ?? ''

  const resolved = platformAdapterRegistry.resolve(selectedRuntimeId, effectivePolicy, [capability])
  if (!resolved) {
    throw new Error(
      `Fitur perangkat "${capability}" tidak tersedia atau dibatasi oleh kebijakan platform pada runtime aktif.`,
    )
  }

  return resolved
}
