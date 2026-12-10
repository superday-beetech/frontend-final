import { apiGet, apiPost, apiPut } from '@/core/api/request'

import type { OrganizationUnitType, OrganizationUnitTypePayload } from '../types/organization.types'

const BASE_URL = '/core/organization-unit-types'

export const organizationUnitTypesApi = {
  index(organizationId: number, includeInactive = false): Promise<OrganizationUnitType[]> {
    return apiGet<OrganizationUnitType[]>(BASE_URL, {
      params: {
        organization_id: organizationId,
        include_inactive: includeInactive ? 1 : 0,
      },
    })
  },

  create(organizationId: number, payload: OrganizationUnitTypePayload): Promise<OrganizationUnitType> {
    return apiPost<OrganizationUnitType>(BASE_URL, {
      organization_id: organizationId,
      ...payload,
    })
  },

  update(organizationId: number, id: number, payload: OrganizationUnitTypePayload): Promise<OrganizationUnitType> {
    return apiPut<OrganizationUnitType>(`${BASE_URL}/${id}`, {
      organization_id: organizationId,
      ...payload,
    })
  },

  activate(organizationId: number, id: number): Promise<{ id: number; status: string }> {
    return apiPut<{ id: number; status: string }>(`${BASE_URL}/${id}/activate`, {
      organization_id: organizationId,
    })
  },

  deactivate(organizationId: number, id: number): Promise<{ id: number; status: string }> {
    return apiPut<{ id: number; status: string }>(`${BASE_URL}/${id}/deactivate`, {
      organization_id: organizationId,
    })
  },
}
