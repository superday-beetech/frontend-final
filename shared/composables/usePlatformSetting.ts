import { computed, type ComputedRef } from 'vue'
import { useSettingsStore } from '@/shared/stores/settings.store'

export interface UsePlatformSettingResult<T> {
  value: ComputedRef<T>
  loading: ComputedRef<boolean>
  initialized: ComputedRef<boolean>
  refresh: () => Promise<void>
}

/**
 * Akses pengaturan platform/global dari tabel `settings`.
 * Key wajib memakai format: "NamaClass.namaProperty".
 */
export function usePlatformSetting<T = unknown>(
  key: string,
  fallback: T,
): UsePlatformSettingResult<T> {
  const store = useSettingsStore()

  // Pinia menjaga state tetap reaktif dan initialize() mencegah request berulang.
  void store.initialize().catch(() => undefined)

  return {
    value: computed(() => store.get<T>(key, fallback)),
    loading: computed(() => store.loading),
    initialized: computed(() => store.initialized),
    refresh: () => store.initialize(true),
  }
}

/*
 * CARA PAKAI — GLOBAL / TABEL settings
 *
 * <script setup lang="ts">
 * import { usePlatformSetting } from '@/shared/composables/usePlatformSetting'
 *
 * const { value: siteDescription, loading, refresh } =
 *   usePlatformSetting<string>('Adm.siteDescription', '')
 *
 * // Pakai di template: {{ siteDescription }}
 * // Muat ulang jika diperlukan: await refresh()
 * // Contoh key lain: 'Theme.layout', 'Theme.color'.
 * </script>
 *
 * Data dibaca dari GET /backend/setting-api dan disimpan pada Pinia
 * store "app-settings". Jangan gunakan composable ini untuk tbl_settings.
 */
