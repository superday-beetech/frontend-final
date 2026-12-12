<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { ArrowLeftRight, X, AlertTriangle } from 'lucide-vue-next'
import InventoryTransferItems from './InventoryTransferItems.vue'
import type { InventoryLocation, InventoryTransferItem, ProductBatch, StockOverview } from '../types/inventory'

interface TransferPayload {
  from_location_id: number
  to_location_id: number
  notes: string | null
  items: InventoryTransferItem[]
}

const props = defineProps<{
  locations: InventoryLocation[]
  products: StockOverview[]
  batches: ProductBatch[]
  loadingBatches?: boolean
  saving?: boolean
  initialFromLocationId?: number
}>()

const emit = defineEmits<{
  submit: [payload: TransferPayload]
  cancel: []
  'update:fromLocationId': [value: number]
}>()

const form = reactive({
  from_location_id: 0,
  to_location_id: 0,
  product_id: 0,
  batch_id: 0,
  quantity: 1,
  notes: '',
})

const destinationLocations = computed(() => props.locations.filter((location) => location.id !== form.from_location_id))
const selectedProduct = computed(() => props.products.find((product) => Number(product.product_id) === form.product_id) ?? null)
const trackingMethod = computed(() => selectedProduct.value?.tracking_method ?? 'lot')
const filteredBatches = computed(() => props.batches.filter((batch) => Number(batch.product_id) === form.product_id))
const selectedBatch = computed(() => filteredBatches.value.find((batch) => Number(batch.id) === form.batch_id) ?? null)
const availableQuantity = computed(() => {
  if (trackingMethod.value === 'none') return Number(selectedProduct.value?.available_stock ?? 0)
  return Number(selectedBatch.value?.location_available ?? 0)
})

const canSubmit = computed(() => {
  const hasTrackingIdentity =
    trackingMethod.value === 'none' ||
    (trackingMethod.value === 'lot' && form.batch_id > 0)

  return (
    form.from_location_id > 0 &&
    form.to_location_id > 0 &&
    form.from_location_id !== form.to_location_id &&
    !!selectedProduct.value &&
    trackingMethod.value !== 'serial' &&
    hasTrackingIdentity &&
    Number.isFinite(form.quantity) &&
    form.quantity > 0 &&
    form.quantity <= availableQuantity.value &&
    !props.loadingBatches &&
    !props.saving
  )
})

function locationName(id: number): string {
  return props.locations.find((location) => location.id === id)?.location_name ?? '-'
}

function resetItem(): void {
  form.product_id = 0
  form.batch_id = 0
  form.quantity = 1
}

function changeProduct(): void {
  form.batch_id = 0
  form.quantity = 1
}

function changeFromLocation(): void {
  resetItem()

  if (form.to_location_id === form.from_location_id) {
    form.to_location_id = destinationLocations.value[0]?.id ?? 0
  }

  emit('update:fromLocationId', form.from_location_id)
}

function submit(): void {
  if (!canSubmit.value || !selectedProduct.value) return

  const item: InventoryTransferItem =
    trackingMethod.value === 'none'
      ? {
          tracking_method: 'none',
          product_id: form.product_id,
          quantity: form.quantity,
          batch_id: null,
        }
      : {
          tracking_method: 'lot',
          product_id: form.product_id,
          batch_id: form.batch_id,
          quantity: form.quantity,
        }

  emit('submit', {
    from_location_id: form.from_location_id,
    to_location_id: form.to_location_id,
    notes: form.notes.trim() || null,
    items: [item],
  })
}

watch(
  () => props.initialFromLocationId,
  (value) => {
    if (value && props.locations.some((location) => location.id === value)) {
      form.from_location_id = value

      if (form.to_location_id === value) {
        form.to_location_id = destinationLocations.value[0]?.id ?? 0
      }
    }
  },
  { immediate: true }
)

watch(
  () => props.locations,
  (locations) => {
    if (!locations.some((location) => location.id === form.from_location_id)) {
      form.from_location_id = locations[0]?.id ?? 0
    }

    if (!locations.some((location) => location.id === form.to_location_id) || form.to_location_id === form.from_location_id) {
      form.to_location_id = locations.find((location) => location.id !== form.from_location_id)?.id ?? 0
    }
  },
  { immediate: true }
)
</script>

