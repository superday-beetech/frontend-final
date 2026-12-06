<script setup lang="ts">
import { Plus, Trash2, Package, ShoppingCart, ShoppingBag } from 'lucide-vue-next'

import type { OptionItem } from '@/shared/composables/useOption'
import type { UnitConversionRow } from '../composables/useProductForm'

import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'

const props = defineProps<{
  rows: UnitConversionRow[]
  unitOptions: OptionItem[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:rows': [rows: UnitConversionRow[]]
  add: []
  remove: [index: number]
}>()

function updateRow(index: number, patch: Partial<UnitConversionRow>): void {
  const current = props.rows[index]
  if (!current || props.disabled) return

  const next = props.rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))

  emit('update:rows', next)
}

function updateNumber(index: number, key: 'qty' | 'selling_price', value: number | null): void {
  if (value === null || !Number.isFinite(value)) {
    updateRow(index, { [key]: null })
    return
  }

  updateRow(index, { [key]: value })
}

function updateConversionFactor(index: number, raw: string): void {
  if (raw.trim() === '') {
    updateRow(index, { qty: null })
    return
  }

  const num = Number(raw)

  if (!Number.isFinite(num) || num < 1) {
    updateRow(index, { qty: null })
    return
  }

  updateRow(index, { qty: Math.floor(num) })
}

function isRowValid(row: UnitConversionRow): boolean {
  if (row.unit_id === null) return false
  if (row.qty === null || row.qty < 1) return false

  if (row.is_sale_unit === 1 && (row.selling_price === null || row.selling_price < 0)) {
    return false
  }

  return true
}

function getUnitName(unitId: number | null): string {
  if (unitId === null) return 'Satuan'

  const option = props.unitOptions.find((item) => Number(item.value) === Number(unitId))

  return option?.label ?? 'Satuan'
}
</script>

