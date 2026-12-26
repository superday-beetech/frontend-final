import localforage from 'localforage'
import { requirePlatformCapability } from '@/shared/platform/platform-access.service'
import type { CreateSalePayload, PostSalePayload, ProductSearchResult } from '../types/sales'

export type OfflineSaleStatus = 'pending' | 'syncing' | 'failed'

export type OfflineSalePayload = Omit<CreateSalePayload, 'sale_number' | 'reservation_key'>

export interface OfflineSaleQueueItem {
  id: string
  organizationId: number
  organizationUnitId: number
  userId: number
  createdAt: string
  updatedAt: string
  status: OfflineSaleStatus
  attempts: number
  payload: OfflineSalePayload
  payment: PostSalePayload
  idempotencyKey: string
  reservationKey: string | null
  saleNumber: string | null
  lastError: string | null
}

const store = localforage.createInstance({
  name: 'acn-erp',
  storeName: 'pos_offline_sales',
  description: 'Durable POS checkout outbox',
})

function assertContext(context: { organizationId: number; organizationUnitId: number; userId: number }): void {
  if (![context.organizationId, context.organizationUnitId, context.userId].every((value) => Number.isSafeInteger(value) && value > 0)) {
    throw new Error('Konteks pengguna, organisasi, atau unit tidak valid untuk antrean offline.')
  }
}

function contextMatches(item: OfflineSaleQueueItem, context: { organizationId: number; organizationUnitId: number; userId: number }): boolean {
  return item.organizationId === context.organizationId
    && item.organizationUnitId === context.organizationUnitId
    && item.userId === context.userId
}

async function ensureOfflineStorage(): Promise<void> {
  await requirePlatformCapability('browser.offline-storage')
}

const activeSyncLocks = new Set<string>()

function syncLockName(context: { organizationId: number; organizationUnitId: number; userId: number }): string {
  assertContext(context)
  return `acn:pos:offline-sync:${context.organizationId}:${context.organizationUnitId}:${context.userId}`
}

export const posOfflineSyncService = {
  async withSyncLock<T>(context: { organizationId: number; organizationUnitId: number; userId: number }, task: () => Promise<T>): Promise<{ acquired: true; value: T } | { acquired: false }> {
    await ensureOfflineStorage()
    const name = syncLockName(context)

    // Web Locks serialize tabs/windows sharing the same browser origin. If the
    // API is unavailable, refuse concurrent sync rather than using an unsafe
    // localStorage check-and-set lock.
    if (typeof navigator === 'undefined' || !navigator.locks?.request) {
      throw new Error('Browser tidak mendukung penguncian sinkronisasi POS. Perbarui browser sebelum menyinkronkan antrean.')
    }

    return navigator.locks.request(name, { mode: 'exclusive', ifAvailable: true }, async (lock) => {
      if (!lock || activeSyncLocks.has(name)) return { acquired: false as const }
      activeSyncLocks.add(name)
      try {
        return { acquired: true as const, value: await task() }
      } finally {
        activeSyncLocks.delete(name)
      }
    })
  },
  async enqueue(item: OfflineSaleQueueItem): Promise<void> {
    await ensureOfflineStorage()
    assertContext(item)
    await store.setItem(item.id, item)
  },

  async update(item: OfflineSaleQueueItem): Promise<void> {
    await ensureOfflineStorage()
    assertContext(item)
    await store.setItem(item.id, item)
  },

  async remove(id: string): Promise<void> {
    await ensureOfflineStorage()
    await store.removeItem(id)
  },

  async list(context: { organizationId: number; organizationUnitId: number; userId: number }): Promise<OfflineSaleQueueItem[]> {
    await ensureOfflineStorage()
    assertContext(context)
    const items: OfflineSaleQueueItem[] = []
    await store.iterate<OfflineSaleQueueItem, void>((value) => {
      if (value && contextMatches(value, context)) items.push(value)
    })
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  },

  async cacheProductSearch(scope: string, keyword: string, results: ProductSearchResult[]): Promise<void> {
    await ensureOfflineStorage()
    const normalized = keyword.trim().toLocaleLowerCase()
    if (!scope || !normalized || !Array.isArray(results)) return
    await store.setItem(`product-search:${scope}:${normalized}`, {
      savedAt: new Date().toISOString(),
      results,
    })
  },

  async getCachedProductSearch(scope: string, keyword: string): Promise<ProductSearchResult[] | null> {
    await ensureOfflineStorage()
    const normalized = keyword.trim().toLocaleLowerCase()
    if (!scope || !normalized) return null
    const cached = await store.getItem<{ savedAt: string; results: ProductSearchResult[] }>(`product-search:${scope}:${normalized}`)
    return Array.isArray(cached?.results) ? cached.results : null
  },

  async saveWorkingCart(scope: string, snapshot: {
    cart: unknown[]
    customerId: number | null
    notes: string
    discountMode: string
    discountValue: number
    taxMode: string
    taxValue: number
    additionalCharges: unknown[]
    payment?: PostSalePayload
  }): Promise<void> {
    await ensureOfflineStorage()
    if (!scope) return
    if (!snapshot.cart.length) {
      await store.removeItem(`working-cart:${scope}`)
      return
    }
    await store.setItem(`working-cart:${scope}`, {
      savedAt: new Date().toISOString(),
      snapshot,
    })
  },

  async loadWorkingCart(scope: string): Promise<{
    cart: unknown[]
    customerId: number | null
    notes: string
    discountMode: string
    discountValue: number
    taxMode: string
    taxValue: number
    additionalCharges: unknown[]
    payment?: PostSalePayload
  } | null> {
    await ensureOfflineStorage()
    if (!scope) return null
    const record = await store.getItem<{ snapshot: {
      cart: unknown[]
      customerId: number | null
      notes: string
      discountMode: string
      discountValue: number
      taxMode: string
      taxValue: number
      additionalCharges: unknown[]
      payment?: PostSalePayload
    } }>(`working-cart:${scope}`)
    return record?.snapshot ?? null
  },

  async clearWorkingCart(scope: string): Promise<void> {
    await ensureOfflineStorage()
    if (scope) await store.removeItem(`working-cart:${scope}`)
  },

  async summary(context: { organizationId: number; organizationUnitId: number; userId: number }): Promise<{ pending: number; failed: number; syncing: number }> {
    const items = await this.list(context)
    return {
      pending: items.filter((item) => item.status === 'pending').length,
      failed: items.filter((item) => item.status === 'failed').length,
      syncing: items.filter((item) => item.status === 'syncing').length,
    }
  },
}
