<script setup lang="ts">
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'
import { formatNumber } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'

interface ReceiptFormItem {
  purchase_order_item_id: number
  product_id: number
  product_name: string
  sku: string
  quantity_ordered: number
  quantity_received_total: number
  quantity_reserved: number
  quantity_remaining: number
  quantity_received: number
  unit_cost: number
  notes: string
}

defineProps<{
  items: ReceiptFormItem[]
  busy: boolean
  totalRemaining: number
}>()

const emit = defineEmits<{
  'update-quantity': [item: ReceiptFormItem, value: string]
}>()
</script>

<template>
  <div v-if="items.length > 0">
    <div class="mb-2 flex items-center justify-between gap-3">
      <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Item Penerimaan</h3>

      <span class="text-xs text-slate-500">{{ items.length }} item</span>
    </div>

    <div
      v-if="totalRemaining <= 0"
      class="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-200"
    >
      Semua item pada Purchase Order ini sudah diterima atau dialokasikan penuh.
    </div>

    <div class="overflow-x-auto rounded-lg ring-1 ring-slate-200 dark:ring-slate-800">
      <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
        <thead class="bg-slate-50 dark:bg-slate-800/60">
          <tr>
            <th class="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Produk</th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Qty PO</th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Sudah Diterima</th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Draft GR</th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Sisa</th>
            <th class="w-32 px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Qty Diterima</th>
            <th class="px-4 py-2.5 text-right text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Harga Satuan</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
          <tr
            v-for="item in items"
            :key="item.purchase_order_item_id"
            :class="item.quantity_remaining <= 0 ? 'bg-slate-50/40 dark:bg-slate-800/20' : ''"
          >
            <td class="px-4 py-2.5">
              <p class="font-medium text-slate-900 dark:text-slate-100">
                {{ item.product_name }}
              </p>
              <p class="text-xs text-slate-500">{{ item.sku }}</p>
            </td>

            <td class="px-3 py-2.5 text-right tabular-nums">
              {{ formatNumber(item.quantity_ordered) }}
            </td>

            <td class="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
              {{ formatNumber(item.quantity_received_total) }}
            </td>

            <td class="px-3 py-2.5 text-right tabular-nums text-amber-700 dark:text-amber-400">
              {{ formatNumber(item.quantity_reserved) }}
            </td>

            <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {{ formatNumber(item.quantity_remaining) }}
            </td>

            <td class="px-4 py-2.5">
              <BaseButtonSpin
                :model-value="item.quantity_received"
                :min="0"
                :max="item.quantity_remaining"
                :step="1"
                :disabled="busy || item.quantity_remaining <= 0"
                @update:model-value="emit('update-quantity', item, String($event ?? 0))"
              />

              <p v-if="!Number.isFinite(item.quantity_received) || item.quantity_received < 0" class="mt-1 text-[10px] text-rose-600">
                Jumlah tidak valid.
              </p>

              <p v-else-if="item.quantity_received > item.quantity_remaining" class="mt-1 text-[10px] text-rose-600">
                Melebihi sisa kuantitas.
              </p>

              <p v-else-if="item.quantity_remaining <= 0" class="mt-1 text-[10px] text-slate-400">Tidak ada sisa penerimaan.</p>
            </td>

            <td class="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
              {{ formatCurrency(item.unit_cost) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="mt-2 space-y-1 text-xs text-slate-500">
      <p>Isi jumlah aktual yang diterima. Item dengan jumlah nol tidak dikirim.</p>
      <p>Harga satuan mengikuti harga Purchase Order.</p>
    </div>
  </div>
</template>
