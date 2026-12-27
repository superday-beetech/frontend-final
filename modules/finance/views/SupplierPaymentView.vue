<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { Plus, RefreshCw } from '@lucide/vue';
import FinanceExportActions from './FinanceExportActions.vue'
import BaseMultiSelect from '@/shared/components/ui/form/BaseMultiSelect.vue'
import { computed, onMounted, reactive, ref, watch } from "vue";
import { http as api } from "@/core/api/client";
import { useModal } from "@/shared/composables/useModal";
import { useToast } from "@/shared/composables/useToast";
import { useConfirm } from "@/shared/composables/useConfirm";
import { useAuthStore } from "@/modules/auth";

import financeService from "../services/financeService";
import type { SupplierPaymentPayload } from "../types/finance";

import SupplierPaymentFormModal from "./SupplierPaymentFormModal.vue";
import SupplierPaymentVoidModal from "./SupplierPaymentVoidModal.vue";
import PrintDocumentButton from "@/modules/templates/components/PrintDocumentButton.vue";
import { renderFinanceDocument } from '@/modules/finance/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast();
const confirmDialog = useConfirm();
const authStore = useAuthStore();

interface Supplier {
  id: number;
  name: string;
}

interface SupplierPayment {
  id: number;
  payment_number: string;
  supplier_id: number;
  purchase_order_id: number | null;
  invoice_numbers?: string | null;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference_number: string | null;
  notes: string | null;
  created_at?: string;
  status?: 'posted' | 'void';
}


function supplierPaymentDocument(payment: SupplierPayment): PrintDocumentData {
  return {
    title: 'Bukti Pembayaran Supplier',
    number: payment.payment_number,
    date: payment.payment_date,
    status: payment.status === 'void' ? 'Dibatalkan' : 'Posted',
    partyLabel: 'Supplier',
    partyName: supplierName(payment.supplier_id),
    metadata: [
      { label: 'Invoice terkait', value: payment.invoice_numbers ?? '—' },
      { label: 'PO terkait', value: payment.purchase_order_id ?? '—' },
      { label: 'Metode pembayaran', value: payment.payment_method },
      { label: 'Referensi', value: payment.reference_number ?? '—' },
    ],
    columns: [{ key: 'description', label: 'Keterangan' }, { key: 'amount', label: 'Jumlah', align: 'right' }],
    rows: [{ description: 'Pembayaran supplier', amount: formatCurrency(payment.amount) }],
    totals: [{ label: 'Total dibayarkan', value: formatCurrency(payment.amount) }],
    notes: payment.notes,
  }
}
const modalStore = useModal();

const payments = ref<SupplierPayment[]>([]);
const suppliers = ref<Supplier[]>([]);

const loading = ref(false);
const supplierLoading = ref(false);
const saving = ref(false);
const search = ref('');
const selectedIds = ref<Array<string | number>>([]);
const filters = reactive({ date_from: '', date_to: '' });

const filteredPayments = computed(() => payments.value.filter(item => {
  const keyword = search.value.trim().toLowerCase();
  const matchesSearch = !keyword || [item.payment_number, supplierName(item.supplier_id), item.payment_method, item.reference_number, item.notes, item.purchase_order_id, item.invoice_numbers].some(value => String(value ?? '').toLowerCase().includes(keyword));
  return matchesSearch && (selectedIds.value.length === 0 || selectedIds.value.some(id => Number(id) === item.id));
}));
const currentPage = ref(1)
const perPage = ref(25)
const totalPages = computed(() => Math.ceil(filteredPayments.value.length / perPage.value))
const paginatedPayments = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return filteredPayments.value.slice(start, start + perPage.value)
})
function setPerPage(value: number): void {
  perPage.value = value
  currentPage.value = 1
}
watch([search, selectedIds, () => filters.date_from, () => filters.date_to], () => { currentPage.value = 1 })

const paymentOptions = computed(() => payments.value.map(item => ({ id: item.id, label: item.payment_number + ' · ' + formatDate(item.payment_date) })));
const totalPayment = computed(() => filteredPayments.value.reduce((total, item) => total + (item.status === 'void' ? 0 : Number(item.amount || 0)), 0));

const supplierName = (supplierId: number) => {
  return suppliers.value.find((supplier) => supplier.id === supplierId)?.name ?? `Supplier #${supplierId}`;
};

const formatCurrency = (value: number | string | null | undefined) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));

