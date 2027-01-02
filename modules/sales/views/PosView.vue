<script setup lang="ts">
import '../styles/pos.css'
import PosIcon from '../components/pos/shared/PosIcon.vue'

import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import prescriptionService from '@/modules/pharmacy/patient/services/prescriptionService'

import CustomerAutocomplete from '../components/pos/customer/posCustomerAutocomplete.vue'
import PosAdditionalCharges from '../components/pos/transaction/PosAdditionalCharges.vue'
import PosCart from '../components/pos/transaction/PosCart.vue'
import PosDiscountInput from '../components/pos/shared/PosDiscountInput.vue'
import type { DockItem } from '../composables/menu/usePosMenus.ts'
import PosHeldTransactions from '../components/pos/transaction/PosHeldTransactions.vue'
import PosSyncOrdersModal from '../components/pos/transaction/PosSyncOrdersModal.vue'
import PosMenuBar from '../components/pos/layout/PosMenuBar.vue'
import PosShortcutHelp from '../components/pos/layout/PosShortcutHelp.vue'
import PosSummary from '../components/pos/transaction/PosSummary.vue'
import PosTaxInput from '../components/pos/transaction/PosTaxInput.vue'
// import PosTotalPanel from '../components/pos/PosTotalPanel.vue'
import PosTransactionNotes from '../components/pos/transaction/PosTransactionNotes.vue'
import PosDock from '../components/pos/layout/PosDock.vue'
import PosReceipt from '../components/pos/receipt/PosReceipt.vue'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'

import { usePos } from '../composables/usePos.ts'
import { usePosAdditionalCharges } from '../composables/pricing/usePosAdditionalCharges.ts'
import { usePosCartHandlers } from '../composables/cart/usePosCartHandlers.ts'
import { usePosDelight } from '../composables/ui/usePosDelight.ts'
import { usePosDisplay } from '../composables/ui/usePosDisplay.ts'
import { usePosDock, type DockEdge } from '../composables/ui/usePosDock.ts'
import { usePosFeedback } from '../composables/ui/usePosFeedback.ts'
import { usePosHost } from '../composables/ui/usePosHost.ts'
import { usePosKeyboard } from '../composables/ui/usePosKeyboard.ts'
import { usePosLifecycle } from '../composables/usePosLifecycle.ts'
import { usePosMenuActions } from '../composables/menu/usePosMenuActions.ts'
import { usePosMenus } from '../composables/menu/usePosMenus.ts'
import { usePosNavigation } from '../composables/menu/usePosNavigation.ts'
import { usePosPaymentHandlers } from '../composables/payment/usePosPaymentHandlers.ts'
import { usePosPaymentInfo } from '../composables/payment/usePosPaymentInfo.ts'
import { usePosProductSearch } from '../composables/catalog/usePosProductSearch.ts'
import { searchPosProducts } from '../services/posProductSearch'
import { usePosSections } from '../composables/ui/usePosSections.ts'
import { usePosSession } from '../composables/session/usePosSession.ts'
import { usePosSettingsDialogs } from '../composables/ui/usePosSettingsDialogs.ts'
import { usePosSound } from '../composables/ui/usePosSound.ts'
import { usePosTransactionActions } from '../composables/transaction/usePosTransactionActions.ts'
import { usePosTransactionAdjustments } from '../composables/pricing/usePosTransactionAdjustments.ts'
import { usePosShortcutHelp } from '../composables/ui/usePosShortcutHelp.ts'
import { usePosTransactionState } from '../composables/transaction/usePosTransactionState.ts'
import BaseCard from '@/shared/components/ui/form/BaseCard.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'

// Modal & Tipe
import PosModal from '../components/pos/shared/PosModal.vue'
import ModalTransactions from '../components/pos/transaction/ModalTransactions.vue'
import HistoryView from './HistoryView.vue'
import PosCard from '../components/pos/shared/PosCard.vue'

import PosQuickActions from '../components/pos/quick-actions/PosQuickActions.vue'
import PosPriceCheckModal from '../components/pos/quick-actions/PosPriceCheckModal.vue'
import PosPromoModal from '../components/pos/quick-actions/PosPromoModal.vue'
import PosOpenShiftModal from '../components/pos/quick-actions/PosOpenShiftModal.vue'
import PosCloseShiftModal from '../components/pos/quick-actions/PosCloseShiftModal.vue'
import PosShiftReportModal from '../components/pos/quick-actions/PosShiftReportModal.vue'
import PosClosedShiftReceiptModal from '../components/pos/quick-actions/PosClosedShiftReceiptModal.vue'

import ExpenseFormModal from '@/modules/finance/views/ExpenseFormModal.vue'
import { useModal } from '@/shared/composables/useModal'
import { useToast } from '@/shared/composables/useToast'
import financeService from '@/modules/finance/services/financeService'
import type { ExpensePayload } from '@/modules/finance/types/finance'
import type { Sale } from '../types/sales.ts'
import cashierService, { type CashierShift } from '../services/cashierService'

defineOptions({ name: 'PosView' })

const route = useRoute()
const router = useRouter()
const pendingPrescriptionId = ref<number | null>(null)
const pendingPrescriptionSaleId = ref<number | null>(null)
const modalStore = useModal()
const toast = useToast()
const showHeldTransactions = ref(false)
const showSalesHistory = ref(false)
const showSyncOrders = ref(false)
const showReceipt = ref(false)
const receiptAutoPrint = ref(false)
const receiptPaperWidth = ref<'58' | '80'>('80')
const receiptTemplateId = ref<number | null>(null)
const receiptCopies = ref(1)

