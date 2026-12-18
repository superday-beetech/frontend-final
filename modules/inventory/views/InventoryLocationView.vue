<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Plus, RefreshCw, Warehouse } from 'lucide-vue-next'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import { useInventoryLocation } from '../composables/useInventoryLocation'
import InventoryLocationModal from '../components/InventoryLocationModal.vue'
import type { InventoryLocation } from '../types/inventory'

const toast = useToast()
const { locations, loading, error, load, create } = useInventoryLocation()
const showCreate = ref(false)
const saving = ref(false)

async function refresh() {
  try {
    await load()
  } catch (cause) {
    toast.error(getApiErrorMessage(cause))
  }
}
async function createLocation(payload: { location_code: string; location_name: string; location_type: string; parent_location_id: number | null; is_default: boolean }) {
  if (saving.value) return
  saving.value = true
  try {
    await create(payload)
    toast.success('Lokasi persediaan berhasil dibuat.')
    showCreate.value = false
  } catch (cause) {
    toast.error(getApiErrorMessage(cause))
  } finally {
    saving.value = false
  }
}
function statusLabel(item: InventoryLocation) {
  return Number(item.is_active) === 1 ? 'Aktif' : 'Nonaktif'
}
onMounted(refresh)
</script>
<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-400/10 dark:text-primary-300"
        >
          <Warehouse class="h-5 w-5" />
        </div>
        <div>
          <h1 class="text-xl font-semibold text-slate-900 dark:text-white">Lokasi Persediaan</h1>
          <p class="text-sm text-slate-500">Kelola gudang, toko, rak, dan lokasi transit.</p>
        </div>
      </div>
      <div class="flex gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm dark:border-slate-700"
          :disabled="loading"
          @click="refresh"
        >
          <RefreshCw class="h-4 w-4" />
          Muat ulang
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white"
          @click="showCreate = true"
        >
          <Plus class="h-4 w-4" />
          Tambah lokasi
        </button>
      </div>
    </header>
    <div v-if="error" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{{ error }}</div>
    <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
        <thead class="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950">
          <tr>
            <th class="px-4 py-3">Kode</th>
            <th class="px-4 py-3">Nama lokasi</th>
            <th class="px-4 py-3">Jenis</th>
            <th class="px-4 py-3">Induk</th>
            <th class="px-4 py-3">Default</th>
            <th class="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-if="loading"><td colspan="6" class="px-4 py-8 text-center text-slate-500">Memuat lokasi...</td></tr>
          <tr v-else-if="!locations.length"><td colspan="5" class="px-4 py-8 text-center text-slate-500">Belum ada lokasi.</td></tr>
          <tr v-for="item in locations" :key="item.id">
            <td class="px-4 py-3 font-medium">{{ item.location_code }}</td>
            <td class="px-4 py-3">{{ item.location_name }}</td>
            <td class="px-4 py-3">{{ item.location_type }}</td>
            <td class="px-4 py-3">{{ item.parent_location_name || '-' }}</td>
            <td class="px-4 py-3">{{ Number(item.is_default) === 1 ? 'Ya' : 'Tidak' }}</td>
            <td class="px-4 py-3">{{ statusLabel(item) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <InventoryLocationModal :open="showCreate" :saving="saving" :parent-locations="locations" @submit="createLocation" @close="showCreate = false" />
  </section>
</template>
