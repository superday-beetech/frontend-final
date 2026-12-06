import type { DiscountMode } from '../../types/sales'
import { toNumber } from '../../utils/format'

interface CartRow {
  product_id: number
  unit_id: number
  discount_value?: number | string | null
  discount_amount?: number | string | null
  discount_mode?: DiscountMode | null
}

interface UsePosCartHandlersOptions {
  getCart: () => CartRow[]

  updateQuantity: (productId: number, unitId: number, quantity: number) => void

  updateUnitPrice: (productId: number, unitId: number, price: number) => void

  updateItemDiscount: (productId: number, unitId: number, mode: DiscountMode, value: number) => void

  updateItemNotes: (productId: number, unitId: number, notes: string) => void

  removeProduct: (productId: number, unitId: number) => void

  clearCart: () => void

  showError: (error: unknown) => void
}

export function usePosCartHandlers(options: UsePosCartHandlersOptions) {
  function findCartItem(productId: number, unitId: number): CartRow | undefined {
    return options.getCart().find((row) => row.product_id === productId && row.unit_id === unitId)
  }

  function handleQuantityChange(productId: number, unitId: number, value: number | null): void {
    // Jangan silent remove — minimal 1 agar user sadar.
    if (value === null || !Number.isFinite(value)) return

    guard(() => options.updateQuantity(productId, unitId, Math.max(1, value)))
  }

  function handlePriceChange(productId: number, unitId: number, value: number): void {
    if (!Number.isFinite(value) || value < 0) return

    guard(() => options.updateUnitPrice(productId, unitId, value))
  }

  function handleDiscountModeChange(productId: number, unitId: number, mode: DiscountMode): void {
    const item = findCartItem(productId, unitId)

    if (!item) return

    const raw = item.discount_value ?? item.discount_amount

    guard(() => options.updateItemDiscount(productId, unitId, mode, toNumber(raw)))
  }

  function handleDiscountChange(productId: number, unitId: number, value: number): void {
    const item = findCartItem(productId, unitId)

    if (!item) return
    if (!Number.isFinite(value) || value < 0) return

    const mode = item.discount_mode ?? 'amount'
    const normalized = mode === 'percent' ? Math.min(100, value) : value

    guard(() => options.updateItemDiscount(productId, unitId, mode, normalized))
  }

  function handleItemNoteChange(productId: number, unitId: number, value: string): void {
    guard(() => options.updateItemNotes(productId, unitId, value))
  }

  function handleRemoveProduct(productId: number, unitId: number): void {
    guard(() => options.removeProduct(productId, unitId))
  }

  function handleClearCart(): void {
    if (options.getCart().length === 0) return

    guard(() => options.clearCart())
  }

  function guard(action: () => void): void {
    try {
      action()
    } catch (error) {
      options.showError(error)
    }
  }

  return {
    handleQuantityChange,
    handlePriceChange,
    handleDiscountModeChange,
    handleDiscountChange,
    handleItemNoteChange,
    handleRemoveProduct,
    handleClearCart,
  }
}
