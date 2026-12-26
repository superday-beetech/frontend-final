import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick, type ComputedRef, type Ref } from 'vue'
import { v4 as uuidv4 } from 'uuid'

import { salesService } from '../../services/salesService'
import { posOfflineSyncService, type OfflineSaleQueueItem } from '../../services/posOfflineSyncService'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'

import type {
  PosCartItem,
  PosAdditionalCharge,
  Sale,
  SaleItem,
  CreateSalePayload,
  DiscountMode,
  TaxMode,
  PostSalePayload,
} from '../../types/sales'

import { itemDiscountAmount, roundMoney, toNumber } from '../../utils/posMath'

// =============================================================
// RESERVATION STORAGE
// =============================================================

const reservationMemory = new Map<string, string>()

function readReservationKey(storageKey: string): string {
  try {
    const value = sessionStorage.getItem(storageKey)

    if (value) {
      reservationMemory.set(storageKey, value)
      return value
    }
  } catch {
    // Gunakan memory fallback.
  }

  return reservationMemory.get(storageKey) ?? ''
}

function writeReservationKey(storageKey: string, key: string): void {
  reservationMemory.set(storageKey, key)

  try {
    sessionStorage.setItem(storageKey, key)
  } catch {
    // Memory fallback tetap digunakan.
  }
}

function removeReservationKey(storageKey: string): void {
  reservationMemory.delete(storageKey)

  try {
    sessionStorage.removeItem(storageKey)
  } catch {
    // Memory fallback sudah dibersihkan.
  }
}

// =============================================================
// OPTIONS
// =============================================================

export interface PosSaleOptions {
  getLocationId?: () => number | null
  cart: Ref<PosCartItem[]>
  selectedCustomerId: Ref<number | null>
  notes: Ref<string>

  currentSale: Ref<Sale | null>
  processing: Ref<boolean>
  isResumedSale: Ref<boolean>

  transactionDiscountMode: Ref<DiscountMode>
  transactionDiscountValue: Ref<number>

  taxMode: Ref<TaxMode>
  taxValue: Ref<number>

  calculatedTransactionDiscount: ComputedRef<number>
  calculatedTaxAmount: ComputedRef<number>

  additionalChargesTotal: ComputedRef<number>
  additionalCharges: Ref<PosAdditionalCharge[]>

  payment: {
    isValid: ComputedRef<boolean>
    validationErrors: ComputedRef<string[]>
    buildPaymentData: () => PostSalePayload
    restorePaymentData?: (data: PostSalePayload) => void
  }

  validateQuantity: (quantity: number, productName: string) => void

  validateStock: (item: PosCartItem, quantity: number) => void

  resetPaymentFields: () => void
  resetAdjustments: () => void
  clearSearch: () => void
}

// =============================================================
// HELPERS
// =============================================================

function validSaleId(sale: Sale | null | undefined): boolean {
  return Number.isSafeInteger(Number(sale?.id)) && Number(sale?.id) > 0
}

function requireSale(sale: Sale | null | undefined, message: string): Sale {
  if (!sale || !validSaleId(sale)) {
    throw new Error(message)
  }

  return sale
}

/**
 * Item API -> cart POS.
 * Backend detail menyediakan unit_name, tetapi belum menyediakan faktor konversi
 * dan stok terkini. Kedua nilai tersebut sengaja tidak direkayasa di frontend.
 */
function mapSaleItemToCartItem(item: SaleItem): PosCartItem {
  const productId = Number(item.product_id)
  const unitId = Number(item.unit_id)
  const quantity = toNumber(item.quantity)
  const unitPrice = toNumber(item.unit_price)
  const discount = toNumber(item.discount_amount)

  if (
    !Number.isSafeInteger(productId) ||
    productId <= 0 ||
    !Number.isSafeInteger(unitId) ||
    unitId <= 0 ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(unitPrice) ||
    unitPrice < 0 ||
    !Number.isFinite(discount) ||
    discount < 0 ||
    discount > roundMoney(quantity * unitPrice)
  ) {
    throw new Error('Ada item transaksi dengan data tidak valid.')
  }

  return {
    product_id: productId,
    unit_id: unitId,
    sku: item.sku ?? '',
    barcode: item.barcode ?? null,
    product_name: item.product_name?.trim() || 'Produk',
    unit_name: item.unit_name,
    quantity,
    unit_price: unitPrice,
    discount_amount: discount,
    discount_mode: 'amount',
    discount_value: discount,
    available_stock: undefined,
    unit_conversion_factor: undefined,
    notes: item.notes ?? null,
    batch_id: item.batch_id ?? null,
    batch_number: item.batch_number ?? null,
    expired_at: item.expired_at ?? null,
  }
}

const ADDITIONAL_CHARGE_TYPES = new Set(['donation', 'shipping', 'packaging', 'service', 'other'])

