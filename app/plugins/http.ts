import type { Router } from 'vue-router'
import { setUnauthorizedHandler } from '@/core/api/client'
import { useAuthStore } from '@/modules/auth'
import { useNavigationStore } from '@/modules/navigation'
import { useToast } from '@/shared/composables/useToast'
import { resetDynamicRoutes } from '../router/dynamic-routes'

/**
 * 401 dari endpoint terautentikasi menjadi satu pintu invalidasi session.
 * Auth probe dan logout ditangani oleh alur auth masing-masing.
 */
export function setupHttp(router: Router): void {
  setUnauthorizedHandler(() => {
    const auth = useAuthStore()

    // Beberapa request paralel bisa sama-sama menerima 401.
    // Hanya request pertama yang melakukan invalidasi dan redirect.
    if (!auth.isAuthenticated) return

    const current = router.currentRoute.value

    auth.clearSession()
    useNavigationStore().clear()
    resetDynamicRoutes(router)

    if (current.name !== 'Login') {
      useToast().warning('Sesi berakhir', 'Silakan masuk kembali.')
      void router.replace({ name: 'Login', query: { redirect: current.fullPath } })
    }
  })
}
