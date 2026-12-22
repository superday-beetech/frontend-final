<script setup lang="ts">
import { computed, ref, toRef, useId, watch } from 'vue'
import { FileText, Info, LoaderCircle, Receipt, Save } from '@lucide/vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'

import type { InvoiceDraft, InvoiceDraftLine } from '../../types/purchaseInvoice'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import DiscountInput from '@/shared/components/ui/form/DiscountInput.vue'
import BaseMobileDate from '@/shared/components/ui/mobile/MobileDateCanvasInput.vue'

import { useDateConstraints } from '@/shared/composables/useDateConstraints'
import type { DiscountMode } from '@/shared/composables/useDiscount'

import PurchaseInvoiceLinesTable from './PurchaseInvoiceLinesTable.vue'

interface SupplierOption {
  id: number
  name: string
}

const props = defineProps<{
  show: boolean
  suppliers: SupplierOption[]
  draft: InvoiceDraft
  draftLines: InvoiceDraftLine[]
  selectedLines: InvoiceDraftLine[]
  loadingReceipts: boolean
  saving: boolean
  draftSubtotal: number
  draftTotal: number
  formatCurrency: (value: number | string | null | undefined) => string
  formatNumber: (value: number | string | null | undefined) => string
}>()

const emit = defineEmits<{
  close: []
  supplierChange: []
  toggleLine: [line: InvoiceDraftLine]
  submit: []
}>()

const uid = useId()
const fieldId = (name: string) => `invoice-${name}-${uid}`

const draft = toRef(props, 'draft')

// ==================================================
// State: Mode Diskon & Pajak
// ==================================================
const discountMode = ref<DiscountMode>('amount')
const taxMode = ref<DiscountMode>('amount')

// ==================================================
// Kalkulasi (Siap dikirim ke API dalam bentuk nominal)
// ==================================================
const actualDiscountAmount = computed(() => {
  const val = Number(draft.value.discount_amount) || 0
  return discountMode.value === 'percent' ? (props.draftSubtotal * val) / 100 : val
})

const actualTaxAmount = computed(() => {
  const val = Number(draft.value.tax_amount) || 0
  const taxableBase = props.draftSubtotal - actualDiscountAmount.value
  return taxMode.value === 'percent' ? (taxableBase * val) / 100 : val
})

// ==================================================
// Validasi
// ==================================================
const DUE_DATE_ERROR = 'Jatuh tempo tidak boleh sebelum tanggal invoice.'

const supplierOptions = computed(() => props.suppliers.map((s) => ({ label: s.name, value: String(s.id) })))

const { minDate: minDue, maxDate } = useDateConstraints({
  min: computed(() => draft.value.invoice_date),
  maxYearFromNow: 1,
})

const hasInvalidDueDate = computed(() => {
  const { invoice_date, due_date } = draft.value
  return !!invoice_date && !!due_date && due_date < invoice_date
})

const dueError = computed(() => (hasInvalidDueDate.value ? DUE_DATE_ERROR : null))

// Sinkronisasi jika tanggal invoice dimajukan melewati jatuh tempo
watch(
  () => draft.value.invoice_date,
  (invoiceDate) => {
    const due = draft.value.due_date
    if (invoiceDate && due && due < invoiceDate) draft.value.due_date = invoiceDate
  }
)

function isValidAmount(value: unknown): boolean {
  const str = String(value ?? '').trim()
  if (str === '') return false
  const num = Number(str)
  return Number.isFinite(num) && num >= 0
}

function isLineValid(line: InvoiceDraftLine): boolean {
  const quantity = Number(line.quantityBase || 0)
  const maximum = Number(line.item.remaining_quantity_base) || 0
  return quantity > 0 && quantity <= maximum
}

const hasSupplier = computed(() => String(draft.value.supplier_id ?? '').trim() !== '')
const hasInvoiceDate = computed(() => String(draft.value.invoice_date ?? '').trim() !== '')
const isLoading = computed(() => props.saving || props.loadingReceipts)

