import { computed, ref, type ComputedRef } from 'vue'
import { usePlatformSetting } from '@/shared/composables/usePlatformSetting'
import { platformAdapterRegistry } from './adapter-registry'
import { mergePlatformPolicies } from './policy'
import { loadOrganizationPlatformPolicy } from './platform-policy.service'
import type { PlatformPolicyOverrides, PlatformRuntimePolicy } from './types'

const DEFAULT_POLICY: PlatformRuntimePolicy = {
  enabledRuntimeIds: ['web'],
  disabledCapabilities: [],
  requiredCapabilities: [],
}

export interface UsePlatformConfigurationResult {
  policy: ComputedRef<PlatformRuntimePolicy>
  overrides: ComputedRef<PlatformPolicyOverrides>
  loading: ComputedRef<boolean>
  initialized: ComputedRef<boolean>
  resolve: (runtimeId?: string, requiredCapabilities?: readonly string[], additionalOverrides?: PlatformPolicyOverrides) => ReturnType<typeof platformAdapterRegistry.resolve>
  refresh: () => Promise<void>
}

export function usePlatformConfiguration(): UsePlatformConfigurationResult {
  const setting = usePlatformSetting<PlatformRuntimePolicy>('Platform.runtimePolicy', DEFAULT_POLICY)
  const tenantOverrides = ref<PlatformPolicyOverrides>({})
  const tenantLoading = ref(false)
  const tenantInitialized = ref(false)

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

  const loading = computed(() => setting.loading.value || tenantLoading.value)
  const initialized = computed(() => setting.initialized.value && tenantInitialized.value)

  async function refresh(): Promise<void> {
    tenantLoading.value = true
    try {
      await setting.refresh()
      tenantOverrides.value = await loadOrganizationPlatformPolicy()
      tenantInitialized.value = true
    } finally {
      tenantLoading.value = false
    }
  }

  const overrides = computed(() => tenantOverrides.value)

  return {
    policy,
    overrides,
    loading,
    initialized,
    resolve: (runtimeId, requiredCapabilities = [], additionalOverrides = {}) => {
      const selectedRuntime = runtimeId ?? platformAdapterRegistry.getActiveRuntimeId() ?? ''
      const effectivePolicy = mergePlatformPolicies(policy.value, {
        ...tenantOverrides.value,
        ...additionalOverrides,
      })
      return platformAdapterRegistry.resolve(selectedRuntime, effectivePolicy, requiredCapabilities)
    },
    refresh,
  }
}
