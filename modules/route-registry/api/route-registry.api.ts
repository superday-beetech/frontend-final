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

function normalizeItem(item: RouteRegistryItem): RouteRegistryItem {
  const raw = item.registry
  if (!raw) return item
  return {
    ...item,
    registry: {
      ...raw,
      id: Number(raw.id),
      is_discovered: Number(raw.is_discovered),
      is_routable: Number(raw.is_routable),
      is_allowed: Number(raw.is_allowed),
      permissions: Array.isArray(raw.permissions) ? raw.permissions.map(String) : [],
      verbs: Array.isArray(raw.verbs) ? raw.verbs.map(String) : [],
    },
  }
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
    const result = await request<{ items: RouteRegistryItem[]; pagination: RouteRegistryPagination }>(
      'get',
      'registered',
      undefined,
      { page, perPage, search: search || undefined },
    )
    return { ...result, items: (result.items ?? []).map(normalizeItem) }
  },

  async scan() {
    const result = await request<{ total: number; items: RouteRegistryItem[] }>('get', 'scan')
    return { ...result, items: (result.items ?? []).map(normalizeItem) }
  },

  async apply(action: 'insert' | 'update' | 'delete', selected: string[]) {
    return request<Record<string, unknown>>('post', 'apply', { action, selected })
  },

  async updateStatus(id: number, field: 'routable' | 'allowed', value: boolean) {
    return request<Record<string, unknown>>('patch', 'update-status', { id, field, value })
  },

  async getVerbs(id: number) {
    return request<{ id: number; endpoint: string; verbs: string[] }>('get', `getVerbs/${id}`)
  },

  async savePermissions(routeId: number, permissions: string[]) {
    return request<Record<string, unknown>>('post', 'apply', {
      action: 'permissions',
      selected: [{ route_id: routeId, permissions }],
    })
  },

  async saveVerbs(endpoint: string, verbs: string[]) {
    return request<Record<string, unknown>>('post', 'save-verbs', { endpoint, verbs })
  },
}