async function openReceipt(autoPrint = false): Promise<void> {
  if (!currentSale.value || currentSale.value.status !== 'posted') {
    toast.warning('Struk hanya tersedia untuk transaksi yang sudah dikonfirmasi server.')
    return
  }

  try {
    const loaded = await printerConfigurationService.loadDevice()
    const preferences = loaded.configuration.pos
    if (preferences) {
      receiptPaperWidth.value = preferences.paperWidth
      receiptTemplateId.value = preferences.templateId
      receiptCopies.value = preferences.copies
      receiptAutoPrint.value = autoPrint && preferences.autoPrint
    } else if (localStorage.getItem('acn.printer.pos-legacy-migrated.v1') !== '1') {
      const raw = JSON.parse(localStorage.getItem('pos.printer') ?? '{}') as Record<string, unknown>
      receiptPaperWidth.value = raw.paperWidth === '58' ? '58' : '80'
      const selectedTemplateId = Number(raw.templateId)
      receiptTemplateId.value = Number.isSafeInteger(selectedTemplateId) && selectedTemplateId > 0 ? selectedTemplateId : null
      receiptCopies.value = Math.min(5, Math.max(1, Math.trunc(Number(raw.copies) || 1)))
      receiptAutoPrint.value = autoPrint && raw.autoPrint === true
    } else {
      receiptPaperWidth.value = '80'
      receiptTemplateId.value = null
      receiptCopies.value = 1
      receiptAutoPrint.value = false
    }
  } catch {
    receiptPaperWidth.value = '80'
    receiptTemplateId.value = null
    receiptCopies.value = 1
    receiptAutoPrint.value = false
  }
  showReceipt.value = true
}
const cashierShift = ref<CashierShift | null>(null)
const cashierShiftLoading = ref(false)
const cashierShiftInitialized = ref(false)

async function refreshCashierShift(): Promise<void> {
  cashierShiftLoading.value = true
  try {
    const response = await cashierService.getCurrent()
    cashierShift.value = response.shift
  } catch (error) {
    console.error('[POS] Gagal memuat shift kasir:', error)
    cashierShift.value = null
  } finally {
    cashierShiftLoading.value = false
    cashierShiftInitialized.value = true
  }
}

type PosShortcut =
  'new-transaction' | 'cash-out' | 'promo' | 'price-check' | 'open-shift' | 'close-shift' | 'shift-report' | 'hold-transaction' | 'held-transactions' | 'sales-history' | 'cancel-transaction'
function openCashOut(): void {
  if (!cashierShiftInitialized.value) {
    toast.info('Tunggu sampai status shift kasir selesai dimuat.')
    return
  }
  if (!cashierShift.value) {
    toast.warning('Buka shift kasir terlebih dahulu sebelum mencatat kas keluar.')
    return
  }
  // Nomor pengeluaran mengikuti pola yang sudah digunakan
  // pada modul Finance. Backend tetap menjadi sumber pencatatan.
  const expenseNumber = `EXP-${new Date()
    .toISOString()
    .replace(/[-:TZ.]/g, '')
    .slice(0, 14)}`

  modalStore.open({
    title: 'Catat Kas Keluar',
    component: ExpenseFormModal,
    size: 'lg',
    centered: true,
    props: {
      expenseNumber,
    },
    onSelect: async (value: unknown) => {
      const payload = value as ExpensePayload

      try {
        await financeService.createExpense({ ...payload, cashier_shift_id: cashierShift.value?.id ?? null })

        toast.success('Pengeluaran berhasil dicatat.')
      } catch (error) {
        console.error('[POS] Create expense failed:', error)
        toast.error('Gagal mencatat pengeluaran.')
      }
    },
  })
}

function openPriceCheck(): void {
  modalStore.open({
    title: 'Cek Harga Produk',
    component: PosPriceCheckModal,
    size: 'xl',
    centered: true,
  })
}

function openPromo(): void {
  modalStore.open({
    title: 'Promo',
    component: PosPromoModal,
    size: 'lg',
    centered: true,
  })
}

function openShift(): void {
  if (!cashierShiftInitialized.value) {
    toast.info('Tunggu sampai status shift kasir selesai dimuat.')
    return
  }
  if (cashierShift.value) {
    toast.warning('Shift kasir masih terbuka.')
    return
  }
  modalStore.open({
    title: 'Buka Shift Kasir',
    component: PosOpenShiftModal,
    size: 'lg',
    centered: true,
    onSelect: async () => {
      await refreshCashierShift()
      toast.success('Shift kasir berhasil dibuka.')
    },
  })
}

function openShiftReport(): void {
  modalStore.open({
    title: 'Laporan Kasir & Stok Harian',
    component: PosShiftReportModal,
    size: 'xl',
    centered: true,
  })
}

function closeShift(): void {
  if (!cashierShiftInitialized.value) {
    toast.info('Tunggu sampai status shift kasir selesai dimuat.')
    return
  }
  if (!cashierShift.value) {
    toast.warning('Tidak ada shift kasir yang sedang terbuka.')
    return
  }
  modalStore.open({
    title: 'Tutup Shift Kasir',
    component: PosCloseShiftModal,
    size: 'lg',
    centered: true,
    props: { shift: cashierShift.value },
    onSelect: async (value: unknown) => {
      const closedShift = value as CashierShift
      cashierShift.value = null
      const difference = Number(closedShift?.cash_difference ?? 0)
      if (difference === 0) {
        toast.success('Shift ditutup. Kas aktual sesuai dengan kas seharusnya.')
      } else {
        toast.warning(`Shift ditutup dengan selisih kas Rp ${Math.abs(difference).toLocaleString('id-ID')}.`)
      }
      if (closedShift?.id) {
        modalStore.open({
          title: 'Laporan Penutupan Shift',
          component: PosClosedShiftReceiptModal,
          size: 'lg',
          centered: true,
          props: { shift: closedShift },
        })
      }
    },
  })
}

async function openHeldTransactions(): Promise<void> {
  showHeldTransactions.value = true
  await handleRefreshHeld()
}

async function openOfflineSync(): Promise<void> {
  await refreshOfflineQueue()
  showSyncOrders.value = true
}

