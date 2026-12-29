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

interface ConfirmRequest {
  options: ConfirmOptions
  resolve: (value: boolean) => void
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

const queue: ConfirmRequest[] = []
let activeResolve: ConfirmRequest['resolve'] | null = null
let transitionTimer: ReturnType<typeof setTimeout> | undefined
let transitioning = false

function presentNext(): void {
  if (isOpen.value || transitioning || activeResolve || queue.length === 0) return

  const request = queue.shift()
  if (!request) return

  const { title, message, ...overrides } = request.options

  Object.assign(options, {
    title,
    message,
    confirmText: 'Ya, Lanjutkan',
    cancelText: 'Batal',
    variant: 'danger',
    position: 'center',
    size: 'md',
    closeOnBackdrop: true,
    hideCancel: false,
    loading: false,
    ...overrides,
  })

  activeResolve = request.resolve
  isOpen.value = true
}

export function useConfirm() {
  function confirm(requestOptions: ConfirmOptions): Promise<boolean> {
    const title = requestOptions.title?.trim()
    const message = requestOptions.message?.trim()

    if (!title || !message) {
      return Promise.reject(new Error('Judul dan keterangan konfirmasi wajib diisi.'))
    }

    return new Promise<boolean>((resolve) => {
      queue.push({
        options: { ...requestOptions, title, message },
        resolve,
      })
      presentNext()
    })
  }

  function confirmDelete(itemName = 'data ini'): Promise<boolean> {
    return confirm({
      title: 'Konfirmasi Hapus',
      message: `Apakah Anda yakin ingin menghapus ${itemName}? Tindakan ini tidak dapat dibatalkan.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      size: 'sm',
    })
  }

  function confirmAction(title: string, message: string, variant: ConfirmVariant = 'primary'): Promise<boolean> {
    return confirm({ title, message, variant, confirmText: 'Ya, Lanjutkan' })
  }

  function setBusy(loading: boolean): void {
    if (isOpen.value) options.loading = loading
  }

  function resolveConfirm(result: boolean): void {
    if (!isOpen.value || options.loading) return

    const resolve = activeResolve
    activeResolve = null
    isOpen.value = false
    resolve?.(result)

    transitioning = true
    if (transitionTimer !== undefined) clearTimeout(transitionTimer)
    transitionTimer = setTimeout(() => {
      transitionTimer = undefined
      transitioning = false
      presentNext()
    }, 180)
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
