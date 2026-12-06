interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  message?: string
  errors?: Record<string, string[]>
}

export function getErrorMessage(error: unknown): string {
  const e = error as {
    response?: { data?: ProblemDetails }
    message?: string
  }
  const data = e.response?.data

  if (data?.errors && Object.keys(data.errors).length > 0) {
    return Object.values(data.errors).flat().join(' ')
  }

  return data?.detail ?? data?.message ?? data?.title ?? e.message ?? 'Terjadi kesalahan saat memproses pengaturan.'
}
