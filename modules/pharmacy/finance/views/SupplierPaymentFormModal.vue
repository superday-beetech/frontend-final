<script setup lang="ts">
import { computed, reactive } from 'vue'
import { Save } from 'lucide-vue-next'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import type { SupplierPaymentPayload } from '../types/finance'

interface SupplierOption {
  id: number
  name: string
}

defineProps<{ suppliers: SupplierOption[] }>()
const emit = defineEmits<{
  select: [payload: SupplierPaymentPayload]
  close: []
}>()

const today = () => {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

const form = reactive({
  supplier_id: '',
  payment_date: today(),
  amount: '',
  payment_method: 'transfer',
  custom_payment_method: '',
  reference_number: '',
  notes: '',
})

const props = defineProps<{ suppliers: SupplierOption[] }>()
const supplierOptions = computed(() => props.suppliers.map((supplier) => ({
  label: supplier.name,
  value: supplier.id,
})))

const submit = () => {
  const supplierId = Number(form.supplier_id)
  const amount = Number(form.amount)
  const paymentMethod = form.payment_method === 'other'
    ? form.custom_payment_method.trim()
    : form.payment_method

  if (!Number.isInteger(supplierId) || supplierId < 1) return
  if (!form.payment_date || !Number.isFinite(amount) || amount <= 0) return
  if (!paymentMethod) return

  emit('select', {
    supplier_id: supplierId,
    payment_date: form.payment_date,
    amount,
    payment_method: paymentMethod,
    reference_number: form.reference_number.trim() || null,
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="submit">
    <div class="rounded-xl border border-primary-200 bg-primary-50/70 px-4 py-3 dark:border-primary-900 dark:bg-primary-950/30">
      <div class="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">Nomor pembayaran</div>
      <p class="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">Dibuat otomatis oleh sistem saat transaksi disimpan.</p>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <BaseSelect
        v-model="form.supplier_id"
        label="Supplier"
        placeholder="Pilih supplier"
        :options="supplierOptions"
        searchable
        required
      />
      <BaseInput v-model="form.payment_date" label="Tanggal pembayaran" type="date" required />
      <BaseInput v-model="form.amount" label="Nominal pembayaran (Rp)" type="number" placeholder="0" required />
      <BaseSelect
        v-model="form.payment_method"
        label="Metode pembayaran"
        :options="[
          { label: 'Transfer bank', value: 'transfer' },
          { label: 'Tunai', value: 'cash' },
          { label: 'Debit', value: 'debit' },
          { label: 'Kartu kredit', value: 'credit' },
          { label: 'Lainnya', value: 'other' },
        ]"
        :searchable="false"
        required
      />
      <BaseInput
        v-if="form.payment_method === 'other'"
        v-model="form.custom_payment_method"
        label="Metode lainnya"
        placeholder="Masukkan metode pembayaran"
        required
      />
      <BaseInput v-model="form.reference_number" label="Nomor referensi" placeholder="Nomor bukti transfer" />
      <div class="md:col-span-2">
        <BaseInput v-model="form.notes" label="Catatan" placeholder="Catatan pembayaran (opsional)" />
      </div>
    </div>

    <div class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
      Pembayaran dicatat sebagai kredit supplier dan kas keluar. Alokasikan ke satu atau beberapa invoice yang sudah diposting melalui halaman Purchase Invoice. Sisa yang belum dialokasikan tetap menjadi saldo pembayaran supplier.
    </div>

    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
      <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800" @click="emit('close')">Batal</button>
      <button type="submit" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">
        <Save class="size-4" aria-hidden="true" />
        Simpan pembayaran
      </button>
    </div>
  </form>
</template>
