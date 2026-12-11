<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeftRight, Plus, RefreshCw } from 'lucide-vue-next'
import { getApiErrorMessage } from '@/core/api/errors'
import { useToast } from '@/shared/composables/useToast'
import { inventoryService } from '../services/inventoryService'
import type { InventoryLocation, InventoryTransfer, ProductBatch } from '../types/inventory'

const toast = useToast()
const locations = ref<InventoryLocation[]>([])
const transfers = ref<InventoryTransfer[]>([])
const batches = ref<ProductBatch[]>([])
const loading = ref(false)
const saving = ref(false)
const postingId = ref<number | null>(null)
const showForm = ref(false)
const showLocationForm = ref(false)
const locationForm = ref({ location_code: '', location_name: '', location_type: 'warehouse', is_default: false })
const form = ref({
  from_location_id: 0,
  to_location_id: 0,
  batch_id: 0,
  quantity: 1,
  notes: '',
})

const sourceBatches = computed(() => batches.value)
const selectedBatch = computed(() => sourceBatches.value.find((batch) => Number(batch.id) === form.value.batch_id) ?? null)
const availableQuantity = computed(() => Number((selectedBatch.value as (ProductBatch & { location_available?: number | string }) | null)?.location_available ?? 0))

async function loadLocations() {
  locations.value = await inventoryService.getLocations({ is_active: true })
  const defaultLocation = locations.value.find((location) => Number(location.is_default) === 1)
  if (!form.value.from_location_id && defaultLocation) form.value.from_location_id = defaultLocation.id
  if (!form.value.to_location_id) {
    form.value.to_location_id = locations.value.find((location) => location.id !== form.value.from_location_id)?.id ?? 0
  }
}

async function createLocation() {
  if (!locationForm.value.location_code.trim() || !locationForm.value.location_name.trim()) {
    toast.warning('Kode dan nama lokasi wajib diisi.')
    return
  }
  saving.value = true
  try {
    await inventoryService.createLocation({
      location_code: locationForm.value.location_code.trim(),
      location_name: locationForm.value.location_name.trim(),
      location_type: locationForm.value.location_type,
      is_default: locationForm.value.is_default,
    })
    toast.success('Lokasi inventory berhasil dibuat.')
    locationForm.value = { location_code: '', location_name: '', location_type: 'warehouse', is_default: false }
    showLocationForm.value = false
    await loadData()
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membuat lokasi inventory.'))
  } finally {
    saving.value = false
  }
}

async function loadBatches() {
  form.value.batch_id = 0
  batches.value = []
  if (!form.value.from_location_id) return
  const result = await inventoryService.getBatches({
    page: 1,
    per_page: 100,
    location_id: form.value.from_location_id,
    status: 'available',
  })
  batches.value = result.items.filter((batch) => Number(batch.location_available ?? 0) > 0)
}

async function loadTransfers() {
  const result = await inventoryService.getTransfers({ page: 1, per_page: 100 })
  transfers.value = result.items
}

async function loadData() {
  loading.value = true
  try {
    await loadLocations()
    await Promise.all([loadBatches(), loadTransfers()])
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat data transfer inventory.'))
  } finally {
    loading.value = false
  }
}

async function createDraft() {
  if (!form.value.from_location_id || !form.value.to_location_id || form.value.from_location_id === form.value.to_location_id) {
    toast.warning('Pilih lokasi asal dan tujuan yang berbeda.')
    return
  }
  if (!form.value.batch_id || !Number.isFinite(form.value.quantity) || form.value.quantity <= 0 || form.value.quantity > availableQuantity.value) {
    toast.warning('Batch atau jumlah transfer tidak valid.')
    return
  }

  saving.value = true
  try {
    await inventoryService.createTransfer({
      from_location_id: form.value.from_location_id,
      to_location_id: form.value.to_location_id,
      notes: form.value.notes.trim() || null,
      items: [{ batch_id: form.value.batch_id, quantity: form.value.quantity }],
    })
    toast.success('Draft transfer berhasil dibuat.')
    showForm.value = false
    form.value.quantity = 1
    form.value.notes = ''
    await Promise.all([loadBatches(), loadTransfers()])
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membuat draft transfer.'))
  } finally {
    saving.value = false
  }
}

async function postTransfer(transfer: InventoryTransfer) {
  if (transfer.status !== 'draft' || postingId.value !== null) return
  postingId.value = transfer.id
  try {
    await inventoryService.postTransfer(transfer.id)
    toast.success('Transfer berhasil diposting.')
    await Promise.all([loadBatches(), loadTransfers()])
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memposting transfer.'))
  } finally {
    postingId.value = null
  }
}

onMounted(loadData)
</script>

