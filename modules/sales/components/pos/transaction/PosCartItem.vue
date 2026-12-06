<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import InlineEditCell from '../transaction/InlineEditCell.vue'
import { formatCurrency } from '../../../utils/format.ts'
import type { DiscountMode, PosCartItem } from '../../../types/sales.ts'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import DiscountInput from '@/shared/components/ui/form/DiscountInput.vue'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'

const props = defineProps<{
  item: PosCartItem
  index: number
  discountMode: DiscountMode
  discountInput: number
  note: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  quantityChange: [value: number | null]
  priceChange: [value: number]
  discountModeChange: [value: DiscountMode]
  discountChange: [value: number]
  noteChange: [value: string]
  remove: []
}>()

// CATATAN
const noteOpen = ref(Boolean(props.note))

watch(
  () => props.note,
  (value) => {
    if (value) noteOpen.value = true
  }
)

// NILAI TURUNAN
const unitPrice = computed(() => {
  const value = Number(props.item.unit_price)
  return Number.isFinite(value) ? Math.max(0, value) : 0
})

const quantity = computed(() => {
  const value = Number(props.item.quantity)
  return Number.isFinite(value) ? Math.max(0, value) : 0
})

const discountAmount = computed(() => {
  const value = Number(props.item.discount_amount)
  return Number.isFinite(value) ? Math.max(0, value) : 0
})

const subtotal = computed(() => Math.max(0, unitPrice.value * quantity.value - discountAmount.value))

const unitName = computed(() => props.item.unit_name || 'Satuan')

const conversionFactor = computed(() => {
  const value = Number(props.item.unit_conversion_factor)
  return Number.isFinite(value) && value > 0 ? value : 1
})

// INLINE EDIT
type EditColumn = 'price' | 'qty' | 'discount'

const editingCol = ref<EditColumn | null>(null)

function startEdit(col: EditColumn): void {
  if (props.disabled) return
  editingCol.value = col
}

function stopEdit(col: EditColumn): void {
  if (editingCol.value === col) {
    editingCol.value = null
  }
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) editingCol.value = null
  }
)

// FORMAT
const numberFormat = new Intl.NumberFormat('id-ID')

function formatNum(value: number | string | null | undefined): string {
  const number = Number(value)
  return numberFormat.format(Number.isFinite(number) ? number : 0)
}
</script>

