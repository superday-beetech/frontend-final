<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ShoppingCart, Eye, Truck } from "@lucide/vue";
import { useRouter } from "vue-router";

import { useToast } from "@/shared/composables/useToast";
import { useModal } from "@/shared/composables/useModal";
import DeliveryDetailView from "./DeliveryDetailView.vue";
import DistributionOrderDetailView from "@/modules/sales/distribution/views/DistributionOrderDetailView.vue";

import deliveryService from "../services/deliveryService";

import type { Delivery } from "../types/delivery";
import TablePaginationBar from "@/shared/components/ui/data/TablePaginationBar.vue";

const toast = useToast();

interface DeliveryRow extends Delivery {
  order_number?: string;
  customer_name?: string;
  customer_id?: number | string;
}

const router = useRouter();
const { open: openModal, close: closeModal } = useModal();

const loading = ref(false);

const deliveries = ref<DeliveryRow[]>([]);
const page = ref(1);
const perPage = ref(20);
const total = ref(0);
const lastPage = ref(1);

const search = ref("");
const statusFilter = ref("");

const filteredDeliveries = computed(() => {
  const keyword = search.value.trim().toLowerCase();

  return deliveries.value.filter((delivery) => {
    const matchesSearch =
      !keyword ||
      delivery.delivery_number.toLowerCase().includes(keyword) ||
      String(delivery.order_number ?? "")
        .toLowerCase()
        .includes(keyword) ||
      String(delivery.recipient_name ?? "")
        .toLowerCase()
        .includes(keyword) ||
      String(delivery.shipping_address ?? "")
        .toLowerCase()
        .includes(keyword);

    const matchesStatus = !statusFilter.value || delivery.status === statusFilter.value;

    return matchesSearch && matchesStatus;
  });
});

const summary = computed(() => ({
  total: total.value,
  draft: deliveries.value.filter((item) => item.status === "draft").length,
  posted: deliveries.value.filter((item) => item.status === "posted").length,
  cancelled: deliveries.value.filter((item) => item.status === "cancelled").length,
}));

