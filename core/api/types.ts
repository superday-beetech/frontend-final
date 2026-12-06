export interface ApiResponse<T> {
  status?: number
  error: boolean
  message?: string
  data: T
  meta?: ApiMeta
  csrf_token?: string
}

export interface ApiMeta {
  pagination?: PaginationMeta
  [key: string]: unknown
}

export interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
  total_pages?: number
}

export type PageMeta = PaginationMeta

export interface Paginated<T> {
  items: T[]
  meta: PaginationMeta
}

export interface ListQuery {
  page?: number
  per_page?: number
  search?: string
  sort?: string
  order?: 'asc' | 'desc'
}

/** RFC 9457 Problem Details */
export interface ApiProblemDetails {
  type: string
  title: string
  status: number
  detail: string
  instance?: string
  errors?: Record<string, string | string[]>
}
