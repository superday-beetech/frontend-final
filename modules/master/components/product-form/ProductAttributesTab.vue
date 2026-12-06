<script setup lang="ts">
import type { OptionItem } from '@/shared/composables/useOption'
import type { InfoRow, PharmacyForm, UnitConversionRow } from '../composables/useProductForm.ts'
import type { ImageRow } from '../composables/useProductImages.ts'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'

import ProductImagesField from './ProductImagesField.vue'
import ProductInfoList from './ProductInfoList.vue'
import ProductUnitConversions from './ProductUnitConversions.vue'

const props = defineProps<{
  pharmacyForm: PharmacyForm
  unitConversions: UnitConversionRow[]
  productInfos: InfoRow[]
  images: ImageRow[]
  imageUploading: boolean
  dosageFormOptions: OptionItem[]
  unitOptions: OptionItem[]
  infoTypeOptions: OptionItem[]
  selectedDosageFormId: number | string | null
  saving: boolean
  loadingOptions: boolean
}>()

const emit = defineEmits({
  'update:pharmacy-form': (_value: PharmacyForm) => true,
  'update:unit-conversions': (_rows: UnitConversionRow[]) => true,
  'update:product-infos': (_rows: InfoRow[]) => true,
  'dosage-form-change': (_value: number | string | null) => true,
  'add-unit-conversion': () => true,
  'remove-unit-conversion': (_index: number) => true,
  'add-product-info': () => true,
  'remove-product-info': (_index: number) => true,
  'add-image': (_file: File) => true,
  'remove-image': (_index: number) => true,
  'set-primary-image': (_index: number) => true,
})

function patch<K extends keyof PharmacyForm>(key: K, value: PharmacyForm[K]): void {
  emit('update:pharmacy-form', {
    ...props.pharmacyForm,
    [key]: value,
  })
}

function updateUnitConversions(rows: UnitConversionRow[]): void {
  emit('update:unit-conversions', rows)
}

function updateProductInfos(rows: InfoRow[]): void {
  emit('update:product-infos', rows)
}

function updateDosageForm(value: number | string | null): void {
  emit('dosage-form-change', value)
}

function addUnitConversion(): void {
  emit('add-unit-conversion')
}

function removeUnitConversion(index: number): void {
  emit('remove-unit-conversion', index)
}

function addProductInfo(): void {
  emit('add-product-info')
}

function removeProductInfo(index: number): void {
  emit('remove-product-info', index)
}

function addImage(file: File): void {
  emit('add-image', file)
}

function removeImage(index: number): void {
  emit('remove-image', index)
}

function setPrimaryImage(index: number): void {
  emit('set-primary-image', index)
}

// BaseButtonSpin dapat mengirim number | null.
function updateMinStock(value: number | null): void {
  patch('min_stock', Math.max(0, Math.trunc(value ?? 0)))
}

function updateMaxStock(value: number | null): void {
  patch('max_stock', Math.max(0, Math.trunc(value ?? 0)))
}
</script>

