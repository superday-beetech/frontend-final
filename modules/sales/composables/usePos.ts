import { computed, ref, watch } from 'vue'

import { usePosCart } from './cart/usePosCart'
import { usePosAdjustments } from './pricing/usePosAdjustments'
import { usePosCalculation } from './pricing/usePosCalculation'
import { usePosPayment } from './payment/usePosPayment'
import { usePosSale } from './transaction/usePosSale'
import { posOfflineSyncService } from '../services/posOfflineSyncService'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { useAuthStore } from '@/modules/auth/stores/auth.store'

import type { SettlementMode, PaymentMethod, Sale, ProductSearchResult, PostSalePayload } from '../types/sales'

import { getToday } from '../utils/format'
import { roundMoney, toNumber } from '../utils/posMath'

// =============================================================
// OPTIONS
// =============================================================

interface ProductSearch {
  (keyword: string): Promise<ProductSearchResult[]>
}

interface UsePosOptions {
  searchProducts: ProductSearch
  getLocationId?: () => number | null
  taxRate?: number
}

// =============================================================
// COMPOSABLE
// =============================================================

export function usePos(options: UsePosOptions) {
  const organizationStore = useOrganizationStore()
  const authStore = useAuthStore()

  function offlineSearchScope(): string {
    const context = organizationStore.activeContext
    const organizationId = Number(context?.organization?.id)
    const unitId = Number(context?.unit?.id)
    const userId = Number(authStore.user?.id ?? context?.membership?.user_id)
    return [organizationId, unitId, userId].every((value) => Number.isSafeInteger(value) && value > 0)
      ? `${organizationId}:${unitId}:${userId}`
      : ''
  }

  // =========================================================
  // TRANSACTION STATE
  // =========================================================

  const selectedCustomerId = ref<number | null>(null)
  const notesState = ref('')

  const processing = ref(false)

  const currentSale = ref<Sale | null>(null)
  const isResumedSale = ref(false)

  // =========================================================
  // SEARCH STATE
  // =========================================================

  const keyword = ref('')
  const searchResults = ref<ProductSearchResult[]>([])
  const loadingSearch = ref(false)

  let searchSequence = 0

  async function searchProduct(value?: string): Promise<void> {
    const searchKeyword = (value ?? keyword.value).trim()
    const sequence = ++searchSequence

    keyword.value = searchKeyword

    if (!searchKeyword) {
      searchResults.value = []
      loadingSearch.value = false
      return
    }

    loadingSearch.value = true

    try {
      const results = await options.searchProducts(searchKeyword)

      // Abaikan hasil request yang sudah kedaluwarsa.
      if (sequence !== searchSequence) {
        return
      }

      if (!Array.isArray(results)) {
        throw new Error('Respons pencarian produk tidak valid.')
      }

      searchResults.value = results
      await posOfflineSyncService.cacheProductSearch(offlineSearchScope(), searchKeyword, results).catch(() => undefined)
    } catch (error) {
      const cached = await posOfflineSyncService.getCachedProductSearch(offlineSearchScope(), searchKeyword).catch(() => null)
      if (cached) {
        if (sequence === searchSequence) searchResults.value = cached
      } else {
        throw error
      }
    } finally {
      if (sequence === searchSequence) {
        loadingSearch.value = false
      }
    }
  }

  function clearSearch(): void {
    searchSequence++

    keyword.value = ''
    searchResults.value = []
    loadingSearch.value = false
  }

  // =========================================================
  // PAYMENT STATE
  // =========================================================

  const paymentMethod = ref<PaymentMethod | null>('cash')
  const paymentAmount = ref(0)
  const paymentAmountTouched = ref(false)
  const paymentConfirmed = ref(false)

  const settlementMode = ref<SettlementMode>('paid')

  const dueDate = ref('')
  const paymentReferenceNumber = ref('')

  const buyerName = ref('')
  const buyerPhone = ref('')
  const collateralNote = ref('')

  // =========================================================
  // EDITABILITY GUARD
  // =========================================================

  /**
   * Pembayaran boleh diedit pada draft yang sudah tersimpan.
   * Keranjang dan penyesuaian harga tidak boleh diedit karena backend
   * belum menyediakan endpoint sinkronisasi perubahan draft.
   */
  function ensureEditable(): void {
    if (processing.value) {
      throw new Error('Transaksi sedang diproses.')
    }

    if (currentSale.value && !(currentSale.value.status === 'draft' && isResumedSale.value)) {
      throw new Error('Transaksi sudah disimpan. Buat transaksi baru untuk melanjutkan.')
    }
  }

  function ensureDraftMutable(): void {
    ensureEditable()

    if (currentSale.value) {
      throw new Error(
        'Item, pelanggan, catatan, dan penyesuaian harga draft tersimpan tidak dapat diubah karena server belum menyediakan endpoint pembaruan draft.'
      )
    }
  }

  const notes = computed({
    get: () => notesState.value,
    set: (value: string) => {
      ensureDraftMutable()
      notesState.value = value
    },
  })

  // =========================================================
  // CART COMPOSABLE
  // =========================================================

  const cartState = usePosCart({
    ensureEditable: ensureDraftMutable,
  })

  const {
    cart,
    validateQuantity,
    validateStock,

    addProduct,
    updateQuantity,
    updateUnitPrice,
    updateItemDiscount,
    updateItemNotes,
    removeProduct,
  } = cartState

  // =========================================================
  // ADJUSTMENTS COMPOSABLE
  // =========================================================

  const adjustments = usePosAdjustments({
    taxRate: options.taxRate,
    ensureEditable: ensureDraftMutable,
  })

  const {
    transactionDiscountMode,
    transactionDiscountValue,

    taxMode,
    taxValue,

    additionalCharges,

    setTransactionDiscount,
    setTax,

    addAdditionalCharge,
    updateAdditionalCharge,
    removeAdditionalCharge,
  } = adjustments

  // =========================================================
  // CALCULATION COMPOSABLE
  // =========================================================

  const calculation = usePosCalculation({
    items: cart,

    transactionDiscountMode,
    transactionDiscountValue,

    taxMode,
    taxValue,

    additionalCharges,
  })

  const subtotal = computed(() => roundMoney(calculation.subtotal.value))

  const itemDiscount = computed(() => roundMoney(calculation.itemDiscount.value))

  const transactionDiscount = computed(() => roundMoney(calculation.transactionDiscount.value))

  const dpp = computed(() => roundMoney(calculation.dpp.value))

  const taxAmount = computed(() => roundMoney(calculation.taxAmount.value))

  const additionalChargesTotal = computed(() => roundMoney(calculation.additionalChargesTotal.value))

  const grandTotal = computed(() => roundMoney(calculation.grandTotal.value))

  const payableTotal = computed(() => {
    if (currentSale.value) {
      return roundMoney(toNumber(currentSale.value.total_amount))
    }

    return grandTotal.value
  })

  // =========================================================
  // PAYMENT COMPOSABLE
  // =========================================================

  const payment = usePosPayment({
    total: payableTotal,

    mode: settlementMode,
    paymentMethod,
    paymentAmount,

    dueDate,
    customerId: selectedCustomerId,

    referenceNumber: paymentReferenceNumber,
    paymentConfirmed,

    buyerName,
    buyerPhone,
    collateralNote,
  })

  // =========================================================
  // AUTO PAYMENT AMOUNT
  // =========================================================

  watch(payableTotal, (total) => {
    if (processing.value) return
    if (settlementMode.value !== 'paid') return
    if (paymentAmountTouched.value) return

    paymentAmount.value = total
  })

  const {
    appliedAmount,
    changeAmount,
    remainingAmount,
    dueDateError,
    validationErrors: paymentValidationErrors,
    isValid: isPaymentValid,
    buildPaymentData,
    payExactAmount,
    resetAmount,
    needsBuyerInfo,
  } = payment

  // =========================================================
  // PAYMENT RESET
  // =========================================================

  function resetPaymentFields(): void {
    paymentConfirmed.value = false

    paymentMethod.value = 'cash'
    paymentAmount.value = 0
    paymentAmountTouched.value = false

    settlementMode.value = 'paid'

    dueDate.value = ''
    paymentReferenceNumber.value = ''

    buyerName.value = ''
    buyerPhone.value = ''
    collateralNote.value = ''
  }

  // =========================================================
  // SALE COMPOSABLE
  // =========================================================

  const sale = usePosSale({
    getLocationId: options.getLocationId,
    cart,
    selectedCustomerId,
    notes,

    currentSale,
    processing,
    isResumedSale,

    transactionDiscountMode,
    transactionDiscountValue,

    taxMode,
    taxValue,

    calculatedTransactionDiscount: transactionDiscount,
    calculatedTaxAmount: taxAmount,

    additionalChargesTotal,
    additionalCharges,

    payment: {
      isValid: isPaymentValid,
      validationErrors: paymentValidationErrors,
      buildPaymentData,
      restorePaymentData: (data: PostSalePayload) => {
        settlementMode.value = data.settlement_mode
        paymentAmount.value = Number(data.amount_received ?? data.amount ?? 0)
        paymentAmountTouched.value = true
        paymentMethod.value = data.payment_method
        dueDate.value = data.due_date ?? ''
        paymentReferenceNumber.value = data.reference_number ?? ''
        paymentConfirmed.value = data.payment_confirmed === true
        buyerName.value = data.buyer_name ?? ''
        buyerPhone.value = data.buyer_phone ?? ''
        collateralNote.value = data.collateral_note ?? ''
      },
    },

    validateQuantity,
    validateStock,

    resetPaymentFields,
    resetAdjustments: adjustments.resetAdjustments,
    clearSearch,
  })

  const {
    isDraft,
    isPosted,
    transactionLocked,

    canCreateDraft,
    canPostSale,

    heldTransactions,
    loadingHeldTransactions,
    isOnline,
    isSyncingOfflineSales,
    offlineQueueCount,
    offlineQueueFailedCount,
    offlineQueueSyncingCount,
    offlineQueueItems,
    offlineSyncProgress,
    refreshOfflineQueue,
    syncOfflineSales,

    createDraft,
    postCurrentSale,
    newTransaction,

    checkoutCurrentSale,
    cancelCurrentSale,

    loadHeldTransactions,
    holdCurrentSale,
    resumeHeldTransaction,

    saleNumber,
    loadingSaleNumber,
    loadSaleNumber,
  } = sale

  // =========================================================
  // CART RESET
  // =========================================================

  function clearCart(): void {
    ensureEditable()

    // Transaksi yang sudah memiliki ID backend tidak boleh
    // dihapus hanya dengan membersihkan cart di frontend.
    if (currentSale.value) {
      throw new Error('Transaksi tersimpan tidak dapat dikosongkan. Gunakan Buat Transaksi Baru.')
    }

    cartState.clearCart()

    selectedCustomerId.value = null
    notes.value = ''

    resetPaymentFields()
    adjustments.resetAdjustments()

    clearSearch()
  }

  // =========================================================
  // CUSTOMER
  // =========================================================

  function setCustomer(customerId: number | string | null): void {
    ensureDraftMutable()

    if (customerId === null || customerId === '') {
      selectedCustomerId.value = null
      return
    }

    const id = Number(customerId)

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('Pelanggan tidak valid.')
    }

    selectedCustomerId.value = id
  }

  // =========================================================
  // PAYMENT INPUT
  // =========================================================

  function setPaymentAmount(amount: number): void {
    ensureEditable()

    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('Nominal pembayaran tidak valid.')
    }

    paymentAmount.value = roundMoney(amount)
    paymentAmountTouched.value = true
  }

  function setPaymentMethod(method: PaymentMethod | null): void {
    ensureEditable()

    if (paymentMethod.value !== method) {
      paymentConfirmed.value = false
    }

    paymentMethod.value = method
  }

  function setPaymentConfirmed(value: boolean): void {
    ensureEditable()

    paymentConfirmed.value = value
  }

  function setSettlementMode(mode: SettlementMode): void {
    ensureEditable()

    paymentConfirmed.value = false
    settlementMode.value = mode

    if (mode === 'paid') {
      dueDate.value = ''
      paymentMethod.value ??= 'cash'

      paymentAmountTouched.value = false

      payExactAmount()

      return
    }

    if (!dueDate.value) {
      dueDate.value = getToday()
    }

    if (mode === 'partial') {
      paymentMethod.value ??= 'cash'
      return
    }

    paymentAmount.value = 0
    paymentMethod.value = null
    paymentAmountTouched.value = false
  }

  function setDueDate(value: string): void {
    ensureEditable()

    dueDate.value = value
  }

  function setPaymentReferenceNumber(value: string): void {
    ensureEditable()

    paymentReferenceNumber.value = value
  }

  function payExact(): void {
    ensureEditable()

    paymentAmountTouched.value = false
    payExactAmount()
  }

  function resetPaymentAmount(): void {
    ensureEditable()

    if (settlementMode.value === 'paid') {
      paymentAmountTouched.value = false
      payExactAmount()
      return
    }

    resetAmount()
  }

  // =========================================================
  // PUBLIC API
  // =========================================================

  return {
    // State
    cart,
    keyword,
    searchResults,
    selectedCustomerId,

    paymentMethod,
    paymentAmount,
    notes,

    loadingSearch,
    processing,
    currentSale,

    // Transaction state
    isDraft,
    isPosted,
    transactionLocked,

    canCreateDraft,
    canPostSale,

    // Calculation state
    transactionDiscountMode,
    transactionDiscountValue,

    taxMode,
    taxValue,

    additionalCharges,

    subtotal,
    itemDiscount,
    transactionDiscount,
    dpp,
    taxAmount,
    additionalChargesTotal,
    grandTotal,
    payableTotal,

    // Payment state
    settlementMode,
    dueDate,
    dueDateError,

    paymentReferenceNumber,
    paymentConfirmed,

    isPaymentValid,

    appliedAmount,
    changeAmount,
    remainingAmount,

    // Search
    searchProduct,
    clearSearch,

    // Cart
    addProduct,
    updateQuantity,
    updateUnitPrice,
    updateItemDiscount,
    updateItemNotes,
    removeProduct,
    clearCart,

    // Customer
    setCustomer,

    // Discount / tax
    setTransactionDiscount,
    setTax,

    // Additional charges
    addAdditionalCharge,
    updateAdditionalCharge,
    removeAdditionalCharge,

    // Payment actions
    setPaymentAmount,
    setPaymentMethod,
    setPaymentConfirmed,
    setSettlementMode,
    setDueDate,
    setPaymentReferenceNumber,

    payExact,
    resetPaymentAmount,

    buyerName,
    buyerPhone,
    collateralNote,
    needsBuyerInfo,

    // Transaction actions
    createDraft,
    postCurrentSale,
    checkoutCurrentSale,
    cancelCurrentSale,
    newTransaction,

    // Held transactions
    heldTransactions,
    loadingHeldTransactions,

    // Offline-first POS synchronization
    isOnline,
    isSyncingOfflineSales,
    offlineQueueCount,
    offlineQueueFailedCount,
    offlineQueueSyncingCount,
    offlineQueueItems,
    offlineSyncProgress,
    refreshOfflineQueue,
    syncOfflineSales,

    loadHeldTransactions,
    holdCurrentSale,
    resumeHeldTransaction,

    // Sale number
    saleNumber,
    loadingSaleNumber,
    loadSaleNumber,
  }
}
