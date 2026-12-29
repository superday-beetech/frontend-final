import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToast } from './useToast'

describe('useToast', () => {
  afterEach(() => {
    useToast().clear()
    vi.useRealTimers()
  })

  it('removes a toast after its configured duration', () => {
    vi.useFakeTimers()

    const toast = useToast()
    const id = toast.success('Tersimpan', undefined, { duration: 250 })

    expect(toast.toasts.value).toHaveLength(1)
    expect(toast.toasts.value[0]?.id).toBe(id)

    vi.advanceTimersByTime(250)

    expect(toast.toasts.value).toHaveLength(0)
  })

  it('cleans deduplication keys when a toast is removed manually', () => {
    const toast = useToast()
    const firstId = toast.error('Gagal', undefined, { dedupeKey: 'request-1', duration: 0 })

    toast.remove(firstId)
    const secondId = toast.error('Gagal lagi', undefined, { dedupeKey: 'request-1', duration: 0 })

    expect(secondId).not.toBe(firstId)
    expect(toast.toasts.value).toHaveLength(1)
    expect(toast.toasts.value[0]?.title).toBe('Gagal lagi')
  })

  it('keeps persistent notifications until explicitly removed', () => {
    vi.useFakeTimers()

    const toast = useToast()
    const id = toast.warning('Periksa kembali', undefined, { duration: 0 })

    vi.advanceTimersByTime(60_000)

    expect(toast.toasts.value).toHaveLength(1)
    toast.remove(id)
    expect(toast.toasts.value).toHaveLength(0)
  })

  it('enforces the maximum number of visible notifications', () => {
    const toast = useToast()
    toast.clear()
    toast.setMaxVisible(2)

    const first = toast.info('Satu', undefined, { duration: 0 })
    toast.info('Dua', undefined, { duration: 0 })
    toast.info('Tiga', undefined, { duration: 0 })

    expect(toast.toasts.value.map((item) => item.title)).toEqual(['Dua', 'Tiga'])
    expect(toast.toasts.value.some((item) => item.id === first)).toBe(false)

    toast.setMaxVisible(5)
  })
})
