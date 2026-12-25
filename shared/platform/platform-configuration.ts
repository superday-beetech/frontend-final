import { computed, type ComputedRef } from 'vue'
import { usePlatformSetting } from '@/shared/composables/usePlatformSetting'
import { platformAdapterRegistry } from './adapter-registry'
import type { PlatformPolicyOverrides, PlatformRuntimePolicy } from './types'
import { mergePlatformPolicies } from './policy'

const DEFAULT_POLICY: PlatformRuntimePolicy = {
  enabledRuntimeIds: ['web'],
  disabledCapabilities: [],
  requiredCapabilities: [],
}

export interface UsePlatformConfigurationResult {
  policy: ComputedRef<PlatformRuntimePolicy>
  loading: ComputedRef<boolean>
  initialized: ComputedRef<boolean>
  resolve: (runtimeId?: string, requiredCapabilities?: readonly string[], overrides?: PlatformPolicyOverrides) => ReturnType<typeof platformAdapterRegistry.resolve>
  refresh: () => Promise<void>
}

/** Reads the global policy from the existing settings store. */
export function usePlatformConfiguration(): UsePlatformConfigurationResult {
  const setting = usePlatformSetting<PlatformRuntimePolicy>('Platform.runtimePolicy', DEFAULT_POLICY)

  const policy = computed<PlatformRuntimePolicy>(() => {
    const value = setting.value.value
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
    }
  })

  return {
    policy,
    loading: setting.loading,
    initialized: setting.initialized,
    resolve: (runtimeId, requiredCapabilities = [], overrides = {}) => {
      const selectedRuntime = runtimeId ?? platformAdapterRegistry.getActiveRuntimeId() ?? ''
      const effectivePolicy = mergePlatformPolicies(policy.value, overrides)
      return platformAdapterRegistry.resolve(selectedRuntime, effectivePolicy, requiredCapabilities)
    },
    refresh: setting.refresh,
  }
}
