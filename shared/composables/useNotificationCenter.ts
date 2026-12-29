import { computed, ref } from 'vue'
import { notificationService, type AppNotification } from '@/shared/services/notification.service'

const items = ref<AppNotification[]>([])
const unreadCount = ref(0)
const loading = ref(false)
const page = ref(1)
const totalPages = ref(1)

let inboxRequest: Promise<void> | null = null
let inboxRequestMode: 'reset' | 'append' | null = null
let countRequest: Promise<void> | null = null

export function useNotificationCenter() {
  const hasMore = computed(() => page.value < totalPages.value)

  async function refreshCount(): Promise<void> {
    if (countRequest) return countRequest
    countRequest = notificationService.getUnreadCount()
      .then((count) => { unreadCount.value = Math.max(0, count) })
      .finally(() => { countRequest = null })
    return countRequest
  }

  async function loadInbox(reset = true): Promise<void> {
    if (inboxRequest) {
      const currentRequest = inboxRequest
      const currentMode = inboxRequestMode
      await currentRequest
      // A refresh requested during pagination must run after that page settles.
      if (reset && currentMode === 'append') return loadInbox(true)
      return
    }

    const targetPage = reset ? 1 : page.value + 1
    if (!reset && targetPage > totalPages.value) return

    loading.value = true
    inboxRequestMode = reset ? 'reset' : 'append'

    if (reset) {
      items.value = []
      page.value = 1
      totalPages.value = 1
    }

    const request = notificationService.getInbox({ page: targetPage, per_page: 10 })
      .then((result) => {
        const incoming = result.items
        items.value = reset ? incoming : [...items.value, ...incoming]
        page.value = result.pagination.page
        totalPages.value = Math.max(1, result.pagination.total_pages)
      })
      .finally(() => {
        loading.value = false
        inboxRequest = null
        inboxRequestMode = null
      })

    inboxRequest = request
    return request
  }

  async function loadMore(): Promise<void> {
    if (!hasMore.value || loading.value) return
    await loadInbox(false)
  }

  async function refresh(): Promise<void> {
    await Promise.all([loadInbox(true), refreshCount()])
  }

  async function markRead(notification: AppNotification): Promise<void> {
    if (notification.is_read) return
    await notificationService.markRead(notification.id)
    notification.is_read = true
    notification.read_at = new Date().toISOString()
    unreadCount.value = Math.max(0, unreadCount.value - 1)
  }

  async function markAllRead(): Promise<void> {
    if (unreadCount.value === 0) return
    await notificationService.markAllRead()
    const now = new Date().toISOString()
    items.value.forEach((item) => {
      item.is_read = true
      item.read_at = item.read_at ?? now
    })
    unreadCount.value = 0
  }

  return {
    items,
    unreadCount,
    loading,
    hasMore,
    refresh,
    refreshCount,
    loadInbox,
    loadMore,
    markRead,
    markAllRead,
  }
}
