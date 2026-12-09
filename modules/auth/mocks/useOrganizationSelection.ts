import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

import { useOrganizationStore } from '../stores/organization.store'
import { useNavigationStore } from '@/modules/navigation'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { resetDynamicRoutes } from '@/app/router/dynamic-routes'
import { useToast } from '@/shared/composables/useToast'

export function useOrganizationSelection(onSelected?: () => void) {
  const router = useRouter()
  const organizationStore = useOrganizationStore()
  const navigationStore = useNavigationStore()
  const settingsStore = useSettingsStore()
  const toast = useToast()

  const activeOrganizationId = computed(() => organizationStore.activeOrganization?.id ?? null)

  async function selectOrganization(organizationId: number): Promise<void> {
    if (organizationStore.switching) return

    try {
      await organizationStore.switchOrganization(organizationId)

      // Konteks organisasi berubah: cache menu, route, dan setting organisasi harus dimuat ulang.
      navigationStore.clear()
      resetDynamicRoutes(router)
      settingsStore.reset()

      toast.success('Organisasi berhasil dipilih.')
      onSelected?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal memilih organisasi.')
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
