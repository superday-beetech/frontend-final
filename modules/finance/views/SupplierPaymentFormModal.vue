<script setup lang="ts">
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
  due_date: string | null;
  total_amount: number;
  outstanding_amount: number;
}

const props = defineProps<{ suppliers: SupplierOption[] }>();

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
  payment_date: today(),
  amount: "",
  payment_method: "cash",
  custom_payment_method: "",
  reference_number: "",
  notes: "",
});

function createIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
  if (typeof cryptoApi?.getRandomValues !== "function") {
    throw new Error("Browser tidak mendukung generator kunci pembayaran yang aman.");
  }

  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

const idempotencyKey = ref(createIdempotencyKey())
const invoices = ref<PurchaseInvoiceOption[]>([]);
const selectedInvoiceIds = ref<number[]>([]);
const invoiceLoading = ref(false);
let invoiceRequestId = 0;

const selectedSupplier = computed(() =>
  props.suppliers.find((supplier) => supplier.id === Number(form.supplier_id))
);

const selectedInvoices = computed(() => {
  const selected = new Set(selectedInvoiceIds.value);
  return invoices.value
    .filter((invoice) => selected.has(invoice.id))
    .sort((a, b) => {
      const dateA = a.due_date || a.invoice_date;
      const dateB = b.due_date || b.invoice_date;
      return dateA.localeCompare(dateB) || a.id - b.id;
    });
});

const selectedOutstandingCents = computed(() =>
  selectedInvoices.value.reduce(
    (total, invoice) => total + Math.max(0, Math.round(Number(invoice.outstanding_amount || 0) * 100)),
    0
  )
);
const selectedOutstanding = computed(() => selectedOutstandingCents.value / 100);

const allocationPreview = computed(() => {
  let remainingCents = Math.max(0, Math.round((Number(form.amount) || 0) * 100));
  return selectedInvoices.value.flatMap((invoice) => {
    const outstandingCents = Math.max(0, Math.round(Number(invoice.outstanding_amount || 0) * 100));
    const allocatedCents = Math.min(outstandingCents, remainingCents);
    remainingCents -= allocatedCents;
    return allocatedCents > 0
      ? [{ purchase_invoice_id: invoice.id, amount: allocatedCents / 100, invoice_number: invoice.invoice_number }]
      : [];
  });
});

const allocatedTotalCents = computed(() =>
  allocationPreview.value.reduce((total, allocation) => total + Math.round(allocation.amount * 100), 0)
);
const allocatedTotal = computed(() => allocatedTotalCents.value / 100);

const supplierAdvance = computed(() => {
  const paymentCents = Math.max(0, Math.round((Number(form.amount) || 0) * 100));
  return Math.max(0, paymentCents - allocatedTotalCents.value) / 100;
});