<template>
  <div class="space-y-3">
    <!-- Informasi Farmasi -->
    <section class="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <div class="mb-3">
        <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Informasi Farmasi</h3>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Identitas, kandungan, dan klasifikasi obat.</p>
      </div>

      <div class="grid grid-cols-1 gap-x-3 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
        <BaseInput
          :model-value="props.pharmacyForm.generic_name"
          label="Nama generik"
          placeholder="Contoh: Paracetamol"
          :disabled="props.saving"
          maxlength="200"
          @update:model-value="(v) => patch('generic_name', String(v ?? ''))"
        />

        <BaseInput
          :model-value="props.pharmacyForm.active_ingredient"
          label="Zat aktif"
          placeholder="Contoh: Paracetamol"
          :disabled="props.saving"
          maxlength="200"
          @update:model-value="(v) => patch('active_ingredient', String(v ?? ''))"
        />

        <OptionSelect
          :model-value="props.selectedDosageFormId"
          :options="props.dosageFormOptions"
          label="Bentuk sediaan"
          id="dosage-form"
          placeholder="Pilih bentuk sediaan"
          search-placeholder="Cari bentuk sediaan..."
          :disabled="props.saving || props.loadingOptions"
          @update:model-value="updateDosageForm"
        />

        <BaseInput
          :model-value="props.pharmacyForm.strength"
          label="Kekuatan / dosis"
          placeholder="Contoh: 500 mg"
          :disabled="props.saving"
          maxlength="200"
          @update:model-value="(v) => patch('strength', String(v ?? ''))"
        />

        <BaseInput
          :model-value="props.pharmacyForm.drug_class"
          label="Golongan obat"
          placeholder="Contoh: Obat bebas, obat keras"
          :disabled="props.saving"
          maxlength="50"
          @update:model-value="(v) => patch('drug_class', String(v ?? ''))"
        />

        <BaseInput
          :model-value="props.pharmacyForm.bpom_number"
          label="Nomor izin edar / BPOM"
          placeholder="Masukkan nomor izin edar"
          :disabled="props.saving"
          maxlength="200"
          @update:model-value="(v) => patch('bpom_number', String(v ?? ''))"
        />
      </div>

      <div class="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
        <BaseCheckbox
          :model-value="props.pharmacyForm.requires_prescription"
          label="Obat memerlukan resep dokter"
          description="Penjualan wajib menggunakan resep."
          variant="svg-draw"
          :true-value="1"
          :false-value="0"
          :disabled="props.saving"
          @update:model-value="(v) => patch('requires_prescription', Number(v))"
        />
      </div>
    </section>

    <!-- Satuan dan Kemasan -->
    <section class="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <div class="mb-3">
        <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Satuan dan Kemasan</h3>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Atur satuan penjualan dan konversi terhadap satuan dasar.</p>
      </div>

      <ProductUnitConversions
        :rows="props.unitConversions"
        :unit-options="props.unitOptions"
        :disabled="props.saving"
        @update:rows="updateUnitConversions"
        @add="addUnitConversion"
        @remove="removeUnitConversion"
      />
    </section>

    <!-- Informasi Tambahan -->
    <section class="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <!-- <div class="mb-3">
        <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Informasi Tambahan</h3>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Keterangan tambahan mengenai produk.</p>
      </div> -->

      <ProductInfoList
        :rows="props.productInfos"
        :type-options="props.infoTypeOptions"
        :disabled="props.saving"
        @update:rows="updateProductInfos"
        @add="addProductInfo"
        @remove="removeProductInfo"
      />
    </section>

    <!-- Gambar Produk -->
    <section class="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <!--  <div class="mb-3">
        <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Gambar Produk</h3>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Kelola gambar dan pilih gambar utama.</p>
      </div> -->

      <ProductImagesField
        :images="props.images"
        :uploading="props.imageUploading"
        :disabled="props.saving"
        @add="addImage"
        @remove="removeImage"
        @set-primary="setPrimaryImage"
      />
    </section>

    <!-- Pengelolaan Stok -->
    <section class="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <div class="mb-3">
        <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Pengelolaan Stok</h3>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Atur batas persediaan dan lokasi penyimpanan.</p>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Stok minimum</label>
          <BaseButtonSpin
            :model-value="props.pharmacyForm.min_stock"
            :min="0"
            prefix=""
            placeholder="0"
            size="md"
            :disabled="props.saving"
            @update:model-value="updateMinStock"
          />
          <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Peringatan stok menipis.</p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Stok maksimum</label>
          <BaseButtonSpin
            :model-value="props.pharmacyForm.max_stock ?? 0"
            :min="0"
            prefix=""
            placeholder="0"
            size="md"
            :disabled="props.saving"
            @update:model-value="updateMaxStock"
          />
          <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Target persediaan.</p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Rak / lokasi</label>
          <input
            :value="props.pharmacyForm.rack_location"
            type="text"
            maxlength="50"
            placeholder="Contoh: A1"
            :disabled="props.saving"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            @input="(e) => patch('rack_location', (e.target as HTMLInputElement).value)"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Pabrik / produsen</label>
          <input
            :value="props.pharmacyForm.manufacturer"
            type="text"
            maxlength="150"
            placeholder="Contoh: Kimia Farma"
            :disabled="props.saving"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            @input="(e) => patch('manufacturer', (e.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </section>
  </div>
</template>
