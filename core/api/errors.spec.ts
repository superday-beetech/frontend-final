interface ErrorLike {
  response?: {
    status?: number
    data?: {
      type?: string
      title?: string
      status?: number
      detail?: string
      message?: string | { message?: string; errors?: Record<string, unknown> }
      errors?: Record<string, string | string[]>
    }
  }
}

function getPayload(error: unknown): ErrorLike['response'] {
  if (typeof error !== 'object' || error === null) return undefined
  return (error as ErrorLike).response
}

export function getErrorStatus(error: unknown): number | undefined {
  return getPayload(error)?.status
}

export function getApiErrorMessage(error: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  const data = getPayload(error)?.data

  if (typeof data?.detail === 'string') return data.detail
  if (typeof data?.message === 'string') return data.message
  if (typeof data?.title === 'string') return data.title

  if (data?.message && typeof data.message === 'object') {
    return data.message.message ?? fallback
  }

  return fallback
}

export function getFieldErrors(error: unknown): Record<string, string> {
  const data = getPayload(error)?.data

  const raw = data?.errors ?? (typeof data?.message === 'object' ? data.message.errors : undefined)

  const result: Record<string, string> = {}

  if (!raw) return result

  for (const [field, value] of Object.entries(raw)) {
    const message = Array.isArray(value) ? value[0] : value

    if (typeof message === 'string' && message) {
      result[field] = message
    }
  }

  return result
}

export function isCancelledError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'ERR_CANCELED'
}
