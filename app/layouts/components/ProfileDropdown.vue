<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { User, KeyRound, Settings, LogOut, ChevronDown } from '@lucide/vue'
import { useAuthStore } from '@/modules/auth'
import { useNavigationStore } from '@/app/navigation'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { resetDynamicRoutes } from '@/app/router/dynamic-routes'
import { useConfirm } from '@/shared/composables/useConfirm'

const auth = useAuthStore()
const navigation = useNavigationStore()
const settings = useSettingsStore()
const router = useRouter()
const { confirm } = useConfirm()

const isOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)
const toggleRef = ref<HTMLButtonElement | null>(null)
const panelStyle = ref<Record<string, string>>({})

// ── Derived ──
const displayName = () => auth.user?.username?.trim() || 'Administrator'
const initial = () => displayName().charAt(0).toUpperCase() || 'A'
const roleLabel = () => (auth.isSuperadmin ? 'Super Admin' : 'Pengguna')

// ── Close helpers ──
function close() {
  isOpen.value = false
}

function updatePanelPosition() {
  const rect = toggleRef.value?.getBoundingClientRect()
  if (!rect) return
  const width = Math.min(240, window.innerWidth - 16)
  const estimatedHeight = Math.min(280, window.innerHeight - 16)
  const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8)
  const top = Math.min(rect.bottom + 8, window.innerHeight - estimatedHeight - 8)
  panelStyle.value = { position: 'fixed', left: left + 'px', top: top + 'px', width: width + 'px', maxHeight: 'min(70vh, 280px)', zIndex: '10060' }
}

async function toggle() {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    await nextTick()
    updatePanelPosition()
  }
}

function handleReposition() { if (isOpen.value) updatePanelPosition() }

// ── Logout ──
async function handleLogout() {
  close()

  const ok = await confirm({
    title: 'Keluar dari Aplikasi?',
    message: 'Sesi Anda saat ini akan diakhiri.',
    confirmText: 'Ya, Keluar',
    variant: 'danger',
  })

  if (!ok) return

  try {
    await auth.logout()
    navigation.clear()
    settings.reset()
    resetDynamicRoutes(router)
    await router.replace({ name: 'Login' })
    // await router.push({ name: 'Login' })
  } catch (error) {
    // Gagal logout: beri feedback, jangan redirect
    console.error('Logout failed:', error)
    // Jika kamu punya toast: toast.error('Gagal keluar. Coba lagi.')
  }
}

// ── Navigasi menu ──
function goTo(routeName: string) {
  close()
  router.push({ name: routeName })
}

// ── Click outside ──
function handleClickOutside(e: MouseEvent) {
  const target = e.target as Node
  if (dropdownRef.value?.contains(target)) return
  if (toggleRef.value?.contains(target)) return
  close()
}

// ── Escape ──
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isOpen.value) {
    close()
    toggleRef.value?.focus()
  }
}

// ── Pasang listener hanya saat terbuka ──
function attachListeners() {
  document.addEventListener('mousedown', handleClickOutside, true)
  document.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleReposition)
  window.addEventListener('scroll', handleReposition, true)
}

function detachListeners() {
  document.removeEventListener('mousedown', handleClickOutside, true)
  document.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleReposition)
  window.removeEventListener('scroll', handleReposition, true)
}

watch(isOpen, async (open) => {
  if (open) {
    attachListeners()
    await nextTick()
    // Fokus ke item pertama untuk aksesibilitas keyboard
    dropdownRef.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  } else {
    detachListeners()
  }
})

onUnmounted(detachListeners)

// Fallback: jika komponen di-unmount saat terbuka, watch sudah menangani,
// tapi pastikan tidak ada listener tersisa.
onMounted(() => {
  if (isOpen.value) attachListeners()
})
</script>

<template>
  <div class="relative">
    <!-- Toggle -->
    <button
      ref="toggleRef"
      type="button"
      class="flex cursor-pointer items-center gap-2.5 rounded-xl border border-transparent px-2 py-1.5 transition-all hover:border-slate-200 hover:bg-slate-50"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      aria-controls="user-menu"
      @click="toggle"
    >
      <div class="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">
        {{ initial() }}
      </div>

      <div class="hidden text-left leading-tight md:block">
        <div class="text-xs font-semibold text-slate-800">{{ displayName() }}</div>
        <div class="text-[11px] text-slate-400">{{ roleLabel() }}</div>
      </div>

      <ChevronDown
        class="hidden h-3.5 w-3.5 text-slate-400 transition-transform md:block"
        :class="{ 'rotate-180': isOpen }"
        aria-hidden="true"
      />
    </button>

    <!-- Menu -->
    <Teleport to="body">
    <div
      v-if="isOpen"
      id="user-menu"
      ref="dropdownRef"
      :style="panelStyle"
      role="menu"
      aria-labelledby="user-menu-trigger"
      class="overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
    >
      <!-- Header -->
      <div class="border-b border-slate-100 bg-slate-50/60 px-4 py-3">
        <div class="text-xs font-bold text-slate-800">{{ displayName() }}</div>
        <div class="truncate text-[11px] text-slate-500">{{ auth.user?.email || '—' }}</div>
      </div>

      <!-- Items -->
      <div class="space-y-0.5 p-1.5 text-xs">
        <button
          type="button"
          role="menuitem"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
          @click="goTo('Profile')"
        >
          <User class="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>Profil Saya</span>
        </button>

        <button
          type="button"
          role="menuitem"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
          @click="goTo('ChangePassword')"
        >
          <KeyRound class="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>Ganti Password</span>
        </button>

        <button
          type="button"
          role="menuitem"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
          @click="goTo('Preferences')"
        >
          <Settings class="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>Preferensi Akun</span>
        </button>
      </div>

      <!-- Logout -->
      <div class="border-t border-slate-100 p-1.5">
        <button
          type="button"
          role="menuitem"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 focus:bg-rose-50 focus:outline-none"
          @click="handleLogout"
        >
          <LogOut class="h-4 w-4" aria-hidden="true" />
          <span>Keluar Aplikasi</span>
        </button>
      </div>
    </div>
    </Teleport>
  </div>
</template>
