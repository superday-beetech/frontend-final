<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import distributionService from '../services/distributionService'
import type { DistributionOrderDetail, Delivery, DeliveryItem } from '../types/distribution'

import { useToast } from '@/shared/composables/useToast'
import { useModal } from '@/shared/composables/useModal'
import DeliveryDetailView from './DeliveryDetailView.vue'
import DeliveryFormView from './DeliveryFormView.vue'
import { formatDate, formatNumber } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'

const toast = useToast()

interface DeliveryWithItems extends Delivery {
  items?: DeliveryItem[]
}

const props = defineProps<{
  orderId: number
}>()

const emit = defineEmits<{
  close: []
}>()

const { open: openModal, close: closeModal } = useModal()
const loading = ref(false)
const detail = ref<DistributionOrderDetail | null>(null)

const orderId = computed(() => Number(props.orderId))

const deliveries = computed<DeliveryWithItems[]>(() => {
  return (detail.value?.deliveries ?? []) as DeliveryWithItems[]
})

const orderItems = computed(() => detail.value?.items ?? [])

const totalOrderedQuantity = computed(() => {
  return orderItems.value.reduce((total, item) => total + Number(item.quantity || 0), 0)
})

const totalDeliveredQuantity = computed(() => {
  return deliveries.value
    .filter((delivery) => delivery.status === 'posted')
    .reduce((total, delivery) => {
      const items = delivery.items ?? []

      return total + items.reduce((sum, item) => sum + Number(item.quantity_dispatched || 0), 0)
    }, 0)
})

const remainingQuantity = computed(() => {
  return Math.max(0, totalOrderedQuantity.value - totalDeliveredQuantity.value)
})

const canCreateDelivery = computed(() => {
  const status = detail.value?.order.status

  return status !== 'completed' && status !== 'cancelled' && remainingQuantity.value > 0
})

function orderStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    partially_delivered: 'Sebagian Terkirim',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  }

  return labels[status] ?? status
}

function orderStatusClass(status: string): string {
  const classes: Record<string, string> = {
    draft: 'bg-light text-secondary',
    partially_delivered: 'bg-warning-subtle text-warning',
    completed: 'bg-success-subtle text-success',
    cancelled: 'bg-danger-subtle text-danger',
  }

  return classes[status] ?? 'bg-light text-secondary'
}

function deliveryStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    posted: 'Sudah Diposting',
    cancelled: 'Dibatalkan',
  }

  return labels[status] ?? status
}

function deliveryStatusClass(status: string): string {
  const classes: Record<string, string> = {
    draft: 'bg-light text-secondary',
    posted: 'bg-success-subtle text-success',
    cancelled: 'bg-danger-subtle text-danger',
  }

  return classes[status] ?? 'bg-light text-secondary'
}

async function loadDetail() {
  if (!Number.isInteger(orderId.value) || orderId.value <= 0) {
    detail.value = null
    toast.error('ID pesanan tidak valid.')
    emit('close')
    return
  }

  loading.value = true

  try {
    detail.value = await distributionService.getOrderDetail(orderId.value)
  } catch (error: any) {
    detail.value = null

    toast.error(error?.response?.data?.message || error?.message || 'Gagal memuat detail pesanan.')
  } finally {
    loading.value = false
  }
}

async function createDelivery() {
  if (!detail.value || !canCreateDelivery.value) return

  const currentOrderId = Number(detail.value.order.id)
  emit('close')

  await openModal({
    title: 'Buat Dokumen Pengiriman',
    description: detail.value.order.order_number,
    component: DeliveryFormView,
    props: { orderId: currentOrderId },
    size: 'xl',
    scrollable: true,
    onSelect: async (value) => {
      const deliveryId = Number(value)
      closeModal()
      if (!Number.isInteger(deliveryId) || deliveryId <= 0) return

      await openModal({
        title: 'Detail Pengiriman',
        component: DeliveryDetailView,
        props: { deliveryId, orderId: currentOrderId },
        size: 'full',
        scrollable: true,
        onSelect: async () => {
          closeModal()
        },
      })
    },
  })
}

async function openDelivery(delivery: Delivery) {
  if (!detail.value) return

  await openModal({
    title: 'Detail Pengiriman',
    description: delivery.delivery_number,
    component: DeliveryDetailView,
    props: {
      deliveryId: Number(delivery.id),
      orderId: Number(detail.value.order.id),
    },
    size: 'full',
    scrollable: true,
    onSelect: async () => {
      closeModal()
    },
  })
}

function goBack() {
  emit('close')
}

