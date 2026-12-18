import { onBeforeUnmount, onMounted } from 'vue'

interface UsePosLifecycleOptions {
  handleKeyboard: (event: KeyboardEvent) => void
  handleDenominationShortcut: (event: KeyboardEvent) => void

  loadHeldTransactions: () => Promise<unknown>
  loadSaleNumber: () => Promise<unknown>

  showError: (error: unknown) => void
  focusBarcode: () => void

  rememberOrganization: () => void
  syncOrganization: () => Promise<void>
  refreshCashierShift: () => Promise<unknown>
  syncFullscreen: () => void

  hasUnsavedCart: () => boolean
}

export function usePosLifecycle(options: UsePosLifecycleOptions) {
  const onWindowFocus = (): void => {
    void options.syncOrganization().then(options.refreshCashierShift).catch(options.showError)
  }

  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!options.hasUnsavedCart()) return

    event.preventDefault()
    event.returnValue = ''
  }

  async function initialize(): Promise<void> {
    try {
      options.rememberOrganization()

      await options.syncOrganization()
      await options.refreshCashierShift()

      await options.loadSaleNumber()
      await options.loadHeldTransactions()
    } catch (error) {
      options.showError(error)
    } finally {
      options.focusBarcode()
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', options.handleKeyboard, true)
    window.addEventListener('keydown', options.handleDenominationShortcut)
    window.addEventListener('focus', onWindowFocus)
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('fullscreenchange', options.syncFullscreen)

    options.syncFullscreen()

    void initialize()
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', options.handleKeyboard, true)
    window.removeEventListener('keydown', options.handleDenominationShortcut)
    window.removeEventListener('focus', onWindowFocus)
    window.removeEventListener('beforeunload', onBeforeUnload)
    document.removeEventListener('fullscreenchange', options.syncFullscreen)
  })
}
