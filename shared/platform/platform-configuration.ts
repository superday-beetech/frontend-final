import { computed, ref, watch, type ComputedRef } from 'vue'
import { usePlatformSetting } from '@/shared/composables/usePlatformSetting'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { platformAdapterRegistry } from './adapter-registry'
import { mergePlatformPolicies } from './policy'
import { loadOrganizationPlatformPolicy } from './platform-policy.service'
import type { PlatformPolicyOverrides, PlatformRuntimePolicy } from './types'

const DEFAULT_POLICY: PlatformRuntimePolicy = {
  enabledRuntimeIds: ['web'],
  disabledCapabilities: [],
  requiredCapabilities: [],
}

// Shared across composable instances to coalesce requests and avoid stale
// responses from parallel pages overwriting the active tenant policy.
const tenantOverrides = ref<PlatformPolicyOverrides>({})
const tenantLoading = ref(false)
const tenantInitialized = ref(false)
let tenantRequest: Promise<void> | null = null
let tenantGeneration = 0
let tenantContextKey: string | null = null

export interface UsePlatformConfigurationResult {
  policy: ComputedRef<PlatformRuntimePolicy>
  overrides: ComputedRef<PlatformPolicyOverrides>
  loading: ComputedRef<boolean>
  initialized: ComputedRef<boolean>
  resolve: (runtimeId?: string, requiredCapabilities?: readonly string[], additionalOverrides?: PlatformPolicyOverrides) => ReturnType<typeof platformAdapterRegistry.resolve>
  refresh: (force?: boolean) => Promise<void>
}

export function usePlatformConfiguration(): UsePlatformConfigurationResult {
  const setting = usePlatformSetting<PlatformRuntimePolicy>('Platform.runtimePolicy', DEFAULT_POLICY)
  const organizationStore = useOrganizationStore()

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
      ...(typeof candidate.defaultPrinterAdapterId === 'string' ? { defaultPrinterAdapterId: candidate.defaultPrinterAdapterId } : {}),
    }
  })

  const loading = computed(() => setting.loading.value || tenantLoading.value)
  const initialized = computed(() => setting.initialized.value && tenantInitialized.value)

  async function refresh(force = false): Promise<void> {
    if (tenantRequest && !force) return tenantRequest
    const generation = ++tenantGeneration
    tenantInitialized.value = false
    tenantLoading.value = true

    const request = (async () => {
      try {
        await setting.refresh()
        const resolvedOverrides = await loadOrganizationPlatformPolicy(force)
        if (generation === tenantGeneration) {
          tenantOverrides.value = resolvedOverrides
          tenantInitialized.value = true
        }
      } finally {
        if (generation === tenantGeneration) {
          tenantLoading.value = false
          tenantRequest = null
        }
      }
    })()
    tenantRequest = request
    return request
  }

  const overrides = computed(() => tenantOverrides.value)

  // Follow the authoritative active organization/unit context. This covers
  // context changes initiated outside the organization switcher as well.
  watch(
    () => [organizationStore.activeOrganization?.id ?? null, organizationStore.activeUnit?.id ?? null] as const,
    ([organizationId, unitId]) => {
      const nextKey = organizationId === null ? 'none' : `${organizationId}:${unitId ?? 'none'}`
      if (tenantContextKey === nextKey && tenantInitialized.value) return
      tenantContextKey = nextKey
      void refresh(true).catch(() => undefined)
    },
    { immediate: true },
  )

  // Resolve fails closed until both platform and tenant policy have loaded.

  return {
    policy,
    overrides,
    loading,
    initialized,
    resolve: (runtimeId, requiredCapabilities = [], additionalOverrides = {}) => {
      if (!initialized.value) return null
      const selectedRuntime = runtimeId ?? platformAdapterRegistry.getActiveRuntimeId() ?? ''
      const effectivePolicy = mergePlatformPolicies(policy.value, {
        organization: additionalOverrides.organization ?? tenantOverrides.value.organization,
        unit: additionalOverrides.unit ?? tenantOverrides.value.unit,
        workstation: additionalOverrides.workstation ?? tenantOverrides.value.workstation,
      })
      return platformAdapterRegistry.resolve(selectedRuntime, effectivePolicy, requiredCapabilities)
    },
    refresh,
  }
}
