<script setup lang="ts">
import PosIcon from '../shared/PosIcon.vue'
import PosModeSelect from '../shared/PosModeSelect.vue'
import { formatCurrency } from '../../../utils/format.ts'
import type { PosAdditionalCharge } from '../../../types/sales.ts'
import PosCurrencyInput from '../shared/PosCurrencyInput.vue'

defineProps<{ charges: PosAdditionalCharge[]; disabled?: boolean }>()
const emit = defineEmits<{
  add: []
  update: [id: string, field: 'type' | 'description' | 'amount', value: string | number]
  remove: [id: string]
}>()

const chargeTypes = [
  { value: 'donation', label: 'Donasi' },
  { value: 'shipping', label: 'Ongkir' },
  { value: 'packaging', label: 'Kemasan' },
  { value: 'service', label: 'Layanan' },
  { value: 'other', label: 'Lainnya' },
] as const
</script>

<template>
  <div class="space-y-2">
    <div class="border-b border-dashed border-slate-300"></div>
    <!-- Header: Total & Tombol Tambah -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-1.5 text-[11px] text-slate-500">
        <PosIcon name="wallet" :size="12" class="text-slate-400" />
        Total:
        <span class="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
          {{ formatCurrency(charges.reduce((sum, c) => sum + c.amount, 0)) }}
        </span>
      </div>
      <button
        type="button"
        class="group inline-flex items-center gap-1 rounded-md bg-primary-50 px-2 py-1 text-[11px] font-semibold text-primary-700 transition hover:bg-primary-100 dark:bg-primary-500/15 dark:text-primary-300 dark:hover:bg-primary-500/25"
        :disabled="disabled"
        @click="emit('add')"
      >
        <PosIcon name="plus" :size="12" class="transition-transform group-hover:rotate-90" />
        Tambah
      </button>
    </div>

    <!-- Empty State -->
    <div
      v-if="!charges.length"
      class="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-3 text-[11px] text-slate-400 dark:border-slate-700 dark:bg-slate-800/30"
    >
      <PosIcon name="info" :size="12" class="text-slate-300" />
      Belum ada biaya tambahan.
    </div>

    <!-- List Biaya -->
    <div
      v-for="charge in charges"
      :key="charge.id"
      class="group flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 shadow-sm transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600"
    >
      <!-- Dropdown Jenis (PosModeSelect) -->
      <PosModeSelect
        :model-value="charge.type"
        :options="chargeTypes"
        :disabled="disabled"
        class="shrink-0"
        @update:model-value="emit('update', charge.id, 'type', $event)"
      />

      <!-- Keterangan -->
      <input
        type="text"
        class="h-7 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        placeholder="Keterangan..."
        :value="charge.description"
        :disabled="disabled"
        @input="emit('update', charge.id, 'description', ($event.target as HTMLInputElement).value)"
      />

      <!-- Nominal -->
      <div
        class="relative flex h-7 w-24 shrink-0 items-center rounded-md border border-slate-200 bg-white focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/15 dark:border-slate-700 dark:bg-slate-950"
      >
        <span class="pl-2 text-[10px] font-semibold text-slate-400">Rp</span>

        <PosCurrencyInput
          :id="`pos-additional-charge-${charge.id}`"
          :model-value="charge.amount"
          :disabled="disabled"
          class="h-full min-w-0 flex-1 border-0 bg-transparent px-1.5 text-right text-[11px] font-semibold text-slate-800 focus:ring-0 dark:text-slate-100"
          @update:model-value="emit('update', charge.id, 'amount', Math.max(0, Number($event) || 0))"
        />
      </div>

      <!-- Tombol Hapus -->
      <button
        type="button"
        class="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-900/20"
        :disabled="disabled"
        @click="emit('remove', charge.id)"
      >
        <PosIcon name="trash-2" :size="13" />
      </button>
    </div>
  </div>
</template>
