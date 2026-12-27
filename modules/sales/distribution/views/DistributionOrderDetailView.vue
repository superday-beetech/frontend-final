<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Truck, FileText } from '@lucide/vue'

import distributionService from '../services/distributionService'
import type { DistributionOrderDetail } from '../types/distribution'
import type { Delivery, DeliveryItem } from '@/modules/logistic/distribution/types/delivery'
import { useToast } from '@/shared/composables/useToast'
import { formatDate, formatNumber } from '@/core/utils/formatter'
import { formatCurrency } from '@/modules/sales/utils/format'

import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderSalesDocument } from '@/modules/sales/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()
const router = useRouter()

interface DeliveryWithItems extends Delivery {
  items?: DeliveryItem[]
}

const props = defineProps<{ orderId: number }>()
const emit = defineEmits<{ close: [] }>()

const loading = ref(false)
const detail = ref<DistributionOrderDetail | null>(null)
const orderId = computed(() => Number(props.orderId))
const deliveries = computed<DeliveryWithItems[]>(() => (detail.value?.deliveries ?? []) as DeliveryWithItems[])
const orderItems = computed(() => detail.value?.items ?? [])
const printDocument = computed<PrintDocumentData>(() => ({
  title: 'Distribution Order',
  number: detail.value?.order.order_number ?? '—',
  date: detail.value?.order.order_date ?? '—',
  status: detail.value?.order.status ?? '—',
  partyLabel: 'Pelanggan',
  partyName: detail.value?.order.customer_name ?? '—',
  metadata: [{ label: 'Tanggal pengiriman diminta', value: detail.value?.order.requested_delivery_date ?? '—' }],
  columns: [
    { key: 'no', label: 'No', align: 'center' },
    { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Produk' },
    { key: 'quantity', label: 'Qty', align: 'right' },
    { key: 'price', label: 'Harga', align: 'right' },
    { key: 'subtotal', label: 'Subtotal', align: 'right' },
  ],
  rows: orderItems.value.map((item, index) => ({
    no: index + 1, sku: item.sku ?? '—', product: item.product_name ?? '—',
    quantity: item.quantity, price: formatCurrency(item.unit_price), subtotal: formatCurrency(item.subtotal),
  })),
  totals: [
    { label: 'Subtotal', value: formatCurrency(detail.value?.order.subtotal ?? 0) },
    { label: 'Diskon', value: formatCurrency(detail.value?.order.discount_amount ?? 0) },
    { label: 'Pajak', value: formatCurrency(detail.value?.order.tax_amount ?? 0) },
    { label: 'Total pesanan', value: formatCurrency(detail.value?.order.total_amount ?? 0) },
  ],
  notes: detail.value?.order.notes,
}))


// ... (Computed: totalOrderedQuantity, totalDeliveredQuantity, remainingQuantity, canCreateDelivery tetap sama) ...
const totalOrderedQuantity = computed(() => orderItems.value.reduce((t, i) => t + Number(i.quantity || 0), 0))
const totalDeliveredQuantity = computed(() =>
  deliveries.value
    .filter((d) => d.status === 'posted')
    .reduce((t, d) => t + (d.items ?? []).reduce((s, i) => s + Number(i.quantity_dispatched || 0), 0), 0)
)
const remainingQuantity = computed(() => Math.max(0, totalOrderedQuantity.value - totalDeliveredQuantity.value))
const canCreateDelivery = computed(
  () => detail.value?.order.status !== 'completed' && detail.value?.order.status !== 'cancelled' && remainingQuantity.value > 0
)

// ... (Helper Label & Class tetap sama) ...
function orderStatusLabel(s: string) {
  const l: Record<string, string> = {
    draft: 'Draft',
    partially_delivered: 'Sebagian Terkirim',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  }
  return l[s] ?? s
}
function orderStatusClass(s: string) {
  const c: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-700',
    partially_delivered: 'bg-amber-100 text-amber-700',
    completed: 'bg-emerald-100 text-emerald-700',
    cancelled: 'bg-rose-100 text-rose-700',
  }
  return c[s] ?? 'bg-slate-100'
}
function deliveryStatusLabel(s: string) {
  const l: Record<string, string> = { draft: 'Draft', posted: 'Sudah Diposting', cancelled: 'Dibatalkan' }
  return l[s] ?? s
}
function deliveryStatusClass(s: string) {
  const c: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-700',
    posted: 'bg-emerald-100 text-emerald-700',
    cancelled: 'bg-rose-100 text-rose-700',
  }
  return c[s] ?? 'bg-slate-100'
}

async function loadDetail() {
  if (!Number.isInteger(orderId.value) || orderId.value <= 0) return emit('close')
  loading.value = true
  try {
    detail.value = await distributionService.getOrderDetail(orderId.value)
  } catch (error: any) {
    toast.error(error?.message || 'Gagal memuat detail pesanan.')
    emit('close')
  } finally {
    loading.value = false
  }
}

function createDelivery() {
  if (!detail.value || !canCreateDelivery.value) return
  emit('close')
  router.push({ path: '/logistic/deliveries/create', query: { order_id: String(detail.value.order.id) } })
}

function openDelivery(delivery: Delivery) {
  if (!detail.value) return
  emit('close')
  router.push({
    path: '/logistic/deliveries/detail',
    query: { id: String(delivery.id), order_id: String(detail.value.order.id) },
  })
}

