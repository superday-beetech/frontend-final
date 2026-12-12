import { computed, ref } from 'vue'
import { inventoryService } from '../services/inventoryService'
import type {
  InventoryListParams,
  InventoryTransfer,
  PaginatedData,
  ProductBatch,
  StockMovement,
  StockOpname,
  StockOpnameDetail,
  StockOpnameResult,
  StockOverview,
  CreateStockOpnamePayload,
  SaveStockOpnameCountsPayload,
} from '../types/inventory'

function getErrorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback
}

export function useInventory() {
  const stockOverview = ref<StockOverview[]>([])
  const batches = ref<ProductBatch[]>([])
  const movements = ref<StockMovement[]>([])
  const opnames = ref<StockOpname[]>([])
  const transfers = ref<InventoryTransfer[]>([])

  const stockPagination = ref<PaginatedData<StockOverview>['pagination'] | null>(null)
  const batchPagination = ref<PaginatedData<ProductBatch>['pagination'] | null>(null)
  const movementPagination = ref<PaginatedData<StockMovement>['pagination'] | null>(null)
  const opnamePagination = ref<PaginatedData<StockOpname>['pagination'] | null>(null)
  const transferPagination = ref<PaginatedData<InventoryTransfer>['pagination'] | null>(null)

  const loading = ref(false)
  const loadingStock = ref(false)
  const loadingBatches = ref(false)
  const loadingMovements = ref(false)
  const loadingOpnames = ref(false)
  const loadingTransfers = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  const totalAvailableStock = computed(() => stockOverview.value.reduce((total, item) => total + (Number(item.available_stock) || 0), 0))

  const totalBatchCount = computed(() => batches.value.length)

  async function fetchStockOverview(params: InventoryListParams = {}) {
    loadingStock.value = true
    error.value = null

    try {
      const result = await inventoryService.getStockOverview(params)
      stockOverview.value = result.items
      stockPagination.value = result.pagination
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memuat ringkasan stok.')
      throw cause
    } finally {
      loadingStock.value = false
    }
  }

  async function fetchBatches(params: InventoryListParams = {}) {
    loadingBatches.value = true
    error.value = null

    try {
      const result = await inventoryService.getBatches(params)
      batches.value = result.items
      batchPagination.value = result.pagination
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memuat batch inventory.')
      throw cause
    } finally {
      loadingBatches.value = false
    }
  }

  async function fetchMovements(params: InventoryListParams = {}) {
    loadingMovements.value = true
    error.value = null

    try {
      const result = await inventoryService.getMovements(params)
      movements.value = result.items
      movementPagination.value = result.pagination
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memuat mutasi stok.')
      throw cause
    } finally {
      loadingMovements.value = false
    }
  }

  async function fetchOpnames(params: InventoryListParams = {}) {
    loadingOpnames.value = true
    error.value = null

    try {
      const result = await inventoryService.getOpnames(params)
      opnames.value = result.items
      opnamePagination.value = result.pagination
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memuat stock opname.')
      throw cause
    } finally {
      loadingOpnames.value = false
    }
  }

  async function fetchTransfers(params: InventoryListParams = {}) {
    loadingTransfers.value = true
    error.value = null

    try {
      const result = await inventoryService.getTransfers(params)
      transfers.value = result.items
      transferPagination.value = result.pagination
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memuat transfer inventory.')
      throw cause
    } finally {
      loadingTransfers.value = false
    }
  }

  async function fetchAll(params: InventoryListParams = {}) {
    loading.value = true
    error.value = null

    try {
      const results = await Promise.all([
        fetchStockOverview(params),
        fetchBatches(params),
        fetchMovements(params),
        fetchOpnames(params),
        fetchTransfers(params),
      ])

      return results
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memuat data inventory.')
      throw cause
    } finally {
      loading.value = false
    }
  }

  async function fetchBatchDetail(id: number) {
    return inventoryService.getBatchDetail(id)
  }

  async function fetchOpnameDetail(id: number): Promise<StockOpnameDetail> {
    return inventoryService.getOpnameDetail(id)
  }

  async function fetchFefo(productId: number, quantity: number) {
    return inventoryService.getFefo(productId, quantity)
  }

  async function createStockOpname(payload: CreateStockOpnamePayload): Promise<StockOpnameResult> {
    saving.value = true
    error.value = null

    try {
      const result = await inventoryService.createStockOpname(payload)
      await fetchOpnames()
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal membuat stock opname.')
      throw cause
    } finally {
      saving.value = false
    }
  }

  async function saveStockOpnameCounts(id: number, payload: SaveStockOpnameCountsPayload) {
    saving.value = true
    error.value = null

    try {
      return await inventoryService.saveStockOpnameCounts(id, payload)
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal menyimpan hasil hitung stock opname.')
      throw cause
    } finally {
      saving.value = false
    }
  }

  async function postStockOpname(id: number) {
    saving.value = true
    error.value = null

    try {
      const result = await inventoryService.postStockOpname(id)
      await fetchOpnames()
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memposting stock opname.')
      throw cause
    } finally {
      saving.value = false
    }
  }

  async function createTransfer(payload: {
    from_location_id: number
    to_location_id: number
    notes?: string | null
    items: Array<{ batch_id: number; quantity: number; notes?: string | null }>
  }) {
    saving.value = true
    error.value = null

    try {
      const result = await inventoryService.createTransfer(payload)
      await fetchTransfers()
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal membuat draft transfer.')
      throw cause
    } finally {
      saving.value = false
    }
  }

  async function postTransfer(id: number) {
    saving.value = true
    error.value = null

    try {
      const result = await inventoryService.postTransfer(id)
      await fetchTransfers()
      return result
    } catch (cause) {
      error.value = getErrorMessage(cause, 'Gagal memposting transfer.')
      throw cause
    } finally {
      saving.value = false
    }
  }

  return {
    stockOverview,
    batches,
    movements,
    opnames,
    transfers,

    stockPagination,
    batchPagination,
    movementPagination,
    opnamePagination,
    transferPagination,

    totalAvailableStock,
    totalBatchCount,

    loading,
    loadingStock,
    loadingBatches,
    loadingMovements,
    loadingOpnames,
    loadingTransfers,
    saving,
    error,

    fetchStockOverview,
    fetchBatches,
    fetchMovements,
    fetchOpnames,
    fetchTransfers,
    fetchAll,

    fetchBatchDetail,
    fetchOpnameDetail,
    fetchFefo,

    createStockOpname,
    saveStockOpnameCounts,
    postStockOpname,

    createTransfer,
    postTransfer,
  }
}
