// useToast.ts
import { readonly, ref, type DeepReadonly, type Ref } from 'vue'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastItem {
  id: number
  type: ToastType
  title: string
  message?: string
}

interface ToastOptions {
  /** ms; 0 = sticky sampai di-remove manual */
  duration?: number
  /** id unik dari pemanggil (mis. request id) → cegah duplikat */
  dedupeKey?: string
}

const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 3500,
  info: 3500,
  warning: 4500,
  error: 6000,
}

// --- state privat (tidak di-export) ---
const _toasts = ref<ToastItem[]>([])
const _timers = new Map<number, ReturnType<typeof setTimeout>>()
const _seen = new Set<string>() // dedupeKey aktif
let _nextId = 1
let _maxVisible = 5

function _remove(id: number): void {
  const t = _timers.get(id)
  if (t) {
    clearTimeout(t)
    _timers.delete(id)
  }
  const idx = _toasts.value.findIndex((x) => x.id === id)
  if (idx !== -1) _toasts.value.splice(idx, 1)
}

function _push(item: ToastItem, duration: number, dedupeKey?: string): number {
  // batasi jumlah toast tampil → hindari pola spam
  if (_toasts.value.length >= _maxVisible) {
    _remove(_toasts.value[0].id)
  }
  _toasts.value.push(item)

  if (dedupeKey) _seen.add(dedupeKey)
  if (duration > 0) {
    const t = setTimeout(() => {
      _timers.delete(item.id)
      if (dedupeKey) _seen.delete(dedupeKey)
      _remove(item.id)
    }, duration)
    _timers.set(item.id, t)
  }
  return item.id
}

function _show(type: ToastType, title: string, message?: string, opts: ToastOptions = {}): number {
  const duration = opts.duration ?? DEFAULT_DURATION[type]

  if (opts.dedupeKey) {
    if (_seen.has(opts.dedupeKey)) return -1
  }

  const id = _nextId++
  return _push({ id, type, title, message }, duration, opts.dedupeKey)
}

// --- public API ---
export function useToast() {
  return {
    // readonly: konsumen tidak bisa push/assign langsung
    toasts: readonly(_toasts) as DeepReadonly<Ref<ToastItem[]>>,

    remove: _remove,

    success: (title: string, message?: string, opts?: ToastOptions) => _show('success', title, message, opts),

    error: (title: string, message?: string, opts?: ToastOptions) => _show('error', title, message, opts),

    warning: (title: string, message?: string, opts?: ToastOptions) => _show('warning', title, message, opts),

    info: (title: string, message?: string, opts?: ToastOptions) => _show('info', title, message, opts),

    /** hapus semua + bersihkan timer (dipanggil saat unmount / logout) */
    clear: () => {
      for (const [, t] of _timers) clearTimeout(t)
      _timers.clear()
      _seen.clear()
      _toasts.value.splice(0, _toasts.value.length)
    },

    /** batasi jumlah toast tampil (default 5) */
    setMaxVisible: (n: number) => {
      _maxVisible = Math.max(1, n | 0)
    },
  }
}
