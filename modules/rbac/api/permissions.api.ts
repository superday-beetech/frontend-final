import { http } from '@/core/api/client'

export interface PermissionRecord {
  id: number
  name: string
  description: string | null
}

export interface PermissionPage {
  items: PermissionRecord[]
  total: number
  page: number
  per_page: number
  total_pages: number
}

interface ApiEnvelope<T> {
  status: string | boolean
  error?: boolean
  message?: string
  data: T
}

async function request<T>(method: 'get' | 'post' | 'put' | 'delete', path: string, body?: unknown, params?: Record<string, unknown>): Promise<T> {
  const response = await http.request<ApiEnvelope<T>>({
    method,
    url: `/rbac/permissions${path}`,
    data: body,
    params,
  })
  const payload = response.data
  if (payload.error === true || payload.status === 'error' || payload.status === false) {
    throw new Error(payload.message || 'Permintaan master permission gagal.')
  }
  return payload.data
}

export const permissionsApi = {
  list(page = 1, perPage = 20, search = '') {
    return request<PermissionPage>('get', '', undefined, {
      page,
      per_page: perPage,
      search: search.trim() || undefined,
    })
  },
  show(id: number) {
    return request<PermissionRecord>('get', `/${id}`)
  },
  create(data: { name: string; description: string | null }) {
    return request<{ id: number }>('post', '', data)
  },
  update(id: number, data: { description: string | null }) {
    return request<PermissionRecord>('put', `/${id}`, data)
  },
  delete(id: number) {
    return request<{ id: number }>('delete', `/${id}`)
  },
}
