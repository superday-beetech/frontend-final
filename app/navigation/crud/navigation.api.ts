import { apiGet } from '@/core/api/request'
import { env } from '@/core/config/env'
import type { NavigationResponse } from '../types'

const loadMock = import.meta.env.DEV ? () => import('../mocks/navigation.mock') : undefined

/** Read navigation configuration from the backend navigation CRUD endpoint. */
export const navigationApi = {
  async getNavigation(): Promise<NavigationResponse> {
    if (env.useMock && loadMock) {
      const { mockNavigation } = await loadMock()
      return mockNavigation()
    }

    return apiGet<NavigationResponse>('/backend/navigation-api/sidebar')
  },
}