async function handleOfflineSync(): Promise<void> {
  if (isSyncingOfflineSales.value) return

  if (!isOnline.value || !navigator.onLine) {
    toast.warning('Perangkat sedang offline. Transaksi tetap aman di antrean lokal dan akan dikirim saat koneksi pulih.')
    return
  }

  try {
    const result = await syncOfflineSales()
    await refreshOfflineQueue()
    if (result.failed > 0) {
      toast.warning(`${result.synced} transaksi tersinkron. ${result.failed} transaksi perlu diperiksa; ${result.errors[0] ?? 'antrean gagal tetap tersimpan.'}`)
    } else if (result.pending > 0) {
      toast.info(`${result.synced} transaksi tersinkron. ${result.pending} transaksi masih menunggu.`)
    } else if (result.synced > 0) {
      toast.success(`${result.synced} transaksi offline berhasil disinkronkan ke server.`)
    } else {
      toast.info('Tidak ada transaksi offline yang perlu disinkronkan.')
    }
  } catch (error) {
    showError(error)
  }
}

async function handleCancelTransaction(): Promise<void> {
  if (processing.value || isPosted.value) {
    toast.warning('Transaksi yang sudah diposting tidak dapat dibatalkan dari POS. Gunakan proses retur.')
    return
  }

  if (!cart.value.length && !currentSale.value) {
    toast.info('Tidak ada transaksi aktif untuk dibatalkan.')
    return
  }

  const confirmation = window.confirm(
    isDraft.value
      ? 'Batalkan draft transaksi ini? Data draft akan dibatalkan dan tidak dapat dipulihkan.'
      : 'Kosongkan transaksi yang sedang berjalan? Semua item dan penyesuaian pada keranjang akan dihapus.',
  )
  if (!confirmation) return

  const wasDraft = isDraft.value
  const cancelled = wasDraft
    ? await handleCancelDraft()
    : await handleNewTransaction()

  if (cancelled) {
    showTransactionModal.value = false
    pendingPrescriptionId.value = null
    pendingPrescriptionSaleId.value = null
    if (!wasDraft) toast.success('Transaksi aktif berhasil dibatalkan.')
  }
}

async function handleQuickAction(action: PosShortcut): Promise<void> {
  switch (action) {
    case 'new-transaction':
      if (processing.value || !isPosted.value) return
      await handleNewTransaction()
      break

    case 'cash-out':
      openCashOut()
      break

    case 'promo':
      openPromo()
      break

    case 'price-check':
      openPriceCheck()
      break

    case 'open-shift':
      openShift()
      break

    case 'close-shift':
      closeShift()
      break

    case 'shift-report':
      openShiftReport()
      break
    case 'hold-transaction':
      void handleHoldSale()
      break

    case 'held-transactions':
      await openHeldTransactions()
      break

    case 'sales-history':
      showSalesHistory.value = true
      break

    case 'cancel-transaction':
      await handleCancelTransaction()
      break
  }
}

/* INFRASTRUKTUR UI */
const host = usePosHost()
const showTransactionModal = ref(false)
const paymentInfo = usePosPaymentInfo()
const { message, errorMessage, clearMessages, showError, showSuccess } = usePosFeedback()
const { soundEnabled, play: playPosSound, toggle: togglePosSound } = usePosSound()
const { dock, toggleDock, moveDock, toggleDockVisibility, moveDockCorner, closeDock } = usePosDock()
const { isFullscreen, compactHeader, syncFullscreen, toggleFullscreen, toggleCompact } = usePosDisplay({
  notifyWarning: (text) => host.notify('warning', text),
})
const identityMode = ref<'inline' | 'dropdown'>('dropdown')
const posLocationId = ref<number | null>(null)
const searchPosProductsAtLocation = (keyword: string) => searchPosProducts(keyword, posLocationId.value ?? undefined)
const { shortcutHelp, toggleShortcutHelp, setShortcutHelp } = usePosShortcutHelp()

/* SEKSI HALAMAN & FOKUS */
const {
  setCustomerSection,
  setCartSection,
  setDiscountSection,
  setChargesSection,
  focusBarcode,
  focusCustomer,
  focusCart,
  focusPayment,
  focusPaymentAmount,
  openAdjustTab,
} = usePosSections()

/* STATE & LOGIKA TRANSAKSI */
const {
  cart,
  keyword,
  searchResults,
  selectedCustomerId,
  paymentMethod,
  paymentAmount,
  notes,
  transactionDiscountMode,
  transactionDiscountValue,
  taxMode,
  taxValue,
  additionalCharges,
  settlementMode,
  dueDate,
  paymentReferenceNumber,
  subtotal,
  itemDiscount,
  transactionDiscount,
  dpp,
  taxAmount,
  additionalChargesTotal,
  grandTotal,
  payableTotal,
  appliedAmount,
  changeAmount,
  remainingAmount,
  loadingSearch,
  processing,
  currentSale,
  isDraft,
  isPosted,
  transactionLocked,
  canPostSale,
  searchProduct,
  clearSearch,
  addProduct,
  updateQuantity,
  updateUnitPrice,
  updateItemDiscount,
  updateItemNotes,
  removeProduct,
  clearCart,
  setCustomer,
  setPaymentAmount,
  setPaymentMethod,
  setTransactionDiscount,
  setTax,
  addAdditionalCharge,
  updateAdditionalCharge,
  removeAdditionalCharge,
  setSettlementMode,
  setDueDate,
  setPaymentReferenceNumber,
  payExact,
  resetPaymentAmount,
  createDraft,
  postCurrentSale,
  checkoutCurrentSale,
  cancelCurrentSale,
  newTransaction,
  heldTransactions,
  loadingHeldTransactions,
  loadHeldTransactions,
  holdCurrentSale,
  resumeHeldTransaction,
  paymentConfirmed,
  isPaymentValid,
  dueDateError,
  setPaymentConfirmed,
  buyerName,
  buyerPhone,
  collateralNote,
  needsBuyerInfo,
  saleNumber,
  loadingSaleNumber,
  loadSaleNumber,
  isOnline,
  isSyncingOfflineSales,
  offlineQueueCount,
  offlineQueueFailedCount,
  offlineQueueItems,
  offlineSyncProgress,
  refreshOfflineQueue,
  syncOfflineSales,
} = usePos({ searchProducts: searchPosProductsAtLocation, getLocationId: () => posLocationId.value })

