<script setup lang="ts">
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'

import { formatCurrency } from '@/modules/sales/utils/format'

import type { PurchaseOrderFormState } from '../../types/purchaseOrderForm'
import DiscountInput from '@/shared/components/ui/form/DiscountInput.vue'

const props = defineProps<{
  form: PurchaseOrderFormState
  subtotal: number
  total: number
  invalidOrderDiscount: boolean
  isBusy: boolean
}>()
</script>

<template>
  <section class="grid grid-cols-12 gap-4">
    <!-- NOTES -->
    <div class="col-span-12 lg:col-span-7">
      <BaseTextarea v-model="form.notes" label="Catatan PO" placeholder="Catatan tambahan untuk PO..." :rows="6" :disabled="isBusy" />
    </div>

    <!-- SUMMARY -->
    <div class="col-span-12 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/30 lg:col-span-5">
      <div class="space-y-3">
        <div class="flex items-center justify-between text-sm">
          <span class="text-slate-600 dark:text-slate-400">Subtotal</span>
          <strong class="text-slate-800 dark:text-slate-100">
            {{ formatCurrency(subtotal) }}
          </strong>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Diskon PO</label>
          <DiscountInput v-model="form.discount_amount" v-model:mode="form.discount_mode" :base="subtotal" :disabled="isBusy" />
          <p v-if="invalidOrderDiscount" class="mt-1 text-xs text-rose-600">Diskon PO melebihi subtotal.</p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Pajak</label>
          <CurrencyInput v-model="form.tax_amount" :min="0" size="sm" :disabled="isBusy" />
        </div>

        <div class="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-700">
          <span class="font-semibold text-slate-800 dark:text-slate-100">Total PO</span>

          <span class="text-xl font-bold text-primary-600 dark:text-primary-400">
            {{ formatCurrency(total) }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
