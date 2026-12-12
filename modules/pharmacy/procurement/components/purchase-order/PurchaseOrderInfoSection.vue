<script setup lang="ts">
import { RefreshCw, Pencil, Package } from 'lucide-vue-next'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import type { OptionItem } from '@/shared/composables/useOption'

import type { NumberMode, PurchaseOrderFormState } from '../../types/purchaseOrderForm'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

defineProps<{
  form: PurchaseOrderFormState
  isEdit: boolean
  numberMode: NumberMode
  supplierOptions: OptionItem[]
  invalidExpectedDate: boolean
  isBusy: boolean
  numberPreviewLoading: boolean
  numberPreviewError: string
}>()

const emit = defineEmits<{
  automaticNumber: []
  manualNumber: []
}>()
</script>

<template>
  <section class="space-y-4">
    <div class="flex items-center gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
      <Package class="h-5 w-5 text-primary-600" />
      <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Informasi Purchase Order</h3>
    </div>

    <div class="grid grid-cols-12 gap-4">
      <!-- PO NUMBER -->
      <div class="col-span-12">
        <div class="flex items-end gap-2">
          <div class="flex-1">
            <BaseInput
              v-model="form.order_number"
              label="Nomor Purchase Order"
              :placeholder="numberMode === 'auto' ? 'Memuat nomor otomatis...' : 'Masukkan nomor PO'"
              :maxlength="50"
              :readonly="isEdit || numberMode === 'auto'"
              required
              :disabled="isBusy"
            />
            <p v-if="numberMode === 'auto' && numberPreviewLoading" class="mt-1 text-xs text-slate-500">
              Mengambil preview nomor dari server...
            </p>
            <p v-else-if="numberMode === 'auto' && numberPreviewError" class="mt-1 text-xs text-rose-600">
              {{ numberPreviewError }}
            </p>
          </div>

          <div
            v-if="!isEdit"
            class="mb-0.5 flex rounded-lg border border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              class="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors"
              :class="
                numberMode === 'auto' ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:text-slate-700'
              "
              :disabled="isBusy"
              @click="emit('automaticNumber')"
            >
              <RefreshCw class="h-3.5 w-3.5" />
              Otomatis
            </button>

            <button
              type="button"
              class="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors"
              :class="
                numberMode === 'manual' ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:text-slate-700'
              "
              :disabled="isBusy"
              @click="emit('manualNumber')"
            >
              <Pencil class="h-3.5 w-3.5" />
              Manual
            </button>
          </div>
        </div>
      </div>

      <!-- SUPPLIER -->
      <div class="col-span-12 md:col-span-6">
        <label class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Supplier
          <span class="text-rose-600">*</span>
        </label>

        <BaseSelect
          v-model="form.supplier_id"
          :options="supplierOptions"
          placeholder="Pilih supplier..."
          search-placeholder="Cari supplier..."
          :disabled="isBusy"
        />
      </div>

      <!-- PURCHASE MODE -->
      <div class="col-span-12 md:col-span-6">
        <label class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembelian</label>

        <BaseSelect
          v-model="form.purchase_mode"
          :options="[
            { label: 'Diantar Supplier', value: 'delivery' },
            { label: 'Diambil Sendiri', value: 'pickup' },
          ]"
          placeholder="Pilih metode..."
          :searchable="false"
          :disabled="isBusy"
        />
      </div>

      <!-- ORDER DATE -->
      <div class="col-span-12 md:col-span-6">
        <BaseInput v-model="form.order_date" type="date" label="Tanggal Order" required :disabled="isBusy" />
      </div>

      <!-- EXPECTED DATE -->
      <div class="col-span-12 md:col-span-6">
        <BaseInput
          v-model="form.expected_date"
          type="date"
          label="Estimasi Kedatangan"
          :min="form.order_date"
          :error="invalidExpectedDate ? 'Tidak boleh sebelum tanggal order.' : undefined"
          :disabled="isBusy"
        />
      </div>
    </div>
  </section>
</template>
