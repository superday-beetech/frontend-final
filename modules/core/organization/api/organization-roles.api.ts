import { apiGet, apiPost, apiPut } from '@/core/api/request'

export interface OrganizationPermission {
  id: number
  name: string
  description: string | null
}

export interface OrganizationRoleMembership {
  id: number
  user_id: number
  username?: string | null
  membership_role: string
  status: 'active' | 'inactive'
}

export interface OrganizationRole {
  id: number
  organization_id: number
  code: string
  name: string
  description: string | null
  is_system: boolean | number
  status: 'active' | 'inactive'
  member_count: number
  permissions: number[]
}

export const organizationRolesApi = {
  list(): Promise<OrganizationRole[]> {
    return apiGet('/core/organization-roles')
  },
  permissions(): Promise<OrganizationPermission[]> {
    return apiGet('/core/organization-roles/permissions')
  },
  create(payload: { code: string; name: string; description?: string | null }): Promise<{ id: number }> {
    return apiPost('/core/organization-roles', payload)
  },
  replacePermissions(roleId: number, permissionIds: number[]): Promise<{ id: number }> {
    return apiPut(`/core/organization-roles/${roleId}/permissions`, { permission_ids: permissionIds })
  },
  memberships(): Promise<OrganizationRoleMembership[]> {
    return apiGet('/core/organization-roles/memberships')
  },
  membershipRoles(membershipId: number): Promise<{ membership_id: number; role_ids: number[] }> {
    return apiGet(`/core/organization-roles/memberships/${membershipId}`)
  },
  assignMembership(membershipId: number, roleIds: number[]): Promise<{ membership_id: number }> {
    return apiPut(`/core/organization-roles/memberships/${membershipId}`, { role_ids: roleIds })
  },
}
