import { reactive, ref } from 'vue'

export type ConfirmVariant = 'danger' | 'primary' | 'warning' | 'success'
export type ConfirmPosition = 'center' | 'top' | 'bottom'
export type ConfirmSize = 'sm' | 'md' | 'lg'

export interface ConfirmOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: ConfirmVariant
  position?: ConfirmPosition
  size?: ConfirmSize
  closeOnBackdrop?: boolean
  hideCancel?: boolean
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
  position: 'center',
  size: 'md',
  closeOnBackdrop: true,
  hideCancel: false,
  loading: false,
})

let resolver: ((value: boolean) => void) | null = null

export function useConfirm() {
  function confirm(opts: ConfirmOptions): Promise<boolean> {
    // Jika masih ada dialog terbuka, selesaikan promise lama
    if (resolver) {
      resolver(false)
      resolver = null
    }

    // ✅ Perbaikan: Hapus `title: ''` dan `message: ''` karena akan ditimpa oleh `...opts`
    Object.assign(options, {
      confirmText: 'Ya, Lanjutkan',
      cancelText: 'Batal',
      variant: 'danger',
      position: 'center',
      size: 'md',
      closeOnBackdrop: true,
      hideCancel: false,
      loading: false,
      ...opts, // <- opts selalu berisi title dan message (wajib)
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
      position: 'center',
      size: 'sm',
    })
  }

  function confirmAction(title: string, message: string, variant: ConfirmVariant = 'primary'): Promise<boolean> {
    return confirm({
      title,
      message,
      variant,
      confirmText: 'Ya, Lanjutkan',
    })
  }

  function setBusy(loading: boolean): void {
    options.loading = loading
  }

  function resolveConfirm(result: boolean): void {
    if (!isOpen.value) return

    isOpen.value = false

    const resolve = resolver
    resolver = null

    // Jeda agar animasi tutup (leave transition) selesai dulu
    setTimeout(() => {
      resolve?.(result)
    }, 200)
  }

  return {
    isOpen,
    options,
    confirm,
    confirmDelete,
    confirmAction,
    setBusy,
    resolveConfirm,
  }
}
