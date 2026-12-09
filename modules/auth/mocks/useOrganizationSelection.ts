import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

import { useOrganizationStore } from '../stores/organization.store'
import { useToast } from '@/shared/composables/useToast'
import { useNavigationStore } from '@/modules/navigation'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { registerDynamicRoutes, resetDynamicRoutes } from '@/app/router/dynamic-routes'
import { syncOrganizationContextKey } from '@/app/router/guards'

export function useOrganizationSelection(onSelected?: () => void) {
  const organizationStore = useOrganizationStore()
  const toast = useToast()
  const router = useRouter()
  const navigationStore = useNavigationStore()
  const settingsStore = useSettingsStore()

  const activeOrganizationId = computed(() => organizationStore.activeOrganization?.id ?? null)

  async function selectOrganization(organizationId: number): Promise<void> {
    if (organizationStore.switching) return

    try {
      await organizationStore.switchOrganization(organizationId)

      // Bersihkan data navigasi tenant sebelumnya, lalu sinkronkan penanda guard.
      navigationStore.clear()
      settingsStore.reset()
      resetDynamicRoutes(router)
      syncOrganizationContextKey(
        organizationStore.activeOrganization?.id ?? null,
        organizationStore.activeUnit?.id ?? null,
      )

      // Muat sidebar secara eksplisit; jangan menunggu navigasi route berikutnya.
      await navigationStore.fetchNavigation(true)
      registerDynamicRoutes(router, navigationStore.sidebar)
      navigationStore.setRoutesLoaded(true)
      await settingsStore.initialize()

      toast.success('Organisasi berhasil dipilih.')
      onSelected?.()
    } catch (error) {
      toast.error(
        'Organisasi dipilih, tetapi navigasi gagal dimuat.',
        error instanceof Error ? error.message : 'Periksa koneksi dan endpoint navigasi.',
      )
    }
  }

  async function initialize(force = false): Promise<void> {
    try {
      await organizationStore.initialize(force)
    } catch {
      // Pesan kesalahan dikelola oleh store.
    }
  }

  onMounted(() => {
    if (!organizationStore.initialized) void initialize()
  })

  return {
    organizationStore,
    activeOrganizationId,
    selectOrganization,
    initialize,
  }
}
