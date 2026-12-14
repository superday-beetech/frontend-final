<script setup lang="ts">
import { Save } from "lucide-vue-next";
import { computed, reactive, ref, watch } from "vue";
import { http as api } from "@/core/api/client";
import type { SupplierPaymentPayload } from "../types/finance";

interface SupplierOption {
  id: number;
  name: string;
}

interface PurchaseInvoiceOption {
  id: number;
  invoice_number: string;
  supplier_id: number;
  invoice_date: string;
  total_amount: number;
  outstanding_amount: number;
}

const props = defineProps<{
  suppliers: SupplierOption[];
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
  supplier_id: "",
  purchase_invoice_id: "",
  payment_date: today(),
  amount: "",
  payment_method: "cash",
  custom_payment_method: "",
  reference_number: "",
  notes: "",
});

const invoices = ref<PurchaseInvoiceOption[]>([]);
const invoiceLoading = ref(false);
const selectedSupplier = computed(() =>
  props.suppliers.find((supplier) => supplier.id === Number(form.supplier_id))
);
const selectedInvoice = computed(() =>
  invoices.value.find((invoice) => invoice.id === Number(form.purchase_invoice_id))
);

function unwrapResponse(response: any): any {
  return response?.data?.data ?? response?.data ?? response;
}

function formatCurrency(value: number | string): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

watch(
  () => form.supplier_id,
  async (supplierId) => {
    form.purchase_invoice_id = "";
    invoices.value = [];
    if (!supplierId) return;

    invoiceLoading.value = true;
    try {
      const response = await api.get("/procurement/purchase-invoice", {
        params: {
          status: "posted",
          supplier_id: Number(supplierId),
          per_page: 100,
        },
      });
      const body = unwrapResponse(response);
      const rows = Array.isArray(body) ? body : (body?.items ?? []);
      invoices.value = rows
        .map((row: any) => ({
          id: Number(row.id),
          invoice_number: String(row.invoice_number ?? ""),
          supplier_id: Number(row.supplier_id),
          invoice_date: String(row.invoice_date ?? ""),
          total_amount: Number(row.total_amount ?? 0),
          outstanding_amount: Number(row.outstanding_amount ?? 0),
        }))
        .filter((row: PurchaseInvoiceOption) => row.id > 0 && row.outstanding_amount > 0);
    } catch (error) {
      console.error("Gagal memuat invoice supplier:", error);
      invoices.value = [];
    } finally {
      invoiceLoading.value = false;
    }
  }
);

const submit = () => {
  const supplierId = Number(form.supplier_id);
  const purchaseInvoiceId = form.purchase_invoice_id.trim()
    ? Number(form.purchase_invoice_id)
    : null;
  const amount = Number(form.amount);
  const paymentMethod = form.payment_method === "other"
    ? form.custom_payment_method.trim()
    : form.payment_method;

  if (!Number.isInteger(supplierId) || supplierId < 1) return;
  if (purchaseInvoiceId !== null && (!Number.isInteger(purchaseInvoiceId) || purchaseInvoiceId < 1)) return;
  if (!form.payment_date || !Number.isFinite(amount) || amount <= 0 || !paymentMethod) return;

  emit("select", {
    supplier_id: supplierId,
    purchase_invoice_id: purchaseInvoiceId,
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
    <div class="grid grid-cols-12 gap-3">
      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Pembayaran</label>
        <p class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Dibuat otomatis oleh server saat pembayaran disimpan.
        </p>
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tanggal Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.payment_date" type="date" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Supplier <span class="text-rose-600">*</span></label>
        <select v-model="form.supplier_id" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required>
          <option value="" disabled>Pilih supplier</option>
          <option v-for="supplier in suppliers" :key="supplier.id" :value="String(supplier.id)">
            {{ supplier.name }}
          </option>
        </select>
        <p v-if="selectedSupplier" class="mt-1 text-xs text-slate-500">Supplier dipilih: {{ selectedSupplier.name }}</p>
      </div>

      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Invoice Pembelian</label>
        <select v-model="form.purchase_invoice_id" :disabled="!form.supplier_id || invoiceLoading" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <option value="">{{ invoiceLoading ? "Memuat invoice..." : "Pembayaran umum / uang muka supplier" }}</option>
          <option v-for="invoice in invoices" :key="invoice.id" :value="String(invoice.id)">
            {{ invoice.invoice_number }} · Sisa {{ formatCurrency(invoice.outstanding_amount) }}
          </option>
        </select>
        <p class="mt-1 text-xs text-slate-500">Pilih invoice posted yang masih memiliki sisa tagihan. Nomor ID tidak perlu diketik.</p>
        <p v-if="selectedInvoice" class="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
          Sisa tagihan: {{ formatCurrency(selectedInvoice.outstanding_amount) }}
        </p>
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nominal Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.amount" type="number" min="0.01" step="0.01" :max="selectedInvoice?.outstanding_amount" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="0" required />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembayaran <span class="text-rose-600">*</span></label>
        <select v-model="form.payment_method" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" required>
          <option value="cash">Tunai</option>
          <option value="transfer">Transfer Bank</option>
          <option value="debit">Debit</option>
          <option value="credit">Kartu Kredit</option>
          <option value="other">Lainnya</option>
        </select>
      </div>

      <div v-if="form.payment_method === 'other'" class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembayaran Lainnya <span class="text-rose-600">*</span></label>
        <input v-model="form.custom_payment_method" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Masukkan metode pembayaran" required />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Referensi</label>
        <input v-model="form.reference_number" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Nomor bukti transfer / referensi" />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</label>
        <input v-model="form.notes" type="text" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" placeholder="Catatan pembayaran" />
      </div>
    </div>

    <div class="mt-3 rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
      Pembayaran dicatat sebagai kas keluar. Jika invoice dipilih, nominal divalidasi terhadap sisa tagihan dan dialokasikan otomatis.
    </div>

    <div class="mt-4 flex justify-end gap-2">
      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200" @click="emit('close')">Batal</button>
      <button type="submit" class="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-primary-700">
        <Save class="h-4 w-4" aria-hidden="true" />
        Simpan Pembayaran
      </button>
    </div>
  </form>
</template>