<template>
  <section class="w-full space-y-4">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-slate-100">Transfer Stok Antar Lokasi</h1>
        <p class="mt-1 text-sm text-slate-500">Pindahkan batch antar lokasi dalam organisasi dan unit aktif.</p>
      </div>
      <div class="flex gap-2">
        <button type="button" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="loading" @click="loadData">
          <RefreshCw class="h-4 w-4" /> Muat ulang
        </button>
        <button type="button" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200" :disabled="loading || saving" aria-label="Kelola lokasi inventory" @click="showLocationForm = !showLocationForm">
          <Plus class="h-4 w-4" /> Tambah lokasi
        </button>
        <button type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading || locations.length < 2" @click="showForm = !showForm">
          <Plus class="h-4 w-4" /> Buat transfer
        </button>
      </div>
    </header>

    <form v-if="showLocationForm" class="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" @submit.prevent="createLocation">
      <div class="grid gap-3 md:grid-cols-2">
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Kode lokasi
          <input v-model="locationForm.location_code" type="text" maxlength="40" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" placeholder="WH-01" :disabled="saving" required />
        </label>
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Nama lokasi
          <input v-model="locationForm.location_name" type="text" maxlength="120" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" placeholder="Gudang Utama" :disabled="saving" required />
        </label>
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Jenis lokasi
          <select v-model="locationForm.location_type" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" :disabled="saving">
            <option value="warehouse">Gudang</option>
            <option value="store">Toko</option>
            <option value="rack">Rak</option>
            <option value="transit">Transit</option>
            <option value="other">Lainnya</option>
          </select>
        </label>
        <label class="flex items-center gap-2 self-end pb-2 text-sm text-slate-700 dark:text-slate-300">
          <input v-model="locationForm.is_default" type="checkbox" class="rounded border-slate-300 text-primary-600 focus:ring-primary-500" :disabled="saving" />
          Jadikan lokasi default unit
        </label>
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200" :disabled="saving" @click="showLocationForm = false">Batal</button>
        <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving">Simpan lokasi</button>
      </div>
    </form>

    <form v-if="showForm" class="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" @submit.prevent="createDraft">
      <div class="grid gap-3 md:grid-cols-2">
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Lokasi asal
          <select v-model.number="form.from_location_id" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" :disabled="saving" @change="loadBatches">
            <option :value="0" disabled>Pilih lokasi asal</option>
            <option v-for="location in locations" :key="location.id" :value="location.id">{{ location.location_name }}</option>
          </select>
        </label>
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Lokasi tujuan
          <select v-model.number="form.to_location_id" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" :disabled="saving">
            <option :value="0" disabled>Pilih lokasi tujuan</option>
            <option v-for="location in locations.filter((item) => item.id !== form.from_location_id)" :key="location.id" :value="location.id">{{ location.location_name }}</option>
          </select>
        </label>
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300 md:col-span-2">
          Batch
          <select v-model.number="form.batch_id" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" :disabled="saving || batches.length === 0">
            <option :value="0" disabled>Pilih batch yang tersedia</option>
            <option v-for="batch in batches" :key="Number(batch.id)" :value="Number(batch.id)">{{ batch.product_name }} · {{ batch.batch_number }} · tersedia {{ batch.location_available }}</option>
          </select>
        </label>
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Jumlah
          <input v-model.number="form.quantity" type="number" min="0.001" step="0.001" :max="availableQuantity" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" :disabled="saving" />
          <span class="text-xs font-normal text-slate-500">Stok tersedia: {{ availableQuantity }}</span>
        </label>
        <label class="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
          Catatan
          <input v-model="form.notes" type="text" maxlength="500" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" :disabled="saving" />
        </label>
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200" :disabled="saving" @click="showForm = false">Batal</button>
        <button type="submit" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving || !selectedBatch || form.quantity > availableQuantity">
          <ArrowLeftRight class="h-4 w-4" /> Simpan draft
        </button>
      </div>
    </form>

    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Memuat transfer...</div>
      <div v-else-if="transfers.length === 0" class="p-8 text-center text-sm text-slate-500">Belum ada dokumen transfer.</div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950">
            <tr><th class="px-4 py-3">Nomor</th><th class="px-4 py-3">Asal</th><th class="px-4 py-3">Tujuan</th><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Aksi</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="transfer in transfers" :key="transfer.id">
              <td class="whitespace-nowrap px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{{ transfer.transfer_number }}</td>
              <td class="px-4 py-3">{{ transfer.from_location_name }}</td>
              <td class="px-4 py-3">{{ transfer.to_location_name }}</td>
              <td class="whitespace-nowrap px-4 py-3">{{ transfer.transfer_date }}</td>
              <td class="px-4 py-3"><span class="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">{{ transfer.status }}</span></td>
              <td class="px-4 py-3 text-right"><button v-if="transfer.status === 'draft'" type="button" class="rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50" :disabled="postingId !== null" @click="postTransfer(transfer)">{{ postingId === transfer.id ? 'Memproses...' : 'Posting' }}</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
