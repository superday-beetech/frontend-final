import { computed, ref } from 'vue'
import { inventoryService } from '../services/inventoryService'
import type { InventoryLocation } from '../types/inventory'

export interface CreateLocationPayload {
  location_code: string
  location_name: string
  location_type?: string
  parent_location_id?: number | null
  is_default?: boolean
}

export function useInventoryLocation() {
  const locations = ref<InventoryLocation[]>([])
  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  const activeLocations = computed(() => locations.value.filter((location) => Number(location.is_active) === 1))

  const defaultLocation = computed(() => activeLocations.value.find((location) => Number(location.is_default) === 1) ?? null)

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

  async function createLocation(payload: CreateLocationPayload): Promise<{ id: number }> {
    saving.value = true
    error.value = null

    try {
      const result = await inventoryService.createLocation({
        location_code: payload.location_code.trim(),
        location_name: payload.location_name.trim(),
        location_type: payload.location_type,
        parent_location_id: payload.parent_location_id,
        is_default: payload.is_default,
      })

      try {
        await load()
      } catch {
        // Pembuatan berhasil. Kegagalan refresh tidak boleh
        // menyebabkan caller mengulang permintaan create.
      }

      return result
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Gagal membuat lokasi persediaan.'
      throw cause
    } finally {
      saving.value = false
    }
  }

  // Alias untuk kompatibilitas dengan komponen yang menggunakan create().
  const create = createLocation

  // Alias untuk kompatibilitas dengan pemanggil lama.
  const fetchLocations = load

  function findLocation(id: number | string | null | undefined): InventoryLocation | null {
    if (id == null || id === '') return null

    return locations.value.find((location) => Number(location.id) === Number(id)) ?? null
  }

  return {
    locations,
    activeLocations,
    defaultLocation,
    loading,
    saving,
    error,
    load,
    create,
    fetchLocations,
    createLocation,
    findLocation,
  }
}
