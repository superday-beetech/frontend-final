// src/core/api/errors.ts

export interface NormalizedError {
  status: number
  code: string | null
  message: string | null
  requestId: string | null
  errors: Record<string, string> | null
}

interface ResponseLike {
  status?: number
  data?: unknown
  headers?: Record<string, unknown>
}

interface ErrorLike {
  message?: string
  code?: string
  name?: string
  userMessage?: string | null
  response?: ResponseLike
}

const DEFAULT_FALLBACK = 'Terjadi kesalahan pada server. Silakan coba kembali.'

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function parseFieldErrors(raw: unknown): Record<string, string> | null {
  const result: Record<string, string> = {}

  for (const [field, value] of Object.entries(asObject(raw))) {
    const message = asText(Array.isArray(value) ? value[0] : value)
    if (message) result[field] = message
  }

  return Object.keys(result).length ? result : null
}

export function normalizeError(response?: ResponseLike): NormalizedError {
  const body = asObject(response?.data)
  const nested = asObject(body.message)
  const errors = parseFieldErrors(body.errors ?? nested.errors)
  const type = asText(body.type)

  const message =
    asText(body.detail) ??
    Object.values(errors ?? {})[0] ??
    (Array.isArray(body.message) ? asText(body.message.join(', ')) : asText(body.message)) ??
    asText(nested.message) ??
    asText(body.title)

  return {
    status: response?.status ?? 0,
    code: asText(body.code) ?? (type && type !== 'about:blank' ? (type.split('/').pop()?.toUpperCase() ?? null) : null),
    message,
    requestId: asText(response?.headers?.['x-request-id']) ?? asText(body.request_id),
    errors,
  }
}

function asErrorLike(error: unknown): ErrorLike {
  return asObject(error) as ErrorLike
}

export function getErrorStatus(error: unknown): number | undefined {
  return asErrorLike(error).response?.status
}

/**
 * Buat Error dari envelope service `{ error: true, message: string | string[] }`.
 * Dipakai agar `getApiErrorMessage` bisa mengambil pesan yang benar.
 */
export function createEnvelopeError(message: string | string[] | null | undefined): Error {
  const text = Array.isArray(message) ? message.join(', ') : (message ?? '').toString().trim()

  const err = new Error(text || DEFAULT_FALLBACK) as Error & { userMessage?: string }
  err.name = 'ApiEnvelopeError'
  err.userMessage = text || DEFAULT_FALLBACK
  return err
}

export function getApiErrorMessage(error: unknown, fallback = DEFAULT_FALLBACK): string {
  const e = asErrorLike(error)

  // 1) Error dari envelope service (tidak punya response Axios)
  if (e.userMessage) {
    return e.userMessage
  }

  // 2) Error dengan HTTP response
  if (e.response) {
    const normalized = normalizeError(e.response)

    if (normalized.status >= 500) {
      return DEFAULT_FALLBACK
    }

    return normalized.message ?? fallback
  }

  // 3) Fallback
  return fallback
}

export function getFieldErrors(error: unknown): Record<string, string> {
  return normalizeError(asErrorLike(error).response).errors ?? {}
}

export function isCancelledError(error: unknown): boolean {
  const e = asErrorLike(error)
  return e.code === 'ERR_CANCELED' || e.name === 'CanceledError'
}
