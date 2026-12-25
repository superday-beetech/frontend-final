<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Plus, Trash2, Package, Save } from '@lucide/vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import type { Product } from '@/modules/master/services/productService'
import type { CreatePurchaseInvoicePayload } from '../../types/purchaseInvoice'
import { getLocalDate } from '../../utils/purchaseOrderMath'

interface SupplierOption { id: number; name: string }
interface StockLine {
  product_id: string
  unit_id: string
  quantity: string
  conversion_factor: string
  unit_price: number
  discount_amount: number
  tax_amount: number
}
const props = defineProps<{
  show: boolean
  suppliers: SupplierOption[]
  products: Product[]
  loadingProducts: boolean
  saving: boolean
  formatCurrency: (value: number | string) => string
}>()
const emit = defineEmits<{ close: []; submit: [payload: CreatePurchaseInvoicePayload] }>()
const draft = reactive({ supplier_id: '', supplier_invoice_number: '', invoice_date: getLocalDate(), due_date: '', discount_amount: 0, tax_amount: 0, notes: '' })
const lines = ref<StockLine[]>([])
const supplierOptions = computed(() => props.suppliers.map(x => ({ label: x.name, value: String(x.id) })))
const productOptions = computed(() => props.products.map(x => ({ label: (x.sku ? x.sku + ' · ' : '') + x.name, value: String(x.id) })))
const selectedProduct = (line: StockLine) => props.products.find(x => x.id === Number(line.product_id))
const unitOptions = (line: StockLine) => {
  const product = selectedProduct(line)
  const activeUnits = (product?.units ?? []).filter(unit => Number(unit.is_active) === 1)
  const purchaseUnits = activeUnits.filter(unit => Number(unit.is_purchase_unit) === 1)
  const units = purchaseUnits.length > 0 ? purchaseUnits : activeUnits.filter(unit => Number(unit.is_base) === 1)
  return units.map(unit => ({ label: (unit.unit_name || unit.unit_abbreviation || ('Satuan #' + unit.unit_id)) + (Number(unit.is_purchase_unit) === 1 ? ' · Pembelian' : ''), value: String(unit.unit_id) }))
}
const subtotal = computed(() => lines.value.reduce((sum, line) => sum + Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.unit_price) || 0) - Math.max(0, Number(line.discount_amount) || 0), 0))
const totalTax = computed(() => lines.value.reduce((sum, line) => sum + Math.max(0, Number(line.tax_amount) || 0), 0) + Math.max(0, Number(draft.tax_amount) || 0))
const total = computed(() => subtotal.value - Math.max(0, Number(draft.discount_amount) || 0) + totalTax.value)
const valid = computed(() => !!draft.supplier_id && !!draft.supplier_invoice_number.trim() && !!draft.invoice_date && lines.value.length > 0 && lines.value.every(line => {
  const product = selectedProduct(line)
  return !!product && Number(line.unit_id) > 0 && Number(line.quantity) > 0 && Number(line.unit_price) >= 0 &&
    Number(line.conversion_factor) > 0 && Number(line.discount_amount) >= 0 && Number(line.tax_amount) >= 0
}) && Number(draft.discount_amount) >= 0 && total.value > 0)
function emptyLine(): StockLine { return { product_id: '', unit_id: '', quantity: '1', conversion_factor: '1', unit_price: 0, discount_amount: 0, tax_amount: 0 } }
watch(() => props.show, shown => {
  if (!shown) return
  draft.supplier_id = ''; draft.supplier_invoice_number = ''; draft.invoice_date = getLocalDate()
  draft.due_date = ''; draft.discount_amount = 0; draft.tax_amount = 0; draft.notes = ''
  lines.value = [emptyLine()]
})
function onProductChange(line: StockLine): void {
  const product = selectedProduct(line)
  const activeUnits = (product?.units ?? []).filter(unit => Number(unit.is_active) === 1)
  const purchaseUnits = activeUnits.filter(unit => Number(unit.is_purchase_unit) === 1)
  const units = purchaseUnits.length > 0 ? purchaseUnits : activeUnits.filter(unit => Number(unit.is_base) === 1)
  const unit = units[0]
  line.unit_id = String(unit?.unit_id ?? product?.unit_id ?? '')
  line.conversion_factor = String(unit?.conversion_factor ?? 1)
  line.unit_price = Number(product?.purchase_price ?? 0)
}
function onUnitChange(line: StockLine): void {
  const unit = selectedProduct(line)?.units.find(x => Number(x.unit_id) === Number(line.unit_id))
  if (unit) line.conversion_factor = String(unit.conversion_factor)
}
function addLine(): void { lines.value.push(emptyLine()) }
function removeLine(index: number): void { if (lines.value.length > 1) lines.value.splice(index, 1) }
function submit(): void {
  if (!valid.value || props.saving) return
  emit('submit', {
    source_type: 'direct', purchase_order_id: null, supplier_id: Number(draft.supplier_id),
    supplier_invoice_number: draft.supplier_invoice_number.trim() || null, invoice_date: draft.invoice_date,
    due_date: draft.due_date || null, discount_amount: Number(draft.discount_amount).toFixed(2),
    tax_amount: Number(draft.tax_amount).toFixed(2), other_charges: '0', notes: draft.notes.trim() || null,
    items: lines.value.map(line => ({
      purchase_order_item_id: null, product_id: Number(line.product_id), unit_id: Number(line.unit_id),
      quantity: Number(line.quantity).toFixed(6), conversion_factor: line.conversion_factor,
      unit_price: Number(line.unit_price).toFixed(2), discount_amount: Number(line.discount_amount).toFixed(2),
      tax_amount: Number(line.tax_amount).toFixed(2),
    })),
  })
}
</script>