onMounted(loadDetail)
</script>

<template>
  <div class="w-full space-y-6">
    <div v-if="loading" class="flex justify-center p-8">
      <div class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-r-transparent"></div>
    </div>

    <template v-else-if="detail">
      <!-- Header -->
      <div
        class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border dark:bg-slate-900 dark:border-slate-800"
      >
        <div>
          <div class="flex items-center gap-3 mb-1">
            <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ detail.order.order_number }}</h1>
            <span class="px-2.5 py-1 text-xs font-medium rounded-full" :class="orderStatusClass(detail.order.status)">
              {{ orderStatusLabel(detail.order.status) }}
            </span>
          </div>
          <p class="text-sm text-slate-500">
            Pelanggan:
            <span class="font-medium text-slate-700 dark:text-slate-300">{{ detail.order.customer_name }}</span>
          </p>
        </div>

        <div class="flex gap-2">
          <PrintDocumentButton :renderer="renderSalesDocument" :document="printDocument" purpose="document" label="Cetak pesanan" />
          <BaseButton variant="secondary" @click="emit('close')">
            <ArrowLeft class="w-4 h-4 mr-1.5" />
            Kembali
          </BaseButton>
          <BaseButton variant="primary" :disabled="!canCreateDelivery" @click="createDelivery">
            <Truck class="w-4 h-4 mr-1.5" />
            Buat Pengiriman
          </BaseButton>
        </div>
      </div>

      <!-- Summary -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-2xl border dark:bg-slate-900 dark:border-slate-800">
          <p class="text-xs font-medium text-slate-500 uppercase">Total Dipesan</p>
          <p class="text-2xl font-bold mt-1 dark:text-white">{{ formatNumber(totalOrderedQuantity) }}</p>
        </div>
        <div class="bg-white p-5 rounded-2xl border dark:bg-slate-900 dark:border-slate-800">
          <p class="text-xs font-medium text-slate-500 uppercase">Terkirim</p>
          <p class="text-2xl font-bold text-emerald-600 mt-1">{{ formatNumber(totalDeliveredQuantity) }}</p>
        </div>
        <div class="bg-white p-5 rounded-2xl border dark:bg-slate-900 dark:border-slate-800">
          <p class="text-xs font-medium text-slate-500 uppercase">Sisa</p>
          <p class="text-2xl font-bold text-amber-600 mt-1">{{ formatNumber(remainingQuantity) }}</p>
        </div>
        <div class="bg-white p-5 rounded-2xl border dark:bg-slate-900 dark:border-slate-800">
          <p class="text-xs font-medium text-slate-500 uppercase">Nilai Pesanan</p>
          <p class="text-xl font-bold text-primary-600 mt-1">{{ formatCurrency(detail.order.total_amount) }}</p>
        </div>
      </div>

      <!-- Tabel Produk -->
      <div class="bg-white rounded-2xl border dark:bg-slate-900 dark:border-slate-800 overflow-hidden">
        <div class="p-5 border-b dark:border-slate-800 font-semibold text-lg dark:text-white">Detail Produk</div>
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">
            <tr>
              <th class="px-5 py-3">Produk</th>
              <th class="px-5 py-3 text-right">Qty</th>
              <th class="px-5 py-3 text-right">Harga</th>
              <th class="px-5 py-3 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in orderItems" :key="item.id" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td class="px-5 py-3">
                <div class="font-medium text-slate-900 dark:text-white">{{ item.product_name }}</div>
                <div class="text-xs text-slate-500">{{ item.sku }}</div>
              </td>
              <td class="px-5 py-3 text-right">{{ formatNumber(item.quantity) }}</td>
              <td class="px-5 py-3 text-right">{{ formatCurrency(item.unit_price) }}</td>
              <td class="px-5 py-3 text-right font-medium">{{ formatCurrency(item.subtotal) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Riwayat Pengiriman -->
      <div class="bg-white rounded-2xl border dark:bg-slate-900 dark:border-slate-800 overflow-hidden">
        <div class="p-5 border-b dark:border-slate-800 font-semibold text-lg dark:text-white flex justify-between">
          Riwayat Pengiriman
          <span class="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-full">{{ deliveries.length }} Dokumen</span>
        </div>

        <div v-if="deliveries.length === 0" class="p-8 text-center text-slate-500">
          <FileText class="w-10 h-10 mx-auto text-slate-300 mb-2" />
          <p>Belum ada pengiriman untuk pesanan ini.</p>
        </div>

        <table v-else class="w-full text-sm text-left">
          <thead class="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">
            <tr>
              <th class="px-5 py-3">No. Pengiriman</th>
              <th class="px-5 py-3">Tanggal</th>
              <th class="px-5 py-3">Status</th>
              <th class="px-5 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="delivery in deliveries" :key="delivery.id" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td class="px-5 py-3 font-medium text-slate-900 dark:text-white">{{ delivery.delivery_number }}</td>
              <td class="px-5 py-3">{{ formatDate(delivery.delivery_date) }}</td>
              <td class="px-5 py-3">
                <span class="px-2.5 py-1 text-xs font-medium rounded-full" :class="deliveryStatusClass(delivery.status)">
                  {{ deliveryStatusLabel(delivery.status) }}
                </span>
              </td>
              <td class="px-5 py-3 text-center">
                <BaseButton variant="secondary" size="sm" @click="openDelivery(delivery)">Detail</BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