onMounted(loadDetail)
</script>

<template>
  <div class="w-full">
    <!-- Loading -->
    <div
      v-if="loading"
      class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
    >
      <div class="p-5 text-center py-5">
        <div class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent text-primary-600"></div>
        <p class="text-slate-500 mt-2 mb-0">Memuat detail pesanan...</p>
      </div>
    </div>

    <template v-else-if="detail">
      <!-- Header -->
      <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex flex-wrap items-center gap-2 mb-1">
            <h4 class="mb-0 text-slate-900 dark:text-slate-100">
              {{ detail.order.order_number }}
            </h4>

            <span
              class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
              :class="orderStatusClass(detail.order.status)"
            >
              {{ orderStatusLabel(detail.order.status) }}
            </span>
          </div>

          <p class="text-slate-500 mb-0">Detail pesanan distribusi</p>
        </div>

        <div class="flex gap-2">
          <button
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            @click="goBack"
          >
            <i class="ti ti-arrow-left me-1"></i>
            Kembali
          </button>

          <button
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary-600/20 transition hover:-translate-y-0.5 hover:bg-primary-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!canCreateDelivery"
            @click="createDelivery"
          >
            <i class="ti ti-truck-delivery me-1"></i>
            Buat Pengiriman
          </button>
        </div>
      </div>

      <!-- Summary -->
      <div class="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="col-sm-6 col-xl-3">
          <div
            class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full"
          >
            <div class="p-5 sm:p-6">
              <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Total Pesanan</p>

              <h4 class="mb-0 text-slate-900 dark:text-slate-100">
                {{ formatNumber(totalOrderedQuantity) }}
              </h4>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div
            class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full"
          >
            <div class="p-5 sm:p-6">
              <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Total Terkirim</p>

              <h4 class="mb-0 text-emerald-600">
                {{ formatNumber(totalDeliveredQuantity) }}
              </h4>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div
            class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full"
          >
            <div class="p-5 sm:p-6">
              <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Sisa Pengiriman</p>

              <h4 class="mb-0 text-warning">
                {{ formatNumber(remainingQuantity) }}
              </h4>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div
            class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none h-full"
          >
            <div class="p-5 sm:p-6">
              <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Nilai Pesanan</p>

              <h5 class="mb-0 text-slate-900 dark:text-slate-100">
                {{ formatCurrency(detail.order.total_amount) }}
              </h5>
            </div>
          </div>
        </div>
      </div>

      <!-- Order Information -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none mb-4">
        <div class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <h5 class="mb-0 text-slate-900 dark:text-slate-100">Informasi Pesanan</h5>
        </div>

        <div class="p-5 sm:p-6">
          <div class="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            <div class="col-span-12 md:col-span-6">
              <label class="text-slate-500 small">Nomor Pesanan</label>

              <div class="font-semibold">
                {{ detail.order.order_number }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-6">
              <label class="text-slate-500 small">Pelanggan</label>

              <div class="font-semibold">
                {{ detail.order.customer_name || `Pelanggan #${detail.order.customer_id}` }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-6">
              <label class="text-slate-500 small">Tanggal Pesanan</label>

              <div>
                {{ formatDate(detail.order.order_date) }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-6">
              <label class="text-slate-500 small">Rencana Pengiriman</label>

              <div>
                {{ formatDate(detail.order.requested_delivery_date) }}
              </div>
            </div>

            <div class="col-span-12">
              <label class="text-slate-500 small">Catatan</label>

              <div>
                {{ detail.order.notes || '-' }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Product Items -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none mb-4">
        <div class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <h5 class="mb-0 text-slate-900 dark:text-slate-100">Detail Produk Pesanan</h5>
        </div>

        <div class="p-5 sm:p-6">
          <div class="w-full overflow-x-auto">
            <table
              class="w-full min-w-[720px] border-separate border-spacing-0 text-sm align-middle [&_thead_th]:border-b [&_thead_th]:border-slate-200 [&_thead_th]:bg-slate-50 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-left [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wide [&_thead_th]:text-slate-500 [&_tbody_td]:border-b [&_tbody_td]:border-slate-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3.5 [&_tbody_tr:hover]:bg-slate-50/80 dark:[&_thead_th]:border-slate-800 dark:[&_thead_th]:bg-slate-800/50 dark:[&_tbody_td]:border-slate-800 dark:[&_tbody_tr:hover]:bg-slate-800/50"
            >
              <thead>
                <tr>
                  <th>Produk</th>
                  <th class="text-right">Kuantitas</th>
                  <th class="text-right">Harga Satuan</th>
                  <th class="text-right">Diskon</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>

              <tbody>
                <tr v-for="item in orderItems" :key="String(item.id)">
                  <td>
                    <div class="font-semibold">
                      {{ item.product_name || `Produk #${item.product_id}` }}
                    </div>

                    <small class="text-slate-500">
                      {{ item.sku || '-' }}
                    </small>
                  </td>

                  <td class="text-right">
                    {{ formatNumber(item.quantity) }}
                  </td>

                  <td class="text-right">
                    {{ formatCurrency(item.unit_price) }}
                  </td>

                  <td class="text-right">
                    {{ formatCurrency(item.discount_amount) }}
                  </td>

                  <td class="text-right font-semibold">
                    {{ formatCurrency(item.subtotal) }}
                  </td>
                </tr>

                <tr v-if="orderItems.length === 0">
                  <td colspan="5" class="text-center text-slate-500 py-4">Belum ada detail produk.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Order Totals -->
          <div class="mt-5 grid grid-cols-1 justify-end sm:grid-cols-2">
            <div class="col-span-12 md:col-span-6 lg:col-span-4">
              <div class="flex justify-between mb-2">
                <span class="text-slate-500">Subtotal</span>

                <span>
                  {{ formatCurrency(detail.order.subtotal) }}
                </span>
              </div>

              <div class="flex justify-between mb-2">
                <span class="text-slate-500">Diskon</span>

                <span>
                  {{ formatCurrency(detail.order.discount_amount) }}
                </span>
              </div>

              <div class="flex justify-between mb-2">
                <span class="text-slate-500">Pajak</span>

                <span>
                  {{ formatCurrency(detail.order.tax_amount) }}
                </span>
              </div>

              <hr />

              <div class="flex justify-between">
                <strong>Total</strong>

                <strong class="text-primary-600">
                  {{ formatCurrency(detail.order.total_amount) }}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Delivery History -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none mb-4">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <h5 class="mb-0 text-slate-900 dark:text-slate-100">Riwayat Pengiriman</h5>

          <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 text-secondary">
            {{ deliveries.length }} Dokumen
          </span>
        </div>

        <div class="p-5 sm:p-6">
          <div v-if="deliveries.length === 0" class="text-center py-4">
            <i class="ti ti-truck-off fs-1 text-slate-500"></i>

            <p class="text-slate-500 mt-2 mb-0">Belum ada dokumen pengiriman untuk pesanan ini.</p>
          </div>

          <div v-else class="w-full overflow-x-auto">
            <table
              class="w-full min-w-[720px] border-separate border-spacing-0 text-sm align-middle [&_thead_th]:border-b [&_thead_th]:border-slate-200 [&_thead_th]:bg-slate-50 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-left [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wide [&_thead_th]:text-slate-500 [&_tbody_td]:border-b [&_tbody_td]:border-slate-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3.5 [&_tbody_tr:hover]:bg-slate-50/80 dark:[&_thead_th]:border-slate-800 dark:[&_thead_th]:bg-slate-800/50 dark:[&_tbody_td]:border-slate-800 dark:[&_tbody_tr:hover]:bg-slate-800/50"
            >
              <thead>
                <tr>
                  <th>Nomor Pengiriman</th>
                  <th>Tanggal</th>
                  <th>Penerima</th>
                  <th>Status</th>
                  <th class="text-center">Aksi</th>
                </tr>
              </thead>

              <tbody>
                <tr v-for="delivery in deliveries" :key="String(delivery.id)">
                  <td class="font-semibold">
                    {{ delivery.delivery_number }}
                  </td>

                  <td>
                    {{ formatDate(delivery.delivery_date) }}
                  </td>

                  <td>
                    {{ delivery.recipient_name || '-' }}
                  </td>

                  <td>
                    <span
                      class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
                      :class="deliveryStatusClass(delivery.status)"
                    >
                      {{ deliveryStatusLabel(delivery.status) }}
                    </span>
                  </td>

                  <td class="text-center">
                    <button
                      type="button"
                      class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      @click="openDelivery(delivery)"
                    >
                      <i class="ti ti-eye me-1"></i>
                      Detail
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>

    <!-- Empty State -->
    <div v-else class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div class="p-5 text-center py-5">
        <i class="ti ti-file-off fs-1 text-slate-500"></i>

        <h6 class="mt-3">Data pesanan tidak tersedia</h6>

        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200 mt-2"
          @click="goBack"
        >
          Kembali ke Daftar Pesanan
        </button>
      </div>
    </div>
  </div>
</template>