const submitBlockedReason = computed<string | null>(() => {
  const rules: [blocked: boolean, message: string][] = [
    [props.saving, 'Sedang menyimpan invoice...'],
    [props.loadingReceipts, 'Sedang memuat Goods Receipt...'],
    [!hasSupplier.value, 'Pilih supplier terlebih dahulu.'],
    [String(draft.value.supplier_invoice_number ?? '').trim() === '', 'Nomor invoice asli dari supplier wajib diisi.'],
    [!hasInvoiceDate.value, 'Tanggal invoice wajib diisi.'],
    [hasInvalidDueDate.value, DUE_DATE_ERROR],
    [!isValidAmount(draft.value.discount_amount), 'Periksa nominal diskon.'],
    [!isValidAmount(draft.value.tax_amount), 'Periksa nominal pajak.'],
    [!isValidAmount(draft.value.other_charges), 'Periksa nominal biaya tambahan.'],
    [!Number.isFinite(props.draftTotal) || props.draftTotal < 0, 'Total invoice tidak boleh negatif.'],
    [props.selectedLines.length === 0, 'Pilih minimal satu item Goods Receipt.'],
    [props.selectedLines.some((line) => !isLineValid(line)), 'Periksa kuantitas item yang dipilih.'],
  ]
  return rules.find(([blocked]) => blocked)?.[1] ?? null
})

const canSubmit = computed(() => props.show && submitBlockedReason.value === null)

// ==================================================
// Handlers
// ==================================================
function handleClose(): void {
  if (props.saving || !props.show) return
  emit('close')
}

function handleSubmit(): void {
  if (canSubmit.value) emit('submit')
}

function handleSupplierChange(): void {
  if (!isLoading.value) emit('supplierChange')
}

</script>

