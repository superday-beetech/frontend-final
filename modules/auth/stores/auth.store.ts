import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

import { getErrorStatus } from '@/core/api/errors'
import { authApi } from '../api/auth.api'
import { can } from '../utils/permissions'
import { useOrganizationStore } from './organization.store'

import type { AuthUser, LoginPayload } from '../types'

/**
 * Status login ditentukan oleh session server (cookie HttpOnly).
 * Kebenarannya diperiksa melalui GET /auth/me.
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const permissions = ref<string[]>([])
  const isSuperadmin = ref(false)
  const isSessionChecked = ref(false)
  const isOfflineSession = ref(false)
  const OFFLINE_AUTH_CACHE_KEY = 'acn:offline:auth-context'
  let sessionContextRequestId = 0

  const isAuthenticated = computed(() => user.value !== null)

  function hasPermission(permission: string | string[]): boolean {
    return can(permissions.value, permission)
  }

  async function fetchSessionContext(): Promise<void> {
    const requestId = ++sessionContextRequestId
    const context = await authApi.getSessionContext()
    if (requestId !== sessionContextRequestId) return

    user.value = {
      id: context.id,
      username: context.username,
      email: context.email,
      avatar: context.avatar,
      thumb: context.thumb,
      created_at: context.created_at,
      updated_at: context.updated_at,
    }

    permissions.value = Array.isArray(context.permissions) ? context.permissions : []

    isSuperadmin.value = context.is_superadmin
    isOfflineSession.value = false
    persistOfflineAuthContext()
  }

  function persistOfflineAuthContext(): void {
    if (!user.value) return
    try {
      localStorage.setItem(OFFLINE_AUTH_CACHE_KEY, JSON.stringify({
        user: user.value,
        permissions: permissions.value,
        isSuperadmin: isSuperadmin.value,
        savedAt: new Date().toISOString(),
      }))
    } catch {
      // Offline sign-in fallback is optional when browser storage is unavailable.
    }
  }

  function restoreOfflineAuthContext(): boolean {
    try {
      const raw = localStorage.getItem(OFFLINE_AUTH_CACHE_KEY)
      if (!raw) return false
      const cached = JSON.parse(raw) as {
        user?: AuthUser
        permissions?: string[]
        isSuperadmin?: boolean
      }
      if (!cached.user || !Number.isSafeInteger(Number(cached.user.id)) || Number(cached.user.id) < 1) {
        return false
      }
      user.value = cached.user
      permissions.value = Array.isArray(cached.permissions) ? cached.permissions : []
      isSuperadmin.value = cached.isSuperadmin === true
      isOfflineSession.value = true
      isSessionChecked.value = true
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

  /**
   * Memeriksa apakah session server masih aktif.
   * 401 berarti belum login.
   * Error jaringan/server lainnya diteruskan ke pemanggil.
   */
  async function restoreSession(): Promise<void> {
    try {
      await fetchSessionContext()
      isSessionChecked.value = true
    } catch (error) {
      if (getErrorStatus(error) === 401) {
        clearSession()
        isSessionChecked.value = true
        return
      }

      if (isNetworkFailure(error) && restoreOfflineAuthContext()) return

      throw error
    }
  }

  /**
   * Login menggunakan session server.
   * Konteks organisasi akan diinisialisasi oleh Router Guard
   * setelah autentikasi berhasil.
   */
  async function login(payload: LoginPayload): Promise<void> {
    // Hindari state organisasi lama terbawa ke sesi login baru.
    useOrganizationStore().reset()

    await authApi.login(payload)

    await fetchSessionContext()

    isSessionChecked.value = true
  }

  /**
   * Membersihkan state lokal autentikasi dan organisasi.
   */
  function clearSession(): void {
    sessionContextRequestId += 1
    user.value = null
    permissions.value = []
    isSuperadmin.value = false
    isOfflineSession.value = false
    try { localStorage.removeItem(OFFLINE_AUTH_CACHE_KEY) } catch { /* ignore unavailable storage */ }
    isSessionChecked.value = true

    useOrganizationStore().reset()
  }

  // Organization-scoped grants change when the active membership changes.
  // Refresh /auth/me so navigation and page-level permission checks use the
  // same effective permission set as backend authorization.
  watch(
    () => useOrganizationStore().activeContext?.membership.id ?? null,
    (membershipId, previousMembershipId) => {
      if (
        membershipId === null
        || membershipId === previousMembershipId
        || !user.value
        || isOfflineSession.value
      ) return

      void fetchSessionContext().catch((error) => {
        console.warn('[Auth] Failed to refresh organization permissions:', error)
      })
    },
  )

  /**
   * Logout dari server dan bersihkan state lokal.
   */
  async function logout(): Promise<void> {
    try {
      await authApi.logout()
    } catch (error) {
      console.error('[Auth] Logout request failed:', error)
    } finally {
      clearSession()
      isSessionChecked.value = true
    }
  }

  return {
    user,
    permissions,
    isSuperadmin,
    isSessionChecked,
    isOfflineSession,
    isAuthenticated,

    hasPermission,

    login,
    restoreSession,
    fetchSessionContext,
    clearSession,
    logout,
  }
})