const { hasUnsavedCart, hasUnsupportedDraftValues, saleStatus, settlementLabel } = usePosTransactionState({
  cart,
  isDraft,
  isPosted,
  additionalChargesTotal,
  settlementMode,
})
async function loadApprovedPrescription(): Promise<void> {
  const prescriptionId = Number(route.query.prescription_id)
  if (!Number.isSafeInteger(prescriptionId) || prescriptionId < 1) return
  if (cart.value.length || currentSale.value) {
    toast.warning('Keranjang POS tidak kosong. Selesaikan transaksi sebelum memuat resep.')
    return
  }
  try {
    const response = await prescriptionService.detail(prescriptionId)
    const prescription = response.data?.data
    if (!prescription || prescription.status !== 'reviewed') {
      throw new Error('Resep tidak ditemukan atau belum disetujui apoteker.')
    }
    if (!Array.isArray(prescription.items) || !prescription.items.length) {
      throw new Error('Resep tidak memiliki item obat.')
    }
    for (const rxItem of prescription.items) {
      const results = await searchPosProducts(rxItem.sku || rxItem.product_name, posLocationId.value ?? undefined)
      const product = results.find(item => Number(item.id) === Number(rxItem.product_id))
      if (!product) throw new Error(`Produk ${rxItem.product_name} tidak tersedia di lokasi POS aktif.`)
      addProduct(product, Number(rxItem.unit_id))
      updateQuantity(product.id, Number(rxItem.unit_id), Number(rxItem.quantity))
      if (rxItem.dosage_instruction || rxItem.usage_instruction) {
        updateItemNotes(product.id, Number(rxItem.unit_id), [rxItem.dosage_instruction, rxItem.usage_instruction].filter(Boolean).join(' · '))
      }
    }
    notes.value = [`Resep: ${prescription.prescription_number}`, `Pasien: ${prescription.patient_name}`, prescription.notes].filter(Boolean).join(' | ')
    pendingPrescriptionId.value = prescriptionId
    pendingPrescriptionSaleId.value = null
    toast.success('Item resep berhasil dimuat ke keranjang POS. Periksa kembali sebelum pembayaran.')
    await router.replace({ path: route.path, query: {} })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat resep ke POS.')
    await router.replace({ path: route.path, query: {} })
  }
}

onMounted(async () => {
  try {
    await loadSaleNumber()
    void loadHeldTransactions().catch((error) => {
      console.warn('[POS] Gagal memuat jumlah transaksi tertahan:', error)
    })
    await loadApprovedPrescription()
  } catch (error) {
    console.error('Gagal menginisialisasi POS:', error)
  }
})
const canCheckout = computed(() => cart.value.length > 0 && isPaymentValid.value && !processing.value)

function handlePosLocationChange(value: number | null): void {
  if (processing.value || cart.value.length > 0 || currentSale.value) return
  posLocationId.value = value
  clearSearch()
}
const { clockTime, greeting, cartFlash } = usePosDelight(subtotal)

/* SESI, NAVIGASI, DIALOG */
const { cashierName, cashierTitle, workspaceLabel, rememberOrganization, syncOrganization, signOut } = usePosSession({
  notifyWarning: (text) => host.notify('warning', text),
})
const { goToDashboard, openPage, openUrl, handleLogout } = usePosNavigation({
  hasUnsavedCart: () => hasUnsavedCart.value,
  signOut,
  notifyError: (text) => host.notify('error', text),
})
const { openPrinterSettings, openPosSettings, openPaymentSettings } = usePosSettingsDialogs(host)

/* HANDLERS */
const { handleAddProduct, handleSearch, handleBarcodeEnter } = usePosProductSearch({
  keyword,
  getCart: () => cart.value,
  getSearchResults: () => searchResults.value,
  isTransactionLocked: () => transactionLocked.value,
  searchProduct,
  clearSearch,
  addProduct,
  clearMessages,
  showError,
  setErrorMessage: (text) => {
    errorMessage.value = text
  },
  playSound: playPosSound,
  focusBarcode,
})

const {
  handleQuantityChange,
  handlePriceChange,
  handleDiscountModeChange,
  handleDiscountChange,
  handleItemNoteChange,
  handleRemoveProduct,
  handleClearCart,
} = usePosCartHandlers({
  getCart: () => cart.value,
  updateQuantity,
  updateUnitPrice,
  updateItemDiscount,
  updateItemNotes,
  removeProduct,
  clearCart,
  showError,
})

const { handleTransactionDiscountMode, handleTransactionDiscountValue, handleTaxMode, handleTaxValue } = usePosTransactionAdjustments({
  getTransactionDiscountMode: () => transactionDiscountMode.value,
  getTransactionDiscountValue: () => transactionDiscountValue.value,
  getTaxMode: () => taxMode.value,
  getTaxValue: () => taxValue.value,
  setTransactionDiscount,
  setTax,
})

const { addCharge, updateCharge, removeCharge } = usePosAdditionalCharges({
  addAdditionalCharge,
  updateAdditionalCharge,
  removeAdditionalCharge,
  showError,
})

const { handlePaymentAmount, handleExactPayment, handleResetPayment } = usePosPaymentHandlers({
  getSettlementMode: () => settlementMode.value,
  setSettlementMode,
  setPaymentAmount,
  setPaymentMethod,
  setDueDate,
  setPaymentReferenceNumber,
  payExact,
  resetPaymentAmount,
  setPaymentConfirmed,
})

const { handleProcessSale, handleHoldSale, handleResumeSale, handleNewTransaction, handleRefreshHeld, handleCancelDraft } = usePosTransactionActions({
  hasUnsupportedDraftValues: () => hasUnsupportedDraftValues.value,
  isDraft: () => isDraft.value,
  canPostSale: () => canPostSale.value,
  isPaymentValid: () => isPaymentValid.value,
  isPosted: () => isPosted.value,
  createDraft,
  checkoutCurrentSale,
  cancelCurrentSale,
  postCurrentSale,
  holdCurrentSale,
  resumeHeldTransaction,
  loadHeldTransactions,
  newTransaction,
  clearMessages,
  setErrorMessage: (text) => {
    errorMessage.value = text
  },
  showSuccess,
  showError,
  playTransactionSound: () => void playPosSound('transaction'),
  focusBarcode,
})

