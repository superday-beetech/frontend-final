<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Plus, Trash2, Receipt, Save } from '@lucide/vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import type { CreatePurchaseInvoicePayload } from '../../types/purchaseInvoice'
import { getLocalDate } from '../../utils/purchaseOrderMath'

interface SupplierOption { id: number; name: string }
interface ExpenseAccountOption { id: number; code: string; name: string }

const props = defineProps<{
  show: boolean
  suppliers: SupplierOption[]
  accounts: ExpenseAccountOption[]
  saving: boolean
  formatCurrency: (value: number | string) => string
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: CreatePurchaseInvoicePayload]
}>()

interface ExpenseLine {
  account_id: string
  description: string
  amount: number
  tax_amount: number
}

const draft = reactive({
  supplier_id: '',
  supplier_invoice_number: '',
  invoice_date: getLocalDate(),
  due_date: '',
  notes: '',
})
const lines = ref<ExpenseLine[]>([])
const supplierOptions = computed(() => props.suppliers.map(item => ({ label: item.name, value: String(item.id) })))
const accountOptions = computed(() => props.accounts.map(item => ({ label: item.code + ' · ' + item.name, value: String(item.id) })))
const subtotal = computed(() => lines.value.reduce((sum, line) => sum + Math.max(0, Number(line.amount) || 0), 0))
const tax = computed(() => lines.value.reduce((sum, line) => sum + Math.max(0, Number(line.tax_amount) || 0), 0))
const total = computed(() => subtotal.value + tax.value)
const valid = computed(() => !!draft.supplier_id && !!draft.supplier_invoice_number.trim() && !!draft.invoice_date && lines.value.length > 0 &&
  lines.value.every(line => Number(line.account_id) > 0 && line.description.trim() !== '' &&
    Number.isFinite(Number(line.amount)) && Number(line.amount) > 0 &&
    Number.isFinite(Number(line.tax_amount)) && Number(line.tax_amount) >= 0) && total.value > 0)

watch(() => props.show, shown => {
  if (!shown) return
  draft.supplier_id = ''
  draft.supplier_invoice_number = ''
  draft.invoice_date = getLocalDate()
  draft.due_date = ''
  draft.notes = ''
  lines.value = [{ account_id: '', description: '', amount: 0, tax_amount: 0 }]
})

function addLine(): void {
  lines.value.push({ account_id: '', description: '', amount: 0, tax_amount: 0 })
}
function removeLine(index: number): void {
  if (lines.value.length > 1) lines.value.splice(index, 1)
}
function submit(): void {
  if (!valid.value || props.saving) return
  const payload: CreatePurchaseInvoicePayload = {
    source_type: 'expense',
    purchase_order_id: null,
    supplier_id: Number(draft.supplier_id),
    supplier_invoice_number: draft.supplier_invoice_number.trim() || null,
    invoice_date: draft.invoice_date,
    due_date: draft.due_date || null,
    discount_amount: '0',
    tax_amount: '0',
    other_charges: '0',
    notes: draft.notes.trim() || null,
    items: lines.value.map(line => ({
      account_id: Number(line.account_id),
      description: line.description.trim(),
      amount: Number(line.amount).toFixed(2),
      tax_amount: Number(line.tax_amount).toFixed(2),
    })),
  }
  emit('submit', payload)
}
</script>

<template>
  <BaseModal
    :open="show"
    title="Buat Invoice Biaya / Non-Stok"
    description="Untuk ongkir terpisah, listrik, internet, jasa, dan perlengkapan yang tidak masuk kartu stok."
    max-width="xl"
    :centered="true"
    :busy="saving"
    :close-on-backdrop="!saving"
    :close-on-escape="!saving"
    @close="emit('close')"
  >
    <form class="space-y-5" @submit.prevent="submit">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BaseSelect v-model="draft.supplier_id" label="Supplier" placeholder="Pilih supplier" :options="supplierOptions" searchable required :disabled="saving" />
        <BaseInput v-model="draft.supplier_invoice_number" label="No. Invoice Supplier" placeholder="Nomor dari supplier" required :disabled="saving" />
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Tanggal Invoice
          <input v-model="draft.invoice_date" type="date" required :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <label class="block text-sm font-medium text-slate-700 dark:text-slate-200">Jatuh Tempo
          <input v-model="draft.due_date" type="date" :min="draft.invoice_date" :disabled="saving" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
        </label>
      </div>

      <section class="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <div class="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div class="flex items-center gap-2 text-sm font-semibold"><Receipt class="size-4 text-primary-600" /> Rincian Beban</div>
          <button type="button" class="inline-flex items-center gap-1.5 rounded-lg border border-primary-200 bg-white px-3 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-50 dark:border-primary-900 dark:bg-slate-900 dark:text-primary-300" :disabled="saving" @click="addLine"><Plus class="size-3.5" /> Tambah Baris</button>
        </div>
        <div class="space-y-3 p-4">
          <div v-for="(line, index) in lines" :key="index" class="grid grid-cols-1 items-end gap-3 rounded-lg border border-slate-100 p-3 sm:grid-cols-12 dark:border-slate-800">
            <div class="sm:col-span-4">
              <BaseSelect v-model="line.account_id" label="Akun Beban" placeholder="Pilih akun beban" :options="accountOptions" searchable required :disabled="saving" />
            </div>
            <div class="sm:col-span-4">
              <BaseInput v-model="line.description" label="Uraian" placeholder="Contoh: biaya internet Desember" required :disabled="saving" />
            </div>
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Nominal</label>
              <CurrencyInput v-model="line.amount" allow-decimal size="md" :disabled="saving" />
            </div>
            <div class="sm:col-span-1">
              <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Pajak</label>
              <CurrencyInput v-model="line.tax_amount" allow-decimal size="md" :disabled="saving" />
            </div>
            <div class="flex justify-end sm:col-span-1">
              <button type="button" class="inline-flex size-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:hover:bg-rose-950/30" :disabled="saving || lines.length === 1" aria-label="Hapus baris" @click="removeLine(index)"><Trash2 class="size-4" /></button>
            </div>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BaseInput v-model="draft.notes" label="Catatan (opsional)" placeholder="Catatan invoice" :disabled="saving" />
        <dl class="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <div class="flex justify-between"><dt class="text-slate-500">Subtotal beban</dt><dd class="font-semibold tabular-nums">{{ formatCurrency(subtotal) }}</dd></div>
          <div class="mt-1 flex justify-between"><dt class="text-slate-500">Pajak masukan</dt><dd class="font-semibold tabular-nums">{{ formatCurrency(tax) }}</dd></div>
          <div class="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base dark:border-slate-700"><dt class="font-semibold">Total AP</dt><dd class="font-bold text-primary-700 dark:text-primary-300">{{ formatCurrency(total) }}</dd></div>
        </dl>
      </div>
      <p class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">Invoice disimpan sebagai Draft. Posting akan mendebit akun beban dan pajak masukan (jika ada), lalu mengkredit Utang Supplier. Tidak ada mutasi stok atau GRNI.</p>
      <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
        <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium" :disabled="saving" @click="emit('close')">Batal</button>
        <button type="submit" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="!valid || saving"><Save class="size-4" />{{ saving ? 'Menyimpan...' : 'Simpan Draft Biaya' }}</button>
      </div>
    </form>
  </BaseModal>
</template>