function formatDate(value: string | null | undefined): string {
  if (!value) return "-";

  const date = new Date(`${value.substring(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: "Draft",
    posted: "Sudah Diposting",
    cancelled: "Dibatalkan",
  };

  return labels[status] ?? status;
}

function statusClass(status: string): string {
  const classes: Record<string, string> = {
    draft: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    posted: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    cancelled: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  };

  return classes[status] ?? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
}

async function loadDeliveries() {
  loading.value = true;

  try {
    const deliveryResponse = await deliveryService.getDeliveries({
      page: page.value,
      per_page: perPage.value,
      search: search.value.trim() || undefined,
      status: statusFilter.value || undefined,
    });

    deliveries.value = deliveryResponse.items as DeliveryRow[];
    total.value = deliveryResponse.pagination?.total ?? deliveries.value.length;
    lastPage.value = deliveryResponse.pagination?.total_pages ?? 1;
  } catch (error: any) {
    toast.error(error?.response?.data?.message || error?.message || "Gagal memuat daftar pengiriman.");
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  page.value = 1;
  void loadDeliveries();
}

function changePage(value: number) {
  page.value = value;
  void loadDeliveries();
}

function changePerPage(value: number) {
  perPage.value = value;
  page.value = 1;
  void loadDeliveries();
}

async function openDetail(delivery: DeliveryRow) {
  await openModal({
    title: "Detail Pengiriman",
    description: delivery.delivery_number,
    component: DeliveryDetailView,
    props: { deliveryId: Number(delivery.id), orderId: Number(delivery.distribution_order_id) },
    size: "full",
    scrollable: true,
    onSelect: async () => {
      closeModal();
      await loadDeliveries();
    },
  });
}

async function openOrder(delivery: DeliveryRow) {
  await openModal({
    title: "Detail Pesanan Distribusi",
    component: DistributionOrderDetailView,
    props: { orderId: Number(delivery.distribution_order_id) },
    size: "xl",
    scrollable: true,
  });
}

function goToOrders() {
  router.push("/sales/distribution/orders");
}

onMounted(loadDeliveries);
</script>

<template>
  <div class="w-full">
    <!-- Header -->
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h4 class="mb-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Dokumen Pengiriman</h4>
        <p class="text-slate-500 mb-0">Daftar delivery dari pesanan distribusi.</p>
      </div>

      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700" @click="goToOrders">
        <ShoppingCart class="h-4 w-4" />
        Daftar Pesanan
      </button>
    </div>

    <!-- Summary -->
    <div class="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="min-w-0">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5 sm:p-6">
            <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Total Dokumen</p>
            <h4 class="mb-0 text-slate-900 dark:text-slate-100">{{ summary.total }}</h4>
          </div>
        </div>
      </div>

      <div class="min-w-0">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5 sm:p-6">
            <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Draft</p>
            <h4 class="mb-0 text-slate-700 dark:text-slate-300">
              {{ summary.draft }}
            </h4>
          </div>
        </div>
      </div>

      <div class="min-w-0">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5 sm:p-6">
            <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Sudah Diposting</p>
            <h4 class="mb-0 text-emerald-600">
              {{ summary.posted }}
            </h4>
          </div>
        </div>
      </div>

      <div class="min-w-0">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5 sm:p-6">
            <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Dibatalkan</p>
            <h4 class="mb-0 text-rose-600">
              {{ summary.cancelled }}
            </h4>
          </div>
        </div>
      </div>
    </div>

    <!-- Delivery Table -->
    <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
        <h5 class="mb-0 text-slate-900 dark:text-slate-100">Daftar Pengiriman</h5>
      </div>

      <div class="p-5 sm:p-6">
        <!-- Filters -->
        <div class="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div class="col-span-12 md:col-span-8">
            <input v-model="search" type="search" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none" placeholder="Cari nomor delivery, nomor pesanan, atau penerima..." @keydown.enter="applyFilters" />
          </div>

          <div class="col-span-12 md:col-span-4">
            <select v-model="statusFilter" @change="applyFilters" class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none">
              <option value="">Semua Status</option>
              <option value="draft">Draft</option>
              <option value="posted">Sudah Diposting</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </div>
        </div>

        <!-- Loading -->
        <div v-if="loading" class="text-center py-5">
          <div class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent text-primary-600"></div>
          <p class="text-slate-500 mt-2 mb-0">Memuat daftar pengiriman...</p>
        </div>

        <div v-else class="w-full overflow-x-auto">
          <table class="w-full min-w-[760px] border-separate border-spacing-0 text-sm align-middle [&_thead_th]:border-b [&_thead_th]:border-slate-200 [&_thead_th]:bg-slate-50 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-left [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wide [&_thead_th]:text-slate-500 [&_tbody_td]:border-b [&_tbody_td]:border-slate-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3.5 [&_tbody_tr:hover]:bg-slate-50/80 dark:[&_thead_th]:border-slate-800 dark:[&_thead_th]:bg-slate-800/50 dark:[&_tbody_td]:border-slate-800 dark:[&_tbody_tr:hover]:bg-slate-800/50">
            <thead>
              <tr>
                <th>Nomor Pengiriman</th>
                <th>Nomor Pesanan</th>
                <th>Tanggal</th>
                <th>Penerima</th>
                <th>Alamat</th>
                <th>Status</th>
                <th class="text-center">Aksi</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="delivery in filteredDeliveries" :key="String(delivery.id)">
                <td>
                  <div class="font-semibold">
                    {{ delivery.delivery_number }}
                  </div>
                </td>

                <td>
                  <button type="button" class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 btn-link p-0 text-decoration-none" @click="openOrder(delivery)">
                    {{ delivery.order_number || `Pesanan #${delivery.distribution_order_id}` }}
                  </button>
                </td>

                <td>
                  {{ formatDate(delivery.delivery_date) }}
                </td>

                <td>
                  {{ delivery.recipient_name || "-" }}
                </td>

                <td>
                  <span class="d-inline-block text-truncate" style="max-width: 180px" :title="delivery.shipping_address || ''">
                    {{ delivery.shipping_address || "-" }}
                  </span>
                </td>

                <td>
                  <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium" :class="statusClass(delivery.status)">
                    {{ statusLabel(delivery.status) }}
                  </span>
                </td>

                <td class="text-center">
                  <button type="button" class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 px-2.5 py-1.5 text-xs bg-slate-100 text-slate-700 hover:bg-slate-200" @click="openDetail(delivery)">
                    <Eye class="h-4 w-4" />
                    Detail
                  </button>
                </td>
              </tr>

              <tr v-if="filteredDeliveries.length === 0">
                <td colspan="7" class="text-center text-slate-500 py-5">
                  <Truck class="mx-auto mb-2 h-9 w-9 text-slate-400" />
                  Tidak ada dokumen pengiriman.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="border-t border-slate-100 p-4 dark:border-slate-800">
        <TablePaginationBar
          :current-page="page"
          :total-pages="lastPage"
          :total-items="total"
          :per-page="perPage"
          :loading="loading"
          item-label="pengiriman"
          @update:page="changePage"
          @update:per-page="changePerPage"
        />
      </div>
    </div>
  </div>
</template>
