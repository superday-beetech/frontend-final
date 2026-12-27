<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Bell, CheckCheck, AlertCircle, PackageCheck, Clock, X, AlertTriangle, LoaderCircle, ChevronDown } from '@lucide/vue'
import { useNotificationCenter } from '@/shared/composables/useNotificationCenter'
import type { AppNotification } from '@/shared/services/notification.service'
import { useToast } from '@/shared/composables/useToast'

const router = useRouter()
const toast = useToast()
const {
  items: notifications,
  unreadCount,
  loading,
  hasMore,
  refresh,
  refreshCount,
  loadMore,
  markRead,
  markAllRead,
} = useNotificationCenter()

const isOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})
const loadError = ref(false)

const unreadLabel = computed(() => (unreadCount.value > 99 ? '99+' : String(unreadCount.value)))

function relativeTime(value: string): string {
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return ''
  const seconds = Math.round((timestamp - Date.now()) / 1000)
  const formatter = new Intl.RelativeTimeFormat('id', { numeric: 'auto' })
  if (Math.abs(seconds) < 60) return formatter.format(seconds, 'second')
  if (Math.abs(seconds) < 3600) return formatter.format(Math.round(seconds / 60), 'minute')
  if (Math.abs(seconds) < 86400) return formatter.format(Math.round(seconds / 3600), 'hour')
  return formatter.format(Math.round(seconds / 86400), 'day')
}

function severityClass(severity: AppNotification['severity']): string {
  if (severity === 'critical' || severity === 'warning') return 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300'
  if (severity === 'success') return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'
  return 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300'
}

function handleClickOutside(event: MouseEvent) {
  const target = event.target as Node
  if (dropdownRef.value?.contains(target) || triggerRef.value?.contains(target) || panelRef.value?.contains(target)) return
  isOpen.value = false
}

async function loadNotifications() {
  loadError.value = false
  try {
    await refresh()
  } catch {
    loadError.value = true
  }
}

function updatePanelPosition() {
  if (window.innerWidth < 640) {
    panelStyle.value = {}
    return
  }
  const rect = triggerRef.value?.getBoundingClientRect()
  if (!rect) return
  const width = Math.min(384, window.innerWidth - 16)
  const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8)
  const top = Math.min(rect.bottom + 10, window.innerHeight - 240)
  panelStyle.value = { position: 'fixed', left: left + 'px', top: Math.max(8, top) + 'px', width: width + 'px', zIndex: '10060' }
}
function handleReposition() { if (isOpen.value) updatePanelPosition() }

async function toggleOpen() {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    await loadNotifications()
    await nextTick()
    updatePanelPosition()
  }
}

async function onMarkAllRead() {
  try {
    await markAllRead()
  } catch {
    toast.error('Gagal memperbarui notifikasi', 'Silakan coba kembali.')
  }
}

async function openNotification(item: AppNotification) {
  try {
    await markRead(item)
    isOpen.value = false
    const destination = item.action_url
    if (destination && destination.startsWith('/') && !destination.startsWith('//')) {
      await router.push(destination)
    }
  } catch {
    toast.error('Notifikasi gagal diperbarui', 'Silakan coba kembali.')
  }
}

async function onLoadMore() {
  try {
    await loadMore()
  } catch {
    toast.error('Gagal memuat notifikasi tambahan', 'Silakan coba kembali.')
  }
}

function onWindowFocus() {
  void refreshCount().catch(() => undefined)
}

onMounted(() => {
  document.addEventListener('pointerdown', handleClickOutside, true)
  window.addEventListener('resize', handleReposition)
  window.addEventListener('scroll', handleReposition, true)
  window.addEventListener('focus', onWindowFocus)
  void refreshCount().catch(() => undefined)
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', handleClickOutside, true)
  window.removeEventListener('resize', handleReposition)
  window.removeEventListener('scroll', handleReposition, true)
  window.removeEventListener('focus', onWindowFocus)
})
</script>

