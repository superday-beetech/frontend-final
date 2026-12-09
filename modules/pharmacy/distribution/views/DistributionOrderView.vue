<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import distributionService from '../services/distributionService'
import type { DistributionOrder } from '../types/distribution'

import { useToast } from '@/shared/composables/useToast'
import { formatDate } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'
import { useModal } from '@/shared/composables/useModal'
import DistributionOrderDetailView from './DistributionOrderDetailView.vue'
import DistributionOrderFormView from './DistributionOrderFormView.vue'

const toast = useToast()

const { open: openModal, close: closeModal } = useModal()

const orders = ref<DistributionOrder[]>([])
const loading = ref(false)
const search = ref('')
const statusFilter = ref('')

const statusOptions = [
  { value: '', label: 'Semua Status' },
  { value: 'draft', label: 'Draft' },
  { value: 'partially_delivered', label: 'Sebagian Terkirim' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
]

const filteredOrders = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return orders.value.filter((order) => {
    const matchesSearch =
      !keyword ||
      order.order_number.toLowerCase().includes(keyword) ||
      String(order.customer_id).includes(keyword) ||
      (order.customer_name ?? '').toLowerCase().includes(keyword)

    const matchesStatus = !statusFilter.value || order.status === statusFilter.value

    return matchesSearch && matchesStatus
  })
})

const totalOrders = computed(() => orders.value.length)

const draftCount = computed(() => orders.value.filter((item) => item.status === 'draft').length)

const partialCount = computed(() => orders.value.filter((item) => item.status === 'partially_delivered').length)

const completedCount = computed(() => orders.value.filter((item) => item.status === 'completed').length)

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    partially_delivered: 'Sebagian Terkirim',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  }

  return labels[status] ?? status
}

function statusClass(status: string): string {
  const classes: Record<string, string> = {
    draft: 'bg-light text-secondary',
    partially_delivered: 'bg-warning-subtle text-warning',
    completed: 'bg-success-subtle text-success',
    cancelled: 'bg-danger-subtle text-danger',
  }

  return classes[status] ?? 'bg-light text-secondary'
}

async function loadOrders() {
  loading.value = true

  try {
    orders.value = await distributionService.getOrders()
  } catch (error: any) {
    toast.error(error?.response?.data?.message || error?.message || 'Gagal memuat pesanan distribusi.')
  } finally {
    loading.value = false
  }
}

async function openDetail(id: number | string) {
  await openModal({
    title: 'Detail Pesanan Distribusi',
    component: DistributionOrderDetailView,
    props: { orderId: Number(id) },
    size: 'xl',
    scrollable: true,
  })
}

async function createOrder() {
  await openModal({
    title: 'Buat Pesanan Distribusi',
    component: DistributionOrderFormView,
    size: 'full',
    scrollable: true,
    onSelect: async () => {
      closeModal()
      await loadOrders()
    },
  })
}

onMounted(loadOrders)
</script>

