interface HeldSale {
  id: number
  sale_number: string
}

interface UsePosTransactionActionsOptions {
  hasUnsupportedDraftValues: () => boolean
  canPostSale: () => boolean
  isPaymentValid: () => boolean
  isPosted: () => boolean

  createDraft: () => Promise<unknown>
  postCurrentSale: () => Promise<unknown>
  holdCurrentSale: () => Promise<unknown>
  resumeHeldTransaction: (saleId: number) => Promise<unknown>
  loadHeldTransactions: () => Promise<unknown>
  newTransaction: () => Promise<void>

  clearMessages: () => void
  setErrorMessage: (message: string) => void
  showSuccess: (message: string) => void
  showError: (error: unknown, duration?: number) => void

  playTransactionSound: () => void
  focusBarcode: () => void
  isDraft: () => boolean
  checkoutCurrentSale: () => Promise<unknown>
  cancelCurrentSale: () => Promise<unknown>
}

export function usePosTransactionActions(options: UsePosTransactionActionsOptions) {
  async function handleCreateDraft(): Promise<boolean> {
    options.clearMessages()

    try {
      await options.createDraft()
      options.showSuccess('Draft penjualan berhasil dibuat.')
      options.focusBarcode()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handlePostSale(): Promise<boolean> {
    options.clearMessages()

    if (!options.canPostSale() || !options.isPaymentValid()) {
      options.setErrorMessage('Pembayaran belum valid. Periksa metode, nominal, jatuh tempo, dan konfirmasi pembayaran.')
      return false
    }

    try {
      await options.postCurrentSale()

      options.playTransactionSound()
      options.showSuccess('Penjualan berhasil diposting.')

      await options.loadHeldTransactions()
      options.focusBarcode()

      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleCheckout(): Promise<boolean> {
    options.clearMessages()

    if (!options.isPaymentValid()) {
      options.setErrorMessage('Pembayaran belum valid. Periksa metode, nominal, jatuh tempo, dan konfirmasi pembayaran.')
      return false
    }

    try {
      const result = await options.checkoutCurrentSale() as { status?: string } | null
      if (!result) return false

      if (result.status === 'queued') {
        options.showSuccess('Transaksi tersimpan di antrean offline. Penjualan BELUM tercatat di server dan menunggu sinkronisasi.')
        options.focusBarcode()
        return true
      }

      options.playTransactionSound()
      options.showSuccess('Penjualan berhasil diposting dan dikonfirmasi server.')

      await options.loadHeldTransactions()
      options.focusBarcode()

      return true
    } catch (error) {
      options.showError(error, 0)
      return false
    }
  }

  async function handleCancelDraft(): Promise<boolean> {
    if (!options.isDraft()) return false

    options.clearMessages()

    try {
      await options.cancelCurrentSale()
      options.showSuccess('Draft dibatalkan.')
      options.focusBarcode()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleHoldSale(): Promise<boolean> {
    if (options.isPosted()) return false

    options.clearMessages()

    try {
      await options.holdCurrentSale()

      await options.loadHeldTransactions()

      options.showSuccess('Transaksi berhasil ditahan.')
      options.focusBarcode()

      return true
    } catch (error) {
      // Tetap sinkronkan daftar held.
      // Ini penting jika server sudah berhasil hold,
      // tetapi reservasi nomor berikutnya gagal.
      try {
        await options.loadHeldTransactions()
      } catch {
        // Pertahankan error utama.
      }

      options.showError(error)
      return false
    }
  }

  async function handleProcessSale(): Promise<boolean> {
    if (options.isDraft()) {
      return await handlePostSale()
    }

    if (!options.isPosted()) {
      return await handleCheckout()
    }

    return false
  }

  async function handleResumeSale(sale: HeldSale): Promise<boolean> {
    options.clearMessages()

    try {
      await options.resumeHeldTransaction(sale.id)
      options.showSuccess(`Transaksi ${sale.sale_number} berhasil dilanjutkan.`)
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleNewTransaction(): Promise<boolean> {
    try {
      options.clearMessages()

      await options.newTransaction()

      options.focusBarcode()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleRefreshHeld(): Promise<boolean> {
    try {
      await options.loadHeldTransactions()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  return {
    handleCreateDraft,
    handlePostSale,
    handleHoldSale,
    handleResumeSale,
    handleNewTransaction,
    handleRefreshHeld,
    handleProcessSale,
    handleCheckout,
    handleCancelDraft,
  }
}