const formatDate = (value: string) => {
  if (!value) return "-";

  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

let paymentsRequestSequence = 0

const loadPayments = async () => {
  const requestId = ++paymentsRequestSequence
  loading.value = true

  try {
    const params: Record<string, string> = {}
    if (filters.date_from) params.date_from = filters.date_from
    if (filters.date_to) params.date_to = filters.date_to
    const result = await financeService.getAllSupplierPayments(params)
    if (requestId !== paymentsRequestSequence) return
    payments.value = result
  } catch (error: any) {
    if (requestId !== paymentsRequestSequence) return
    toast.error(error.response?.data?.message ?? "Gagal memuat pembayaran supplier.", "error")
  } finally {
    if (requestId === paymentsRequestSequence) loading.value = false
  }
};

const loadSuppliers = async () => {
  supplierLoading.value = true;

  try {
    const response = await api.get("/master/supplier-api");
    const result = response.data?.data;

    suppliers.value = Array.isArray(result?.items) ? result.items : Array.isArray(result) ? result : [];
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? "Gagal memuat daftar supplier.", "error");
  } finally {
    supplierLoading.value = false;
  }
};

const savePayment = async (payload: SupplierPaymentPayload): Promise<boolean> => {
  const accepted = await confirmDialog.confirmAction(
    "Konfirmasi Pembayaran Supplier",
    `Catat pembayaran ${formatCurrency(payload.amount)} kepada supplier pada tanggal ${formatDate(payload.payment_date)}?`,
    "primary"
  );
  if (!accepted) return false;

  saving.value = true;
  try {
    const response = await financeService.createSupplierPayment(payload);
    toast.success(response.data?.message ?? "Pembayaran supplier berhasil dicatat.", "success");
    await loadPayments();
    return true;
  } catch (error: any) {
    toast.error(error.response?.data?.message ?? "Gagal mencatat pembayaran supplier.", "error");
    return false;
  } finally {
    saving.value = false;
  }
};

const voidPayment = async (item: SupplierPayment): Promise<void> => {
  if (saving.value || item.status === 'void') return

  modalStore.open({
    title: 'Batalkan Pembayaran Supplier',
    component: SupplierPaymentVoidModal,
    size: 'md',
    centered: true,
    props: { paymentNumber: item.payment_number },
    onSelect: async (value: unknown) => {
      const reason = typeof value === 'string' ? value.trim() : ''
      if (!reason || saving.value) {
        if (!reason) modalStore.close()
        return
      }

      const accepted = await confirmDialog.confirmAction(
        'Konfirmasi Pembalikan Pembayaran',
        `Pembayaran ${item.payment_number} akan dibalik dengan jurnal pembalik dan transaksi kas/bank masuk. Tindakan ini tidak menghapus riwayat asli. Lanjutkan?`,
        'danger'
      )
      if (!accepted) return

      saving.value = true
      modalStore.setBusy(true)
      try {
        const response = await financeService.voidSupplierPayment(item.id, reason)
        toast.success(response.data?.message ?? 'Pembayaran supplier berhasil dibatalkan.')
        await loadPayments()
        modalStore.close()
      } catch (error: any) {
        toast.error(error.response?.data?.message ?? 'Gagal membatalkan pembayaran supplier.')
      } finally {
        saving.value = false
        modalStore.setBusy(false)
      }
    },
  })
}

const openCreateModal = async () => {
  if (supplierLoading.value) return;

  if (suppliers.value.length === 0) {
    await loadSuppliers();
  }

  if (suppliers.value.length === 0) {
    toast.warning("Daftar supplier kosong. Tambahkan supplier terlebih dahulu.", "warning");
    return;
  }

  modalStore.open({
    title: "Input Pembayaran Supplier",
    component: SupplierPaymentFormModal,
    size: "lg",
    centered: true,
    props: {
      suppliers: suppliers.value,
    },
    onSelect: async (value: unknown) => {
      if (typeof value !== "object" || value === null || !("supplier_id" in value)) {
        return;
      }

      const payload = value as SupplierPaymentPayload;

      modalStore.setBusy(true);
      const saved = await savePayment(payload);
      modalStore.setBusy(false);
      if (saved) modalStore.close();
    },
  });
};

onMounted(async () => {
  await Promise.all([loadPayments(), loadSuppliers()]);
});
</script>

