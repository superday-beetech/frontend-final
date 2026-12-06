import { reactive, ref } from 'vue'

export interface ConfirmOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'primary'
  closeOnBackdrop?: boolean
}

interface ConfirmState extends Required<ConfirmOptions> {
  loading: boolean
}

const isOpen = ref(false)

const options = reactive<ConfirmState>({
  title: '',
  message: '',
  confirmText: 'Ya, Lanjutkan',
  cancelText: 'Batal',
  variant: 'danger',
  closeOnBackdrop: true,
  loading: false,
})

let resolver: ((value: boolean) => void) | null = null

export function useConfirm() {
  function confirm(opts: ConfirmOptions): Promise<boolean> {
    // Jika masih ada dialog terbuka, batalkan yang lama agar promise tidak menggantung.
    if (resolver) {
      resolver(false)
      resolver = null
    }

    Object.assign(options, {
      confirmText: 'Ya, Lanjutkan',
      cancelText: 'Batal',
      variant: 'danger',
      closeOnBackdrop: true,
      loading: false,
      ...opts,
    })

    isOpen.value = true

    return new Promise<boolean>((resolve) => {
      resolver = resolve
    })
  }

  function confirmDelete(itemName = 'data ini'): Promise<boolean> {
    return confirm({
      title: 'Konfirmasi Hapus',
      message: `Apakah Anda yakin ingin menghapus ${itemName}? Tindakan ini tidak dapat dibatalkan.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    })
  }

  /** Set loading state — untuk mencegah double-submit & disable tombol. */
  function setBusy(loading: boolean): void {
    options.loading = loading
  }

  function resolveConfirm(result: boolean): void {
    if (!isOpen.value) return

    isOpen.value = false

    const resolve = resolver
    resolver = null
    resolve?.(result)
  }

  return { isOpen, options, confirm, confirmDelete, setBusy, resolveConfirm }
}