<template>
  <BaseModal
    :open="show"
    title="Draft Invoice Supplier"
    description="Buat tagihan berdasarkan kuantitas Goods Receipt yang belum ditagihkan."
    max-width="full"
    :centered="true"
    :scrollable="false"
    :close-on-backdrop="!saving"
    :close-on-escape="!saving"
    :busy="isLoading"
    @close="handleClose"
  >
  <!-- Body: mobile ditumpuk dan seluruhnya scroll, md+ dua kolom dengan scroll masing-masing -->
  <div class="flex h-full min-h-0 flex-col">
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
    <!-- Kiri: informasi dan biaya -->
    <div
      class="custom-scrollbar w-full shrink-0 border-b border-slate-200 p-5 md:w-[28rem] md:overflow-y-auto md:border-r md:border-b-0 lg:w-[31rem] dark:border-slate-800"
    >
      <section class="space-y-4">
        <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <FileText class="size-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
          Informasi Invoice
        </h3>

        <div class="grid grid-cols-1 gap-4">
          <BaseSelect
            :id="fieldId('supplier')"
            v-model="draft.supplier_id"
            :options="supplierOptions"
            label="Supplier"
            placeholder="Pilih supplier"
            search-placeholder="Cari supplier..."
            size="md"
            required
            floating
            searchable
            :disabled="isLoading"
            @change="handleSupplierChange"
          />

          <BaseInput
            v-model="draft.supplier_invoice_number"
            label="No. Invoice Supplier"
            placeholder="Nomor invoice dari supplier"
            maxlength="100"
            autocomplete="off"
            floating
            clearable
            required
            :disabled="saving"
          />

          <BaseMobileDate
            v-model="draft.invoice_date"
            label="Tanggal Invoice"
            placeholder="Pilih tanggal…"
            position="bottom"
            :max="maxDate"
            :disabled="saving"
          />

          <BaseMobileDate
            v-model="draft.due_date"
            label="Jatuh Tempo"
            placeholder="Pilih jatuh tempo…"
            position="bottom"
            :min="minDue"
            :max="maxDate"
            :error="dueError"
            :disabled="saving"
          />

          <BaseTextarea
            v-model="draft.notes"
            label="Catatan (opsional)"
            :rows="3"
            show-counter
            auto-resize
            floating
            :disabled="saving"
          />
        </div>
      </section>

      <!-- Komponen biaya -->
      <section class="mt-8 space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
        <div class="flex items-center justify-between">
          <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <Receipt class="size-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
            Komponen Biaya
          </h3>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <!-- ✅ Diskon (Persen / Rp) -->
          <div class="space-y-1.5">
            <DiscountInput
              :id="fieldId('discount_amount')"
              :model-value="Number(draft.discount_amount) || 0"
              :mode="discountMode"
              :base="draftSubtotal"
              label="Diskon"
              size="md"
              :disabled="saving"
              @update:mode="discountMode = $event"
              @update:model-value="draft.discount_amount = String($event)"
            />
          </div>

          <!-- ✅ Pajak (Persen / Rp) -->
          <div class="space-y-1.5">
            <DiscountInput
              :id="fieldId('tax_amount')"
              :model-value="Number(draft.tax_amount) || 0"
              :mode="taxMode"
              :base="draftSubtotal - actualDiscountAmount"
              label="Pajak"
              size="md"
              :disabled="saving"
              @update:mode="taxMode = $event"
              @update:model-value="draft.tax_amount = String($event)"
            />
          </div>

          <!-- ✅ Biaya Tambahan (Nominal Rp) -->
          <div class="space-y-1.5 sm:col-span-2">
            <label :for="fieldId('other_charges')" class="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Biaya Tambahan (Ongkir, dll)
            </label>
            <div class="relative">
              <CurrencyInput
                :id="fieldId('other_charges')"
                :model-value="Number(draft.other_charges) || 0"
                allow-decimal
                size="md"
                :disabled="saving"
                @update:model-value="draft.other_charges = String($event)"
              />
            </div>
          </div>
        </div>

        <!-- Rangkuman Total -->
        <dl class="mt-6 rounded-xl border border-primary-100 bg-primary-50 p-4 dark:border-primary-900/30 dark:bg-primary-950/20">
          <div class="mb-2 flex items-center justify-between gap-3">
            <dt class="text-xs font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">Subtotal Item</dt>
            <dd class="text-sm font-semibold text-slate-800 tabular-nums dark:text-slate-100">
              {{ formatCurrency(draftSubtotal) }}
            </dd>
          </div>

          <!-- Menampilkan info tambahan jika pakai persen (opsional tapi bagus untuk UX) -->
          <div
            v-if="discountMode === 'percent' && actualDiscountAmount > 0"
            class="mb-2 flex items-center justify-between gap-3 text-xs text-slate-500"
          >
            <dt>Potongan Diskon</dt>
            <dd class="tabular-nums">- {{ formatCurrency(actualDiscountAmount) }}</dd>
          </div>
          <div
            v-if="taxMode === 'percent' && actualTaxAmount > 0"
            class="mb-2 flex items-center justify-between gap-3 text-xs text-slate-500"
          >
            <dt>Pajak (PPN)</dt>
            <dd class="tabular-nums">+ {{ formatCurrency(actualTaxAmount) }}</dd>
          </div>

          <div class="flex items-center justify-between gap-3 border-t border-primary-200 pt-2 dark:border-primary-800/50">
            <dt class="text-sm font-bold text-primary-700 dark:text-primary-400">Estimasi Total</dt>
            <dd class="text-lg font-bold text-primary-700 tabular-nums dark:text-primary-400">
              {{ formatCurrency(draftTotal) }}
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <!-- Kanan: tabel item Goods Receipt -->
    <div class="flex min-h-96 min-w-0 flex-1 flex-col bg-slate-50/50 md:min-h-0 dark:bg-slate-900/50">
      <PurchaseInvoiceLinesTable
        class="flex h-full flex-col"
        :draft-lines="draftLines"
        :selected-lines="selectedLines"
        :loading-receipts="loadingReceipts"
        :saving="saving"
        :has-supplier="hasSupplier"
        :format-currency="formatCurrency"
        :format-number="formatNumber"
        @toggle-line="emit('toggleLine', $event)"
      />
    </div>
    </div>
  </div>
  <template #footer>
    <div class="flex w-full flex-wrap items-center justify-between gap-3">
              <p
                role="status"
                class="flex items-center gap-1.5 text-xs"
                :class="submitBlockedReason ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'"
              >
                <Info v-if="submitBlockedReason" class="size-3.5 shrink-0" aria-hidden="true" />
                {{ submitBlockedReason ?? 'Siap disimpan sebagai draft invoice.' }}
              </p>

              <div class="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400/40 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  :disabled="saving"
                  @click="handleClose"
                >
                  Batal
                </button>

                <button
                  type="button"
                  class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
                  :disabled="!canSubmit"
                  @click="handleSubmit"
                >
                  <LoaderCircle v-if="saving" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  <Save v-else class="size-4" aria-hidden="true" />
                  {{ saving ? 'Menyimpan...' : 'Simpan Draft Invoice' }}
                </button>
              </div>
    </div>
  </template>
  </BaseModal>
</template>