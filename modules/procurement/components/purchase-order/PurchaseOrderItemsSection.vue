<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, Search, ShoppingCart, Trash2 } from '@lucide/vue'

import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import DiscountInput from '@/shared/components/ui/form/DiscountInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'
import type { OptionItem } from '@/shared/composables/useOption'

import { formatCurrency } from '@/modules/sales/utils/format'

import type { FormItem, ProductUnitOption } from '../../types/purchaseOrderForm'

const props = defineProps<{
  items: FormItem[]
  productToAdd: number | ''
  availableProducts: OptionItem[]
  productUnits: Record<number, ProductUnitOption[]>
  loadingProductUnits: Record<number, boolean>
  productUnitErrors: Record<number, string>
  addProductError: string
  unitWarnings: string[]
  invalidItems: boolean
  invalidItemDiscount: boolean
  duplicateProducts: boolean
  isBusy: boolean
  getProductName: (productId: number | '') => string
  getProductSku: (productId: number | '') => string
  getUnitOptions: (productId: number | '') => {
    label: string
    value: number
  }[]
  getItemGross: (item: FormItem) => number
  getItemNet: (item: FormItem) => number
}>()

const emit = defineEmits<{
  'update:productToAdd': [value: number | '']
  addProduct: [value: string | number | null]
  removeItem: [index: number]
  unitChange: [item: FormItem, value: string | number | null]
  priceChanged: [item: FormItem]
}>()

/** Selama satuan masih dimuat, validasi item belum final: jangan tampilkan peringatan (mencegah kedipan saat edit). */
const isLoadingUnits = computed(() => Object.values(props.loadingProductUnits).some(Boolean))

const showInvalidItems = computed(() => props.items.length > 0 && props.invalidItems && !isLoadingUnits.value)
</script>

<template>
  <section class="space-y-4">
    <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
      <div class="flex items-center gap-2">
        <ShoppingCart class="h-5 w-5 text-primary-600" />
        <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Item Purchase Order</h3>
      </div>

      <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {{ items.length }} item
      </span>
    </div>

    <!-- PRODUCT SEARCH -->
    <div>
      <label class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
        <Search class="mr-1 inline h-3.5 w-3.5" />
        Cari dan Tambahkan Produk
      </label>

      <BaseSelect
        :model-value="productToAdd"
        :options="availableProducts"
        placeholder="Cari nama produk atau SKU..."
        search-placeholder="Ketik nama produk atau SKU..."
        empty-text="Produk tidak ditemukan atau sudah dipilih"
        :disabled="isBusy"
        @update:model-value="
          (value) => {
            emit('update:productToAdd', value === null ? '' : Number(value))
            emit('addProduct', value)
          }
        "
      />

      <p v-if="addProductError" class="mt-1.5 text-xs text-rose-600">
        {{ addProductError }}
      </p>
    </div>

    <!-- ITEMS TABLE -->
    <div class="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
      <div class="w-full overflow-x-auto">
        <table class="w-full min-w-[760px] border-collapse text-xs">
          <colgroup>
            <col class="w-[24%]" />
            <col class="w-[14%]" />
            <col class="w-[12%]" />
            <col class="w-[18%]" />
            <col class="w-[16%]" />
            <col class="w-[12%]" />
            <col class="w-[4%]" />
          </colgroup>

          <thead class="bg-slate-50 dark:bg-slate-800/50">
            <tr>
              <th class="px-3 py-2 text-left font-semibold text-slate-500">Produk</th>
              <th class="px-3 py-2 text-center font-semibold text-slate-500">Qty</th>
              <th class="px-3 py-2 text-center font-semibold text-slate-500">Satuan</th>
              <th class="px-3 py-2 text-center font-semibold text-slate-500">Harga</th>
              <th class="px-3 py-2 text-center font-semibold text-slate-500">Diskon</th>
              <th class="px-3 py-2 text-right font-semibold text-slate-500">Subtotal</th>
              <th class="px-1 py-2"></th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="items.length === 0">
              <td colspan="7" class="px-4 py-8 text-center text-slate-500">Belum ada produk. Silakan cari dan tambahkan di atas.</td>
            </tr>

            <tr v-for="(item, index) in items" :key="item._key" class="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
              <!-- PRODUCT -->
              <td class="px-3 py-2 align-top">
                <div class="font-semibold text-slate-800 dark:text-slate-200" :title="getProductName(item.product_id)">
                  {{ getProductName(item.product_id) }}
                </div>
                <div class="text-[10px] text-slate-500">SKU: {{ getProductSku(item.product_id) }}</div>
              </td>

              <!-- QUANTITY -->
              <td class="px-3 py-2 align-top">
                <BaseButtonSpin v-model="item.quantity" :min="0.001" :step="0.001" size="sm" :disabled="isBusy" />
              </td>

              <!-- UNIT -->
              <td class="px-2 py-2 align-top">
                <BaseSelect
                  v-model="item.unit_id"
                  :options="getUnitOptions(item.product_id)"
                  :placeholder="loadingProductUnits[Number(item.product_id)] ? 'Memuat...' : 'Pilih'"
                  :searchable="false"
                  size="sm"
                  :disabled="isBusy || loadingProductUnits[Number(item.product_id)] || !productUnits[Number(item.product_id)]?.length"
                  @update:model-value="(value) => emit('unitChange', item, value)"
                />

                <p v-if="productUnitErrors[Number(item.product_id)]" class="mt-1 text-[10px] text-rose-600">
                  {{ productUnitErrors[Number(item.product_id)] }}
                </p>
              </td>

              <!-- UNIT COST (dua desimal sesuai kolom database) -->
              <td class="px-2 py-2 align-top">
                <CurrencyInput
                  v-model="item.unit_cost"
                  :min="0"
                  allow-decimal
                  :max-decimals="2"
                  size="sm"
                  placeholder="0"
                  :disabled="isBusy"
                  @update:model-value="emit('priceChanged', item)"
                />
              </td>

              <!-- DISCOUNT (base = nilai kotor baris: konversi % <-> Rp dan batas atas Rp) -->
              <td class="px-2 py-2 align-top">
                <DiscountInput
                  v-model="item.discount_amount"
                  v-model:mode="item.discount_mode"
                  :base="getItemGross(item)"
                  :disabled="isBusy"
                />
              </td>

              <!-- NET -->
              <td class="px-3 py-2 text-right align-top">
                <div class="whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">
                  {{ formatCurrency(getItemNet(item)) }}
                </div>
              </td>

              <!-- REMOVE -->
              <td class="px-1 py-2 text-center align-top">
                <button
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
                  title="Hapus produk"
                  :disabled="isBusy"
                  @click="emit('removeItem', index)"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- VALIDATION MESSAGES -->
    <div class="space-y-2">
      <div
        v-if="unitWarnings.length > 0"
        class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
      >
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Satuan pembelian berikut sudah tidak aktif, pilih satuan baru:
          {{ unitWarnings.join(', ') }}.
        </span>
      </div>

      <div
        v-if="showInvalidItems"
        class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
      >
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>Periksa satuan, kuantitas, dan harga setiap item.</span>
      </div>

      <div
        v-if="invalidItemDiscount"
        class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
      >
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>Diskon salah satu item melebihi nilai item tersebut. Kurangi diskon atau naikkan qty/harga.</span>
      </div>

      <div
        v-if="duplicateProducts"
        class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
      >
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>Produk yang sama tidak boleh dimasukkan lebih dari satu kali.</span>
      </div>
    </div>
  </section>
</template>