function handleCustomerChange(customerId: number | null): void {
  try {
    setCustomer(customerId)
  } catch (error) {
    showError(error)
  }
}

function handleBuyerNameUpdate(value: string): void {
  buyerName.value = value
}

function handleBuyerPhoneUpdate(value: string): void {
  buyerPhone.value = value
}

function handleCollateralNoteUpdate(value: string): void {
  collateralNote.value = value
}

/* KEYBOARD, MENU, DOCK */
const { handleKeyboard, handleDenominationShortcut } = usePosKeyboard({
  hostIsOpen: () => host.isOpen(),
  isProcessing: () => processing.value,
  isPosted: () => isPosted.value,
  getSettlementMode: () => settlementMode.value,
  getPaymentMethod: () => paymentMethod.value,
  setShortcutHelp,
  focusBarcode,
  focusCustomer,
  focusCart,
  focusPayment,
  focusPaymentAmount,
  openAdjustTab,
  handleResetPayment,
  handleExactPayment,
  handlePaymentAmount,
  handleHoldSale: async () => {
    await handleHoldSale()
  },
  handleNewTransaction: async () => {
    await handleNewTransaction()
  },
  openTransactionModal,

  handleF12: async () => {
    if (!showTransactionModal.value) {
      openTransactionModal()
      return
    }

    if (!canCheckout.value || processing.value || isPosted.value) {
      return
    }

    await handleTransactionModalAction('process')
  },
})

function openPosPage(id: string, query?: Record<string, string>): void {
  if (id === 'page-sales') {
    showSalesHistory.value = true
    return
  }

  openPage(id, query)
}

const { runAction } = usePosMenuActions({
  handleNewTransaction: async () => {
    await handleNewTransaction()
  },
  handleHoldSale: async () => {
    await handleHoldSale()
  },
  handleProcessSale: async () => {
    await handleProcessSale()
  },
  handleRefreshHeld,
  focusBarcode,
  focusCustomer,
  focusCart,
  openAdjustTab,
  focusPaymentAmount,
  handleExactPayment,
  handleResetPayment,
  toggleSound: togglePosSound,
  toggleDock,
  toggleDockVisibility,
  moveDock,
  moveDockCorner: (corner) => moveDockCorner(corner),
  closeDock,
  toggleShortcutHelp,
  showAbout: () => showSuccess(`Point of Sale · ${workspaceLabel.value || 'ACN'}`),
  openPrinterSettings,
  openPosSettings,
  openPaymentSettings,
  toggleFullscreen,
  toggleCompact,
  handleLogout,
  openPage: openPosPage,
  openUrl,
})

// const isTransactionLockedSale = computed(() => loadingSaleNumber.value || processing.value || !!currentSale.value)

const { menus, dockItems } = usePosMenus({
  dock,
  isSoundEnabled: () => soundEnabled.value,
  isFullscreen: () => isFullscreen.value,
  isCompact: () => compactHeader.value,
  identityMode: () => identityMode.value,
  cashierName: () => cashierName.value,
  settlementMode: () => settlementMode.value,
  isDraft: () => isDraft.value,
  isPosted: () => isPosted.value,
  isProcessing: () => processing.value,
})

function onDockMove(edge: DockEdge, offset: number): void {
  moveDock(edge, offset)
}

function onDockAction(item: DockItem): void {
  runAction(item.id, true)
  closeDock()
}

function onDockCorner(corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'): void {
  // Panggil fungsi dari usePosDock yang mengubah state dock.position
  moveDockCorner(corner)
}

const showTransactionNotes = ref(false)
const showAdditionalCharges = ref(false)

usePosLifecycle({
  handleKeyboard,
  handleDenominationShortcut,
  loadHeldTransactions,
  loadSaleNumber,
  showError,
  focusBarcode,
  rememberOrganization,
  syncOrganization,
  refreshCashierShift,
  syncFullscreen,
  hasUnsavedCart: () => hasUnsavedCart.value,
})

function openTransactionModal(): void {
  if (!cart.value.length || processing.value || isPosted.value) return
  if (!cashierShiftInitialized.value) {
    toast.info('Status shift kasir sedang dimuat. Coba lagi sebentar.')
    return
  }
  if (!cashierShift.value) {
    toast.warning('Buka shift kasir terlebih dahulu sebelum memproses pembayaran.')
    openShift()
    return
  }
  showTransactionModal.value = true
}

function handleResumeHeldSale(sale: Sale): void {
  showHeldTransactions.value = false
  handleResumeSale(sale)
}

async function linkPendingPrescription(): Promise<boolean> {
  if (!pendingPrescriptionId.value) return true
  // Capture the original posted sale ID once. A retry must never attach the
  // prescription to a later transaction after the cashier starts a new sale.
  if (pendingPrescriptionSaleId.value === null && isPosted.value && currentSale.value?.id) {
    pendingPrescriptionSaleId.value = Number(currentSale.value.id)
  }
  if (!pendingPrescriptionSaleId.value) return false
  try {
    await prescriptionService.dispense(pendingPrescriptionId.value, pendingPrescriptionSaleId.value)
    pendingPrescriptionId.value = null
    pendingPrescriptionSaleId.value = null
    toast.success('Transaksi berhasil dikaitkan dengan resep.')
    return true
  } catch (error) {
    console.error('[POS] Prescription link failed:', error)
    toast.warning('Penjualan sudah berhasil, tetapi pengaitan resep belum selesai. Gunakan tombol coba lagi.')
    return false
  }
}

