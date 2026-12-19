import { computed, onMounted, type ComputedRef } from 'vue'
import { useSettingsData } from './useSettingsData'

export interface UseOrganizationSettingResult<T> {
  value: ComputedRef<T>
  loading: ComputedRef<boolean>
  errorMessage: ComputedRef<string>
  refresh: () => Promise<void>
}

/**
 * Akses pengaturan tenant dari tbl_settings berdasarkan nama setting.
 * Backend yang menentukan organisasi/unit aktif dan prioritas scope.
 */
export function useOrganizationSetting<T = string>(
  name: string,
  fallback: T,
): UseOrganizationSettingResult<T> {
  const data = useSettingsData()

  onMounted(() => {
    void data.load()
  })

  return {
    value: computed(() => {
      const setting = data.settings.value.find((item) => item.name === name)
      return setting?.value === undefined || setting.value === null
        ? fallback
        : (setting.value as T)
    }),
    loading: computed(() => data.loading.value),
    errorMessage: computed(() => data.errorMessage.value),
    refresh: data.load,
  }
}

/*
 * CARA PAKAI — ORGANISASI / UNIT / TABEL tbl_settings
 *
 * <script setup lang="ts">
 * import { useOrganizationSetting } from
 *   '@/modules/core/settings/composables/useOrganizationSetting'
 *
 * const { value: siteName, loading, errorMessage } =
 *   useOrganizationSetting<string>('site_name', 'ACN')
 *
 * // Pakai di template: {{ siteName }}
 * // Untuk memuat ulang setelah perubahan: await refresh()
 * </script>
 *
 * Data diambil dari GET /core/organization-settings.
 * Backend menentukan scope aktif dengan prioritas unit -> organisasi -> global.
 * Simpan perubahan melalui organizationSettingsApi.save({ name, value, scope }).
 * Jangan mengirim organization_id/unit_id untuk menentukan hak akses dari frontend.
 */
