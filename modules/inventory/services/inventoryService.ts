import { http as api } from '@/core/api/client'
import type { ApiResponse } from '@/core/api/types'
import { requirePlatformCapability } from '@/shared/platform/platform-access.service'
import type {
  InventoryListParams,
  PaginatedData,
  ProductBatch,
  StockMovement,
  StockOpname,
  StockOpnameDetail,
  StockOverviewResult,
  StockValuationResult,
  CreateStockOpnamePayload,
  StockOpnameResult,
  SaveStockOpnameCountsPayload,
  InventoryLocation,
  InventoryTransfer,
  InventoryTransferDraftPayload,
  InventoryAdjustment,
  InventoryAdjustmentPayload,
  InventoryAdjustmentDetail,
  InventoryAdjustmentResult,
  ProductInventoryPolicy,
  InventoryPolicyConfigurationResponse,
} from '../types/inventory'

const BASE_URL = '/inventory/inventory-api'

type StockOverviewExportParams = Pick<InventoryListParams, 'search' | 'location_id'>
type BatchExportParams = Pick<InventoryListParams, 'search' | 'status' | 'location_id'>
type StockOpnameExportParams = Pick<InventoryListParams, 'search' | 'status' | 'location_id'>

type MovementExportParams = Pick<InventoryListParams, 'search' | 'movement_type' | 'date_from' | 'date_to' | 'status' | 'location_id'>

async function downloadMovementExport(endpoint: string, params: MovementExportParams = {}): Promise<Blob> {
  await requirePlatformCapability('browser.file-download')
  const response = await api.get<Blob>(`${BASE_URL}/${endpoint}`, {
    params,
    responseType: 'blob',
  })
  const blob = response.data

  if (blob.type.includes('application/json')) {
    const raw = await blob.text()
    let payload: { message?: string }
    try {
      payload = JSON.parse(raw) as { message?: string }
    } catch {
      throw new Error('Respons ekspor mutasi stok tidak valid.')
    }
    throw new Error(payload.message || 'Gagal mengekspor mutasi stok.')
  }

  return blob
}

function requireData<T>(data: T | null | undefined, message: string): T {
  if (data == null) {
    throw new Error(message)
  }

  return data
}