async function handleTransactionModalAction(action: 'process' | 'hold' | 'close'): Promise<void> {
  if (processing.value) return

  if (action === 'close') {
    showTransactionModal.value = false
    return
  }

  if (action === 'process') {
    const succeeded = await handleProcessSale()
    if (isPosted.value && pendingPrescriptionId.value) {
      await linkPendingPrescription()
    }
    if (isPosted.value) {
      showTransactionModal.value = false
      if (succeeded) openReceipt(true)
    } else if (cart.value.length === 0) {
      showTransactionModal.value = false
    }
    return
  }

  if (action === 'hold') {
    await handleHoldSale()
    if (cart.value.length === 0) {
      showTransactionModal.value = false
    }
  }
}
</script>

<template>
  <div class="pos-page flex h-full min-h-0 flex-col gap-2">
    <!-- HEADER / MENU -->
    <PosMenuBar
      :menus="menus"
      :clock="clockTime"
      :greeting="greeting"
      :cashier-name="cashierName"
      :workspace="workspaceLabel"
      :user-title="cashierTitle"
      :identity-mode="identityMode"
      :fullscreen="isFullscreen"
      :compact="compactHeader"
      :sound-enabled="soundEnabled"
      :sale-number="currentSale?.sale_number ?? saleNumber"
      :status="saleStatus"
      :processing="processing"
      :loading-held="loadingHeldTransactions"
      :location-id="posLocationId"
      :location-disabled="processing || cart.length > 0 || !!currentSale"
      :can-hold="!isPosted"
      :can-new="isPosted"
      @back="goToDashboard"
      @new-transaction="handleNewTransaction"
      @hold-transaction="handleHoldSale"
      @refresh="handleRefreshHeld"
      @toggle-sound="togglePosSound"
      @toggle-shortcuts="shortcutHelp = !shortcutHelp"
      @action="runAction"
      @update-location="handlePosLocationChange"
    />

    <div
      v-if="cashierShift"
      class="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
    >
      <PosIcon name="clock-3" :size="14" />
      <strong>Shift {{ cashierShift.shift_number }}</strong>
      <span class="text-emerald-800">Mulai {{ cashierShift.opened_at }}</span>
      <span class="text-emerald-800">Saldo awal Rp {{ Number(cashierShift.opening_cash).toLocaleString('id-ID') }}</span>
      <span class="ml-auto font-semibold">SHIFT AKTIF</span>
      <button type="button" class="rounded-md border border-emerald-300 px-2 py-1 font-semibold hover:bg-emerald-100" @click="closeShift">Tutup shift</button>
    </div>
    <div
      v-else-if="cashierShiftInitialized && !cashierShiftLoading"
      class="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
    >
      <PosIcon name="circle-alert" :size="14" />
      <span class="flex-1">Belum ada shift aktif. Buka shift sebelum memproses pembayaran POS.</span>
      <button type="button" class="rounded-md bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700" @click="openShift">Buka shift</button>
    </div>
    <div v-else class="shrink-0 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Memuat status shift kasir…</div>

    <PosShortcutHelp :visible="shortcutHelp" @close="shortcutHelp = false" />

    <!-- NOTIFIKASI -->
    <div v-if="message || errorMessage" class="flex flex-col gap-1.5 shrink-0">
      <div
        v-if="message"
        class="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
        role="status"
      >
        <PosIcon name="circle-check" :size="14" />
        <span class="min-w-0 flex-1">{{ message }}</span>
        <button type="button" aria-label="Tutup pesan" @click="message = ''">
          <PosIcon name="x" :size="14" />
        </button>
      </div>

      <div
        v-if="errorMessage"
        class="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        role="alert"
      >
        <PosIcon name="circle-alert" :size="14" />
        <span class="min-w-0 flex-1">{{ errorMessage }}</span>
        <button type="button" aria-label="Tutup pesan" @click="errorMessage = ''">
          <PosIcon name="x" :size="14" />
        </button>
      </div>
    </div>

    <!-- TRANSAKSI SELESAI -->
    <div v-if="isPosted" class="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
      <PosIcon name="circle-check" class="text-emerald-600" :size="20" />
      <div class="min-w-0 flex-1">
        <strong class="block text-xs text-emerald-800">Transaksi berhasil diselesaikan</strong>
        <small class="text-[11px] text-emerald-700">{{ currentSale?.sale_number }}</small>
      </div>
      <button
        v-if="pendingPrescriptionId"
        type="button"
        class="pos-button pos-button-secondary pos-button-sm"
        @click="linkPendingPrescription"
      >
        <PosIcon name="refresh-cw" :size="13" />
        Coba kaitkan resep lagi
      </button>
      <button type="button" class="pos-button pos-button-secondary pos-button-sm" @click="openReceipt(false)">
        <PosIcon name="printer" :size="13" />
        Cetak struk
      </button>
      <button type="button" class="pos-button pos-button-primary pos-button-sm" @click="handleNewTransaction">
        <PosIcon name="plus" :size="13" />
        Transaksi baru
      </button>
    </div>

    <!-- ================================================= -->
    <!-- MAIN POS: CART | DETAIL | PAYMENT                 -->
    <!-- ================================================= -->
    <main class="pos-main">
      <!-- =============================================== -->
      <!-- KOLOM 1: KERANJANG                              -->
      <!-- =============================================== -->
      <section class="pos-left">
        <div class="min-h-0 flex-1">
          <PosCart
            :ref="setCartSection"
            class="h-full"
            :class="{ 'is-flash': cartFlash }"
            :items="cart"
            :subtotal="subtotal"
            :disabled="transactionLocked || processing"
            shortcut="F3"
            :keyword="keyword"
            :results="searchResults"
            :sale-number="currentSale?.sale_number ?? saleNumber"
            :sale-loading="loadingSaleNumber"
            :loading-search="loadingSearch"
            :syncing="isSyncingOfflineSales"
            :online="isOnline"
            :pending-sync-count="offlineQueueCount"
            :failed-sync-count="offlineQueueFailedCount"
            :held-count="heldTransactions.length"
            @update:keyword="keyword = $event"
            @search="handleSearch"
            @enter="handleBarcodeEnter"
            @select="handleAddProduct"
            @quantity-change="handleQuantityChange"
            @price-change="handlePriceChange"
            @discount-mode-change="handleDiscountModeChange"
            @discount-change="handleDiscountChange"
            @note-change="handleItemNoteChange"
            @remove="handleRemoveProduct"
            @clear="handleClearCart"
            @held-transactions="openHeldTransactions"
            @sales-history="showSalesHistory = true"
            @sync="openOfflineSync"
          />
        </div>
      </section>

      <!-- =============================================== -->
      <!-- KOLOM 2: DETAIL TRANSAKSI                       -->
      <!-- =============================================== -->
      <section class="pos-middle">
        <!-- PELANGGAN -->
        <!-- <BaseCard class="shadow-sm"> -->
        <!-- <div class="mb-2 flex items-center justify-between">
            <h2 class="text-xs font-bold text-slate-800">Pelanggan</h2>
            <PosIcon name="user-round" class="text-slate-400" :size="14" />
          </div> -->

        <!-- <PosCard>
          <BaseInput
            v-model="saleNumber"
            label="Nomor Transaksi"
            placeholder="Contoh: POS-MAIN-20261129-000001"
            maxlength="50"
            :floating="true"
            required
            :readonly="true"
            size="xs"
            :disabled="isTransactionLockedSale"
          />

          <small v-if="loadingSaleNumber">Mengambil nomor transaksi...</small>

          <small v-else-if="!saleNumber">Nomor akan dibuat otomatis saat transaksi disimpan.</small>
        </PosCard> -->
        <div :ref="setCustomerSection" class="pos-customer">
          <CustomerAutocomplete
            :model-value="selectedCustomerId"
            :disabled="transactionLocked || processing"
            @update:model-value="handleCustomerChange"
          />
        </div>
        <!-- </BaseCard> -->

        <!-- PENYESUAIAN -->
        <div class="grid grid-cols-2 gap-2">
          <PosCard :ref="setDiscountSection">
            <PosDiscountInput
              :mode="transactionDiscountMode"
              :value="transactionDiscountValue"
              :base-amount="Math.max(0, subtotal - itemDiscount)"
              :disabled="transactionLocked || processing"
              :show-preview="true"
              @update:mode="handleTransactionDiscountMode"
              @update:value="handleTransactionDiscountValue"
            />
          </PosCard>
          <PosCard>
            <!-- <label class="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <PosIcon name="percent" :size="13" />
                Pajak
              </label> -->
            <PosTaxInput
              :mode="taxMode"
              :value="taxValue"
              :base-amount="dpp"
              :disabled="transactionLocked || processing"
              :show-preview="true"
              @update:mode="handleTaxMode"
              @update:value="handleTaxValue"
            />
          </PosCard>
        </div>

        <!-- CATATAN -->
        <BaseCard class="shadow-sm">
          <button
            type="button"
            class="flex w-full items-center justify-between text-left"
            :aria-expanded="showTransactionNotes"
            @click="showTransactionNotes = !showTransactionNotes"
          >
            <span class="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <PosIcon name="file-text" :size="14" />
              Catatan Transaksi
            </span>
            <PosIcon :name="showTransactionNotes ? 'chevron-up' : 'chevron-down'" :size="14" />
          </button>
          <div v-if="showTransactionNotes" class="mt-2">
            <PosTransactionNotes v-model="notes" :disabled="transactionLocked || processing" class="min-h-10" />
          </div>
        </BaseCard>

        <!-- BIAYA TAMBAHAN -->
        <BaseCard class="shadow-sm">
          <button
            type="button"
            class="flex w-full items-center justify-between text-left"
            :aria-expanded="showAdditionalCharges"
            @click="showAdditionalCharges = !showAdditionalCharges"
          >
            <span class="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <PosIcon name="plus-circle" :size="14" />
              Biaya Tambahan
            </span>
            <PosIcon :name="showAdditionalCharges ? 'chevron-up' : 'chevron-down'" :size="14" />
          </button>
          <div v-if="showAdditionalCharges" class="mt-2" :ref="setChargesSection">
            <PosAdditionalCharges
              :charges="additionalCharges"
              :disabled="transactionLocked || processing"
              @add="addCharge"
              @update="updateCharge"
              @remove="removeCharge"
            />
          </div>
        </BaseCard>
      </section>

      <!-- =============================================== -->
      <!-- KOLOM 3: PANEL PEMBAYARAN                       -->
      <!-- =============================================== -->
      <section class="pos-right">
        <aside class="flex min-w-0 flex-col gap-3 xl:min-h-0 xl:overflow-y-auto xl:pb-1">
          <!-- <div class="flex justify-end">
            <button
              type="button"
              class="pos-button pos-button-primary pos-button-sm flex w-full items-center justify-between text-left"
              :disabled="processing"
              @click="showHeldTransactions = true"
            >
              <PosIcon name="clock" :size="14" />
              Transaksi Ditahan
              <span class="ml-1">({{ heldTransactions.length }})</span>
            </button>
          </div> -->
          <!-- RINGKASAN -->
          <BaseCard class="shadow-sm">
            <div class="mb-2 flex items-center justify-between">
              <h2 class="text-xs font-bold text-slate-800">Ringkasan</h2>
              <PosIcon name="receipt" class="text-slate-400" :size="14" />
            </div>
            <!-- <div class="flex flex-col items-center justify-center px-3 py-4">
              <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Total</span>
              <strong class="text-2xl font-black text-primary-600 dark:text-primary-400 tabular-nums tracking-tight">
                {{ payableTotal.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }) }}
              </strong>
            </div> -->
            <div class="border-b border-dashed border-slate-300"></div>
            <PosSummary
              :subtotal="subtotal"
              :item-discount="itemDiscount"
              :transaction-discount="transactionDiscount"
              :dpp="dpp"
              :tax="taxAmount"
              :additional-charges="additionalChargesTotal"
              :total="grandTotal"
              :show-total="true"
            />
          </BaseCard>
          <!-- STATUS -->
          <!-- <BaseCard title="Status Pembayaran" icon="credit-card" class="shadow-sm">
          <div class="space-y-2 text-xs">
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Status transaksi</span>
              <strong class="text-right text-slate-800">{{ saleStatus }}</strong>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Metode pembayaran</span>
              <strong class="text-right text-slate-800">
                {{ paymentMethod === 'cash' ? 'Tunai' : paymentMethod }}
              </strong>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Jenis pelunasan</span>
              <strong class="text-right text-slate-800">{{ settlementLabel }}</strong>
            </div>
          </div>
        </BaseCard> -->

          <!-- TOMBOL BAYAR -->
          <div class="sticky bottom-0 z-10 mt-auto rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
            <button
              type="button"
              class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-3 text-white shadow-md shadow-primary-600/20 transition-all hover:bg-primary-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="!cart.length || processing || isPosted"
              @click="openTransactionModal"
            >
              <span v-if="processing" class="pos-spinner pos-spinner-sm"></span>
              <template v-else>
                <PosIcon name="credit-card" :size="20" />
                <span class="text-base font-extrabold tracking-wide">BAYAR</span>
                <span class="rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold">F12</span>
              </template>
            </button>

            <!-- Teks dinamis saat tombol disabled -->
            <p class="mt-2 text-center text-[11px] text-slate-600">
              {{ !cart.length ? 'Tambahkan produk untuk membayar' : 'Periksa transaksi sebelum melanjutkan pembayaran' }}
            </p>
            <div class="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                class="pos-button pos-button-secondary pos-button-sm justify-center"
                :disabled="processing || isPosted || (!cart.length && !currentSale)"
                @click="handleQuickAction('hold-transaction')"
              >
                <PosIcon name="pause" :size="14" />
                Tahan Transaksi
              </button>
              <button
                type="button"
                class="pos-button pos-button-soft-danger pos-button-sm justify-center"
                :disabled="processing || isPosted || (!cart.length && !currentSale)"
                @click="handleQuickAction('cancel-transaction')"
              >
                <PosIcon name="x" :size="14" />
                Batal
              </button>
            </div>
          </div>
        </aside>
      </section>
    </main>

    <!-- DOCK -->
    <PosDock
      v-if="dock.visible"
      :open="dock.open"
      :edge="dock.edge"
      :offset="dock.offset"
      :position="dock.position"
      :items="dockItems"
      @action="onDockAction"
      @toggle="toggleDock"
      @move="onDockMove"
      @move:corner="onDockCorner"
      @close="closeDock"
    />

    <PosQuickActions @action="handleQuickAction" />

    <PosModal :open="showTransactionModal" title="Pembayaran Transaksi" @close="handleTransactionModalAction('close')">
      <ModalTransactions
        :processing="processing"
        :is-draft="isDraft"
        :is-posted="isPosted"
        :can-checkout="canCheckout"
        :payable-total="payableTotal"
        :applied-amount="appliedAmount"
        :change-amount="changeAmount"
        :remaining-amount="remainingAmount"
        :settlement-label="settlementLabel"
        :settlement-mode="settlementMode"
        :payment-method="paymentMethod"
        :payment-amount="paymentAmount"
        :due-date="dueDate"
        :due-date-error="dueDateError"
        :payment-reference-number="paymentReferenceNumber"
        :payment-confirmed="paymentConfirmed"
        :bank-name="paymentInfo.bankName"
        :account-number="paymentInfo.accountNumber"
        :account-holder="paymentInfo.accountHolder"
        :qris-image-url="paymentInfo.qrisImageUrl"
        :needs-buyer-info="needsBuyerInfo"
        :buyer-name="buyerName"
        :buyer-phone="buyerPhone"
        :collateral-note="collateralNote"
        :on-update-settlement-mode="setSettlementMode"
        :on-update-payment-method="setPaymentMethod"
        :on-update-payment-amount="handlePaymentAmount"
        :on-update-due-date="setDueDate"
        :on-update-reference-number="setPaymentReferenceNumber"
        :on-update-payment-confirmed="setPaymentConfirmed"
        :on-update-buyer-name="handleBuyerNameUpdate"
        :on-update-buyer-phone="handleBuyerPhoneUpdate"
        :on-update-collateral-note="handleCollateralNoteUpdate"
        :on-exact="handleExactPayment"
        :on-reset="handleResetPayment"
        @select="handleTransactionModalAction"
      />
    </PosModal>
    <BaseModal
      :open="showSalesHistory"
      title="Riwayat Penjualan Kasir"
      max-width="full"
      centered
      :scrollable="false"
      @close="showSalesHistory = false"
    >
      <div class="h-full min-h-0">
        <HistoryView v-if="showSalesHistory" :pos-mode="true" :active-shift-id="cashierShift?.id ?? null" />
      </div>
    </BaseModal>
    <PosModal :open="showHeldTransactions" title="Transaksi Ditahan" @close="showHeldTransactions = false">
      <div class="h-full overflow-y-auto p-3 sm:p-4">
        <PosHeldTransactions
          :transactions="heldTransactions"
          :loading="loadingHeldTransactions"
          :disabled="processing"
          @refresh="handleRefreshHeld"
          @resume="handleResumeHeldSale"
        />
      </div>
    </PosModal>
    <PosModal :open="showSyncOrders" title="Sinkronisasi Order" @close="showSyncOrders = false">
      <PosSyncOrdersModal
        :items="offlineQueueItems"
        :online="isOnline"
        :syncing="isSyncingOfflineSales"
        :progress="offlineSyncProgress"
        @close="showSyncOrders = false"
        @refresh="refreshOfflineQueue"
        @sync="handleOfflineSync"
      />
    </PosModal>
    <PosReceipt
      v-if="showReceipt && currentSale"
      :sale="currentSale"
      :workspace="workspaceLabel"
      :cashier="cashierName"
      :paper-width="receiptPaperWidth"
      :template-id="receiptTemplateId"
      :copies="receiptCopies"
      :auto-print="receiptAutoPrint"
      @close="showReceipt = false"
    />
  </div>
</template>
