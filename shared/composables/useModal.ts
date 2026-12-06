import { markRaw, nextTick, reactive, type Component } from 'vue'

export type ModalSize = 'sm' | 'default' | 'md' | 'lg' | 'xl' | 'full'

export interface ModalOptions {
  title: string
  description?: string
  component: Component
  props?: Record<string, unknown>
  size?: ModalSize
  centered?: boolean
  scrollable?: boolean
  closeOnBackdrop?: boolean
  closeOnEscape?: boolean
  busy?: boolean
  onSelect?: (value?: unknown) => void | Promise<void>
}

type ModalWidth = 'sm' | 'md' | 'lg' | 'xl' | 'full'

interface ModalState {
  open: boolean
  title: string
  description?: string
  component: Component | null
  props: Record<string, unknown>
  maxWidth: ModalWidth
  centered: boolean
  scrollable: boolean
  closeOnBackdrop: boolean
  closeOnEscape: boolean
  busy: boolean
  onSelect: ModalOptions['onSelect']
}

const state = reactive<ModalState>({
  open: false,
  title: '',
  description: undefined,
  component: null,
  props: {},
  maxWidth: 'md',
  centered: false,
  scrollable: true,
  closeOnBackdrop: true,
  closeOnEscape: true,
  busy: false,
  onSelect: undefined,
})

function resolveSize(size?: ModalSize): ModalWidth {
  switch (size) {
    case 'sm':
    case 'lg':
    case 'xl':
    case 'full':
      return size
    case 'default':
    case 'md':
    default:
      return 'md'
  }
}

export function useModal() {
  async function open(options: ModalOptions): Promise<void> {
    // Tutup dulu jika sedang terbuka, agar komponen di-render ulang.
    if (state.open) {
      state.open = false
      await nextTick()
    }

    state.title = options.title
    state.description = options.description
    state.component = markRaw(options.component)
    state.props = options.props ?? {}
    state.maxWidth = resolveSize(options.size)
    state.centered = options.centered ?? false
    state.scrollable = options.scrollable ?? true
    state.closeOnBackdrop = options.closeOnBackdrop ?? true
    state.closeOnEscape = options.closeOnEscape ?? true
    state.busy = options.busy ?? false
    state.onSelect = options.onSelect

    state.open = true
  }

  function close(): void {
    state.open = false
    state.component = null
    state.props = {}
    state.onSelect = undefined
    state.title = ''
    state.description = undefined
    state.maxWidth = 'md'
    state.centered = false
    state.scrollable = true
    state.closeOnBackdrop = true
    state.closeOnEscape = true
    state.busy = false
  }

  function setBusy(busy: boolean): void {
    state.busy = busy
  }

  async function handleSelect(value?: unknown): Promise<void> {
    const callback = state.onSelect
    if (!callback) return
    await callback(value)
  }

  return {
    state,
    open,
    close,
    setBusy,
    handleSelect,
  }
}
