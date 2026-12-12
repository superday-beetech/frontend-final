import { computed, ref } from 'vue'
import { inventoryService } from '../services/inventoryService'
import type { InventoryLocation } from '../types/inventory'

export function useInventoryLocation() {
  const locations = ref<InventoryLocation[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const activeLocations = computed(() => locations.value.filter(item => Number(item.is_active) === 1))
  const defaultLocation = computed(() => activeLocations.value.find(item => Number(item.is_default) === 1) ?? null)

  async function load(params: { is_active?: boolean } = { is_active: true }): Promise<InventoryLocation[]> {
    loading.value = true
    error.value = null
    try {
      locations.value = await inventoryService.getLocations(params)
      return locations.value
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal memuat lokasi persediaan.'
      throw cause
    } finally {
      loading.value = false
    }
  }

  async function create(payload: { location_code: string; location_name: string; location_type?: string; is_default?: boolean }): Promise<{ id: number }> {
    const result = await inventoryService.createLocation(payload)
    try {
      await load()
    } catch {
      // Pembuatan sudah berhasil; kegagalan refresh tidak boleh membuat caller mengulang create.
    }
    return result
  }

  return { locations, activeLocations, defaultLocation, loading, error, load, create }
}