export const inventoryService = {
  async getLocations(params: { is_active?: boolean } = {}): Promise<InventoryLocation[]> {
    const response = await api.get<ApiResponse<InventoryLocation[]>>(`${BASE_URL}/locations`, { params })
    return requireData(response.data.data, 'Daftar lokasi inventory tidak tersedia.')
  },

  async createLocation(payload: {
    location_code: string
    location_name: string
    location_type?: string
    parent_location_id?: number | null
    is_default?: boolean
  }): Promise<{ id: number }> {
    const response = await api.post<ApiResponse<{ id: number }>>(`${BASE_URL}/create-location`, payload)
    return requireData(response.data.data, 'Lokasi inventory gagal dibuat.')
  },

  async getAdjustments(params: InventoryListParams = {}): Promise<PaginatedData<InventoryAdjustment>> {
    const response = await api.get<ApiResponse<PaginatedData<InventoryAdjustment>>>(`${BASE_URL}/adjustments`, { params })
    return requireData(response.data.data, 'Daftar stock adjustment tidak tersedia.')
  },

  async getAdjustmentDetail(id: number): Promise<InventoryAdjustmentDetail> {
    const response = await api.get<ApiResponse<InventoryAdjustmentDetail>>(`${BASE_URL}/adjustment/${id}`)
    return requireData(response.data.data, 'Detail stock adjustment tidak tersedia.')
  },

  async createAdjustment(payload: InventoryAdjustmentPayload): Promise<InventoryAdjustmentResult> {
    const response = await api.post<ApiResponse<InventoryAdjustmentResult>>(`${BASE_URL}/create-adjustment`, payload)
    return requireData(response.data.data, 'Draft stock adjustment gagal dibuat.')
  },

  async cancelAdjustment(id: number): Promise<unknown> {
    const response = await api.post<ApiResponse<unknown>>(`${BASE_URL}/cancel-adjustment/${id}`)
    return response.data.data
  },

  async postAdjustment(id: number): Promise<unknown> {
    const response = await api.post<ApiResponse<unknown>>(`${BASE_URL}/post-adjustment/${id}`)
    return response.data.data
  },

  async getTransfers(params: InventoryListParams = {}): Promise<PaginatedData<InventoryTransfer>> {
    const response = await api.get<ApiResponse<PaginatedData<InventoryTransfer>>>(`${BASE_URL}/transfers`, { params })
    return requireData(response.data.data, 'Daftar transfer inventory tidak tersedia.')
  },

  async createTransfer(payload: InventoryTransferDraftPayload): Promise<{ id: number }> {
    const response = await api.post<ApiResponse<{ id: number }>>(`${BASE_URL}/create-transfer`, payload)
    return requireData(response.data.data, 'Draft transfer inventory gagal dibuat.')
  },

  async postTransfer(id: number): Promise<unknown> {
    const response = await api.post<ApiResponse<unknown>>(`${BASE_URL}/post-transfer/${id}`)
    return response.data.data
  },
  downloadStockOpnamesCsv(params: StockOpnameExportParams = {}): Promise<Blob> {
    return downloadMovementExport('stock-opnames-csv', params)
  },

  downloadStockOpnamesExcel(params: StockOpnameExportParams = {}): Promise<Blob> {
    return downloadMovementExport('stock-opnames-excel', params)
  },

  downloadStockOpnamesPdf(params: StockOpnameExportParams = {}): Promise<Blob> {
    return downloadMovementExport('stock-opnames-pdf', params)
  },

  downloadBatchesCsv(params: BatchExportParams = {}): Promise<Blob> {
    return downloadMovementExport('batches-csv', params)
  },

  downloadBatchesExcel(params: BatchExportParams = {}): Promise<Blob> {
    return downloadMovementExport('batches-excel', params)
  },

  downloadBatchesPdf(params: BatchExportParams = {}): Promise<Blob> {
    return downloadMovementExport('batches-pdf', params)
  },

  downloadStockOverviewCsv(params: StockOverviewExportParams = {}): Promise<Blob> {
    return downloadMovementExport('stock-overview-csv', params)
  },

  downloadStockOverviewExcel(params: StockOverviewExportParams = {}): Promise<Blob> {
    return downloadMovementExport('stock-overview-excel', params)
  },

  downloadStockOverviewPdf(params: StockOverviewExportParams = {}): Promise<Blob> {
    return downloadMovementExport('stock-overview-pdf', params)
  },

  downloadMovementsCsv(params: MovementExportParams = {}): Promise<Blob> {
    return downloadMovementExport('movements-csv', params)
  },

  downloadMovementsExcel(params: MovementExportParams = {}): Promise<Blob> {
    return downloadMovementExport('movements-excel', params)
  },

  downloadMovementsPdf(params: MovementExportParams = {}): Promise<Blob> {
    return downloadMovementExport('movements-pdf', params)
  },

  async getStockOverview(params: InventoryListParams = {}): Promise<StockOverviewResult> {
    const response = await api.get<ApiResponse<StockOverviewResult>>(`${BASE_URL}/stock-overview`, { params })

    return requireData(response.data.data, 'Response Inventory tidak memiliki data.')
  },

  async getStockValuation(params: InventoryListParams = {}): Promise<StockValuationResult> {
    const response = await api.get<ApiResponse<StockValuationResult>>(`${BASE_URL}/stock-overview`, { params: { ...params, valuation_detail: true } })
    return requireData(response.data.data, 'Laporan valuasi persediaan tidak tersedia.')
  },

  async getPolicyConfiguration(): Promise<InventoryPolicyConfigurationResponse> {
    const response = await api.get<ApiResponse<InventoryPolicyConfigurationResponse>>(`${BASE_URL}/policy-configuration`)
    return requireData(response.data.data, 'Konfigurasi kebijakan inventory tidak tersedia.')
  },

  async getProductPolicy(productId: number): Promise<ProductInventoryPolicy> {
    const response = await api.get<ApiResponse<ProductInventoryPolicy>>(`${BASE_URL}/product-policy/${productId}`)
    return requireData(response.data.data, 'Kebijakan inventory produk tidak tersedia.')
  },

  async getBatches(params: InventoryListParams = {}): Promise<PaginatedData<ProductBatch>> {
    const response = await api.get<ApiResponse<PaginatedData<ProductBatch>>>(`${BASE_URL}/batches`, { params })

    return requireData(response.data.data, 'Response Inventory tidak memiliki data.')
  },

  async getBatchDetail(id: number): Promise<ProductBatch> {
    const response = await api.get<ApiResponse<ProductBatch>>(`${BASE_URL}/batch/${id}`)

    return requireData(response.data.data, 'Response Detail Inventory tidak memiliki data.')
  },

  async getMovements(params: InventoryListParams = {}): Promise<PaginatedData<StockMovement>> {
    const response = await api.get<ApiResponse<PaginatedData<StockMovement>>>(`${BASE_URL}/movements`, { params })

    return requireData(response.data.data, 'Response Stok tidak memiliki data.')
  },

  async getFefo(productId: number, quantity: number): Promise<unknown[]> {
    const response = await api.get<ApiResponse<unknown[]>>(`${BASE_URL}/fefo/${productId}`, {
      params: { quantity },
    })

    return requireData(response.data.data, 'Response Tidak memiliki data.')
  },

  async getOpnames(params: InventoryListParams = {}): Promise<PaginatedData<StockOpname>> {
    const response = await api.get<ApiResponse<PaginatedData<StockOpname>>>(`${BASE_URL}/stock-opnames`, { params })

    return requireData(response.data.data, 'Response Tidak memiliki data.')
  },

  async getOpnameDetail(id: number): Promise<StockOpnameDetail> {
    const response = await api.get<ApiResponse<StockOpnameDetail>>(`${BASE_URL}/opname/${id}`)

    return requireData(response.data.data, 'Response Tidak memiliki data.')
  },

  async createStockOpname(payload: CreateStockOpnamePayload): Promise<StockOpnameResult> {
    const response = await api.post<ApiResponse<StockOpnameResult>>(`${BASE_URL}/create-stock-opname`, payload)

    return requireData(response.data.data, 'Response Tidak memiliki data.')
  },

  async saveStockOpnameCounts(id: number, payload: SaveStockOpnameCountsPayload): Promise<unknown> {
    const response = await api.put<ApiResponse<unknown>>(`${BASE_URL}/save-stock-opname/${id}`, payload)

    return response.data.data
  },

  async postStockOpname(id: number): Promise<unknown> {
    const response = await api.post<ApiResponse<unknown>>(`${BASE_URL}/post-stock-opname/${id}`)

    return response.data.data
  },
}
