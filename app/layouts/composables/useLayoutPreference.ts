import { computed, ref } from 'vue'
import { safeStorage } from '@/core/storage'
import { useSettingsStore } from '@/shared/stores/settings.store'

export const APP_LAYOUTS = ['vertical', 'horizontal', 'compact', 'hybrid', 'full-width'] as const
export type AppLayout = (typeof APP_LAYOUTS)[number]

function normalizeLayout(value: unknown): AppLayout {
  return APP_LAYOUTS.includes(value as AppLayout) ? (value as AppLayout) : 'vertical'
}

const override = ref<AppLayout | null>(normalizeOverride(safeStorage.get('acn.appLayout')))

function normalizeOverride(value: unknown): AppLayout | null {
  return value == null || value === '' ? null : normalizeLayout(value)
}

export function useLayoutPreference() {
  const settings = useSettingsStore()
  const layout = computed<AppLayout>(() => override.value ?? normalizeLayout(settings.layout))

  function setLayout(value: AppLayout): void {
    override.value = normalizeLayout(value)
    safeStorage.set('acn.appLayout', override.value)
  }

  function resetLayout(): void {
    override.value = null
    safeStorage.remove('acn.appLayout')
  }

  return { layout, setLayout, resetLayout, layouts: APP_LAYOUTS }
}