function mapSaleAdditionalCharges(sale: Sale): PosAdditionalCharge[] {
  const charges = sale.additional_charges ?? []

  if (!Array.isArray(charges)) {
    throw new Error('Data biaya tambahan transaksi tidak valid.')
  }

  return charges.map((charge) => {
    const amount = toNumber(charge.amount)
    const type = charge.type

    if (
      !ADDITIONAL_CHARGE_TYPES.has(type) ||
      typeof charge.label !== 'string' ||
      !charge.label.trim() ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      throw new Error('Ada biaya tambahan transaksi dengan data tidak valid.')
    }

    return {
      id: String(charge.id),
      type,
      label: charge.label.trim(),
      description: charge.description ?? '',
      amount: roundMoney(amount),
    }
  })
}

const postKeyMemory = new Map<string, string>()

function readPostIdempotencyKey(saleId: number): string {
  const storageKey = `acn:pos:post:${saleId}`

  try {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      postKeyMemory.set(storageKey, stored)
      return stored
    }
  } catch {
    // Fallback memory.
  }

  const existing = postKeyMemory.get(storageKey)
  if (existing) return existing

  const key = uuidv4()
  postKeyMemory.set(storageKey, key)

  try {
    localStorage.setItem(storageKey, key)
  } catch {
    // Memory fallback only.
  }

  return key
}

function clearPostIdempotencyKey(saleId: number): void {
  const storageKey = `acn:pos:post:${saleId}`
  postKeyMemory.delete(storageKey)

  try {
    localStorage.removeItem(storageKey)
  } catch {
    // Memory already cleared.
  }
}

// =============================================================
// COMPOSABLE
// =============================================================

