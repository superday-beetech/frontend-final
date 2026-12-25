import { http } from '@/core/api/client'
import { apiGet, apiPost } from '@/core/api/request'

import type {
  NavigationGroups,
  NavigationMenu,
  MenuFormPayload,
  MenuHierarchy,
  MenuPosition,
  MenuSection,
  RouteRegistryPreview,
  RouteRegistryRecord,
  RouteRegistrySaveItem,
} from '../types/navigation'

interface NavigationIndexResponse {
  data: NavigationGroups
}

export interface NavigationMutationResponse {
  status?: string | number
  error?: boolean
  message?: string
  data?: {
    message?: string
    csrf_token?: string
    [key: string]: unknown
  }
  csrf_token?: string
  position?: MenuPosition
  section?: MenuSection
  id?: number | string
}

export interface RouteRegistrySaveResponse {
  status: string
  message: string
  data: {
    inserted?: unknown[]
    skipped?: unknown[]
    [key: string]: unknown
  }
}

function toBoolean(value: unknown): boolean {
  return value === true || ['1', 'true', 'on'].includes(String(value).toLowerCase())
}

function normalizeNavigationMenu(menu: NavigationMenu): NavigationMenu {
  const rawParentId = menu.parent_id == null ? '0' : String(menu.parent_id)

  return {
    ...menu,
    id: String(menu.id),
    parent_id: rawParentId === '0' ? null : rawParentId,
    icon: String(menu.icon ?? ''),
    sequence: Number(menu.sequence ?? 0),
    is_active: toBoolean(menu.is_active),
    is_divider: toBoolean(menu.is_divider) || menu.url === 'divider',
    selected_groups: Array.isArray(menu.selected_groups) ? menu.selected_groups.map(String) : [],
    selected_business_types: Array.isArray(menu.selected_business_types) ? menu.selected_business_types.map(String) : [],
  }
}

function createMenuFormData(payload: MenuFormPayload): FormData {
  const formData = new FormData()

  formData.append('id', payload.id ?? '')
  formData.append('title', payload.title)
  formData.append('url', payload.url)
  formData.append('icon', payload.icon)
  formData.append('parent_id', payload.parent_id)
  formData.append('position', payload.position)
  formData.append('section', payload.section)
  formData.append('is_active', payload.is_active ? '1' : '')
  formData.append('is_divider', payload.is_divider ? '1' : '0')

  payload.groups.forEach((group) => {
    formData.append('groups[]', group)
  })
  formData.append('business_types_present', '1')
  payload.business_types.forEach((type) => {
    formData.append('business_types[]', type)
  })

  return formData
}

function assertSuccess(response: NavigationMutationResponse): void {
  const failed =
    response.error === true ||
    response.status === 'error' ||
    (typeof response.status === 'number' && response.status >= 400)

  const succeeded =
    response.error === false ||
    response.status === 'success' ||
    (typeof response.status === 'number' && response.status >= 200 && response.status < 300)

  if (failed || !succeeded) {
    throw new Error(response.message || 'Permintaan gagal diproses.')
  }
}

export const navigationApi = {
  /**
   * GET /backend/navigation-api
   *
   * Backend:
   * successResponse([
   *   'data' => $data
   * ])
   *
   * apiGet membuka envelope standar satu lapisan,
   * sehingga hasilnya masih { data: NavigationGroups }.
   */
  async getNavigation(position: MenuPosition, section: MenuSection): Promise<NavigationGroups> {
    const response = await apiGet<NavigationIndexResponse>('/backend/navigation-api', {
      params: {
        position,
        section,
      },
    })

    if (!response?.data) {
      throw new Error('Format respons navigasi tidak valid.')
    }

    return {
      ...response.data,
      menus: Array.isArray(response.data.menus) ? response.data.menus.map(normalizeNavigationMenu) : [],
      roles: Array.isArray(response.data.roles) ? response.data.roles.map(String) : [],
    }
  },

  /**
   * POST /backend/navigation-api/create
   *
   * Backend mengembalikan JSON mentah, bukan ApiResponse.
   */
  async saveMenu(payload: MenuFormPayload): Promise<NavigationMutationResponse> {
    const { data } = await http.post<NavigationMutationResponse>('/backend/navigation-api/create', createMenuFormData(payload), {
      headers: {
        'Content-Type': undefined,
      },
    })

    assertSuccess(data)

    return data
  },

  /**
   * DELETE /backend/navigation-api/destroy/{id}
   */
  async deleteMenu(id: string): Promise<NavigationMutationResponse> {
    const { data } = await http.delete<NavigationMutationResponse>(`/backend/navigation-api/destroy/${encodeURIComponent(id)}`)

    assertSuccess(data)

    return data
  },

  /**
   * POST /backend/navigation-api/update-order
   *
   * Backend menerima array hierarki langsung.
   */
  async updateOrder(tree: MenuHierarchy[]): Promise<NavigationMutationResponse> {
    const { data } = await http.post<NavigationMutationResponse>('/backend/navigation-api/update-order', tree)

    assertSuccess(data)

    return data
  },

  /* async updateOrder(tree: MenuHierarchy[]): Promise<NavigationMutationResponse> {

    const { data } = await http.post<NavigationMutationResponse>('/backend/navigation-api/update-order', tree, {
      headers: { 'Content-Type': 'application/json' },
    })

    assertSuccess(data)
    return data
  }, */

  /**
   * POST /backend/navigation-api/sync-menu-preview
   *
   * Endpoint mengembalikan { status, data: preview }.
   */
  async previewRegistry(): Promise<RouteRegistryPreview> {
    return apiPost<RouteRegistryPreview>('/backend/navigation-api/sync-menu-preview', {})
  },

  /**
   * POST /backend/navigation-api/sync-menu-save
   *
   * Endpoint mengembalikan respons mentah:
   * { status, message, data }
   */
  async saveRegistry(section: MenuSection, items: RouteRegistrySaveItem[]): Promise<RouteRegistrySaveResponse> {
    const { data } = await http.post<RouteRegistrySaveResponse>('/backend/navigation-api/sync-menu-save', {
      section,
      items,
    })

    if (data.status !== 'success') {
      throw new Error(data.message || 'Gagal menyinkronkan menu.')
    }

    return data
  },

  async scanRouteRegistry(): Promise<RouteRegistryRecord[]> {
    const { data } = await http.post<RouteRegistrySaveResponse>('/backend/navigation-api/sync-menu-save', {
      action: 'scan_registry',
    })
    if (data.status !== 'success') throw new Error(data.message || 'Gagal memindai Route Registry.')
    return (data.data.records ?? []) as RouteRegistryRecord[]
  },

  async updateRouteRegistry(record: Pick<RouteRegistryRecord, 'id' | 'is_routable' | 'is_allowed'>): Promise<void> {
    const { data } = await http.post<RouteRegistrySaveResponse>('/backend/navigation-api/sync-menu-save', {
      action: 'update_registry',
      id: record.id,
      is_routable: Boolean(record.is_routable),
      is_allowed: Boolean(record.is_allowed),
    })
    if (data.status !== 'success') throw new Error(data.message || 'Gagal memperbarui Route Registry.')
  },

  async deleteRouteRegistry(id: number): Promise<void> {
    const { data } = await http.post<RouteRegistrySaveResponse>('/backend/navigation-api/sync-menu-save', {
      action: 'delete_registry',
      id,
    })
    if (data.status !== 'success') throw new Error(data.message || 'Gagal menghapus Route Registry.')
  },
}
