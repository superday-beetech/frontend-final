<script setup lang="ts">
import { computed } from 'vue'
import { formatCurrency } from '../../../utils/format.ts'
import type { TaxMode } from '../../../types/sales.ts'
import { calculateTax } from '../../../utils/posMath.ts'
import PosIcon from '../shared/PosIcon.vue'
import PosModeSelect from '../shared/PosModeSelect.vue'
import PosCurrencyInput from '../shared/PosCurrencyInput.vue'

const props = withDefaults(
  defineProps<{
    mode: TaxMode
    value: number
    baseAmount: number
    disabled?: boolean
    showPreview?: boolean
  }>(),
  { showPreview: true }
)

const emit = defineEmits<{
  'update:mode': [value: TaxMode]
  'update:value': [value: number]
}>()

const previewAmount = computed(() => calculateTax(props.baseAmount, props.mode, props.value))

function handleCurrencyValue(value: number): void {
  if (!Number.isFinite(value) || value < 0) return

  const normalized = props.mode === 'percent' ? Math.min(value, 100) : value

  emit('update:value', normalized)
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center justify-between">
      <label class="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5" for="pos-tax-input">
        <PosIcon name="percent" :size="12" class="text-amber-500" />
        Pajak
      </label>
      <small
        v-if="showPreview"
        class="text-[10px] inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium bg-amber-50 text-amber-700 border-amber-200"
      >
        <!-- Pajak: -->
        <strong class="text-amber-600">{{ formatCurrency(previewAmount) }}</strong>
      </small>
    </div>

    <div
      class="flex items-stretch overflow-visible rounded-lg border border-slate-200 bg-white shadow-sm focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-100 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:ring-amber-900/30 transition-all"
    >
      <PosModeSelect
        :model-value="mode"
        :options="[
          { value: 'percent', label: '%' },
          { value: 'amount', label: 'Rp' },
        ]"
        :disabled="disabled"
        @update:model-value="emit('update:mode', $event as TaxMode)"
      />

      <PosCurrencyInput
        id="pos-tax-input"
        :model-value="value"
        :disabled="disabled"
        :decimal="true"
        :max="mode === 'percent' ? 100 : undefined"
        class="h-8 text-[12px] border-0 focus:ring-0 flex-1"
        @update:model-value="handleCurrencyValue"
      />
    </div>
  </div>
</template>
