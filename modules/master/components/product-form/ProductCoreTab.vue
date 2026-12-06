<script setup lang="ts">
import type { ProductPayload } from '../../services/productService'
import type { OptionItem } from '@/shared/composables/useOption'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'

const props = defineProps<{
  form: ProductPayload
  categoryOptions: OptionItem[]
  unitOptions: OptionItem[]
  statusOptions: OptionItem[]
  saving: boolean
  loadingOptions: boolean
  generatingSku: boolean
  isEditing: boolean
  skuMode: 'manual' | 'auto'
}>()

const emit = defineEmits<{
  'update:form': [value: ProductPayload]
  'generate-sku': []
  'update:skuMode': [value: 'manual' | 'auto']
}>()

function patch<K extends keyof ProductPayload>(key: K, value: ProductPayload[K]): void {
  emit('update:form', { ...props.form, [key]: value })
}
</script>

<template>
  <section class="space-y-3">
    <!-- Identitas Produk -->
    <div class="grid grid-cols-1 gap-3 md:grid-cols-12">
      <!-- SKU -->
      <div class="md:col-span-7">
        <label for="product-sku" class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
          SKU
          <span class="text-rose-600">*</span>
        </label>

        <div class="flex items-stretch gap-2">
          <div class="min-w-0 flex-1">
            <BaseInput
              id="product-sku"
              :model-value="props.form.sku"
              maxlength="50"
              placeholder="Masukkan SKU produk"
              :disabled="props.saving || props.skuMode === 'auto'"
              @update:model-value="(v) => patch('sku', String(v ?? ''))"
            />
          </div>

          <button
            type="button"
            class="inline-flex shrink-0 items-center justify-center rounded-lg border px-3 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
            :class="
              props.skuMode === 'auto'
                ? 'border-primary-600 bg-primary-600 text-white hover:bg-primary-700'
                : 'border-primary-600 text-primary-700 hover:bg-primary-50 dark:border-primary-500 dark:text-primary-400 dark:hover:bg-primary-900/20'
            "
            :disabled="props.saving"
            @click="emit('update:skuMode', props.skuMode === 'auto' ? 'manual' : 'auto')"
          >
            {{ props.skuMode === 'auto' ? 'Auto Aktif' : 'Otomatis' }}
          </button>
        </div>

        <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {{
            props.skuMode === 'auto'
              ? 'SKU dibuat otomatis berdasarkan kategori dan bentuk sediaan.'
              : 'Masukkan SKU manual atau aktifkan mode otomatis.'
          }}
        </p>
      </div>

      <!-- Barcode -->
      <div class="md:col-span-5">
        <label for="product-barcode" class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Barcode</label>

        <BaseInput
          id="product-barcode"
          :model-value="props.form.barcode"
          maxlength="100"
          placeholder="Barcode produk"
          :disabled="props.saving"
          @update:model-value="(v) => patch('barcode', v ? String(v) : null)"
        />
      </div>

      <!-- Nama -->
      <div class="md:col-span-12">
        <label for="product-name" class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
          Nama Produk
          <span class="text-rose-600">*</span>
        </label>

        <BaseInput
          id="product-name"
          :model-value="props.form.name"
          maxlength="180"
          placeholder="Nama produk"
          :disabled="props.saving"
          required
          @update:model-value="(v) => patch('name', String(v ?? ''))"
        />
      </div>
    </div>

    <!-- Klasifikasi Produk -->
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <OptionSelect
        id="product-category"
        :model-value="props.form.category_id || null"
        :options="props.categoryOptions"
        label="Kategori"
        placeholder="Pilih kategori"
        search-placeholder="Cari kategori..."
        :required="true"
        :disabled="props.saving || props.loadingOptions"
        @update:model-value="(v) => patch('category_id', v != null ? Number(v) : 0)"
      />

      <OptionSelect
        :model-value="props.form.unit_id || null"
        :options="props.unitOptions"
        label="Satuan"
        placeholder="Pilih satuan"
        search-placeholder="Cari satuan..."
        :required="true"
        :disabled="props.saving || props.loadingOptions"
        @update:model-value="(v) => patch('unit_id', v != null ? Number(v) : 0)"
      />
    </div>

    <!-- Harga -->
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
          Harga Beli
          <span class="text-rose-600">*</span>
        </label>

        <CurrencyInput
          :model-value="Number(props.form.purchase_price ?? 0)"
          prefix="Rp"
          :disabled="props.saving"
          placeholder="0"
          :min="0"
          @update:model-value="(value: number | null) => patch('purchase_price', value ?? 0)"
        />
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
          Harga Jual
          <span class="text-rose-600">*</span>
        </label>

        <CurrencyInput
          :model-value="Number(props.form.selling_price ?? 0)"
          prefix="Rp"
          :disabled="props.saving"
          :allow-decimal="true"
          :max-decimals="2"
          placeholder="0"
          :min="0"
          @update:model-value="(value: number | null) => patch('selling_price', value ?? 0)"
        />
      </div>
    </div>

    <!-- Catatan -->
    <div>
      <BaseTextarea
        :model-value="props.form.description"
        label="Catatan"
        placeholder="Tambahkan catatan produk..."
        :rows="2"
        :disabled="props.saving"
        @update:model-value="(v) => patch('description', v ? String(v) : null)"
      />
    </div>

    <!-- Status -->
    <div>
      <OptionSelect
        :model-value="props.form.is_active"
        label="Status Produk"
        :options="props.statusOptions"
        :disabled="props.saving"
        :searchable="false"
        placeholder="Pilih status"
        @update:model-value="(v) => patch('is_active', Number(v) as 0 | 1)"
      />
    </div>
  </section>
</template>
