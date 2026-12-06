<script setup lang="ts">
import { ref } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import { searchPosProducts } from '../../../services/posProductSearch'
import type { ProductSearchResult } from '../../../types/sales'
import { formatCurrency } from '@/modules/sales/utils/format.ts'

/* const emit = defineEmits<{
  close: []
}>()
 */
const keyword = ref('')
const results = ref<ProductSearchResult[]>([])
const loading = ref(false)
const searched = ref(false)
const errorMessage = ref('')

async function search(): Promise<void> {
  const query = keyword.value.trim()

  if (!query || loading.value) return

  loading.value = true
  searched.value = true
  errorMessage.value = ''

  try {
    results.value = await searchPosProducts(query)
  } catch (error) {
    console.error('[POS] Price check failed:', error)
    results.value = []
    errorMessage.value = 'Gagal mengambil informasi produk.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <form class="flex gap-2" @submit.prevent="search">
      <div class="relative min-w-0 flex-1">
        <PosIcon name="search" :size="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />

        <input
          v-model="keyword"
          type="search"
          maxlength="100"
          autofocus
          placeholder="Nama produk, SKU, atau barcode..."
          class="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900"
        />
      </div>

      <button
        type="submit"
        :disabled="!keyword.trim() || loading"
        class="inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <PosIcon v-if="!loading" name="search" :size="15" />
        {{ loading ? 'Mencari...' : 'Cari' }}
      </button>
    </form>

    <p class="text-xs text-slate-500">Cek harga tidak mengubah keranjang atau transaksi yang sedang berjalan.</p>

    <div v-if="errorMessage" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {{ errorMessage }}
    </div>

    <div v-else-if="loading" class="py-8 text-center text-sm text-slate-500">Mengambil data produk...</div>

    <div
      v-else-if="searched && results.length === 0"
      class="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500"
    >
      Produk tidak ditemukan.
    </div>

    <div v-else-if="results.length" class="max-h-[55vh] overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table class="w-full text-left text-sm">
        <thead class="sticky top-0 bg-slate-50 text-xs text-slate-500 dark:bg-slate-800">
          <tr>
            <th class="px-3 py-2">Produk</th>
            <th class="px-3 py-2 text-right">Harga</th>
            <th class="px-3 py-2 text-right">Stok</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-for="product in results" :key="product.id">
            <td class="px-3 py-3">
              <strong class="block text-slate-800 dark:text-slate-100">
                {{ product.name }}
              </strong>

              <small class="text-slate-500">
                {{ product.sku || '-' }}
                ·
                {{ product.barcode || 'Tanpa barcode' }}
              </small>

              <small class="block text-slate-500">
                {{ product.unit_name || '-' }}
              </small>
            </td>

            <td class="whitespace-nowrap px-3 py-3 text-right font-semibold text-slate-800 dark:text-slate-100">
              {{ formatCurrency(product.selling_price) }}
            </td>

            <td class="px-3 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
              {{ Number(product.stock_available ?? 0).toLocaleString('id-ID') }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
