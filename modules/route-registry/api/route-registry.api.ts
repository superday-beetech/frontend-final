import { http } from '@/core/api/client'

export interface RouteRegistryRecord {
  id: number
  module: string
  controller: string
  method: string
  endpoint: string
  url_route: string | null
  namespace: string | null
  is_discovered: number
  is_routable: number
  is_allowed: number
  scan_status: string
  last_scanned_at: string | null
  permissions: string[]
  verbs: string[]
}

export interface RouteRegistryItem {
  module: string
  controller: string
  method: string
  endpoint: string
  state: 'new' | 'registered' | string
  registry: RouteRegistryRecord | null
  url_route?: string | null
  namespace?: string | null
  permission?: string | null
  has_interface?: boolean
}

export interface RouteRegistryPagination {
  page: number
  perPage: number
  total: number
  totalPages: number
  hasPrev: boolean
  hasNext: boolean
}

interface ApiEnvelope<T> {
  status: string | boolean
  error?: boolean
  message?: string
  data: T
}

async function request<T>(method: 'get' | 'post' | 'patch', path: string, body?: unknown, params?: Record<string, unknown>): Promise<T> {
  const response = await http.request<ApiEnvelope<T>>({
    method,
    url: `/route-registry/${path}`,
    data: body,
    params,
  })
  const payload = response.data
  if (payload.error === true || payload.status === 'error' || payload.status === false) {
    throw new Error(payload.message || 'Permintaan Route Registry gagal.')
  }
  return payload.data
}

export const routeRegistryApi = {
  async registered(page = 1, perPage = 25, search = '') {
    return request<{ items: RouteRegistryItem[]; pagination: RouteRegistryPagination }>(
      'get',
      'registered',
      undefined,
      { page, perPage, search: search || undefined },
    )
  },

  async scan() {
    return request<{ total: number; items: RouteRegistryItem[] }>('get', 'scan')
  },

  async apply(action: 'insert' | 'update' | 'delete', selected: string[]) {
    return request<Record<string, unknown>>('post', 'apply', { action, selected })
  },

  async updateStatus(id: number, field: 'routable' | 'allowed', value: boolean) {
    return request<Record<string, unknown>>('patch', 'update-status', { id, field, value })
  },

  async updateIdentity(payload: { id: number; module: string; controller: string; method: string }) {
    // Endpoint ini memiliki envelope kompatibilitas tersendiri (status boolean).
    const { data } = await http.post<ApiEnvelope<Record<string, unknown>>>(
      '/route-registry/update-endpoint-identity',
      payload,
    )
    if (data.error === true || data.status === false || data.status === 'error') {
      throw new Error(data.message || 'Identitas endpoint gagal diperbarui.')
    }
    return data.data
  },

  async saveVerbs(endpoint: string, verbs: string[]) {
    return request<Record<string, unknown>>('post', 'save-verbs', { endpoint, verbs })
  },
}
