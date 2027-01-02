<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import type { CustomerPaymentPayload } from "../types/finance";

export interface CustomerOption {
  id: number;
  name: string;
}

export interface DistributionOrderOption {
  id: number;
  order_number: string;
  customer_id: number;
  total_amount: number;
  status: string;
}

const props = defineProps<{
  customers: CustomerOption[];
  distributionOrders: DistributionOrderOption[];
}>();

const emit = defineEmits<{
  select: [value: CustomerPaymentPayload];
  close: [];
}>();

function today(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const form = reactive({
  customer_id: "",
  distribution_order_id: "",
  payment_date: today(),
  amount: "",
  payment_method: "transfer",
  custom_payment_method: "",
  reference_number: "",
  notes: "",
});

const paymentMethods = [
  { label: "Tunai", value: "cash" },
  { label: "Transfer", value: "transfer" },
  { label: "Debit", value: "debit" },
  { label: "Kredit", value: "credit" },
  { label: "Lainnya", value: "other" },
];

const selectedOrder = computed(() =>
  props.distributionOrders.find((order) => order.id === Number(form.distribution_order_id))
);

watch(
  () => form.distribution_order_id,
  () => {
    if (selectedOrder.value) {
      form.customer_id = String(selectedOrder.value.customer_id);
    }
  }
);

const selectedPaymentMethod = computed(() =>
  form.payment_method === "other" ? form.custom_payment_method.trim() : form.payment_method
);

const amountValid = computed(() => /^\d+(?:\.\d{1,2})?$/.test(form.amount.trim()) && Number(form.amount) > 0)
const isValid = computed(() =>
  Number(form.customer_id) > 0
  && form.payment_date !== ""
  && amountValid.value
  && selectedPaymentMethod.value !== ""
);

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function submit(): void {
  if (!isValid.value) return;

  emit("select", {
    customer_id: Number(form.customer_id),
    distribution_order_id: form.distribution_order_id ? Number(form.distribution_order_id) : null,
    payment_date: form.payment_date,
    amount: Number(form.amount),
    payment_method: selectedPaymentMethod.value,
    reference_number: form.reference_number.trim() || null,
    notes: form.notes.trim() || null,
  });
}
</script>

<template>
  <form @submit.prevent="submit">
    <div class="grid grid-cols-12 gap-4">
      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Pembayaran</label>
        <p class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Dibuat otomatis oleh server saat pembayaran disimpan.
        </p>
      </div>

      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Pesanan Distribusi</label>
        <select v-model="form.distribution_order_id" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
          <option value="">Pembayaran umum / tanpa pesanan</option>
          <option v-for="order in distributionOrders" :key="order.id" :value="String(order.id)">
            {{ order.order_number }} · {{ formatCurrency(order.total_amount) }}
          </option>
        </select>
        <p class="mt-1 text-xs text-slate-500">Pilih dokumen sumber dari daftar; ID dokumen tidak perlu diketik.</p>
      </div>

      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Pelanggan <span class="text-rose-600">*</span></label>
        <select v-model="form.customer_id" :disabled="Boolean(selectedOrder)" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required>
          <option value="">Pilih pelanggan</option>
          <option v-for="customer in customers" :key="customer.id" :value="String(customer.id)">
            {{ customer.name }}
          </option>
        </select>
        <p v-if="selectedOrder" class="mt-1 text-xs text-slate-500">Pelanggan mengikuti pesanan distribusi yang dipilih.</p>
        <p v-else-if="customers.length === 0" class="mt-1 text-xs text-slate-500">Data pelanggan belum tersedia.</p>
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tanggal Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.payment_date" type="date" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" required />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Jumlah Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.amount" type="number" min="0.01" step="0.01" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Masukkan jumlah" required />
        <p v-if="form.amount && !amountValid" class="mt-1 text-xs text-rose-600">Nominal maksimal dua angka desimal.</p>
      </div>

      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembayaran <span class="text-rose-600">*</span></label>
        <select v-model="form.payment_method" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" required>
          <option v-for="method in paymentMethods" :key="method.value" :value="method.value">
            {{ method.label }}
          </option>
        </select>
      </div>

      <div v-if="form.payment_method === 'other'" class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nama Metode Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.custom_payment_method" type="text" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Masukkan metode pembayaran" required />
      </div>

      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Referensi</label>
        <input v-model="form.reference_number" type="text" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Nomor transfer atau referensi" />
      </div>

      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</label>
        <textarea v-model="form.notes" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" rows="3" placeholder="Catatan pembayaran"></textarea>
      </div>
    </div>

    <div class="mt-4 flex justify-end gap-2">
      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800" @click="emit('close')">Batal</button>
      <button type="submit" class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus:ring-4 focus:ring-primary-500/20 disabled:opacity-50" :disabled="!isValid">Simpan Pembayaran</button>
    </div>
  </form>
</template>
