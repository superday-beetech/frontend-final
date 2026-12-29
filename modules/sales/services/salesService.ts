import { http as api } from '@/core/api/client'
import { apiGet, apiPost } from '@/core/api/request'
import type { CreateSalePayload, PostSalePayload, Sale, SalesListResponse } from '../types/sales'

// =============================================================
// CONFIGURATION
// =============================================================

const BASE_URL = '/sales/sales-api'

// =============================================================
// TYPES
// =============================================================

export interface SalesFilters {
  page?: number
  per_page?: number
  search?: string
  status?: string
  date_from?: string
  date_to?: string
  cashier_id?: number
  shift_id?: number
  cashier_scope?: 'mine'
}

export type SalesExportFilters = Pick<SalesFilters, 'search' | 'status' | 'date_from' | 'date_to' | 'cashier_id' | 'shift_id' | 'cashier_scope'>

export interface SalesPolicyConfigurationField {
  name: string
  key: string
  type: 'string' | 'integer' | 'float' | 'boolean' | 'json'
  scope: 'organization' | 'unit'
  input: string
  label: string
  description: string
  options: Array<{ label: string; value: string | number | boolean }>
  min: number | null
  max: number | null
  default: unknown
  values: {
    global: unknown
    organization: unknown
    unit: unknown
  }
}

export interface SalesPolicyConfiguration {
  fields: SalesPolicyConfigurationField[]
  values: {
    global: Record<string, unknown>
    organization: Record<string, unknown>
    unit: Record<string, unknown>
  }
}

export interface SaleNumberReservationResponse {
  sale_number: string
  reservation_key: string
  status?: string
  sale_id?: number | null
}

// =============================================================
// SERVICE
// =============================================================

export const salesService = {

  getPolicyConfiguration(): Promise<SalesPolicyConfiguration> {
    return apiGet<SalesPolicyConfiguration>(`${BASE_URL}/policy-configuration`)
  },

  exportCsv(filters: SalesExportFilters = {}): Promise<Blob> {
    return api.get<Blob>(`${BASE_URL}/export-csv`, { params: filters, responseType: 'blob' }).then((response) => response.data)
  },

  exportExcel(filters: SalesExportFilters = {}): Promise<Blob> {
    return api.get<Blob>(`${BASE_URL}/export-excel`, { params: filters, responseType: 'blob' }).then((response) => response.data)
  },

  exportPdf(filters: SalesExportFilters = {}): Promise<Blob> {
    return api.get<Blob>(`${BASE_URL}/export-pdf`, { params: filters, responseType: 'blob' }).then((response) => response.data)
  },


  // LIST
  getSales(filters: SalesFilters = {}): Promise<SalesListResponse> {
    return apiGet<SalesListResponse>(BASE_URL, {
      params: filters,
    })
  },

  // DETAIL
  getSale(id: number, options: { cashierScope?: 'mine' } = {}): Promise<Sale> {
    return apiGet<Sale>(`${BASE_URL}/show/${id}`, {
      params: options.cashierScope ? { cashier_scope: options.cashierScope } : undefined,
    })
  },

  // CREATE DRAFT
  createSale(payload: CreateSalePayload): Promise<Sale> {
    return apiPost<Sale>(`${BASE_URL}/create`, payload)
  },

  // CHECKOUT
  checkout(payload: CreateSalePayload, payment: PostSalePayload, idempotencyKey: string): Promise<Sale> {
    return apiPost<Sale>(
      `${BASE_URL}/checkout`,
      {
        ...payload,
        payment,
      },
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }
    )
  },

  // POST DRAFT
  postSale(id: number, payload: PostSalePayload, idempotencyKey: string): Promise<Sale> {
    return apiPost<Sale>(`${BASE_URL}/post/${id}`, payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    })
  },

  // HOLD
  holdSale(id: number): Promise<Sale> {
    return apiPost<Sale>(`${BASE_URL}/hold/${id}`)
  },

  // RESUME
  resumeSale(id: number): Promise<Sale> {
    return apiPost<Sale>(`${BASE_URL}/resume/${id}`)
  },

  // CANCEL
  cancelSale(id: number, options?: { restoreHeld?: boolean }): Promise<Sale> {
    return apiPost<Sale>(
      `${BASE_URL}/${id}/cancel`,
      {},
      {
        params: {
          restore_held: options?.restoreHeld ? 1 : 0,
        },
      }
    )
  },

  // GENERATE SALE NUMBER (LEGACY)
  generateSaleNumber(): Promise<{ sale_number: string }> {
    return apiGet<{ sale_number: string }>(`${BASE_URL}/generate-number`)
  },

  // RESERVE SALE NUMBER
  reserveSaleNumber(reservationKey: string, saleNumber?: string): Promise<SaleNumberReservationResponse> {
    const key = reservationKey.trim()

    if (!key) {
      throw new Error('Reservation key wajib diisi.')
    }

    return apiPost<SaleNumberReservationResponse>(`${BASE_URL}/reserve-number`, {
      reservation_key: key,
      ...(saleNumber?.trim() ? { sale_number: saleNumber.trim() } : {}),
    })
  },
}