<template>
  <form
    class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    @submit.prevent="submit"
  >
    <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
      <div>
        <h2 class="font-semibold text-slate-900 dark:text-slate-100">Buat draft transfer</h2>
        <p class="mt-1 text-xs text-slate-500">Pilih produk; identitas lot hanya diminta jika kebijakan produk mengharuskannya.</p>
      </div>

      <button
        type="button"
        aria-label="Tutup form transfer"
        class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        :disabled="saving"
        @click="emit('cancel')"
      >
        <X class="h-5 w-5" />
      </button>
    </div>

    <div class="space-y-5 p-5">
      <div class="grid gap-4 md:grid-cols-2">
        <label class="space-y-1.5 text-sm">
          <span class="font-medium text-slate-700 dark:text-slate-300">Lokasi asal</span>
          <select
            v-model.number="form.from_location_id"
            required
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            :disabled="saving || loadingBatches"
            @change="changeFromLocation"
          >
            <option :value="0" disabled>Pilih lokasi asal</option>
            <option v-for="location in locations" :key="location.id" :value="location.id">
              {{ location.location_name }}
            </option>
          </select>
        </label>

        <label class="space-y-1.5 text-sm">
          <span class="font-medium text-slate-700 dark:text-slate-300">Lokasi tujuan</span>
          <select
            v-model.number="form.to_location_id"
            required
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            :disabled="saving"
          >
            <option :value="0" disabled>Pilih lokasi tujuan</option>
            <option v-for="location in destinationLocations" :key="location.id" :value="location.id">
              {{ location.location_name }}
            </option>
          </select>
        </label>
      </div>

      <label class="block space-y-1.5 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">Produk</span>
        <select
          v-model.number="form.product_id"
          required
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          :disabled="saving || loadingBatches || products.length === 0"
          @change="changeProduct"
        >
          <option :value="0" disabled>{{ loadingBatches ? 'Memuat produk...' : 'Pilih produk tersedia' }}</option>
          <option v-for="product in products" :key="Number(product.product_id)" :value="Number(product.product_id)">
            {{ product.product_name }} · {{ product.sku }} · tersedia {{ product.available_stock }}
          </option>
        </select>
        <span v-if="!loadingBatches && products.length === 0" class="block text-xs text-amber-600 dark:text-amber-400">
          Tidak ada produk dengan stok tersedia pada lokasi asal.
        </span>
      </label>

      <InventoryTransferItems
        v-if="selectedProduct && trackingMethod === 'lot'"
        :batches="filteredBatches"
        :batch-id="form.batch_id"
        :quantity="form.quantity"
        :loading="loadingBatches"
        :saving="saving"
        @update:batch-id="form.batch_id = $event"
        @update:quantity="form.quantity = $event"
      />

      <div v-else-if="selectedProduct && trackingMethod === 'none'" class="grid gap-3 sm:grid-cols-2">
        <label class="space-y-1.5 text-sm">
          <span class="font-medium text-slate-700 dark:text-slate-300">Jumlah transfer</span>
          <input
            v-model.number="form.quantity"
            type="number"
            min="0.001"
            step="0.001"
            :max="availableQuantity"
            required
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            :disabled="saving"
          />
          <span class="block text-xs text-slate-500">Stok tersedia: {{ availableQuantity }}</span>
        </label>
        <div class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
          <p class="font-medium text-slate-700 dark:text-slate-200">{{ selectedProduct.product_name }}</p>
          <p class="mt-1 text-xs text-slate-500">SKU: {{ selectedProduct.sku }}</p>
          <p class="mt-1 text-xs text-slate-500">Tracking: Tanpa lot</p>
        </div>
      </div>

      <div v-else-if="selectedProduct && trackingMethod === 'serial'" class="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>Transfer serial belum tersedia sampai registri serial di backend selesai diterapkan.</span>
      </div>

      <label class="block space-y-1.5 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">Catatan</span>
        <input
          v-model="form.notes"
          type="text"
          maxlength="500"
          placeholder="Catatan transfer (opsional)"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          :disabled="saving"
        />
      </label>

      <div class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
        <div class="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
          <span>{{ locationName(form.from_location_id) }}</span>
          <ArrowLeftRight class="h-4 w-4 text-primary-500" />
          <span>{{ locationName(form.to_location_id) }}</span>
        </div>
        <p class="mt-2 text-xs text-slate-500">
          Draft belum mengubah saldo stok. Perubahan stok dilakukan setelah dokumen berhasil diposting.
        </p>
      </div>
    </div>

    <div class="flex justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
      <button
        type="button"
        class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        :disabled="saving"
        @click="emit('cancel')"
      >
        Batal
      </button>

      <button
        type="submit"
        class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!canSubmit"
      >
        <ArrowLeftRight class="h-4 w-4" />
        {{ saving ? 'Menyimpan...' : 'Simpan draft' }}
      </button>
    </div>
  </form>
</template>