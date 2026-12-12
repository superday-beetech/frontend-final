<script setup lang="ts">
import { computed } from 'vue'
import type { ProductBatch, StockOverview } from '../types/inventory'

const props = defineProps<{
  products: StockOverview[]
  batches: ProductBatch[]
  productId: number
  batchId: number
  quantity: number
  loading?: boolean
  saving?: boolean
}>()

const emit = defineEmits<{
  'update:productId': [value: number]
  'update:batchId': [value: number]
  'update:quantity': [value: number]
}>()

const selectedProduct = computed(() =>
  props.products.find((product) => Number(product.product_id) === props.productId) ?? null,
)
const trackingMethod = computed(() => selectedProduct.value?.tracking_method ?? 'lot')
const selectedBatch = computed(() =>
  props.batches.find((batch) => Number(batch.id) === props.batchId) ?? null,
)
const availableQuantity = computed(() =>
  trackingMethod.value === 'lot'
    ? Number(selectedBatch.value?.location_available ?? 0)
    : Number(selectedProduct.value?.available_stock ?? 0),
)
const canEdit = computed(() => !props.loading && !props.saving)

function formatQuantity(value: number | string): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(Number(value) || 0)
}
</script>

<template>
  <div class="grid gap-4 md:grid-cols-2">
    <label class="space-y-1.5 text-sm md:col-span-2">
      <span class="font-medium text-slate-700 dark:text-slate-300">Produk</span>
      <select
        :value="productId"
        required
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        :disabled="!canEdit || products.length === 0"
        @change="emit('update:productId', Number(($event.target as HTMLSelectElement).value))"
      >
        <option :value="0" disabled>{{ loading ? 'Memuat stok...' : 'Pilih produk tersedia' }}</option>
        <option v-for="product in products" :key="Number(product.product_id)" :value="Number(product.product_id)">
          {{ product.product_name }} · {{ product.sku }} · tersedia {{ formatQuantity(product.available_stock) }}
          · {{ product.tracking_method === 'none' ? 'Tanpa lot' : product.tracking_method === 'serial' ? 'Serial' : 'Lot' }}
        </option>
      </select>
      <span v-if="!loading && products.length === 0" class="block text-xs text-amber-600 dark:text-amber-400">
        Tidak ada produk dengan stok tersedia pada lokasi asal.
      </span>
    </label>

    <label v-if="trackingMethod === 'lot'" class="space-y-1.5 text-sm md:col-span-2">
      <span class="font-medium text-slate-700 dark:text-slate-300">Lot yang dipindahkan</span>
      <select
        :value="batchId"
        required
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        :disabled="!canEdit || !selectedProduct || batches.length === 0"
        @change="emit('update:batchId', Number(($event.target as HTMLSelectElement).value))"
      >
        <option :value="0" disabled>Pilih lot tersedia</option>
        <option v-for="batch in batches" :key="Number(batch.id)" :value="Number(batch.id)">
          {{ batch.lot_code || batch.batch_number || ('Lot #' + batch.id) }} · tersedia {{ formatQuantity(batch.location_available ?? 0) }}
        </option>
      </select>
      <span v-if="!loading && selectedProduct && batches.length === 0" class="block text-xs text-amber-600 dark:text-amber-400">
        Tidak ada lot dengan stok tersedia untuk produk ini.
      </span>
    </label>

    <label class="space-y-1.5 text-sm">
      <span class="font-medium text-slate-700 dark:text-slate-300">Jumlah transfer</span>
      <input
        :value="quantity"
        type="number"
        min="0.001"
        step="0.001"
        :max="availableQuantity"
        required
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        :disabled="!canEdit || !selectedProduct || (trackingMethod === 'lot' && !selectedBatch) || trackingMethod === 'serial'"
        @input="emit('update:quantity', Number(($event.target as HTMLInputElement).value))"
      />
      <span class="block text-xs text-slate-500">
        Stok tersedia:
        <strong class="font-semibold text-slate-700 dark:text-slate-300">{{ formatQuantity(availableQuantity) }}</strong>
      </span>
    </label>

    <div v-if="selectedProduct" class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
      <p class="font-medium text-slate-700 dark:text-slate-200">{{ selectedProduct.product_name }}</p>
      <p class="mt-1 text-xs text-slate-500">SKU: {{ selectedProduct.sku }}</p>
      <p class="mt-1 text-xs text-slate-500">
        Tracking: {{ trackingMethod === 'none' ? 'Tanpa lot' : trackingMethod === 'serial' ? 'Serial' : 'Lot' }}
      </p>
      <p v-if="selectedBatch" class="mt-1 text-xs text-slate-500">
        Lot: {{ selectedBatch.lot_code || selectedBatch.batch_number }}
      </p>
    </div>
  </div>
</template>
