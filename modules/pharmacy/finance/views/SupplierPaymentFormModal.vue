<script setup lang="ts">
import { Save } from "lucide-vue-next";
import { computed, reactive } from "vue";
import type { SupplierPaymentPayload } from "../types/finance";

interface SupplierOption {
  id: number;
  name: string;
}

const props = defineProps<{
  suppliers: SupplierOption[];
  paymentNumber: string;
  initialSupplierId?: number;
  initialPurchaseOrderId?: number;
}>();

const emit = defineEmits<{
  select: [payload: SupplierPaymentPayload];
  close: [];
}>();

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const form = reactive({
  supplier_id: props.initialSupplierId ? String(props.initialSupplierId) : "",
  purchase_order_id: props.initialPurchaseOrderId ? String(props.initialPurchaseOrderId) : "",
  payment_date: today(),
  amount: "",
  payment_method: "cash",
  custom_payment_method: "",
  reference_number: "",
  notes: "",
});

const selectedSupplier = computed(() => props.suppliers.find((supplier) => supplier.id === Number(form.supplier_id)));

const submit = () => {
  const supplierId = Number(form.supplier_id);
  const purchaseOrderId = form.purchase_order_id.trim() ? Number(form.purchase_order_id) : null;
  const amount = Number(form.amount);

  if (!Number.isInteger(supplierId) || supplierId < 1) {
    return;
  }

  if (purchaseOrderId !== null && (!Number.isInteger(purchaseOrderId) || purchaseOrderId < 1)) {
    return;
  }

  if (!form.payment_date || !Number.isFinite(amount) || amount <= 0) {
    return;
  }

  const paymentMethod = form.payment_method === "other" ? form.custom_payment_method.trim() : form.payment_method;

  if (!paymentMethod) {
    return;
  }

  emit("select", {
    payment_number: props.paymentNumber,
    supplier_id: supplierId,
    purchase_order_id: purchaseOrderId,
    payment_date: form.payment_date,
    amount,
    payment_method: paymentMethod,
    reference_number: form.reference_number.trim() || null,
    notes: form.notes.trim() || null,
  });
};
</script>

<template>
  <form @submit.prevent="submit">
    <div class="modal-body">
      <div class="grid grid-cols-12 gap-3">
        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"> Nomor Pembayaran </label>

          <input :value="paymentNumber" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" readonly />
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Tanggal Pembayaran
            <span class="text-rose-600">*</span>
          </label>

          <input v-model="form.payment_date" type="date" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required />
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Supplier
            <span class="text-rose-600">*</span>
          </label>

          <select v-model="form.supplier_id" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required>
            <option value="" disabled>Pilih supplier</option>

            <option v-for="supplier in suppliers" :key="supplier.id" :value="String(supplier.id)">
              {{ supplier.name }}
            </option>
          </select>

          <div v-if="selectedSupplier" class="form-text">Supplier dipilih: {{ selectedSupplier.name }}</div>
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"> Purchase Order ID </label>

          <input v-model="form.purchase_order_id" type="number" min="1" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Kosongkan untuk pembayaran umum" />

          <div class="form-text">Isi jika pembayaran dialokasikan ke PO tertentu.</div>
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Nominal Pembayaran
            <span class="text-rose-600">*</span>
          </label>

          <input v-model="form.amount" type="number" min="0.01" step="0.01" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="0" required />
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Metode Pembayaran
            <span class="text-rose-600">*</span>
          </label>

          <select v-model="form.payment_method" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required>
            <option value="cash">Tunai</option>
            <option value="transfer">Transfer Bank</option>
            <option value="debit">Debit</option>
            <option value="credit">Kartu Kredit</option>
            <option value="other">Lainnya</option>
          </select>
        </div>

        <div v-if="form.payment_method === 'other'" class="col-span-12">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Metode Pembayaran Lainnya
            <span class="text-rose-600">*</span>
          </label>

          <input v-model="form.custom_payment_method" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Masukkan metode pembayaran" required />
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"> Nomor Referensi </label>

          <input v-model="form.reference_number" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Nomor bukti transfer / referensi" />
        </div>

        <div class="col-span-12 md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"> Catatan </label>

          <input v-model="form.notes" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Catatan pembayaran" />
        </div>
      </div>

      <div class="rounded-lg border px-4 py-3 text-sm alert-info mt-3 mb-0">Pembayaran dicatat sebagai kas keluar. Untuk PO, kewajiban dihitung dari Goods Receipt yang sudah diposting; pembayaran tidak boleh melebihi sisa kewajiban tersebut.</div>
    </div>

    <div class="modal-footer">
      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200" @click="emit('close')">Batal</button>

      <button type="submit" class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700">
        <Save class="mr-1 h-4 w-4" aria-hidden="true" />
        Simpan Pembayaran
      </button>
    </div>
  </form>
</template>
