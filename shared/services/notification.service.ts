import { http } from '@/core/api/client'

export interface AppNotification {
  id: number
  category: string
  severity: 'info' | 'success' | 'warning' | 'critical'
  title: string
  message: string
  source_module: string
  action_url: string | null
  entity_type: string | null
  entity_id: number | null
  metadata: Record<string, unknown> | null
  read_at: string | null
  is_read: boolean
  created_at: string
}

export interface NotificationInbox {
  items: AppNotification[]
  pagination: {
    page: number
    per_page: number
    total: number
    total_pages: number
  }
}

interface ApiResponse<T> {
  data?: T | null
  message?: string
}

function requireData<T>(value: T | null | undefined, message: string): T {
  if (value == null) throw new Error(message)
  return value
}

export const notificationService = {
  async getInbox(params: { page?: number; per_page?: number; unread_only?: boolean } = {}): Promise<NotificationInbox> {
    const response = await http.get<ApiResponse<NotificationInbox>>('/core/notifications', { params })
    return requireData(response.data.data, 'Daftar notifikasi tidak tersedia.')
  },

  async getUnreadCount(): Promise<number> {
    const response = await http.get<ApiResponse<{ count: number }>>('/core/notifications/unread-count')
    return requireData(response.data.data, 'Jumlah notifikasi tidak tersedia.').count
  },

  async markRead(id: number): Promise<void> {
    await http.patch<ApiResponse<{ updated: boolean }>>(`/core/notifications/${id}/read`)
  },

  async markAllRead(): Promise<void> {
    await http.post<ApiResponse<{ updated: number }>>('/core/notifications/read-all')
  },
}
