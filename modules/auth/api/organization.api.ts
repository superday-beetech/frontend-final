import { apiGet, apiPost } from '@/core/api/request'
import type { AvailableOrganization, OrganizationContext } from '../types'

// Backend module: Modules/Core
const BASE_URL = '/core/organization-context'

export const organizationApi = {
  getAvailable(): Promise<AvailableOrganization[]> {
    return apiGet(`${BASE_URL}/index-available`)
  },

  getCurrentContext(): Promise<OrganizationContext | null> {
    return apiGet(`${BASE_URL}/index-context`)
  },

  switchOrganization(organizationId: number, unitId?: number): Promise<OrganizationContext> {
    return apiPost(`${BASE_URL}/switch-organization`, {
      organization_id: organizationId,
      ...(unitId !== undefined ? { unit_id: unitId } : {}),
    })
  },

  clearContext(): Promise<void> {
    return apiPost(`${BASE_URL}/clear-context`)
  },
}
