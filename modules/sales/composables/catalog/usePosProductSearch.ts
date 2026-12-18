import { onBeforeUnmount, watch, type Ref } from 'vue'
import type { ProductSearchResult } from '../../types/sales'
import { searchPosProducts } from '../../services/posProductSearch'

interface CartItemIdentity {
  product_id: number
  unit_id: number
}

interface UsePosProductSearchOptions {
  keyword: Ref<string>

  getCart: () => CartItemIdentity[]
  getSearchResults: () => ProductSearchResult[]
  isTransactionLocked: () => boolean

  searchProduct: () => Promise<void>
  clearSearch: () => void
  addProduct: (product: ProductSearchResult, unitId?: number) => void

  clearMessages: () => void
  showError: (error: unknown) => void
  setErrorMessage: (message: string) => void

  playSound: (type: 'duplicate' | 'success' | 'warning' | 'error') => void | Promise<void>

  focusBarcode: () => void
}

export function usePosProductSearch(options: UsePosProductSearchOptions) {
  let searchTimer: ReturnType<typeof setTimeout> | undefined

  function cancelSearchTimer(): void {
    if (searchTimer !== undefined) {
      clearTimeout(searchTimer)
      searchTimer = undefined
    }
  }

  async function handleSearch(): Promise<void> {
    if (!options.keyword.value.trim() || options.isTransactionLocked()) {
      return
    }

    try {
      await options.searchProduct()
    } catch (error) {
      options.showError(error)
    }
  }

  function handleAddProduct(product: ProductSearchResult, unitId?: number): void {
    if (options.isTransactionLocked()) {
      return
    }

    const resolvedUnitId = unitId ?? product.unit_id

    const duplicate = options.getCart().some((item) => item.product_id === product.id && item.unit_id === resolvedUnitId)

    try {
      options.clearMessages()
      options.addProduct(product, unitId)

      void options.playSound(duplicate ? 'duplicate' : 'success')

      options.clearSearch()
      options.focusBarcode()
    } catch (error) {
      void options.playSound('warning')
      options.showError(error)
    }
  }

  async function handleBarcodeEnter(): Promise<void> {
    cancelSearchTimer()

    const barcode = options.keyword.value.trim()

    if (!barcode || options.isTransactionLocked()) {
      return
    }

    try {
      const products = await searchPosProducts(barcode)
      const needle = barcode.toLowerCase()

      const baseBarcodeProduct = products.find((item) => item.barcode?.trim().toLowerCase() === needle)
      const unitBarcodeMatch = products
        .map((item) => ({
          product: item,
          unit: item.units?.find((unit) => unit.barcode?.trim().toLowerCase() === needle),
        }))
        .find((match) => Boolean(match.unit))
      const skuProduct = products.find((item) => item.sku?.trim().toLowerCase() === needle)
      const product = baseBarcodeProduct ?? unitBarcodeMatch?.product ?? skuProduct

      if (!product) {
        await options.searchProduct()

        options.setErrorMessage(
          options.getSearchResults().length
            ? 'Barcode tidak dikenali. Pilih produk dari daftar (tekan ↓ lalu Enter).'
            : 'Produk tidak ditemukan. Coba ketik nama atau SKU. Jika belum terdaftar, hubungi admin.'
        )

        void options.playSound('warning')
        return
      }

      // Barcode menggunakan satuan default dari usePosCart.
      handleAddProduct(product)
    } catch (error) {
      void options.playSound('error')
      options.showError(error)
    }
  }

  watch(options.keyword, (value) => {
    cancelSearchTimer()

    if (!value.trim()) {
      options.clearSearch()
      return
    }

    searchTimer = setTimeout(() => {
      searchTimer = undefined
      void handleSearch()
    }, 300)
  })

  onBeforeUnmount(() => {
    cancelSearchTimer()
  })

  return {
    handleAddProduct,
    handleSearch,
    handleBarcodeEnter,
    cancelSearchTimer,
  }
}
