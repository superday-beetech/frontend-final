import type { Router } from 'vue-router'

import { useAuthStore } from '@/modules/auth'
import { useNavigationStore } from '@/modules/navigation'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { useSettingsStore } from '@/shared/stores/settings.store'

import { useToast } from '@/shared/composables/useToast'
import { env } from '@/core/config/env'

import { registerDynamicRoutes, resetDynamicRoutes } from './dynamic-routes'

// Dipakai untuk mendeteksi pergantian tenant saat navigasi berikutnya.
let lastOrganizationContextKey: string | null = null

/**
 * Sinkronkan penanda guard setelah konteks organisasi diganti secara eksplisit.
 * Mencegah guard menganggap navigasi baru berasal dari tenant sebelumnya.
 */
export function syncOrganizationContextKey(organizationId: number | null, unitId: number | null): void {
  lastOrganizationContextKey =
    organizationId === null ? null : `${organizationId}:${unitId ?? 'none'}`
}

export function installRouterGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const auth = useAuthStore()
    const navigation = useNavigationStore()

    if (to.meta.guestOnly && !auth.isAuthenticated) return true

    if (!auth.isSessionChecked) {
      try {
        await auth.restoreSession()
      } catch {
        useToast().error('Gagal memuat sesi', 'Periksa koneksi server dan coba kembali.')
        return false
      }
    }

    if (!auth.isAuthenticated) {
      resetDynamicRoutes(router)
      navigation.clear()
      useSettingsStore().reset()
      lastOrganizationContextKey = null

      if (to.meta.guestOnly) return true

      return {
        name: 'Login',
        query: to.fullPath === '/' ? undefined : { redirect: to.fullPath },
      }
    }

    if (to.meta.guestOnly) return { name: 'Dashboard' }

    // A cached session is a read-only bootstrap for the POS route only.
    // All writes still require the server session and are held in the IndexedDB outbox.
    if (auth.isOfflineSession && to.name !== 'SalesPos') {
      return { name: 'SalesPos' }
    }

    const organization = useOrganizationStore()
    const isOrganizationSelection = to.name === 'OrganizationSelection'

    try {
      if (!organization.initialized) {
        await organization.initialize()
      }
    } catch (error) {
      console.error('[Organization Context] Initialization failed:', error)

      if (auth.isOfflineSession) {
        auth.clearSession()
        return { name: 'Login', query: { redirect: to.fullPath } }
      }

      // 401 dari endpoint organisasi sudah ditangani HTTP interceptor.
      // Tidak perlu mengirim request logout kedua.
      if (!auth.isAuthenticated) {
        resetDynamicRoutes(router)
        navigation.clear()
        useSettingsStore().reset()
        lastOrganizationContextKey = null
        return { name: 'Login', query: { redirect: to.fullPath } }
      }

      if (!isOrganizationSelection) return { name: 'OrganizationSelection' }
      return true
    }

    if (
      auth.isOfflineSession
      && Number(organization.activeContext?.membership?.user_id) !== Number(auth.user?.id)
    ) {
      auth.clearSession()
      return { name: 'Login', query: { redirect: to.fullPath } }
    }

    // Session dapat habis ketika initialize() masih menunggu respons API.
    if (!auth.isAuthenticated) {
      resetDynamicRoutes(router)
      navigation.clear()
      useSettingsStore().reset()
      lastOrganizationContextKey = null
      return { name: 'Login', query: { redirect: to.fullPath } }
    }

    if (!organization.hasContext) {
      // Jangan biarkan menu/settings organisasi sebelumnya bertahan di halaman pemilihan.
      navigation.clear()
      resetDynamicRoutes(router)
      useSettingsStore().reset()
      lastOrganizationContextKey = null
      if (!isOrganizationSelection) return { name: 'OrganizationSelection' }
      return true
    }

    const currentOrganizationId = organization.activeOrganization?.id ?? null
    const currentUnitId = organization.activeUnit?.id ?? null
    const currentOrganizationContextKey =
      currentOrganizationId === null ? null : `${currentOrganizationId}:${currentUnitId ?? 'none'}`

    if (
      lastOrganizationContextKey !== null &&
      currentOrganizationContextKey !== lastOrganizationContextKey
    ) {
      // Navigasi dan pengaturan dapat memiliki scope organisasi maupun unit.
      navigation.clear()
      resetDynamicRoutes(router)
      useSettingsStore().reset()
    }
    lastOrganizationContextKey = currentOrganizationContextKey

    if (!navigation.isLoaded) {
      if (auth.isOfflineSession && to.name === 'SalesPos') {
        navigation.setOfflineMode()
      } else try {
        await navigation.fetchNavigation()
      } catch {
        if (!auth.isAuthenticated) {
          resetDynamicRoutes(router)
          navigation.clear()
          useSettingsStore().reset()
          lastOrganizationContextKey = null
          return { name: 'Login', query: { redirect: to.fullPath } }
        }

        useToast().error('Gagal memuat navigasi', 'Periksa endpoint navigasi dan koneksi server.')
        return false
      }
    }

    // Jangan register route dari respons navigation milik sesi yang sudah berakhir.
    if (!auth.isAuthenticated) {
      resetDynamicRoutes(router)
      navigation.clear()
      useSettingsStore().reset()
      lastOrganizationContextKey = null
      return { name: 'Login', query: { redirect: to.fullPath } }
    }

    // Request lama bisa dibatalkan oleh pergantian organisasi ketika masih berjalan.
    // Coba lagi di guard yang sama; fetchNavigation akan menunggu request baru bila sudah berjalan.
    if (!navigation.isLoaded) {
      try {
        await navigation.fetchNavigation()
      } catch {
        if (!auth.isAuthenticated) {
          resetDynamicRoutes(router)
          navigation.clear()
          useSettingsStore().reset()
          lastOrganizationContextKey = null
          return { name: 'Login', query: { redirect: to.fullPath } }
        }

        useToast().error('Gagal memuat navigasi', 'Periksa endpoint navigasi dan koneksi server.')
        return false
      }
    }

    if (!navigation.isLoaded) {
      useToast().warning('Konteks organisasi berubah', 'Silakan ulangi navigasi.')
      return false
    }

    if (!navigation.isRoutesLoaded) {
      registerDynamicRoutes(router, navigation.sidebar)
      navigation.setRoutesLoaded(true)
      return to.fullPath
    }

    const required = to.meta.permissions
    if (required?.length && !auth.hasPermission(required)) {
      useToast().warning('Akses ditolak', 'Anda tidak memiliki izin untuk membuka halaman tersebut.')
      return { name: 'Dashboard' }
    }

    const settings = useSettingsStore()
    if (!settings.initialized) {
      try {
        await settings.initialize()
      } catch (error) {
        console.error('[App Settings] Initialization failed:', error)
      }
    }

    if (!auth.isAuthenticated) {
      resetDynamicRoutes(router)
      navigation.clear()
      useSettingsStore().reset()
      lastOrganizationContextKey = null
      return { name: 'Login', query: { redirect: to.fullPath } }
    }

    return true
  })

  window.addEventListener('online', () => {
    const auth = useAuthStore()
    if (!auth.isOfflineSession) return

    void auth.restoreSession().then(() => {
      if (!auth.isAuthenticated) {
        void router.replace({ name: 'Login' })
        return
      }
      if (auth.isOfflineSession) return
      useOrganizationStore().reset()
      useNavigationStore().clear()
      useSettingsStore().reset()
      void router.replace(router.currentRoute.value.fullPath)
    }).catch(() => undefined)
  })

  router.afterEach((to) => {
    document.title = to.meta.title ? `${to.meta.title} · ${env.appName}` : env.appName
  })
}