watch(
  () => [
    form.supplier_id,
    form.payment_date,
    form.amount,
    form.payment_method,
    form.custom_payment_method,
    form.reference_number,
    form.notes,
    selectedInvoiceIds.value.join(","),
  ],
  () => {
    idempotencyKey.value = createIdempotencyKey();
  }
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

function formatDate(value: string): string {
  if (!value) return "-";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toggleAllInvoices(checked: boolean): void {
  selectedInvoiceIds.value = checked ? invoices.value.map((invoice) => invoice.id) : [];
}

watch(
  () => form.supplier_id,
  async (supplierId) => {
    const requestId = ++invoiceRequestId;
    selectedInvoiceIds.value = [];
    invoices.value = [];
    if (!supplierId) {
      invoiceLoading.value = false;
      return;
    }

    invoiceLoading.value = true;
    try {
      const firstResponse = await api.get("/procurement/purchase-invoice-api", {
        params: { status: "posted", supplier_id: Number(supplierId), page: 1, per_page: 100 },
      });
      const firstBody = unwrapResponse(firstResponse);
      const rows = Array.isArray(firstBody) ? firstBody : (firstBody?.items ?? []);
      const lastPage = Math.max(1, Number(firstBody?.pagination?.total_pages ?? 1));
      const allRows = [...rows];

      for (let page = 2; page <= lastPage; page += 1) {
        const response = await api.get("/procurement/purchase-invoice-api", {
          params: { status: "posted", supplier_id: Number(supplierId), page, per_page: 100 },
        });
        const body = unwrapResponse(response);
        const pageRows = Array.isArray(body) ? body : (body?.items ?? []);
        allRows.push(...pageRows);
      }

      if (requestId !== invoiceRequestId) return;
      invoices.value = allRows
        .map((row: any) => ({
          id: Number(row.id),
          invoice_number: String(row.invoice_number ?? ""),
          supplier_id: Number(row.supplier_id),
          invoice_date: String(row.invoice_date ?? ""),
          due_date: row.due_date ? String(row.due_date) : null,
          total_amount: Number(row.total_amount ?? 0),
          outstanding_amount: Number(row.outstanding_amount ?? 0),
        }))
        .filter((row: PurchaseInvoiceOption) =>
          row.id > 0 && row.supplier_id === Number(supplierId)
          && Number.isFinite(row.outstanding_amount) && row.outstanding_amount > 0
        );
    } catch (error) {
      if (requestId === invoiceRequestId) {
        console.error("Gagal memuat invoice supplier:", error);
        invoices.value = [];
      }
    } finally {
      if (requestId === invoiceRequestId) invoiceLoading.value = false;
    }
  }
);

watch(selectedInvoiceIds, (ids) => {
  if (ids.length > 0) {
    form.amount = selectedOutstanding.value.toFixed(2);
  }
});

const submit = () => {
  const supplierId = Number(form.supplier_id);
  const amount = Number(form.amount);
  const paymentMethod = form.payment_method === "other"
    ? form.custom_payment_method.trim()
    : form.payment_method;

  if (!Number.isInteger(supplierId) || supplierId < 1) return;
  if (!form.payment_date || !/^\\d+(?:\\.\\d{1,2})?$/.test(form.amount.trim()) || !Number.isFinite(amount) || amount <= 0 || !paymentMethod) return;
  if (selectedInvoiceIds.value.length > 0 && allocationPreview.value.length === 0) return;

  emit("select", {
    supplier_id: supplierId,
    ...(allocationPreview.value.length > 0
      ? {
          allocations: allocationPreview.value.map(({ purchase_invoice_id, amount: allocationAmount }) => ({
            purchase_invoice_id,
            amount: allocationAmount,
          })),
        }
      : {}),
    idempotency_key: idempotencyKey.value,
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
    <div class="grid grid-cols-12 gap-4">
      <div class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Pembayaran</label>
        <p class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Dibuat otomatis oleh server saat pembayaran disimpan.
        </p>
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tanggal Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.payment_date" type="date" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" required />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Supplier <span class="text-rose-600">*</span></label>
        <select v-model="form.supplier_id" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" required>
          <option value="" disabled>Pilih supplier</option>
          <option v-for="supplier in suppliers" :key="supplier.id" :value="String(supplier.id)">
            {{ supplier.name }}
          </option>
        </select>
        <p v-if="selectedSupplier" class="mt-1 text-xs text-slate-500">Supplier dipilih: {{ selectedSupplier.name }}</p>
      </div>

      <div class="col-span-12 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label class="block text-sm font-semibold text-slate-800 dark:text-slate-100">Alokasi Invoice Pembelian</label>
            <p class="mt-1 text-xs text-slate-500">Pilih satu atau beberapa invoice posted milik supplier ini. Tanpa pilihan, pembayaran dicatat sebagai uang muka.</p>
          </div>
          <label class="inline-flex items-center gap-2 text-sm font-medium text-primary-700 dark:text-primary-300">
            <input
              type="checkbox"
              :checked="invoices.length > 0 && selectedInvoiceIds.length === invoices.length"
              :disabled="invoiceLoading || invoices.length === 0"
              class="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
              @change="toggleAllInvoices(($event.target as HTMLInputElement).checked)"
            />
            Pilih semua
          </label>
        </div>
        <div v-if="invoiceLoading" class="py-4 text-center text-sm text-slate-500">Memuat invoice supplier...</div>
        <div v-else-if="form.supplier_id && invoices.length === 0" class="py-4 text-center text-sm text-slate-500">Tidak ada invoice posted dengan sisa tagihan.</div>
        <div v-else-if="!form.supplier_id" class="py-4 text-center text-sm text-slate-500">Pilih supplier untuk memuat invoice yang belum lunas.</div>
        <div v-else class="mt-3 max-h-56 space-y-2 overflow-y-auto">
          <label v-for="invoice in invoices" :key="invoice.id" class="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <input v-model="selectedInvoiceIds" type="checkbox" :value="invoice.id" class="mt-1 rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-medium text-slate-800 dark:text-slate-100">{{ invoice.invoice_number }}</span>
                <span class="text-sm font-semibold text-slate-700 dark:text-slate-200">{{ formatCurrency(invoice.outstanding_amount) }}</span>
              </span>
              <span class="mt-1 block text-xs text-slate-500">Tanggal {{ formatDate(invoice.invoice_date) }} · Jatuh tempo {{ formatDate(invoice.due_date || "") }}</span>
            </span>
          </label>
        </div>
        <div v-if="selectedInvoiceIds.length > 0" class="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800 sm:grid-cols-3">
          <div><span class="block text-xs text-slate-500">Invoice dipilih</span><strong>{{ selectedInvoiceIds.length }}</strong></div>
          <div><span class="block text-xs text-slate-500">Total outstanding</span><strong>{{ formatCurrency(selectedOutstanding) }}</strong></div>
          <div><span class="block text-xs text-slate-500">Dialokasikan</span><strong>{{ formatCurrency(allocatedTotal) }}</strong></div>
        </div>
        <p v-if="supplierAdvance > 0 && selectedInvoiceIds.length > 0" class="mt-2 text-xs text-amber-700 dark:text-amber-300">
          Sisa {{ formatCurrency(supplierAdvance) }} akan dicatat sebagai uang muka supplier.
        </p>
        <p v-if="allocationPreview.length > 0" class="mt-2 text-xs text-slate-500">
          Alokasi mengikuti jatuh tempo terdekat, lalu tanggal invoice. Nominal pembayaran akan dialokasikan otomatis dari invoice terpilih.
        </p>
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nominal Pembayaran <span class="text-rose-600">*</span></label>
        <input v-model="form.amount" type="number" min="0.01" step="0.01" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="0" required />
        <p v-if="form.amount && !/^\\d+(?:\\.\\d{1,2})?$/.test(form.amount.trim())" class="mt-1 text-xs text-rose-600">Nominal maksimal dua angka desimal.</p>
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembayaran <span class="text-rose-600">*</span></label>
        <select v-model="form.payment_method" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" required>
          <option value="cash">Tunai</option>
          <option value="transfer">Transfer Bank</option>
          <option value="debit">Debit</option>
          <option value="credit">Kartu Kredit</option>
          <option value="other">Lainnya</option>
        </select>
      </div>

      <div v-if="form.payment_method === 'other'" class="col-span-12">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Metode Pembayaran Lainnya <span class="text-rose-600">*</span></label>
        <input v-model="form.custom_payment_method" type="text" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Masukkan metode pembayaran" required />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Referensi</label>
        <input v-model="form.reference_number" type="text" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Nomor bukti transfer / referensi" />
      </div>

      <div class="col-span-12 md:col-span-6">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</label>
        <input v-model="form.notes" type="text" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Catatan pembayaran" />
      </div>
    </div>

    <div class="mt-3 rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
      Pembayaran dicatat sebagai kas keluar. Jika invoice dipilih, nominal divalidasi terhadap sisa tagihan dan dialokasikan otomatis.
    </div>

    <div class="mt-4 flex justify-end gap-2">
      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800" @click="emit('close')">Batal</button>
      <button type="submit" class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus:ring-4 focus:ring-primary-500/20">
        <Save class="h-4 w-4" aria-hidden="true" />
        Simpan Pembayaran
      </button>
    </div>
  </form>
</template>
