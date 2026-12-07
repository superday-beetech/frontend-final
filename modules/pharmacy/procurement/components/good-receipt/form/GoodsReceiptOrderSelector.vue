<script setup lang="ts">
import type { OptionItem } from '@/shared/composables/useOption'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

defineProps<{
  purchaseOrderId: number
  purchaseOrderOptions: OptionItem[]
  receivedDate: string
  supplierDeliveryNumber: string
  selectedOrder: {
    order_number: string
    supplier_name?: string | null
  } | null
  loadingOrders: boolean
  loadingOrderDetail: boolean
  loadOrdersError: string
  purchaseOrderCount: number
  busy: boolean
}>()

const emit = defineEmits<{
  'select-order': [value: string | number | null]
  'update:receivedDate': [value: string]
  'update:supplierDeliveryNumber': [value: string]
}>()
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Purchase Order
          <span class="text-rose-600">*</span>
        </label>

        <BaseSelect
          :model-value="purchaseOrderId"
          :options="purchaseOrderOptions"
          :placeholder="loadingOrders ? 'Memuat PO...' : 'Pilih PO'"
          search-placeholder="Cari nomor PO atau supplier..."
          :disabled="loadingOrders || loadingOrderDetail || busy"
          @update:model-value="emit('select-order', $event)"
        />

        <p v-if="loadingOrders" class="mt-1 text-xs text-slate-500">Memuat daftar PO...</p>

        <p v-else-if="loadOrdersError" class="mt-1 text-xs text-rose-600">
          {{ loadOrdersError }}
        </p>

        <p v-else-if="purchaseOrderCount === 0" class="mt-1 text-xs text-slate-500">Tidak ada PO yang diizinkan menerima barang.</p>
      </div>

      <div>
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Tanggal Penerimaan
          <span class="text-rose-600">*</span>
        </label>

        <input
          :value="receivedDate"
          type="date"
          :disabled="busy"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          @input="emit('update:receivedDate', ($event.target as HTMLInputElement).value)"
        />
      </div>
    </div>

    <div>
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Surat Jalan Supplier</label>

      <input
        :value="supplierDeliveryNumber"
        type="text"
        maxlength="50"
        :disabled="busy"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        placeholder="Nomor surat jalan"
        @input="emit('update:supplierDeliveryNumber', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <div v-if="selectedOrder" class="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nomor PO</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ selectedOrder.order_number }}
          </p>
        </div>

        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Supplier</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ selectedOrder.supplier_name || '-' }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
