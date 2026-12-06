import { computed } from 'vue'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'

export function useOrganizationContext() {
  const store = useOrganizationStore()

  const organizationId = computed(() => Number(store.activeOrganization?.id ?? 0))
  const unitId = computed(() => Number(store.activeUnit?.id ?? 0))
  const organizationName = computed(() => store.activeOrganization?.name ?? 'Organisasi aktif')
  const unitName = computed(() => store.activeUnit?.name ?? 'Tidak ada unit dipilih')
  const ready = computed(() => organizationId.value > 0)

  async function ensureInitialized(): Promise<void> {
    if (!store.initialized) await store.initialize()
  }

  return { organizationId, unitId, organizationName, unitName, ready, ensureInitialized }
}
