import { afterEach, describe, expect, it, vi } from 'vitest'
import { useConfirm } from './useConfirm'

describe('useConfirm', () => {
  afterEach(async () => {
    const confirm = useConfirm()
    if (confirm.isOpen.value && !confirm.options.loading) confirm.resolveConfirm(false)
    if (vi.isFakeTimers()) {
      await vi.runOnlyPendingTimersAsync()
      vi.useRealTimers()
    }
  })

  it('queues concurrent confirmation requests instead of replacing the active request', async () => {
    vi.useFakeTimers()

    const confirm = useConfirm()
    const first = confirm.confirm({ title: 'Konfirmasi pertama', message: 'Lanjutkan pertama?' })
    const second = confirm.confirm({ title: 'Konfirmasi kedua', message: 'Lanjutkan kedua?' })

    expect(confirm.isOpen.value).toBe(true)
    expect(confirm.options.title).toBe('Konfirmasi pertama')

    confirm.resolveConfirm(true)
    await expect(first).resolves.toBe(true)

    await vi.advanceTimersByTimeAsync(180)

    expect(confirm.isOpen.value).toBe(true)
    expect(confirm.options.title).toBe('Konfirmasi kedua')

    confirm.resolveConfirm(false)
    await expect(second).resolves.toBe(false)
  })

  it('rejects incomplete confirmation requests', async () => {
    const confirm = useConfirm()

    await expect(confirm.confirm({ title: ' ', message: 'Isi pesan' })).rejects.toThrow(
      'Judul dan keterangan konfirmasi wajib diisi.'
    )
  })

  it('does not resolve while an action is marked busy', async () => {
    const confirm = useConfirm()
    const result = confirm.confirm({ title: 'Memproses', message: 'Tunggu proses selesai.' })

    confirm.setBusy(true)
    confirm.resolveConfirm(true)

    expect(confirm.isOpen.value).toBe(true)

    confirm.setBusy(false)
    confirm.resolveConfirm(true)
    await expect(result).resolves.toBe(true)
  })
})