<template>
  <div class="w-full">
    <div class="mb-3 flex justify-end"><FinanceExportActions kind="supplier" :filters="{ search, date_from: filters.date_from, date_to: filters.date_to, selected_ids: selectedIds.map(Number) }" /></div>
    <div class="flex flex-wrap justify-between items-center gap-2 mb-4">
      <div>
        <h4 class="mb-1">Pembayaran Supplier</h4>
        <p class="text-slate-500 mb-0">Pencatatan pembayaran utang kepada supplier.</p>
      </div>

      <div class="flex gap-2">
        <button type="button" class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200" :disabled="loading" @click="loadPayments">
          <RefreshCw class="mr-1 h-4 w-4" aria-hidden="true" />
          Refresh
        </button>

        <button v-if="authStore.hasPermission('finance.supplier_payments.create')" type="button" class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700" :disabled="supplierLoading || saving" @click="openCreateModal">
          <Plus class="mr-1 h-4 w-4" aria-hidden="true" />
          Pembayaran Baru
        </button>
      </div>
    </div>

    <div class="grid grid-cols-12 gap-3 mb-4">
      <div class="col-span-12 md:col-span-6">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 mb-0">
          <div class="p-5">
            <div class="text-slate-500 text-sm mb-1">Jumlah Transaksi</div>
            <h4 class="mb-0">{{ filteredPayments.length }}</h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-6">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 mb-0">
          <div class="p-5">
            <div class="text-slate-500 text-sm mb-1">Total Pembayaran</div>
            <h4 class="mb-0">
              {{ formatCurrency(totalPayment) }}
            </h4>
          </div>
        </div>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 p-5 dark:border-slate-800">
        <h5 class="mb-0">Riwayat Pembayaran Supplier</h5>
      </div>

      <div class="p-5">
        <div class="grid grid-cols-12 items-center mb-3 gap-3">
          <div class="col-span-12 md:col-span-6"><BaseMultiSelect v-model="selectedIds" :options="paymentOptions" label="Saring pembayaran terpilih" placeholder="Pilih nomor pembayaran..." /></div>
          <div class="col-span-12 md:col-span-6"><input v-model="search" type="search" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" placeholder="Cari nomor, supplier, atau metode..." /></div>
        </div>
        <div class="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="filters.date_from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
          <label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="filters.date_to" type="date" :min="filters.date_from || undefined" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
        </div>
        <div class="mb-3 flex justify-end gap-2">
          <button type="button" class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadPayments">Terapkan tanggal</button>
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" :disabled="loading" @click="filters.date_from = ''; filters.date_to = ''; loadPayments()">Reset tanggal</button>
        </div>
        <div class="mb-2 text-xs text-slate-500">{{ selectedIds.length ? selectedIds.length + " pembayaran dipilih" : "Semua pembayaran ditampilkan" }} · {{ filteredPayments.length }} baris</div>
        <div class="w-full overflow-x-auto">
          <table class="w-full border-collapse text-sm [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-slate-800/50 align-middle mb-0">
            <thead class="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th>Nomor Pembayaran</th>
                <th>Tanggal</th>
                <th>Supplier</th>
                <th>Purchase Order</th>
                <th>Metode</th>
                <th class="text-right">Nominal</th>
                <th>Referensi</th>
                <th>Status</th>
                <th class="text-right">Aksi</th>
              </tr>
            </thead>

            <tbody>
              <tr v-if="loading">
                <td colspan="9" class="text-center py-4">Memuat data pembayaran...</td>
              </tr>

              <tr v-else-if="filteredPayments.length === 0">
                <td colspan="9" class="text-center text-slate-500 py-4">Belum ada pembayaran supplier.</td>
              </tr>

              <tr v-for="item in paginatedPayments" :key="item.id">
                <td>
                  <strong>{{ item.payment_number }}</strong>
                </td>

                <td>{{ formatDate(item.payment_date) }}</td>

                <td>{{ supplierName(item.supplier_id) }}</td>

                <td>
                  {{ item.invoice_numbers || (item.purchase_order_id ? 'PO #' + item.purchase_order_id : 'Uang muka') }}
                </td>

                <td>
                  <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 dark:text-slate-100">
                    {{ item.payment_method }}
                  </span>
                </td>

                <td class="text-right">
                  <strong>
                    {{ formatCurrency(item.amount) }}
                  </strong>
                </td>

                <td>{{ item.reference_number || "-" }}</td>
                <td>
                  <span :class="item.status === 'void' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'" class="inline-flex rounded-full px-2 py-1 text-xs font-semibold">
                    {{ item.status === 'void' ? 'Dibatalkan' : 'Posted' }}
                  </span>
                </td>
                <td class="text-right">
                  <button
                    v-if="authStore.hasPermission('finance.supplier_payments.void') && item.status !== 'void'"
                    type="button"
                    class="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    :disabled="saving"
                    @click="voidPayment(item)"
                  >
                    Batalkan
                  </button>
                  <PrintDocumentButton :renderer="renderFinanceDocument" :document="supplierPaymentDocument(item)" purpose="document" label="Cetak" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          :current-page="currentPage"
          :total-pages="totalPages"
          :total-items="filteredPayments.length"
          :per-page="perPage"
          :loading="loading"
          item-label="pembayaran"
          @update:page="currentPage = $event"
          @update:per-page="setPerPage"
        />
      </div>
    </div>
  </div>
</template>
