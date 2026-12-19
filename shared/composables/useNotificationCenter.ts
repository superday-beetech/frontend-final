import { computed, ref } from 'vue'
import { notificationService, type AppNotification } from '@/shared/services/notification.service'

const items = ref<AppNotification[]>([])
const unreadCount = ref(0)
const loading = ref(false)
const page = ref(1)
const totalPages = ref(1)
let inboxRequest: Promise<void> | null = null
let countRequest: Promise<void> | null = null

export function useNotificationCenter() {
  const hasMore = computed(() => page.value < totalPages.value)

  async function refreshCount(): Promise<void> {
    if (countRequest) return countRequest
    countRequest = notificationService.getUnreadCount()
      .then((count) => { unreadCount.value = count })
      .finally(() => { countRequest = null })
    return countRequest
  }

  async function loadInbox(reset = true): Promise<void> {
    if (inboxRequest) return inboxRequest
    if (reset) {
      page.value = 1
      items.value = []
    }
    loading.value = true
    inboxRequest = notificationService.getInbox({ page: page.value, per_page: 10 })
      .then((result) => {
        items.value = reset ? result.items : [...items.value, ...result.items]
        page.value = result.pagination.page
        totalPages.value = result.pagination.total_pages
        unreadCount.value = Math.max(0, unreadCount.value)
      })
      .finally(() => {
        loading.value = false
        inboxRequest = null
      })
    return inboxRequest
  }

  async function loadMore(): Promise<void> {
    if (!hasMore.value || loading.value) return
    const previousPage = page.value
    page.value = previousPage + 1
    try {
      await loadInbox(false)
    } catch (error) {
      // Keep pagination aligned with the last successfully loaded page.
      page.value = previousPage
      throw error
    }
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