<template>
  <div ref="dropdownRef" class="relative">
    <button
      ref="triggerRef"
      type="button"
      @click="toggleOpen"
      aria-label="Notifikasi"
      title="Notifikasi"
      class="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
    >
      <Bell class="h-5 w-5" />
      <span
        v-if="unreadCount > 0"
        class="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white"
      >
        {{ unreadLabel }}
      </span>
    </button>

    <Teleport to="body">
    <section
      v-if="isOpen"
      ref="panelRef"
      :style="panelStyle"
      class="fixed left-3 right-3 top-16 z-[10060] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:left-auto sm:right-auto sm:top-auto sm:mt-0 sm:w-80 md:w-96"
      aria-label="Pusat notifikasi"
    >
      <header class="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div class="flex items-center gap-2">
          <h4 class="text-sm font-bold text-slate-800 dark:text-slate-100">Notifikasi</h4>
          <span
            v-if="unreadCount"
            class="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {{ unreadLabel }} belum dibaca
          </span>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="unreadCount > 0"
            type="button"
            @click="onMarkAllRead"
            class="inline-flex items-center gap-1 text-[11px] font-medium text-primary-600 hover:underline"
          >
            <CheckCheck class="h-3.5 w-3.5" />
            Tandai dibaca
          </button>
          <button
            type="button"
            @click="isOpen = false"
            class="flex size-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100 sm:hidden"
            aria-label="Tutup notifikasi"
          >
            <X class="size-4" />
          </button>
        </div>
      </header>

      <div class="smooth-scroll max-h-[min(70vh,28rem)] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        <div v-if="loading && notifications.length === 0" class="flex items-center justify-center gap-2 px-4 py-8 text-xs text-slate-500">
          <LoaderCircle class="h-4 w-4 animate-spin" />
          Memuat notifikasi...
        </div>

        <div v-else-if="loadError" class="px-4 py-8 text-center text-xs text-rose-600 dark:text-rose-300">
          Notifikasi gagal dimuat.
          <button type="button" class="ml-1 font-semibold underline" @click="loadNotifications">Coba lagi</button>
        </div>

        <div v-else-if="notifications.length === 0" class="px-4 py-9 text-center">
          <Bell class="mx-auto mb-2 h-6 w-6 text-slate-300 dark:text-slate-600" />
          <p class="text-xs font-medium text-slate-600 dark:text-slate-300">Belum ada notifikasi</p>
          <p class="mt-1 text-[11px] text-slate-400">Aktivitas penting akan muncul di sini.</p>
        </div>

        <button
          v-for="item in notifications"
          :key="item.id"
          type="button"
          @click="openNotification(item)"
          class="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
          :class="{ 'bg-blue-50/30 dark:bg-blue-950/10': !item.is_read }"
        >
          <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full" :class="severityClass(item.severity)">
            <AlertTriangle v-if="item.severity === 'critical' || item.severity === 'warning'" class="h-4 w-4" />
            <PackageCheck v-else-if="item.severity === 'success'" class="h-4 w-4" />
            <AlertCircle v-else-if="item.category === 'system'" class="h-4 w-4" />
            <Clock v-else class="h-4 w-4" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-start justify-between gap-2">
              <span class="text-xs font-semibold text-slate-800 dark:text-slate-100">{{ item.title }}</span>
              <span class="shrink-0 text-[10px] text-slate-400">{{ relativeTime(item.created_at) }}</span>
            </span>
            <span class="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">{{ item.message }}</span>
            <span class="mt-1 block text-[10px] uppercase tracking-wide text-slate-400">{{ item.source_module }}</span>
          </span>
          <span v-if="!item.is_read" class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
        </button>
      </div>

      <footer
        v-if="hasMore"
        class="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-center dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          :disabled="loading"
          @click="onLoadMore"
          class="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline disabled:opacity-50"
        >
          <LoaderCircle v-if="loading" class="h-3.5 w-3.5 animate-spin" />
          <ChevronDown v-else class="h-3.5 w-3.5" />
          Muat notifikasi lainnya
        </button>
      </footer>
    </section>
    </Teleport>
  </div>
</template>