<template>
  <section class="space-y-3">
    <!-- Header -->
    <div class="flex items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2">
        <Package class="h-4 w-4 shrink-0 text-primary-600" />

        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Satuan dan Kemasan Tambahan</h3>
          <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Atur satuan pembelian, penjualan, dan isi kemasan.</p>
        </div>
      </div>

      <span
        v-if="props.rows.length"
        class="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      >
        {{ props.rows.length }} satuan
      </span>
    </div>

    <!-- Informasi singkat -->
    <div
      class="flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 dark:border-blue-900/50 dark:bg-blue-950/20"
    >
      <Package class="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />

      <p class="text-[11px] leading-relaxed text-blue-800 dark:text-blue-300">
        Isi kemasan dihitung terhadap satuan dasar. Contoh: 1 Box berisi 100 Tablet, masukkan 100.
      </p>
    </div>

    <!-- Empty state -->
    <div
      v-if="props.rows.length === 0"
      class="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center dark:border-slate-700"
    >
      <Package class="mx-auto h-7 w-7 text-slate-400" />

      <p class="mt-2 text-xs font-medium text-slate-700 dark:text-slate-200">Belum ada satuan tambahan</p>

      <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Contoh: Strip, Box, atau Lusin.</p>
    </div>

    <!-- Unit rows -->
    <div
      v-for="(row, index) in props.rows"
      :key="`${row.unit_id ?? 'new'}-${index}`"
      class="rounded-lg border bg-white p-3 dark:bg-slate-900"
      :class="
        !isRowValid(row) && row.unit_id !== null ? 'border-amber-300 dark:border-amber-700' : 'border-slate-200 dark:border-slate-700'
      "
    >
      <!-- Row heading -->
      <div class="mb-3 flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <div
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
          >
            <Package class="h-3.5 w-3.5" />
          </div>

          <div class="min-w-0">
            <p class="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
              {{ getUnitName(row.unit_id) }}
            </p>
            <p class="text-[10px] text-slate-500 dark:text-slate-400">Satuan tambahan {{ index + 1 }}</p>
          </div>
        </div>

        <button
          type="button"
          class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-950/30"
          :disabled="props.disabled"
          aria-label="Hapus satuan"
          title="Hapus satuan"
          @click="emit('remove', index)"
        >
          <Trash2 class="h-3.5 w-3.5" />
        </button>
      </div>

      <!-- Unit and conversion -->
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label class="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Nama satuan / kemasan
            <span class="text-rose-600">*</span>
          </label>

          <OptionSelect
            :model-value="row.unit_id"
            :options="props.unitOptions"
            placeholder="Pilih satuan"
            search-placeholder="Cari satuan..."
            :disabled="props.disabled"
            @update:model-value="
              (value: number | string | null) =>
                updateRow(index, {
                  unit_id: value == null ? null : Number(value),
                })
            "
          />
        </div>

        <div>
          <label class="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Isi dalam satuan dasar
            <span class="text-rose-600">*</span>
          </label>

          <div
            class="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800/50"
          >
            <span class="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">1 {{ getUnitName(row.unit_id) }} =</span>

            <input
              :value="row.qty ?? ''"
              type="number"
              min="1"
              step="1"
              inputmode="numeric"
              placeholder="Jumlah"
              :disabled="props.disabled"
              class="w-full min-w-0 bg-transparent py-2 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-100"
              @input="(event) => updateConversionFactor(index, (event.target as HTMLInputElement).value)"
            />

            <span class="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">dasar</span>
          </div>
        </div>
      </div>

      <!-- Price and usage -->
      <div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label class="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Harga jual
            <span v-if="row.is_sale_unit === 1" class="text-rose-600">*</span>
          </label>

          <CurrencyInput
            :model-value="row.selling_price ?? 0"
            :min="0"
            prefix="Rp"
            placeholder="Harga jual"
            size="md"
            :disabled="props.disabled || row.is_sale_unit !== 1"
            @update:model-value="(value: number) => updateNumber(index, 'selling_price', value)"
          />
        </div>

        <div>
          <p class="mb-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">Digunakan untuk</p>

          <div class="flex flex-wrap gap-2">
            <!-- Purchase -->
            <label
              class="inline-flex min-h-9 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 transition"
              :class="
                row.is_purchase_unit === 1
                  ? 'border-primary-300 bg-primary-50/60 dark:border-primary-700 dark:bg-primary-950/20'
                  : 'border-slate-200 dark:border-slate-700'
              "
            >
              <input
                type="checkbox"
                :checked="row.is_purchase_unit === 1"
                :disabled="props.disabled"
                class="h-3.5 w-3.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                @change="
                  (event) =>
                    updateRow(index, {
                      is_purchase_unit: (event.target as HTMLInputElement).checked ? 1 : 0,
                    })
                "
              />

              <ShoppingBag class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />

              <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200">Pembelian</span>
            </label>

            <!-- Sale -->
            <label
              class="inline-flex min-h-9 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 transition"
              :class="
                row.is_sale_unit === 1
                  ? 'border-primary-300 bg-primary-50/60 dark:border-primary-700 dark:bg-primary-950/20'
                  : 'border-slate-200 dark:border-slate-700'
              "
            >
              <input
                type="checkbox"
                :checked="row.is_sale_unit === 1"
                :disabled="props.disabled"
                class="h-3.5 w-3.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                @change="
                  (event) => {
                    const checked = (event.target as HTMLInputElement).checked

                    updateRow(index, {
                      is_sale_unit: checked ? 1 : 0,
                      selling_price: checked ? row.selling_price : null,
                    })
                  }
                "
              />

              <ShoppingCart class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />

              <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200">Penjualan</span>
            </label>
          </div>
        </div>
      </div>

      <!-- Validation -->
      <div
        v-if="!isRowValid(row)"
        class="mt-3 rounded-md bg-amber-50 px-2.5 py-2 text-[11px] text-amber-700 dark:bg-amber-950/20 dark:text-amber-300"
      >
        Lengkapi satuan, isi kemasan, dan harga jual jika digunakan untuk penjualan.
      </div>
    </div>

    <!-- Footer -->
    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
      <p class="text-[10px] text-slate-500 dark:text-slate-400">Pastikan isi kemasan sesuai produk sebenarnya.</p>

      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="props.disabled"
        @click="emit('add')"
      >
        <Plus class="h-3.5 w-3.5" />
        Tambah Satuan
      </button>
    </div>
  </section>
</template>
