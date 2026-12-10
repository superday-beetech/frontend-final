import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'

export type MasterCodeEntity = 'supplier' | 'customer'

interface MasterCodeData {
  code: string
}

const BASE_URL = '/master/master-code-api'

const masterCodeService = {
  async preview(entity: MasterCodeEntity): Promise<string> {
    const response = await api.get<ApiResponse<MasterCodeData>>(
      `${BASE_URL}/next/${entity}`
    )

    const result = response.data
    if (result.error || !result.data?.code) {
      throw new Error(
        Array.isArray(result.message)
          ? result.message.join(', ')
          : result.message || 'Gagal mengambil kode master.'
      )
    }

    return result.data.code
  },
}

export default masterCodeService
