import { computed, ref } from 'vue'
import { organizationSettingsApi } from '../api/organization-settings.api'
import type { OrganizationSetting } from '../types/organization-settings.types'
import { getErrorMessage } from '../utils/setting-error'

export function useSettingsData() {
  const settings = ref<OrganizationSetting[]>([])
  const loading = ref(false)
  const errorMessage = ref('')

  const typeOptions = computed(() => {
    const types = settings.value.map((i) => i.type?.trim() || 'general')
    return [...new Set(types)].sort((a, b) => a.localeCompare(b))
  })

  const settingCountByType = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {}
    for (const i of settings.value) {
      const t = i.type?.trim() || 'general'
      counts[t] = (counts[t] ?? 0) + 1
    }
    return counts
  })

  async function load(): Promise<void> {
    loading.value = true
    errorMessage.value = ''
    try {
      const result = await organizationSettingsApi.index()
      settings.value = Array.isArray(result.settings) ? result.settings : []
    } catch (e) {
      errorMessage.value = getErrorMessage(e)
    } finally {
      loading.value = false
    }
  }

  return { settings, loading, typeOptions, settingCountByType, load, errorMessage }
}
