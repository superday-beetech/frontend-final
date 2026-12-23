import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { env } from '@/core/config/env'
import { normalizeError } from '@/core/api/errors'

declare module 'axios' {
  interface AxiosError {
    userMessage?: string | null
  }
}

let csrfToken: string | null = null
let csrfRequest: Promise<string> | null = null

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

// 401 dari login/me/logout merupakan bagian dari alur autentikasi,
// bukan alasan untuk menjalankan invalidasi global dari interceptor.
const AUTH_PROBE_PATHS = ['/auth/login', '/auth/me', '/auth/logout']
const DEFAULT_ERROR_MESSAGE = 'Terjadi kesalahan pada server. Silakan coba kembali.'

function readMetaCsrfToken(): string | null {
  return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? null
}

function isSafeMethod(method?: string): boolean {
  return ['get', 'head', 'options'].includes((method ?? 'get').toLowerCase())
}

function isAuthProbe(url?: string): boolean {
  return AUTH_PROBE_PATHS.some((path) => url?.includes(path))
}

async function getCsrfToken(): Promise<string> {
  const metaToken = readMetaCsrfToken()

  if (metaToken) {
    csrfToken = metaToken
    return metaToken
  }

  if (csrfToken) return csrfToken

  if (!csrfRequest) {
    csrfRequest = axios
      .get('/csrf', {
        baseURL: env.apiBaseUrl,
        withCredentials: true,
        headers: {
          Accept: 'application/json, application/problem+json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      })
      .then((response) => {
        const token = response.data?.csrf_token
        if (typeof token !== 'string' || !token) {
          throw new Error('CSRF token tidak ditemukan pada respons backend.')
        }
        csrfToken = token
        return token
      })
      .finally(() => {
        csrfRequest = null
      })
  }

  return csrfRequest
}

export const http = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    Accept: 'application/json, application/problem+json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

http.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  try {
    const storageKey = 'acn.printer.device.identity.v1'
    let identity = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { deviceKey?: unknown; deviceName?: string; deviceType?: string } | null
    if (typeof identity?.deviceKey !== 'string' || !/^[a-f0-9-]{32,64}$/i.test(identity.deviceKey)) {
      const deviceKey = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
            const random = Math.random() * 16 | 0
            return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16)
          })
      identity = { deviceKey, deviceName: 'Terminal Kasir', deviceType: 'cashier' }
      localStorage.setItem(storageKey, JSON.stringify(identity))
    }
    config.headers.set('X-ACN-Device-Key', identity.deviceKey as string)
    const deviceToken = localStorage.getItem('acn.device.token.v1')
    if (deviceToken && /^[a-f0-9]{64}$/i.test(deviceToken)) config.headers.set('X-ACN-Device-Token', deviceToken)
  } catch { /* Storage restrictions cause POS authorization to fail closed on the server. */ }
  if (!isSafeMethod(config.method)) {
    const token = await getCsrfToken()
    config.headers.set('X-CSRF-TOKEN', token)
  }
  return config
})

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

http.interceptors.response.use(
  (response) => {
    if (response.config.url?.includes('/auth/login')) {
      csrfToken = null
    }
    return response
  },
  (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(error)

    const axiosError = error as AxiosError & { userMessage?: string | null }

    if (axiosError.response) {
      const status = axiosError.response.status
      const url = axiosError.config?.url

      if (status === 401 && !isAuthProbe(url)) {
        unauthorizedHandler?.()
      }

      if (status === 419) csrfToken = null

      axiosError.userMessage =
        status >= 500 ? DEFAULT_ERROR_MESSAGE : normalizeError(axiosError.response).message
    } else {
      axiosError.userMessage =
        axiosError.code === 'ECONNABORTED'
          ? 'Permintaan membutuhkan waktu terlalu lama. Silakan coba kembali.'
          : 'Tidak dapat terhubung ke server. Periksa koneksi Anda.'
    }

    return Promise.reject(axiosError)
  }
)

export default http