export function usePosSale(options: PosSaleOptions) {
  const organizationStore = useOrganizationStore()
  const authStore = useAuthStore()
  const isOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
  const isSyncingOfflineSales = ref(false)
  const offlineQueueCount = ref(0)
  const offlineQueueFailedCount = ref(0)
  const offlineQueueSyncingCount = ref(0)
  const offlineQueueItems = ref<OfflineSaleQueueItem[]>([])
  const offlineSyncProgress = ref({ current: 0, total: 0, activeId: null as string | null })

  const activeLocationCode = computed(() => {
    const context = organizationStore.activeContext

    const code = context?.unit?.code || context?.organization?.code

    return code?.trim().toUpperCase() ?? ''
  })

  // ===========================================================
  // STATE
  // ===========================================================

  const heldTransactions = ref<Sale[]>([])
  const loadingHeldTransactions = ref(false)

  const saleNumber = ref('')
  const reservationKey = ref('')
  const loadingSaleNumber = ref(false)

  const isDraft = computed(() => options.currentSale.value?.status === 'draft')

  const isPosted = computed(() => options.currentSale.value?.status === 'posted')

  const transactionLocked = computed(() => options.processing.value || (isDraft.value && !options.isResumedSale.value) || isPosted.value)

  const canCreateDraft = computed(() => options.cart.value.length > 0 && !options.processing.value && !options.currentSale.value)

  const canPostSale = computed(() => isDraft.value && !options.processing.value && options.payment.isValid.value)

  const canProcessPayment = canPostSale

  // ===========================================================
  // RESERVE SALE NUMBER
  // ===========================================================

  let reservationRequestId = 0

  async function loadSaleNumber(forceNew = false): Promise<void> {
    const requestId = ++reservationRequestId

    if (!organizationStore.initialized || !activeLocationCode.value) {
      throw new Error('Konteks organisasi atau lokasi POS belum tersedia.')
    }

    const locationCode = activeLocationCode.value
    const storageKey = `acn:pos:${locationCode}:reservation_key`

    let key = forceNew ? '' : readReservationKey(storageKey)

    if (!key) {
      key = uuidv4()
      writeReservationKey(storageKey, key)
    }

    reservationKey.value = key
    loadingSaleNumber.value = true

    try {
      let result = await salesService.reserveSaleNumber(key)

      if (requestId !== reservationRequestId) return

      if (!result || typeof result !== 'object') {
        throw new Error('API reservasi tidak mengembalikan objek respons yang valid.')
      }

      if (result.status === 'consumed') {
        key = uuidv4()

        writeReservationKey(storageKey, key)
        reservationKey.value = key

        result = await salesService.reserveSaleNumber(key)

        if (requestId !== reservationRequestId) return

        if (!result || typeof result !== 'object') {
          throw new Error('API reservasi ulang tidak mengembalikan respons yang valid.')
        }
      }

      if (typeof result.sale_number !== 'string' || !result.sale_number.trim()) {
        throw new Error('Respons reservasi nomor transaksi tidak valid.')
      }

      if (result.status !== 'reserved') {
        throw new Error('Reservasi nomor transaksi tidak berstatus aktif.')
      }

      const returnedKey = typeof result.reservation_key === 'string' && result.reservation_key.trim() ? result.reservation_key.trim() : key

      saleNumber.value = result.sale_number.trim()
      reservationKey.value = returnedKey

      writeReservationKey(storageKey, returnedKey)
    } catch (error) {
      if (requestId === reservationRequestId) {
        saleNumber.value = ''
      }

      throw error
    } finally {
      if (requestId === reservationRequestId) {
        loadingSaleNumber.value = false
      }
    }
  }

  function retireCurrentReservation(): void {
    const locationCode = activeLocationCode.value

    if (!locationCode) {
      return
    }

    const storageKey = `acn:pos:${locationCode}:reservation_key`

    removeReservationKey(storageKey)

    reservationKey.value = ''
  }

  // ===========================================================
  // BUILD SALE PAYLOAD
  // ===========================================================

  function localSaleDateTime(): string {
    const now = new Date()
    const pad = (value: number) => String(value).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  }

  function buildSalePayload(allowUnreserved = false): CreateSalePayload {
    if (options.cart.value.length === 0) {
      throw new Error('Keranjang masih kosong.')
    }

    if (!allowUnreserved && !saleNumber.value.trim()) {
      throw new Error('Nomor transaksi belum tersedia. Silakan reservasi nomor transaksi.')
    }

    if (!allowUnreserved && !reservationKey.value.trim()) {
      throw new Error('Kunci reservasi transaksi belum tersedia.')
    }

    const items = options.cart.value.map((item) => {
      options.validateQuantity(item.quantity, item.product_name)

      options.validateStock(item, item.quantity)

      const gross = roundMoney(item.quantity * item.unit_price)

      const discount = roundMoney(itemDiscountAmount(item))

      if (!Number.isFinite(gross) || !Number.isFinite(discount) || discount < 0 || discount > gross) {
        throw new Error(`Diskon ${item.product_name} tidak valid.`)
      }

      return {
        product_id: item.product_id,
        unit_id: item.unit_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount_amount: discount,
        notes: item.notes ?? null,
      }
    })

    const additional_charges = options.additionalCharges.value
      .filter((charge) => toNumber(charge.amount) > 0)
      .map((charge) => {
        const label = charge.label.trim()
        const amount = roundMoney(toNumber(charge.amount))

        if (!label || !Number.isFinite(amount) || amount <= 0) {
          throw new Error('Data biaya tambahan tidak valid.')
        }

        return {
          type: charge.type,
          label,
          description: charge.description.trim() || null,
          amount,
        }
      })

    return {
      sale_number: saleNumber.value.trim(),
      reservation_key: reservationKey.value,
      location_id: options.getLocationId?.() ?? undefined,
      customer_id: options.selectedCustomerId.value,
      discount_amount: roundMoney(transactionDiscountValueForPayload()),
      tax_amount: roundMoney(taxAmountForPayload()),
      notes: options.notes.value.trim() || null,
      items,
      additional_charges,
    }
  }

  function transactionDiscountValueForPayload(): number {
    return options.calculatedTransactionDiscount.value
  }

  function taxAmountForPayload(): number {
    return options.calculatedTaxAmount.value
  }

  // ===========================================================
  // CREATE DRAFT
  // ===========================================================

  async function createDraft(): Promise<Sale | null> {
    if (options.processing.value) return null

    if (options.currentSale.value) {
      throw new Error('Transaksi sebelumnya belum selesai.')
    }

    // Resume/hold dapat mengakhiri reservasi sebelumnya. Pastikan transaksi
    // baru selalu memiliki pasangan nomor + reservation key yang masih aktif.
    if (!saleNumber.value.trim() || !reservationKey.value.trim()) {
      await loadSaleNumber(true)
    }

    options.processing.value = true

    try {
      const payload = buildSalePayload()

      const created = requireSale(
        await salesService.createSale(payload),
        'Respons pembuatan draft tidak valid. Periksa transaksi di server sebelum mencoba ulang.'
      )

      if (created.status !== 'draft') {
        throw new Error('Server tidak mengembalikan transaksi berstatus draft.')
      }

      options.currentSale.value = created
      await clearPersistedWorkingCart()

      saleNumber.value = created.sale_number || payload.sale_number

      options.isResumedSale.value = false

      retireCurrentReservation()

      return created
    } finally {
      options.processing.value = false
    }
  }

  async function refreshPostedSaleDetails(sale: Sale): Promise<Sale> {
    try {
      const latest = await salesService.getSale(sale.id, { cashierScope: 'mine' })
      if (Number(latest.id) === Number(sale.id) && latest.status === 'posted') return latest
    } catch (error) {
      // Posting sudah dikonfirmasi server. Pertahankan respons posting bila
      // endpoint detail sementara gagal agar transaksi sukses tidak dianggap gagal.
      console.warn('[POS] Gagal memuat detail lengkap struk; menggunakan respons posting.', error)
    }
    return sale
  }

  // ===========================================================
  // POST SALE
  // ===========================================================

  async function postCurrentSale(): Promise<Sale | null> {
    if (options.processing.value) return null

    const current = options.currentSale.value

    if (!current) {
      throw new Error('Draft penjualan belum dibuat.')
    }

    if (current.status !== 'draft') {
      throw new Error('Transaksi bukan berstatus draft.')
    }

    if (!options.payment.isValid.value) {
      throw new Error(options.payment.validationErrors.value[0] ?? 'Data pembayaran belum valid.')
    }

    options.processing.value = true

    try {
      const paymentData = options.payment.buildPaymentData()
      const idempotencyKey = readPostIdempotencyKey(current.id)

      let posted: Sale | null = null

      try {
        posted = requireSale(
          await salesService.postSale(current.id, paymentData, idempotencyKey),
          'Respons posting transaksi tidak valid. Periksa status transaksi di server.'
        )
      } catch (requestError) {
        // Request dapat timeout setelah server berhasil commit.
        // Baca status aktual sebelum mengizinkan pengguna mencoba lagi.
        try {
          const latest = await salesService.getSale(current.id, { cashierScope: 'mine' })

          if (Number(latest.id) === Number(current.id) && latest.status === 'posted') {
            posted = latest
          } else {
            throw requestError
          }
        } catch {
          throw requestError
        }
      }

      if (!posted || Number(posted.id) !== Number(current.id)) {
        throw new Error('ID transaksi pada respons posting tidak sesuai.')
      }

      if (posted.status !== 'posted') {
        throw new Error('Server belum mengonfirmasi transaksi berstatus posted.')
      }

      posted = await refreshPostedSaleDetails(posted)

      clearPostIdempotencyKey(current.id)
      options.currentSale.value = posted
      options.isResumedSale.value = false

      return posted
    } finally {
      options.processing.value = false
    }
  }

  // ===========================================================
  // CHECKOUT IDEMPOTENCY
  // ===========================================================

  let checkoutFingerprint = ''
  let checkoutIdempotencyKey = ''

  function getCheckoutIdempotencyKey(payload: CreateSalePayload, paymentData: PostSalePayload): string {
    const fingerprint = JSON.stringify({
      payload,
      paymentData,
    })

    if (fingerprint === checkoutFingerprint && checkoutIdempotencyKey) {
      return checkoutIdempotencyKey
    }

    const storageKey = `acn:pos:checkout:${payload.reservation_key}`

    try {
      const stored = localStorage.getItem(storageKey)

      if (stored) {
        const parsed = JSON.parse(stored) as {
          fingerprint?: unknown
          key?: unknown
        }

        if (parsed.fingerprint === fingerprint && typeof parsed.key === 'string' && parsed.key.trim() !== '') {
          checkoutFingerprint = fingerprint
          checkoutIdempotencyKey = parsed.key
          return checkoutIdempotencyKey
        }
      }
    } catch {
      // Fallback ke state memory jika storage tidak tersedia/rusak.
    }

    checkoutFingerprint = fingerprint
    checkoutIdempotencyKey = uuidv4()

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          fingerprint,
          key: checkoutIdempotencyKey,
        })
      )
    } catch {
      // Server tetap memvalidasi Idempotency-Key; fallback hanya bertahan di memory.
    }

    return checkoutIdempotencyKey
  }

  function clearCheckoutIdempotency(reservation?: string): void {
    const storageKey = reservation ? `acn:pos:checkout:${reservation}` : ''

    if (reservation !== undefined) {
      try {
        localStorage.removeItem(storageKey)
      } catch {
        // State memory tetap dibersihkan.
      }
    }

    checkoutFingerprint = ''
    checkoutIdempotencyKey = ''
  }

  // ===========================================================
  // CHECKOUT
  // ===========================================================

  function queueContext(): { organizationId: number; organizationUnitId: number; userId: number } {
    const context = organizationStore.activeContext
    const organizationId = Number(context?.organization?.id)
    const organizationUnitId = Number(context?.unit?.id)
    const userId = Number(authStore.user?.id ?? context?.membership?.user_id)

    if (![organizationId, organizationUnitId, userId].every((value) => Number.isSafeInteger(value) && value > 0)) {
      throw new Error('Konteks kasir belum lengkap. Pilih organisasi dan unit sebelum menggunakan antrean offline.')
    }

    return { organizationId, organizationUnitId, userId }
  }

  let restoringWorkingCart = false
  let workingCartWrite: Promise<void> = Promise.resolve()

  async function restoreWorkingCart(): Promise<void> {
    let context: { organizationId: number; organizationUnitId: number; userId: number }
    try {
      context = queueContext()
    } catch {
      return
    }

    if (options.cart.value.length || options.currentSale.value) return

    const scope = `${context.organizationId}:${context.organizationUnitId}:${context.userId}`
    const snapshot = await posOfflineSyncService.loadWorkingCart(scope)
    if (!snapshot || !Array.isArray(snapshot.cart) || snapshot.cart.length === 0) return

    const validCart = snapshot.cart.every((raw) => {
      if (typeof raw !== 'object' || raw === null) return false
      const item = raw as Record<string, unknown>
      return Number.isSafeInteger(Number(item.product_id))
        && Number(item.product_id) > 0
        && Number.isSafeInteger(Number(item.unit_id))
        && Number(item.unit_id) > 0
        && Number.isFinite(Number(item.quantity))
        && Number(item.quantity) > 0
        && Number.isFinite(Number(item.unit_price))
        && Number(item.unit_price) >= 0
        && typeof item.product_name === 'string'
    })

    if (!validCart) {
      await posOfflineSyncService.clearWorkingCart(scope)
      return
    }

    restoringWorkingCart = true
    options.cart.value = snapshot.cart as PosCartItem[]
    options.selectedCustomerId.value = snapshot.customerId
    options.notes.value = snapshot.notes || ''
    options.transactionDiscountMode.value = snapshot.discountMode === 'percent' ? 'percent' : 'amount'
    options.transactionDiscountValue.value = Number.isFinite(snapshot.discountValue) ? snapshot.discountValue : 0
    options.taxMode.value = snapshot.taxMode === 'percent' ? 'percent' : 'amount'
    options.taxValue.value = Number.isFinite(snapshot.taxValue) ? snapshot.taxValue : 0
    options.additionalCharges.value = Array.isArray(snapshot.additionalCharges)
      ? snapshot.additionalCharges as PosAdditionalCharge[]
      : []
    if (snapshot.payment) options.payment.restorePaymentData?.(snapshot.payment)
    await nextTick()
    restoringWorkingCart = false
  }

  function currentWorkingCartScope(): string {
    try {
      const context = queueContext()
      return `${context.organizationId}:${context.organizationUnitId}:${context.userId}`
    } catch {
      return ''
    }
  }

  async function clearPersistedWorkingCart(): Promise<void> {
    const scope = currentWorkingCartScope()
    if (!scope) return
    await workingCartWrite.catch(() => undefined)
    await posOfflineSyncService.clearWorkingCart(scope)
  }

  watch(
    () => ({
      cart: options.cart.value,
      customerId: options.selectedCustomerId.value,
      notes: options.notes.value,
      discountMode: options.transactionDiscountMode.value,
      discountValue: options.transactionDiscountValue.value,
      taxMode: options.taxMode.value,
      taxValue: options.taxValue.value,
      additionalCharges: options.additionalCharges.value,
      payment: (() => {
        try { return options.payment.buildPaymentData() } catch { return undefined }
      })(),
    }),
    (snapshot) => {
      if (restoringWorkingCart || options.processing.value) return
      const scope = currentWorkingCartScope()
      if (!scope) return
      const persistedSnapshot = JSON.parse(JSON.stringify(snapshot))
      workingCartWrite = workingCartWrite
        .catch(() => undefined)
        .then(() => posOfflineSyncService.saveWorkingCart(scope, persistedSnapshot))
        .catch((error) => {
          console.warn('[POS Offline] Failed to persist working cart:', error)
        })
    },
    { deep: true }
  )

  async function refreshOfflineQueue(): Promise<void> {
    try {
      const items = await posOfflineSyncService.list(queueContext())
      offlineQueueItems.value = items
      offlineQueueCount.value = items.filter((item) => item.status === 'pending').length
      offlineQueueFailedCount.value = items.filter((item) => item.status === 'failed').length
      offlineQueueSyncingCount.value = items.filter((item) => item.status === 'syncing').length
    } catch {
      // IndexedDB/context tidak siap tidak boleh memblokir transaksi online.
    }
  }

  function isRetryableSyncFailure(error: unknown): boolean {
    if (!isOnline.value || !navigator.onLine) return true
    if (typeof error === 'object' && error !== null && 'response' in error) {
      const response = (error as { response?: { status?: number } }).response
      if (!response) return true
      const status = Number(response.status)
      return status === 429 || status >= 500
    }
    return error instanceof TypeError
  }

  async function enqueueOfflineCheckout(
    payload: CreateSalePayload,
    payment: PostSalePayload,
    idempotencyKey: string
  ): Promise<{ status: 'queued'; queueId: string }> {
    const context = queueContext()
    payload.sale_date = payload.sale_date || localSaleDateTime()
    const now = new Date().toISOString()
    const id = uuidv4()
    const { sale_number: queuedSaleNumber, reservation_key: queuedReservationKey, ...salePayload } = payload

    const item: OfflineSaleQueueItem = {
      id,
      ...context,
      createdAt: now,
      updatedAt: now,
      status: 'pending',
      attempts: 0,
      payload: salePayload,
      payment,
      idempotencyKey,
      reservationKey: queuedReservationKey || null,
      saleNumber: queuedSaleNumber || null,
      lastError: null,
    }

    // Persist first. Cart is cleared only after IndexedDB confirms the write.
    await posOfflineSyncService.enqueue(item)
    await clearPersistedWorkingCart()
    retireCurrentReservation()
    clearCheckoutIdempotency(queuedReservationKey)
    clearTransactionState()
    await refreshOfflineQueue()

    if (isOnline.value) {
      void loadSaleNumber(true).catch(() => undefined)
    }

    return { status: 'queued', queueId: id }
  }

  async function runOfflineSalesSync(): Promise<{ synced: number; pending: number; failed: number; errors: string[] }> {
    if (isSyncingOfflineSales.value) {
      return { synced: 0, pending: offlineQueueCount.value, failed: offlineQueueFailedCount.value, errors: [] }
    }
    if (!navigator.onLine) {
      isOnline.value = false
      throw new Error('Perangkat sedang offline. Antrean tetap tersimpan dan akan dikirim saat koneksi pulih.')
    }

    isOnline.value = true
    isSyncingOfflineSales.value = true
    let synced = 0
    const errors: string[] = []

    try {
      const context = queueContext()
      const items = await posOfflineSyncService.list(context)
      offlineSyncProgress.value = { current: 0, total: items.length, activeId: null }

      for (const item of items) {
        if (item.status === 'syncing') {
          const lastUpdate = Date.parse(item.updatedAt)
          if (Number.isFinite(lastUpdate) && Date.now() - lastUpdate < 120_000) continue
          // Recover a queue entry left in syncing after a tab/browser crash.
          item.status = 'pending'
        }

        item.status = 'syncing'
        offlineSyncProgress.value = { ...offlineSyncProgress.value, activeId: item.id }
        item.attempts += 1
        item.updatedAt = new Date().toISOString()
        item.lastError = null
        await posOfflineSyncService.update(item)
        await refreshOfflineQueue()

        try {
          const reservationKey = item.reservationKey || uuidv4()
          // Persist the key before the request so a lost response cannot orphan
          // a server-side reservation or allocate another number on retry.
          item.reservationKey = reservationKey
          item.updatedAt = new Date().toISOString()
          await posOfflineSyncService.update(item)

          const reservation = await salesService.reserveSaleNumber(reservationKey)
          if (!reservation || !['reserved', 'consumed'].includes(String(reservation.status)) || !reservation.sale_number) {
            throw new Error('Server tidak memberikan reservasi nomor transaksi yang dapat digunakan.')
          }
          const saleNumber = reservation.sale_number
          item.saleNumber = saleNumber
          item.reservationKey = reservation.reservation_key || reservationKey
          item.updatedAt = new Date().toISOString()
          await posOfflineSyncService.update(item)

          const result = requireSale(
            await salesService.checkout(
              {
                ...item.payload,
                sale_number: saleNumber,
                reservation_key: reservationKey,
              },
              item.payment,
              item.idempotencyKey
            ),
            'Server belum mengonfirmasi hasil checkout offline.'
          )

          if (result.status !== 'posted') {
            throw new Error('Checkout tersinkron tetapi status penjualan belum posted. Periksa transaksi di server.')
          }

          await posOfflineSyncService.remove(item.id)
          synced += 1
        } catch (error) {
          item.status = isRetryableSyncFailure(error) ? 'pending' : 'failed'
          item.lastError = error instanceof Error ? error.message : 'Sinkronisasi transaksi gagal.'
          errors.push(`${item.saleNumber || item.id}: ${item.lastError}`)
          item.updatedAt = new Date().toISOString()
          await posOfflineSyncService.update(item)
          if (item.status === 'pending') break
        }

        offlineSyncProgress.value = { ...offlineSyncProgress.value, current: Math.min(offlineSyncProgress.value.current + 1, offlineSyncProgress.value.total), activeId: null }
        await refreshOfflineQueue()
      }

      return {
        synced,
        pending: offlineQueueCount.value,
        failed: offlineQueueFailedCount.value,
        errors,
      }
    } finally {
      isSyncingOfflineSales.value = false
      offlineSyncProgress.value = { ...offlineSyncProgress.value, activeId: null }
      await refreshOfflineQueue()
    }
  }

  async function syncOfflineSales(): Promise<{ synced: number; pending: number; failed: number; errors: string[] }> {
    // Web Locks serializes the outbox worker across tabs in the same browser origin.
    // Server idempotency remains the final protection if Web Locks is unavailable.
    if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks?.request) {
      return navigator.locks.request(
        'acn-pos-offline-sales-sync',
        { mode: 'exclusive', ifAvailable: true },
        async (lock) => {
          if (!lock) {
            return {
              synced: 0,
              pending: offlineQueueCount.value,
              failed: offlineQueueFailedCount.value,
              errors: [],
            }
          }
          return runOfflineSalesSync()
        }
      )
    }

    return runOfflineSalesSync()
  }

  async function checkoutCurrentSale(): Promise<{
    status: 'synced'
    sale: Sale
  } | {
    status: 'queued'
    queueId: string
  } | null> {
    if (options.processing.value) return null

    if (options.currentSale.value) {
      throw new Error('Transaksi sudah disimpan.')
    }

    if (!options.payment.isValid.value) {
      throw new Error(options.payment.validationErrors.value[0] ?? 'Data pembayaran belum valid.')
    }

    options.processing.value = true

    try {
      // Build a complete immutable snapshot even if no server number is available.
      const payload = buildSalePayload(true)
      const paymentData = options.payment.buildPaymentData()
      let idempotencyKey = getCheckoutIdempotencyKey(payload, paymentData)

      if (!isOnline.value || !navigator.onLine) {
        return await enqueueOfflineCheckout(payload, paymentData, idempotencyKey)
      }

      if (!payload.sale_number || !payload.reservation_key) {
        try {
          await loadSaleNumber()
          payload.sale_number = saleNumber.value
          payload.reservation_key = reservationKey.value
          idempotencyKey = getCheckoutIdempotencyKey(payload, paymentData)
        } catch (error) {
          if (isRetryableSyncFailure(error)) {
            payload.reservation_key = reservationKey.value || payload.reservation_key
            return await enqueueOfflineCheckout(payload, paymentData, idempotencyKey)
          }
          throw error
        }
      }

      try {
        const result = requireSale(
          await salesService.checkout(payload, paymentData, idempotencyKey),
          'Respons checkout tidak valid. Periksa transaksi di server sebelum mencoba ulang.'
        )

        if (result.status !== 'posted') {
          throw new Error('Server belum mengonfirmasi transaksi berstatus posted.')
        }

        const completeSale = await refreshPostedSaleDetails(result)
        options.currentSale.value = completeSale
        await clearPersistedWorkingCart()
        saleNumber.value = result.sale_number || payload.sale_number
        options.isResumedSale.value = false
        clearCheckoutIdempotency(payload.reservation_key)
        retireCurrentReservation()

        return { status: 'synced', sale: completeSale }
      } catch (error) {
        if (isRetryableSyncFailure(error)) {
          return await enqueueOfflineCheckout(payload, paymentData, idempotencyKey)
        }
        throw error
      }
    } finally {
      options.processing.value = false
    }
  }

  // ===========================================================
  // RESET INTERNAL STATE
  // ===========================================================

  function clearTransactionState(resetOptions?: { preserveSaleNumber?: boolean }): void {
    options.cart.value = []
    options.selectedCustomerId.value = null

    // Lepaskan draft tersimpan sebelum mengosongkan field yang kini terkunci.
    options.currentSale.value = null
    options.isResumedSale.value = false
    options.notes.value = ''

    if (!resetOptions?.preserveSaleNumber) {
      saleNumber.value = ''
    }

    options.resetPaymentFields()
    options.resetAdjustments()
    options.clearSearch()

    clearCheckoutIdempotency()
  }

  function resetTransactionState(): void {
    if (options.processing.value) {
      throw new Error('Transaksi sedang diproses.')
    }

    if (options.currentSale.value) {
      throw new Error('Transaksi tersimpan tidak dapat dihapus dari state secara langsung.')
    }

    clearTransactionState()
  }

  // ===========================================================
  // NEW TRANSACTION
  // ===========================================================

  async function newTransaction(): Promise<void> {
    if (options.processing.value) {
      throw new Error('Transaksi sedang diproses.')
    }

    const current = options.currentSale.value

    if (current && current.status !== 'posted') {
      throw new Error('Transaksi sebelumnya masih tersimpan. Selesaikan, tahan, atau batalkan terlebih dahulu.')
    }

    // Pastikan nomor transaksi baru berhasil diperoleh dahulu.
    await loadSaleNumber(true)

    // Receipt lama baru dibersihkan setelah reservasi berhasil.
    clearTransactionState({
      preserveSaleNumber: true,
    })
  }

  // ===========================================================
  // LOAD HELD TRANSACTIONS
  // ===========================================================

  async function loadHeldTransactions(): Promise<void> {
    if (loadingHeldTransactions.value) return

    loadingHeldTransactions.value = true

    try {
      const result = await salesService.getSales({
        page: 1,
        per_page: 100,
        status: 'held',
        cashier_scope: 'mine',
      })

      if (!result || !Array.isArray(result.data)) {
        throw new Error('Respons daftar transaksi tertahan tidak valid.')
      }

      heldTransactions.value = result.data
    } catch (error) {
      // Data sebelumnya dipertahankan.
      throw error
    } finally {
      loadingHeldTransactions.value = false
    }
  }

  // ===========================================================
  // HOLD CURRENT SALE
  // ===========================================================

  async function holdCurrentSale(): Promise<Sale | null> {
    if (options.processing.value) return null

    if (!options.currentSale.value) {
      await createDraft()
    }

    const current = options.currentSale.value

    if (!current || current.status !== 'draft') {
      throw new Error('Hanya draft aktif yang dapat ditahan.')
    }

    options.processing.value = true

    try {
      let heldSale: Sale | null = null

      try {
        const response = await salesService.holdSale(current.id)

        if (response && validSaleId(response) && Number(response.id) === Number(current.id) && response.status === 'held') {
          heldSale = response
        }
      } catch {
        // Request bisa gagal setelah server berhasil memproses.
      }

      if (!heldSale) {
        try {
          const latest = await salesService.getSale(current.id)

          if (latest && Number(latest.id) === Number(current.id) && latest.status === 'held') {
            heldSale = latest
          }
        } catch {
          // Status server belum bisa dipastikan.
        }
      }

      if (!heldSale) {
        throw new Error(
          'Status hold belum dapat dikonfirmasi. Keranjang dipertahankan agar transaksi tidak hilang. Periksa status transaksi di server.'
        )
      }

      heldTransactions.value = [heldSale, ...heldTransactions.value.filter((item) => Number(item.id) !== Number(heldSale!.id))]

      // Hold sudah dikonfirmasi server.
      await clearPersistedWorkingCart()
      clearTransactionState()

      // Reservasi nomor transaksi berikutnya.
      try {
        await loadSaleNumber(true)
      } catch {
        throw new Error(
          'Transaksi berhasil ditahan, tetapi nomor transaksi berikutnya gagal diperoleh. Silakan coba reservasi ulang sebelum memulai transaksi baru.'
        )
      }

      return heldSale
    } finally {
      options.processing.value = false
    }
  }

  // ===========================================================
  // RESUME HELD TRANSACTION
  // ===========================================================

  async function resumeHeldTransaction(saleId: number): Promise<Sale | null> {
    if (options.processing.value) return null

    if (options.currentSale.value || options.cart.value.length > 0) {
      throw new Error('Selesaikan atau tahan transaksi aktif sebelum melanjutkan transaksi lain.')
    }

    const id = Number(saleId)

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('ID transaksi tidak valid.')
    }

    options.processing.value = true

    try {
      const detail = requireSale(await salesService.getSale(id, { cashierScope: 'mine' }), 'Detail transaksi tidak ditemukan.')

      if (detail.status !== 'held') {
        throw new Error('Transaksi tidak berstatus held.')
      }

      if (!Array.isArray(detail.items) || detail.items.length === 0) {
        throw new Error('Detail item transaksi tertahan tidak tersedia.')
      }

      // Validasi item dari detail menggunakan satu mapper yang sama.
      const detailItems = detail.items.map(mapSaleItemToCartItem)

      const resumed = requireSale(
        await salesService.resumeSale(id),
        'Respons resume transaksi tidak valid. Periksa status transaksi di server.'
      )

      if (Number(resumed.id) !== id || resumed.status !== 'draft') {
        throw new Error('Server belum mengonfirmasi transaksi berstatus draft.')
      }

      const saleItems = Array.isArray(resumed.items) && resumed.items.length > 0 ? resumed.items : detail.items

      if (!Array.isArray(saleItems) || saleItems.length === 0) {
        throw new Error('Item transaksi tidak tersedia setelah resume.')
      }

      // Response resume juga wajib melewati validasi identik.
      const finalItems = saleItems === detail.items ? detailItems : saleItems.map(mapSaleItemToCartItem)

      const finalSale: Sale = {
        ...detail,
        ...resumed,
        status: 'draft',
        items: saleItems,
        additional_charges: resumed.additional_charges ?? detail.additional_charges ?? [],
      }

      if (!finalSale.sale_number) {
        throw new Error('Nomor transaksi tidak tersedia setelah resume.')
      }

      const restoredCharges = mapSaleAdditionalCharges(finalSale)

      // Seluruh validasi selesai. Bersihkan snapshot kerja lama sebelum memuat draft server.
      await clearPersistedWorkingCart()
      options.cart.value = finalItems
      options.selectedCustomerId.value = detail.customer_id ?? null

      options.resetPaymentFields()
      options.resetAdjustments()
      options.additionalCharges.value = restoredCharges

      // API hanya menyimpan nominal akhir, bukan mode/persentase input.
      // Gunakan mode nominal agar total resume sama dengan total server.
      options.transactionDiscountMode.value = 'amount'
      options.transactionDiscountValue.value = toNumber(finalSale.discount_amount)

      options.taxMode.value = 'amount'
      options.taxValue.value = toNumber(finalSale.tax_amount)

      options.notes.value = detail.notes ?? ''

      options.currentSale.value = finalSale
      options.isResumedSale.value = true

      saleNumber.value = finalSale.sale_number

      retireCurrentReservation()

      heldTransactions.value = heldTransactions.value.filter((item) => Number(item.id) !== id)

      options.clearSearch()

      return finalSale
    } finally {
      options.processing.value = false
    }
  }

  // ===========================================================
  // CANCEL
  // ===========================================================

  async function cancelCurrentSale(restoreHeld = false): Promise<void> {
    if (options.processing.value) return

    const current = options.currentSale.value

    if (!current || current.status !== 'draft') {
      throw new Error('Tidak ada draft aktif untuk dibatalkan.')
    }

    options.processing.value = true

    try {
      await salesService.cancelSale(current.id, { restoreHeld })

      await clearPersistedWorkingCart()
      clearTransactionState()
    } finally {
      options.processing.value = false
    }

    try {
      await loadSaleNumber(true)
    } catch {
      throw new Error('Draft berhasil dibatalkan, tetapi nomor transaksi berikutnya gagal diperoleh. Silakan coba reservasi ulang.')
    }
  }
  // ===========================================================
  // OFFLINE OUTBOX LIFECYCLE
  // ===========================================================

  function handleOnline(): void {
    isOnline.value = true
    void syncOfflineSales().catch(() => undefined)
  }

  function handleOffline(): void {
    isOnline.value = false
  }

  onMounted(() => {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    void restoreWorkingCart().then(() => refreshOfflineQueue()).then(() => {
      if (navigator.onLine) void syncOfflineSales().catch(() => undefined)
    }).catch((error) => console.warn('[POS Offline] Restore failed:', error))
  })

  onBeforeUnmount(() => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
  })

  // ===========================================================
  // PUBLIC API
  // ===========================================================

  return {
    isDraft,
    isPosted,
    transactionLocked,

    canCreateDraft,
    canPostSale,
    canProcessPayment,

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

    buildSalePayload,

    createDraft,
    postCurrentSale,
    checkoutCurrentSale,
    cancelCurrentSale,

    resetTransactionState,
    newTransaction,

    loadHeldTransactions,
    holdCurrentSale,
    resumeHeldTransaction,

    saleNumber,
    loadingSaleNumber,
    loadSaleNumber,
  }
}
