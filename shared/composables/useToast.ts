import { readonly, ref, type DeepReadonly, type Ref } from 'vue'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastItem {
  id: number
  type: ToastType
  title: string
  message?: string
}

interface ToastOptions {
  /** Duration in milliseconds. 0 keeps the toast visible until manually removed. */
  duration?: number
  /** Optional key used to suppress duplicate active notifications. */
  dedupeKey?: string
}

const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 3500,
  info: 3500,
  warning: 4500,
  error: 6000,
}

const _toasts = ref<ToastItem[]>([])
const _timers = new Map<number, ReturnType<typeof setTimeout>>()
const _dedupeIds = new Map<string, number>()
let _nextId = 1
let _maxVisible = 5

function _remove(id: number): void {
  const timer = _timers.get(id)
  if (timer !== undefined) {
    clearTimeout(timer)
    _timers.delete(id)
  }

  for (const [key, toastId] of _dedupeIds) {
    if (toastId === id) _dedupeIds.delete(key)
  }

  const index = _toasts.value.findIndex((item) => item.id === id)
  if (index !== -1) _toasts.value.splice(index, 1)
}

function _show(type: ToastType, title: string, message?: string, opts: ToastOptions = {}): number {
  const normalizedTitle = title.trim()
  if (!normalizedTitle) return -1

  const duration = opts.duration ?? DEFAULT_DURATION[type]
  const safeDuration = Number.isFinite(duration) ? Math.max(0, duration) : DEFAULT_DURATION[type]
  const dedupeKey = opts.dedupeKey?.trim()

  if (dedupeKey) {
    const existingId = _dedupeIds.get(dedupeKey)
    if (existingId !== undefined && _toasts.value.some((item) => item.id === existingId)) {
      return existingId
    }
    _dedupeIds.delete(dedupeKey)
  }

  const id = _nextId++
  while (_toasts.value.length >= _maxVisible) {
    const oldest = _toasts.value[0]
    if (!oldest) break
    _remove(oldest.id)
  }

  _toasts.value.push({
    id,
    type,
    title: normalizedTitle,
    message: message?.trim() || undefined,
  })

  if (dedupeKey) _dedupeIds.set(dedupeKey, id)

  if (safeDuration > 0) {
    const timer = setTimeout(() => _remove(id), safeDuration)
    _timers.set(id, timer)
  }

  return id
}

export function useToast() {
  return {
    toasts: readonly(_toasts) as DeepReadonly<Ref<ToastItem[]>>,
    remove: _remove,
    success: (title: string, message?: string, opts?: ToastOptions) => _show('success', title, message, opts),
    error: (title: string, message?: string, opts?: ToastOptions) => _show('error', title, message, opts),
    warning: (title: string, message?: string, opts?: ToastOptions) => _show('warning', title, message, opts),
    info: (title: string, message?: string, opts?: ToastOptions) => _show('info', title, message, opts),
    clear: () => {
      for (const timer of _timers.values()) clearTimeout(timer)
      _timers.clear()
      _dedupeIds.clear()
      _toasts.value.splice(0, _toasts.value.length)
    },
    setMaxVisible: (count: number) => {
      if (!Number.isFinite(count)) return
      _maxVisible = Math.max(1, Math.floor(count))
      while (_toasts.value.length > _maxVisible) {
        const oldest = _toasts.value[0]
        if (!oldest) break
        _remove(oldest.id)
      }
    },
  }
}
