<script setup lang="ts">
import PosCurrencyInput from './PosCurrencyInput.vue'
import { formatCurrency } from '../../../utils/format.ts'
import type { DiscountMode } from '../../../types/sales.ts'
import { calculateDiscount } from '../../../utils/posMath.ts'
import PosIcon from '../shared/PosIcon.vue' // Pastikan import ini ada
import PosModeSelect from './PosModeSelect.vue'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    mode: DiscountMode
    value: number
    baseAmount: number
    disabled?: boolean
    showPreview?: boolean
  }>(),
  { showPreview: true }
)
const emit = defineEmits<{
  'update:mode': [value: DiscountMode]
  'update:value': [value: number]
}>()
const previewAmount = computed(() => calculateDiscount(Math.max(0, props.baseAmount), props.mode, props.value))

function updateValue(value: number): void {
  emit('update:value', props.mode === 'percent' ? Math.min(100, Math.max(0, value)) : Math.max(0, value))
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center justify-between">
      <label class="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5" for="pos-transaction-discount">
        <PosIcon name="percent" :size="12" class="text-primary-500" />
        Diskon
      </label>
      <small
        v-if="showPreview"
        class="text-[10px] inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium bg-amber-50 text-amber-700 border-amber-200"
      >
        <!-- Potongan: -->
        <strong class="text-amber-500">{{ formatCurrency(previewAmount) }}</strong>
      </small>
    </div>

    <div
      class="flex items-stretch overflow-visible rounded-lg border border-slate-200 bg-white shadow-sm focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-100 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:ring-primary-900/30 transition-all"
    >
      <!-- Ganti select dengan PosModeSelect -->
      <PosModeSelect
        :model-value="mode"
        :options="[
          { value: 'percent', label: '%' },
          { value: 'amount', label: 'Rp' },
        ]"
        :disabled="disabled"
        @update:model-value="emit('update:mode', $event as DiscountMode)"
      />

      <PosCurrencyInput
        id="pos-transaction-discount"
        :model-value="value"
        :disabled="disabled"
        :decimal="mode === 'percent'"
        :max="mode === 'percent' ? 100 : undefined"
        class="h-8 text-[12px] border-0 focus:ring-0 flex-1"
        @update:model-value="updateValue"
      />
    </div>
  </div>
</template>
