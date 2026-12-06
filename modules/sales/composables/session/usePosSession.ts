import { computed } from 'vue'

import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'

interface UsePosSessionOptions {
  notifyWarning: (message: string) => void
}

export interface SignOutResult {
  success: boolean
  error: string | null
}

// Urutan prioritas nama kasir. Hanya username/email yang dijamin ada di AuthUser.
const CASHIER_NAME_FIELDS = ['full_name', 'name', 'display_name', 'username', 'email'] as const

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Identitas kasir, konteks organisasi aktif, dan sign-out. */
export function usePosSession(options: UsePosSessionOptions) {
  const auth = useAuthStore()
  const orgContext = useOrganizationStore()

  const cashierName = computed(() => {
    const user = auth.user as Record<string, unknown> | null

    if (!user) return ''

    for (const field of CASHIER_NAME_FIELDS) {
      const value = textOf(user[field])

      if (value) return value
    }

    return ''
  })

  const cashierTitle = computed(() => (orgContext.membershipRole ? `Peran: ${orgContext.membershipRole}` : 'Kasir yang sedang aktif'))

  const workspaceLabel = computed(() => [orgContext.activeOrganization?.name, orgContext.activeUnit?.name].filter(Boolean).join(' · '))

  // Identitas konteks terakhir yang digunakan POS.
  let lastOrganizationContext: string | null = null

  function currentOrganizationContext(): string | null {
    const organizationId = orgContext.activeOrganization?.id
    const unitId = orgContext.activeUnit?.id ?? null

    if (organizationId == null) return null

    return `${organizationId}:${unitId ?? 'default'}`
  }

  function rememberOrganization(): void {
    lastOrganizationContext = currentOrganizationContext()
  }

  async function syncOrganization(): Promise<void> {
    if (!orgContext.initialized) {
      // Inisialisasi pertama: organisasi, konteks aktif,
      // dan pemilihan organisasi default.
      await orgContext.initialize()
    } else {
      // Sinkronisasi berikutnya: perbarui konteks dari server.
      await orgContext.fetchCurrentContext()
    }

    const currentContext = currentOrganizationContext()

    if (lastOrganizationContext !== null && currentContext !== lastOrganizationContext) {
      options.notifyWarning('Organisasi atau unit aktif berubah di tab lain. Muat ulang halaman kasir sebelum melanjutkan transaksi.')

      throw new Error('Konteks organisasi berubah. Muat ulang halaman kasir sebelum melanjutkan transaksi.')
    }

    lastOrganizationContext = currentContext
  }

  /* async function syncOrganization(): Promise<void> {
    try {
      await orgContext.fetchCurrentContext();

      const id = currentOrganizationId();

      if (lastOrganizationId !== null && id !== lastOrganizationId) {
        options.notifyWarning("Organisasi aktif berubah di tab lain. Muat ulang halaman kasir sebelum melanjutkan transaksi.");
      }

      lastOrganizationId = id;
    } catch {
      // Abaikan; jaringan bisa sedang putus.
    }
  } */

  async function signOut(): Promise<SignOutResult> {
    await auth.logout()
    return { success: true, error: null }
  }

  return {
    cashierName,
    cashierTitle,
    workspaceLabel,
    rememberOrganization,
    syncOrganization,
    signOut,
  }
}