<template>
  <tr class="group border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
    <!-- NOMOR -->
    <td class="py-1 pl-1 pr-3 text-center text-[11px] text-slate-400 w-2 align-middle">
      {{ index + 1 }}
    </td>

    <!-- PRODUK, SATUAN, CATATAN -->
    <td class="py-1 px-1 min-w-[140px] align-middle">
      <div class="flex flex-col justify-center min-h-[28px]">
        <span class="font-semibold text-[12px] text-slate-800 dark:text-slate-100 leading-tight truncate">
          {{ item.product_name }} ({{ unitName }})
        </span>

        <span v-if="conversionFactor > 1" class="text-[9px] text-slate-400 leading-tight">
          1 {{ unitName }} = {{ formatNum(conversionFactor) }} satuan dasar
        </span>

        <div v-if="noteOpen" class="mt-1 w-full">
          <BaseInput
            :model-value="note"
            placeholder="Ketik catatan..."
            :disabled="disabled"
            class="text-[11px] h-6 min-h-0 py-0.5! px-2!"
            @update:model-value="emit('noteChange', $event)"
          />
        </div>
      </div>
    </td>

    <!-- HARGA -->
    <td class="py-1 px-1 w-[80px] text-right align-middle">
      <div class="flex justify-end min-h-[28px] items-center">
        <InlineEditCell
          :editing="editingCol === 'price'"
          :disabled="disabled"
          align="end"
          @start="startEdit('price')"
          @stop="stopEdit('price')"
        >
          <template #display>
            <div
              class="flex items-baseline gap-0.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 px-1 rounded transition-colors"
            >
              <span class="text-[9px] font-medium text-slate-400">Rp</span>
              <span
                class="text-[12px] font-medium tabular-nums text-slate-800 dark:text-slate-100 border-b border-dashed border-slate-300 dark:border-slate-600"
              >
                {{ formatNum(unitPrice) }}
              </span>
            </div>
          </template>

          <template #editor>
            <div class="w-full -my-1">
              <CurrencyInput
                :model-value="unitPrice"
                size="sm"
                :min="0"
                :disabled="disabled"
                class="h-7 text-[11px]!"
                @update:model-value="emit('priceChange', $event)"
              />
            </div>
          </template>
        </InlineEditCell>
      </div>
    </td>

    <!-- QUANTITY -->
    <td class="py-1 px-1 w-[70px] text-center align-middle">
      <div class="flex justify-center min-h-[28px] items-center">
        <InlineEditCell
          :editing="editingCol === 'qty'"
          :disabled="disabled"
          align="center"
          variant="pill"
          @start="startEdit('qty')"
          @stop="stopEdit('qty')"
        >
          <template #display>
            <span
              class="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 px-1.5 rounded text-[12px] font-medium tabular-nums border-b border-dashed border-transparent hover:border-slate-300 transition-all text-slate-800 dark:text-slate-100"
            >
              {{ formatNum(quantity) }}
            </span>
          </template>

          <template #editor>
            <div class="w-full -my-1">
              <BaseButtonSpin
                :model-value="quantity"
                :min="1"
                :step="1"
                size="sm"
                :disabled="disabled"
                class="h-7"
                @update:model-value="emit('quantityChange', $event)"
              />
            </div>
          </template>
        </InlineEditCell>
      </div>
    </td>

    <!-- DISKON -->
    <td class="py-1 px-1 w-[90px] text-right align-middle">
      <div class="flex justify-end min-h-[28px] items-center">
        <InlineEditCell
          :editing="editingCol === 'discount'"
          :disabled="disabled"
          align="end"
          @start="startEdit('discount')"
          @stop="stopEdit('discount')"
        >
          <template #display>
            <div
              class="flex items-baseline gap-0.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 px-1 rounded transition-colors"
            >
              <span class="text-[9px] font-medium text-slate-400">
                {{ discountMode === 'percent' ? '%' : 'Rp' }}
              </span>

              <span
                class="text-[11px] font-medium tabular-nums text-slate-800 dark:text-slate-100 border-b border-dashed border-slate-300 dark:border-slate-600"
              >
                {{ formatNum(discountInput) }}
              </span>
            </div>
          </template>

          <template #editor>
            <div class="w-full -my-1">
              <DiscountInput
                :model-value="discountInput"
                :mode="discountMode"
                :base="unitPrice * quantity"
                :disabled="disabled"
                class="h-7 text-[12px]!"
                @update:model-value="emit('discountChange', $event)"
                @update:mode="emit('discountModeChange', $event)"
              />
            </div>
          </template>
        </InlineEditCell>
      </div>
    </td>

    <!-- SUBTOTAL -->
    <td class="py-1 px-2 text-right w-[100px] align-middle">
      <div class="flex flex-col justify-center min-h-[28px]">
        <div class="font-bold text-[11px] text-slate-800 dark:text-slate-100 tabular-nums">
          <span class="text-[9px] font-medium text-slate-400">Rp</span>
          {{ formatNum(subtotal) }}
        </div>

        <div v-if="discountAmount > 0" class="text-[9px] text-rose-500 font-medium tabular-nums">-{{ formatCurrency(discountAmount) }}</div>
      </div>
    </td>

    <!-- AKSI -->
    <td class="py-1 pl-1 pr-2 w-[60px] align-middle">
      <div class="flex justify-end items-center gap-0.5 min-h-[28px]">
        <button
          type="button"
          class="p-1 rounded text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-slate-700 transition-colors"
          :class="note ? 'text-primary-600 bg-primary-50 dark:bg-slate-700' : ''"
          title="Catatan"
          :disabled="disabled"
          @click="noteOpen = !noteOpen"
        >
          <PosIcon name="file-text" :size="13" />
        </button>

        <button
          type="button"
          class="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors"
          title="Hapus"
          :disabled="disabled"
          @click="emit('remove')"
        >
          <PosIcon name="trash-2" :size="13" />
        </button>
      </div>
    </td>
  </tr>
</template>
