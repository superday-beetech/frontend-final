<script setup lang="ts">
import { formatCurrency } from '../../../utils/format.js'
import PosIcon from '../shared/PosIcon.vue'

withDefaults(
  defineProps<{
    subtotal: number
    itemDiscount: number
    transactionDiscount: number
    dpp?: number
    tax: number
    additionalCharges: number
    total: number
    showTotal?: boolean
  }>(),
  { showTotal: true }
)
</script>

<template>
  <div class="flex flex-col text-[11px] text-slate-600 dark:text-slate-300">
    <!-- Subtotal -->
    <div class="flex items-center justify-between py-1.5">
      <span class="flex items-center gap-2">
        <PosIcon name="shopping-cart" :size="13" class="text-slate-400" />
        Subtotal
      </span>
      <strong class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
        {{ formatCurrency(subtotal) }}
      </strong>
    </div>

    <!-- Diskon -->
    <div v-if="itemDiscount + transactionDiscount > 0" class="flex items-center justify-between py-1 text-rose-600">
      <span class="flex items-center gap-2">
        <PosIcon name="tag" :size="13" />
        Diskon
      </span>
      <strong class="font-semibold tabular-nums">{{ formatCurrency(itemDiscount + transactionDiscount) }}</strong>
    </div>

    <!-- Biaya Tambahan -->
    <div v-if="additionalCharges > 0" class="flex items-center justify-between py-1 text-emerald-600 dark:text-emerald-400">
      <span class="flex items-center gap-2">
        <PosIcon name="plus-circle" :size="13" />
        Biaya Tambahan
      </span>
      <strong class="font-semibold tabular-nums">{{ formatCurrency(additionalCharges) }}</strong>
    </div>

    <!-- Dasar Pengenaan Pajak -->
    <div class="flex items-center justify-between py-1 text-slate-700 dark:text-slate-200">
      <span class="flex items-center gap-2">
        <PosIcon name="calculator" :size="13" />
        DPP
      </span>
      <strong class="font-semibold tabular-nums">{{ formatCurrency(dpp ?? Math.max(0, subtotal - itemDiscount - transactionDiscount)) }}</strong>
    </div>

    <!-- Pajak (PPN) -->
    <div v-if="tax > 0" class="flex items-center justify-between py-1 text-amber-600 dark:text-amber-400">
      <span class="flex items-center gap-2">
        <PosIcon name="file-text" :size="13" />
        Pajak (PPN)
      </span>
      <strong class="font-semibold tabular-nums">{{ formatCurrency(tax) }}</strong>
    </div>

    <!-- Garis Atas & Total & Garis Bawah -->
    <template v-if="showTotal">
      <!-- Garis Atas (Pakai style CSS langsung agar pasti muncul) -->
      <div class="border-b border-dashed border-slate-300"></div>

      <!-- Total -->
      <div class="flex items-end justify-between py-1">
        <span class="text-[12px] font-bold align-middle text-slate-800 dark:text-slate-100">TOTAL</span>
        <strong class="text-lg font-black text-primary-500 dark:text-primary-400 tabular-nums tracking-tight">
          {{ formatCurrency(total) }}
        </strong>
      </div>

      <!-- Garis Bawah -->
      <div class="border-b border-dashed border-slate-300"></div>
    </template>
  </div>
</template>
