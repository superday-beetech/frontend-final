import { ref } from 'vue'
import { inventoryService } from '../services/inventoryService'
import type { InventoryListParams, PaginatedData, ProductBatch, StockMovement, StockOpname, StockOverview, InventoryTransfer } from '../types/inventory'

export function useInventory() {
  const loading = ref(false)
  const error = ref<string | null>(null)
  const stock = ref<PaginatedData<StockOverview> | null>(null)
  const batches = ref<PaginatedData<ProductBatch> | null>(null)
  const movements = ref<PaginatedData<StockMovement> | null>(null)
  const opnames = ref<PaginatedData<StockOpname> | null>(null)
  const transfers = ref<PaginatedData<InventoryTransfer> | null>(null)
  let pendingTasks = 0

  async function run<T>(task: () => Promise<T>): Promise<T> {
    pendingTasks += 1
    loading.value = true
    error.value = null
    try { return await task() }
    catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal memuat data inventory.'
      throw cause
    } finally {
      pendingTasks = Math.max(0, pendingTasks - 1)
      loading.value = pendingTasks > 0
    }
  }

  return {
    loading, error, stock, batches, movements, opnames, transfers,
    loadStock: (params: InventoryListParams = {}) => run(async () => (stock.value = await inventoryService.getStockOverview(params))),
    loadBatches: (params: InventoryListParams = {}) => run(async () => (batches.value = await inventoryService.getBatches(params))),
    loadMovements: (params: InventoryListParams = {}) => run(async () => (movements.value = await inventoryService.getMovements(params))),
    loadOpnames: (params: InventoryListParams = {}) => run(async () => (opnames.value = await inventoryService.getOpnames(params))),
    loadTransfers: (params: InventoryListParams = {}) => run(async () => (transfers.value = await inventoryService.getTransfers(params))),
  }
}
