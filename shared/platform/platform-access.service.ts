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

/**
 * Runtime capability enforcement for service-layer operations.
 *
 * This is intentionally independent from Vue component lifecycle so POS,
 * Inventory, Pharmacy, and background service calls share the same policy.
 * Tenant scope is resolved by the backend; the browser never supplies IDs.
 */
export async function requirePlatformCapability(
  capability: string,
  runtimeId?: string,
): Promise<ResolvedPlatform> {
  const organizationStore = useOrganizationStore()
  const settingsStore = useSettingsStore()

  await Promise.all([
    organizationStore.initialize(),
    settingsStore.initialize(),
  ])

  const globalValue = settingsStore.get<PlatformRuntimePolicy>('Platform.runtimePolicy', DEFAULT_POLICY)
  const globalPolicy: PlatformRuntimePolicy = globalValue && typeof globalValue === 'object' && !Array.isArray(globalValue)
    ? {
        enabledRuntimeIds: Array.isArray(globalValue.enabledRuntimeIds)
          ? globalValue.enabledRuntimeIds.filter((item): item is string => typeof item === 'string')
          : DEFAULT_POLICY.enabledRuntimeIds,
        disabledCapabilities: Array.isArray(globalValue.disabledCapabilities)
          ? globalValue.disabledCapabilities.filter((item): item is string => typeof item === 'string')
          : [],
        requiredCapabilities: Array.isArray(globalValue.requiredCapabilities)
          ? globalValue.requiredCapabilities.filter((item): item is string => typeof item === 'string')
          : [],
      }
    : DEFAULT_POLICY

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