<template>
  <div class="w-full">
    <!-- Page Header -->
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h4 class="mb-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Pesanan Distribusi</h4>
        <p class="text-slate-500 mb-0">Pantau pesanan, pelanggan, nilai transaksi, dan progres pengiriman dalam satu tempat.</p>
      </div>

      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary-600/20 transition hover:-translate-y-0.5 hover:bg-primary-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
        @click="createOrder"
      >
        <i class="ti ti-plus me-1"></i>
        Buat Pesanan
      </button>
    </div>

    <!-- Summary -->
    <div class="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="col-sm-6 col-xl-3">
        <div class="h-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <div class="p-5 sm:p-6">
            <div class="flex justify-between items-center">
              <div>
                <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Total Pesanan</p>
                <h4 class="mb-0 text-slate-900 dark:text-slate-100">{{ totalOrders }}</h4>
              </div>
              <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">
                <i class="ti ti-clipboard-list text-primary-600 fs-5"></i>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-sm-6 col-xl-3">
        <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full">
          <div class="p-5 sm:p-6">
            <div class="flex justify-between items-center">
              <div>
                <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Draft</p>
                <h4 class="mb-0 text-slate-900 dark:text-slate-100">{{ draftCount }}</h4>
              </div>
              <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <i class="ti ti-file-text text-secondary fs-5"></i>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-sm-6 col-xl-3">
        <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full">
          <div class="p-5 sm:p-6">
            <div class="flex justify-between items-center">
              <div>
                <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Sebagian Terkirim</p>
                <h4 class="mb-0 text-slate-900 dark:text-slate-100">{{ partialCount }}</h4>
              </div>
              <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                <i class="ti ti-truck text-warning fs-5"></i>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-sm-6 col-xl-3">
        <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full">
          <div class="p-5 sm:p-6">
            <div class="flex justify-between items-center">
              <div>
                <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Selesai</p>
                <h4 class="mb-0 text-slate-900 dark:text-slate-100">{{ completedCount }}</h4>
              </div>
              <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                <i class="ti ti-circle-check text-emerald-600 fs-5"></i>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Order Table -->
    <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div class="card-header flex flex-wrap justify-between items-center gap-3">
        <h5 class="mb-0 text-slate-900 dark:text-slate-100">Daftar Pesanan</h5>

        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 border border-slate-300 text-slate-700 hover:bg-slate-50"
          :disabled="loading"
          @click="loadOrders"
        >
          <i class="ti ti-refresh me-1"></i>
          Muat Ulang
        </button>
      </div>

      <div class="p-5 sm:p-6">
        <!-- Filters -->
        <div class="mb-5 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div class="col-md-7 col-lg-8">
            <input
              v-model="search"
              type="search"
              class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none"
              placeholder="Cari nomor pesanan, pelanggan, atau ID..."
            />
          </div>

          <div class="col-md-5 col-span-12 lg:col-span-4">
            <select
              v-model="statusFilter"
              class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none"
            >
              <option v-for="option in statusOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
        </div>

        <div v-if="loading" class="text-center py-5">
          <div
            class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent text-primary-600"
            role="status"
          ></div>
          <p class="text-slate-500 mt-2 mb-0">Memuat pesanan distribusi...</p>
        </div>

        <div v-else-if="filteredOrders.length === 0" class="text-center py-5">
          <i class="ti ti-clipboard-off fs-1 text-slate-500"></i>
          <h6 class="mt-3">Belum Ada Pesanan</h6>
          <p class="text-slate-500 mb-0">Tidak ada pesanan yang sesuai dengan pencarian atau filter.</p>
        </div>

        <div v-else class="w-full overflow-x-auto">
          <table class="w-full min-w-[720px] border-separate border-spacing-0 text-sm align-middle [&_thead_th]:border-b [&_thead_th]:border-slate-200 [&_thead_th]:bg-slate-50 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-left [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wide [&_thead_th]:text-slate-500 [&_tbody_td]:border-b [&_tbody_td]:border-slate-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3.5 [&_tbody_tr:hover]:bg-slate-50/80 dark:[&_thead_th]:border-slate-800 dark:[&_thead_th]:bg-slate-800/50 dark:[&_tbody_td]:border-slate-800 dark:[&_tbody_tr:hover]:bg-slate-800/50">
            <thead>
              <tr>
                <th>Nomor Pesanan</th>
                <th>Pelanggan</th>
                <th>Tanggal Pesanan</th>
                <th>Rencana Pengiriman</th>
                <th class="text-right">Total</th>
                <th>Status</th>
                <th class="text-center">Aksi</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="order in filteredOrders" :key="String(order.id)">
                <td>
                  <span class="font-semibold">
                    {{ order.order_number }}
                  </span>
                </td>

                <td>
                  {{ order.customer_name || `Pelanggan #${order.customer_id}` }}
                </td>

                <td>{{ formatDate(order.order_date) }}</td>

                <td>
                  {{ formatDate(order.requested_delivery_date) }}
                </td>

                <td class="text-right font-semibold">
                  {{ formatCurrency(order.total_amount) }}
                </td>

                <td>
                  <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium" :class="statusClass(order.status)">
                    {{ statusLabel(order.status) }}
                  </span>
                </td>

                <td class="text-center">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    title="Lihat detail"
                    @click="openDetail(order.id)"
                  >
                    <i class="ti ti-eye"></i>
                    Detail
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="!loading && filteredOrders.length > 0" class="mt-4 text-xs font-medium text-slate-500">
          Menampilkan {{ filteredOrders.length }} dari {{ totalOrders }} pesanan.
        </div>
      </div>
    </div>
  </div>
</template>
