import type { AxiosRequestConfig } from 'axios'
import { http } from './client'
import type { ApiResponse, Paginated, PaginationMeta } from './types'

export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await http.get<ApiResponse<T>>(url, config)
  return data.data
}

export async function apiPost<T = null>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await http.post<ApiResponse<T>>(url, body, config)
  return data.data
}

export async function apiPut<T = null>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await http.put<ApiResponse<T>>(url, body, config)
  return data.data
}

export async function apiDelete<T = null>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await http.delete<ApiResponse<T>>(url, config)
  return data.data
}

function normalizePagination(value: unknown, itemCount: number): PaginationMeta {
  const meta = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}

  const currentPage = Number(meta.current_page ?? 1)
  const perPage = Number(meta.per_page ?? itemCount)
  const total = Number(meta.total ?? itemCount)

  return {
    current_page: currentPage,
    last_page: Number(meta.last_page ?? meta.total_pages ?? Math.max(1, Math.ceil(total / Math.max(1, perPage)))),
    per_page: perPage,
    total,
    total_pages: Number(meta.total_pages ?? meta.last_page ?? Math.max(1, Math.ceil(total / Math.max(1, perPage)))),
  }
}

/**
 * Mendukung dua kontrak backend:
 * 1. data = array, meta.pagination = metadata
 * 2. data = { items, pagination }
 */
export async function apiList<T>(url: string, params?: object, config?: AxiosRequestConfig): Promise<Paginated<T>> {
  const { data } = await http.get<
    ApiResponse<
      | T[]
      | {
          items: T[]
          pagination?: unknown
        }
    >
  >(url, { ...config, params })

  const payload = data.data

  const items = Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : []

  const pagination = Array.isArray(payload) ? (data.meta?.pagination ?? data.meta) : payload.pagination

  return {
    items,
    meta: normalizePagination(pagination, items.length),
  }
}
