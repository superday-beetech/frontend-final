import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { organizationApi } from '../api/organization.api'
import type { AvailableOrganization, OrganizationContext } from '../types'

function toBoolean(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true'
}

function normalizeAvailableOrganization(item: AvailableOrganization): AvailableOrganization {
  return {
    ...item,
    membership_id: Number(item.membership_id),
    organization_id: Number(item.organization_id),
    user_id: Number(item.user_id),
    unit_id: item.unit_id === null ? null : Number(item.unit_id),
    is_default: toBoolean(item.is_default),
  }
}

function normalizeContext(context: OrganizationContext): OrganizationContext {
  return {
    organization: { ...context.organization, id: Number(context.organization.id) },
    unit: context.unit ? { ...context.unit, id: Number(context.unit.id) } : null,
    membership: {
      ...context.membership,
      id: Number(context.membership.id),
      user_id: Number(context.membership.user_id),
      is_default: toBoolean(context.membership.is_default),
    },
  }
}

export const useOrganizationStore = defineStore('organization', () => {
  const availableOrganizations = ref<AvailableOrganization[]>([])
  const activeContext = ref<OrganizationContext | null>(null)
  const loading = ref(false)
  const switching = ref(false)
  const initialized = ref(false)
  const errorMessage = ref<string | null>(null)
  const OFFLINE_ORGANIZATION_CACHE_KEY = 'acn:offline:organization-context'

  let initializePromise: Promise<void> | null = null
  let generation = 0

  const activeOrganization = computed(() => activeContext.value?.organization ?? null)
  const activeUnit = computed(() => activeContext.value?.unit ?? null)
  const activeMembership = computed(() => activeContext.value?.membership ?? null)
  const membershipRole = computed(() => activeMembership.value?.role ?? null)
  const hasContext = computed(() => activeContext.value !== null)
  const hasOrganizations = computed(() => availableOrganizations.value.length > 0)
  const needsOrganizationSelection = computed(() => hasOrganizations.value && !hasContext.value)
  const isOrganizationMember = computed(() => hasContext.value)

  function persistOfflineOrganizationContext(): void {
    if (!activeContext.value) return
    try {
      localStorage.setItem(OFFLINE_ORGANIZATION_CACHE_KEY, JSON.stringify({
        availableOrganizations: availableOrganizations.value,
        activeContext: activeContext.value,
        savedAt: new Date().toISOString(),
      }))
    } catch {
      // Cached context is a best-effort bootstrap aid for POS only.
    }
  }

  function restoreOfflineOrganizationContext(): boolean {
    try {
      const raw = localStorage.getItem(OFFLINE_ORGANIZATION_CACHE_KEY)
      if (!raw) return false
      const cached = JSON.parse(raw) as {
        availableOrganizations?: AvailableOrganization[]
        activeContext?: OrganizationContext | null
      }
      if (!cached.activeContext?.organization || !cached.activeContext?.unit || !cached.activeContext?.membership) {
        return false
      }
      availableOrganizations.value = Array.isArray(cached.availableOrganizations)
        ? cached.availableOrganizations.map(normalizeAvailableOrganization)
        : []
      activeContext.value = normalizeContext(cached.activeContext)
      initialized.value = true
      errorMessage.value = null
      return true
    } catch {
      return false
    }
  }

  function isNetworkFailure(error: unknown): boolean {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return true
    if (typeof error === 'object' && error !== null && 'response' in error) {
      return (error as { response?: unknown }).response == null
    }
    return error instanceof TypeError
  }

  function assertCurrent(requestGeneration: number): void {
    if (requestGeneration !== generation) {
      throw new Error('Permintaan organisasi dibatalkan karena sesi atau konteks telah berubah.')
    }
  }

  async function fetchAvailableOrganizations(): Promise<void> {
    const requestGeneration = generation
    const data = await organizationApi.getAvailable()
    assertCurrent(requestGeneration)
    availableOrganizations.value = Array.isArray(data) ? data.map(normalizeAvailableOrganization) : []
    persistOfflineOrganizationContext()
  }

  async function fetchCurrentContext(): Promise<void> {
    const requestGeneration = generation
    const data = await organizationApi.getCurrentContext()
    assertCurrent(requestGeneration)
    activeContext.value = data ? normalizeContext(data) : null
    persistOfflineOrganizationContext()
  }

  async function switchOrganization(organizationId: number): Promise<OrganizationContext> {
    const id = Number(organizationId)
    if (!Number.isInteger(id) || id <= 0) throw new Error('Organisasi tidak valid.')
    if (!availableOrganizations.value.some((item) => item.organization_id === id)) {
      throw new Error('Organisasi tidak tersedia pada akun Anda.')
    }
    if (switching.value) throw new Error('Pergantian organisasi sedang diproses.')

    const requestGeneration = generation
    switching.value = true
    errorMessage.value = null

    try {
      const data = await organizationApi.switchOrganization(id)
      assertCurrent(requestGeneration)

      if (!data?.organization || !data?.membership) {
        throw new Error('Response konteks organisasi tidak valid.')
      }

      activeContext.value = normalizeContext(data)
      persistOfflineOrganizationContext()
      return activeContext.value
    } catch (error) {
      if (requestGeneration === generation) errorMessage.value = getErrorMessage(error)
      throw error
    } finally {
      if (requestGeneration === generation) switching.value = false
    }
  }

  async function clearContext(): Promise<void> {
    const requestGeneration = generation
    await organizationApi.clearContext()
    assertCurrent(requestGeneration)
    activeContext.value = null
    try { localStorage.removeItem(OFFLINE_ORGANIZATION_CACHE_KEY) } catch { /* ignore unavailable storage */ }
  }

  async function initialize(force = false): Promise<void> {
    if (initialized.value && !force) return
    if (typeof navigator !== 'undefined' && !navigator.onLine && restoreOfflineOrganizationContext()) return
    if (initializePromise) return initializePromise

    const requestGeneration = generation
    loading.value = true
    errorMessage.value = null

    initializePromise = (async () => {
      try {
        await fetchAvailableOrganizations()
        assertCurrent(requestGeneration)
        await fetchCurrentContext()
        assertCurrent(requestGeneration)

        if (!activeContext.value) {
          const organizations = availableOrganizations.value
          const defaults = organizations.filter((item) => item.is_default)
          let selectedId: number | null = null

          if (organizations.length === 1) selectedId = organizations[0].organization_id
          else if (defaults.length === 1) selectedId = defaults[0].organization_id

          if (selectedId !== null) {
            await switchOrganization(selectedId)
            assertCurrent(requestGeneration)
          }
        }

        initialized.value = true
      } catch (error) {
        if (requestGeneration === generation && isNetworkFailure(error) && restoreOfflineOrganizationContext()) return
        if (requestGeneration === generation) {
          errorMessage.value = getErrorMessage(error)
          initialized.value = false
        }
        throw error
      } finally {
        if (requestGeneration === generation) {
          loading.value = false
          initializePromise = null
        }
      }
    })()

    return initializePromise
  }

  function getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message
    return 'Terjadi kesalahan saat memproses organisasi.'
  }

  function reset(): void {
    // Respons request dari sesi lama tidak boleh mengisi state sesi baru.
    generation += 1
    availableOrganizations.value = []
    activeContext.value = null
    loading.value = false
    switching.value = false
    initialized.value = false
    errorMessage.value = null
    initializePromise = null
  }

  return {
    availableOrganizations,
    activeContext,
    loading,
    switching,
    initialized,
    errorMessage,
    activeOrganization,
    activeUnit,
    activeMembership,
    membershipRole,
    hasContext,
    hasOrganizations,
    needsOrganizationSelection,
    isOrganizationMember,
    fetchAvailableOrganizations,
    fetchCurrentContext,
    switchOrganization,
    clearContext,
    initialize,
    reset,
  }
})