<template>
  <BaseModal :open="show" title="Invoice Barang Manual" description="Masukkan barang dari invoice supplier. Draft wajib ditautkan ke GR posted sebelum verifikasi atau posting." max-width="full" :centered="true" :busy="saving || loadingProducts" :close-on-backdrop="!saving" :close-on-escape="!saving" @close="emit('close')">
    <form class="space-y-5" @submit.prevent="submit">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BaseSelect v-model="draft.supplier_id" label="Supplier" placeholder="Pilih supplier" :options="supplierOptions" searchable required :disabled="saving" />
        <BaseInput v-model="draft.supplier_invoice_number" label="No. Invoice Supplier" placeholder="Nomor dari supplier" required :disabled="saving" />
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Tanggal Invoice<input v-model="draft.invoice_date" type="date" required :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Jatuh Tempo<input v-model="draft.due_date" type="date" :min="draft.invoice_date" :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></label>
      </div>
      <section class="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <div class="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div class="flex items-center gap-2 text-sm font-semibold"><Package class="size-4 text-primary-600" /> Baris Barang</div>
          <button type="button" class="inline-flex items-center gap-1 rounded-lg border border-primary-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 dark:border-primary-900 dark:bg-slate-900 dark:text-primary-300" :disabled="saving || loadingProducts" @click="addLine"><Plus class="size-3.5" /> Tambah Barang</button>
        </div>
        <div v-if="loadingProducts" class="p-6 text-center text-sm text-slate-500">Memuat katalog produk...</div>
        <div v-else class="space-y-3 p-4">
          <div v-for="(line, index) in lines" :key="index" class="grid grid-cols-1 items-end gap-3 rounded-lg border border-slate-100 p-3 sm:grid-cols-12 dark:border-slate-800">
            <div class="sm:col-span-4"><BaseSelect v-model="line.product_id" label="Produk" placeholder="Pilih produk" :options="productOptions" searchable required :disabled="saving" @change="onProductChange(line)" /></div>
            <div class="sm:col-span-3"><BaseSelect v-model="line.unit_id" label="Satuan" placeholder="Satuan pembelian" :options="unitOptions(line)" required :disabled="saving || !line.product_id" @change="onUnitChange(line)" /></div>
            <div class="sm:col-span-1"><BaseInput v-model="line.quantity" label="Qty" type="number" min="0.000001" step="0.000001" required :disabled="saving" /></div>
            <div class="sm:col-span-2"><label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Harga Satuan</label><CurrencyInput v-model="line.unit_price" allow-decimal size="md" :disabled="saving" /></div>
            <div class="sm:col-span-1"><label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Pajak</label><CurrencyInput v-model="line.tax_amount" allow-decimal size="md" :disabled="saving" /></div>
            <div class="flex justify-end sm:col-span-1"><button type="button" class="inline-flex size-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30" :disabled="saving || lines.length === 1" aria-label="Hapus baris" @click="removeLine(index)"><Trash2 class="size-4" /></button></div>
          </div>
        </div>
      </section>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BaseInput v-model="draft.notes" label="Catatan (opsional)" placeholder="Catatan invoice" :disabled="saving" />
        <dl class="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60"><div class="flex justify-between"><dt class="text-slate-500">Subtotal barang</dt><dd class="font-semibold">{{ formatCurrency(subtotal) }}</dd></div><div class="mt-1 flex justify-between"><dt class="text-slate-500">Diskon header</dt><dd class="font-semibold">{{ formatCurrency(draft.discount_amount) }}</dd></div><div class="mt-1 flex justify-between"><dt class="text-slate-500">Pajak</dt><dd class="font-semibold">{{ formatCurrency(totalTax) }}</dd></div><div class="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base dark:border-slate-700"><dt class="font-semibold">Total</dt><dd class="font-bold text-primary-700 dark:text-primary-300">{{ formatCurrency(total) }}</dd></div></dl>
      </div>
      <p class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">Draft belum dapat diverifikasi atau diposting sampai seluruh kuantitas barang dialokasikan ke GR posted milik supplier yang sama.</p>
      <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700"><button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm" :disabled="saving" @click="emit('close')">Batal</button><button type="submit" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="!valid || saving || loadingProducts"><Save class="size-4" /> Simpan Draft Barang</button></div>
    </form>
  </BaseModal>
</template>
