<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Plus, RefreshCw, Eye, Search, ClipboardList } from '@lucide/vue'

import distributionService from '../services/distributionService'
import type { DistributionOrder } from '../types/distribution'

import { useToast } from '@/shared/composables/useToast'
import { formatDate } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'
import { useModal } from '@/shared/composables/useModal'

import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInputClearable from '@/shared/components/ui/form/BaseInputClearable.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'

import DistributionOrderDetailView from './DistributionOrderDetailView.vue'
import DistributionOrderFormView from './DistributionOrderFormView.vue'

const toast = useToast()
const { open: openModal, close: closeModal } = useModal()

const orders = ref<DistributionOrder[]>([])
const loading = ref(false)
const search = ref('')
const statusFilter = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const lastPage = ref(1)

const statusOptions = [
  { value: '', label: 'Semua Status' },
  { value: 'draft', label: 'Draft' },
  { value: 'partially_delivered', label: 'Sebagian Terkirim' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
]

const filteredOrders = computed(() => orders.value)

const totalOrders = computed(() => total.value)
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
    draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    partially_delivered: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
  }
  return classes[status] ?? 'bg-slate-100 text-slate-700'
}

async function loadOrders() {
  loading.value = true
  try {
    const response = await distributionService.getOrders({
      search: search.value.trim() || undefined,
      status: statusFilter.value || undefined,
      page: page.value,
      per_page: perPage.value,
    })
    orders.value = response.items ?? []
    total.value = response.pagination?.total ?? orders.value.length
    lastPage.value = response.pagination?.total_pages ?? 1
  } catch (error: any) {
    toast.error(error?.response?.data?.message || error?.message || 'Gagal memuat pesanan distribusi.')
  } finally {
    loading.value = false
  }
}

function applyFilters() {
  page.value = 1
  void loadOrders()
}

function changePage(value: number) {
  page.value = value
  void loadOrders()
}

function changePerPage(value: number) {
  perPage.value = value
  page.value = 1
  void loadOrders()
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
      page.value = 1
      await loadOrders()
    },
  })
}

onMounted(loadOrders)
</script>

<template>
  <div class="w-full space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Pesanan Distribusi</h1>
        <p class="text-sm text-slate-500 mt-1">Pengelolaan pesanan penjualan dan distribusi produk.</p>
      </div>
      <BaseButton variant="primary" @click="createOrder">
        <Plus class="w-4 h-4 mr-1.5" />
        Buat Pesanan
      </BaseButton>
    </div>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex justify-between items-center"
      >
        <div>
          <p class="text-xs font-medium text-slate-500 uppercase">Total Pesanan</p>
          <p class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ totalOrders }}</p>
        </div>
        <div class="p-3 bg-primary-50 dark:bg-primary-900/30 text-primary-600 rounded-xl">
          <ClipboardList class="w-6 h-6" />
        </div>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex justify-between items-center"
      >
        <div>
          <p class="text-xs font-medium text-slate-500 uppercase">Draft</p>
          <p class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ draftCount }}</p>
        </div>
        <div class="p-3 bg-slate-100 dark:bg-slate-800 text-slate-600 rounded-xl">
          <ClipboardList class="w-6 h-6" />
        </div>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex justify-between items-center"
      >
        <div>
          <p class="text-xs font-medium text-slate-500 uppercase">Sebagian Terkirim</p>
          <p class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ partialCount }}</p>
        </div>
        <div class="p-3 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl">
          <ClipboardList class="w-6 h-6" />
        </div>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex justify-between items-center"
      >
        <div>
          <p class="text-xs font-medium text-slate-500 uppercase">Selesai</p>
          <p class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ completedCount }}</p>
        </div>
        <div class="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl">
          <ClipboardList class="w-6 h-6" />
        </div>
      </div>
    </div>

    <!-- Order Table Card -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div
        class="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
      >
        <h2 class="text-lg font-semibold text-slate-800 dark:text-white">Daftar Pesanan</h2>

        <div class="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <div class="w-full sm:w-64">
            <BaseInputClearable v-model="search" placeholder="Cari pesanan / pelanggan..." :icon="Search" @keydown.enter="applyFilters" />
          </div>
          <div class="w-full sm:w-48">
            <BaseSelect v-model="statusFilter" :options="statusOptions" :searchable="false" @update:model-value="applyFilters" />
          </div>
          <BaseButton variant="secondary" :disabled="loading" @click="loadOrders">
            <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
          </BaseButton>
        </div>
      </div>

      <div class="w-full overflow-x-auto">
        <table class="w-full text-left text-sm text-slate-600 dark:text-slate-300">
          <thead
            class="bg-slate-50 text-xs uppercase font-semibold text-slate-700 dark:bg-slate-800/50 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700"
          >
            <tr>
              <th class="px-4 py-3">Nomor Pesanan</th>
              <th class="px-4 py-3">Pelanggan</th>
              <th class="px-4 py-3">Tgl Pesanan</th>
              <th class="px-4 py-3">Rencana Kirim</th>
              <th class="px-4 py-3 text-right">Total</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="7" class="px-4 py-8 text-center text-slate-500">
                <div class="flex items-center justify-center gap-2">
                  <span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary-600 border-r-transparent"></span>
                  Memuat data...
                </div>
              </td>
            </tr>
            <tr v-else-if="filteredOrders.length === 0">
              <td colspan="7" class="px-4 py-8 text-center text-slate-500">Tidak ada pesanan yang sesuai.</td>
            </tr>
            <tr
              v-for="order in filteredOrders"
              :key="String(order.id)"
              class="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">{{ order.order_number }}</td>
              <td class="px-4 py-3">{{ order.customer_name || `Pelanggan #${order.customer_id}` }}</td>
              <td class="px-4 py-3">{{ formatDate(order.order_date) }}</td>
              <td class="px-4 py-3">{{ formatDate(order.requested_delivery_date) }}</td>
              <td class="px-4 py-3 text-right font-semibold">{{ formatCurrency(order.total_amount) }}</td>
              <td class="px-4 py-3">
                <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium" :class="statusClass(order.status)">
                  {{ statusLabel(order.status) }}
                </span>
              </td>
              <td class="px-4 py-3 text-center">
                <button
                  class="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-primary-600 dark:hover:bg-slate-800 transition-colors"
                  title="Detail"
                  @click="openDetail(order.id)"
                >
                  <Eye class="w-5 h-5" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-slate-100 p-4 dark:border-slate-800">
        <TablePaginationBar
          :current-page="page"
          :total-pages="lastPage"
          :total-items="total"
          :per-page="perPage"
          :loading="loading"
          item-label="pesanan"
          @update:page="changePage"
          @update:per-page="changePerPage"
        />
      </div>
    </div>
  </div>
</template>
