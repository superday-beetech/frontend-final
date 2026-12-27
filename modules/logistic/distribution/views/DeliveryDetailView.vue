<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ArrowLeft, Trash2, Plus, Check, FileX } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'

import { http as api } from '@/core/api/client'
import { useToast } from '@/shared/composables/useToast'

import distributionService from '@/modules/sales/distribution/services/distributionService'
import deliveryService from '../services/deliveryService'

import type { DistributionOrderDetail } from '@/modules/sales/distribution/types/distribution'
import type { Delivery, DeliveryAllocationPayload, DeliveryItem, DeliveryDetailResponse } from '../types/delivery'
import { getApiErrorMessage } from '@/core/api/errors'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderLogisticDocument } from '@/modules/logistic/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const toast = useToast()
const route = useRoute()
const router = useRouter()

interface DeliveryWithItems extends Delivery {
  items: DeliveryItem[]
}

interface ProductBatch {
  id: number
  product_id: number
  batch_number: string
  expired_at: string | null
  quantity_remaining: number | string
  status: string
  product_name?: string
}

interface AllocationRow {
  batch_id: number | null
  quantity: number | null
}

const props = defineProps<{
  deliveryId: number
  orderId: number
}>()

const emit = defineEmits<{
  close: []
  select: [deliveryId: number]
}>()

const loading = ref(false)
const posting = ref(false)

const orderDetail = ref<DistributionOrderDetail | null>(null)
const deliveryDetail = ref<DeliveryDetailResponse | null>(null)
const batches = ref<ProductBatch[]>([])

const allocations = reactive<Record<number, AllocationRow[]>>({})

const deliveryId = computed(() => Number(props.deliveryId))
const orderId = computed(() => Number(props.orderId))

const order = computed(() => orderDetail.value?.order ?? null)
const orderItems = computed(() => deliveryDetail.value?.order_items ?? [])
const delivery = computed<DeliveryWithItems | null>(() => {
  if (!deliveryDetail.value) return null

  return {
    ...deliveryDetail.value.delivery,
    items: deliveryDetail.value.items ?? [],
  }
})


const printDeliveryDocument = computed<PrintDocumentData>(() => ({
  title: 'Surat Jalan / Bukti Pengiriman',
  number: delivery.value?.delivery_number ?? '—',
  date: delivery.value?.delivery_date ?? '—',
  status: delivery.value ? deliveryStatusLabel(delivery.value.status) : '—',
  partyLabel: 'Penerima',
  partyName: delivery.value?.recipient_name ?? order.value?.customer_name ?? '—',
  partyDetails: [delivery.value?.recipient_phone ?? '', delivery.value?.shipping_address ?? ''].filter(Boolean),
  metadata: [{ label: 'Nomor pesanan', value: order.value?.order_number ?? '—' }],
  columns: [
    { key: 'no', label: 'No', align: 'center' }, { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Produk' }, { key: 'batch', label: 'Batch' },
    { key: 'quantity', label: 'Qty dikirim', align: 'right' },
  ],
  rows: (delivery.value?.items ?? []).map((item, index) => ({
    no: index + 1, sku: item.sku ?? '—', product: item.product_name ?? '—',
    batch: item.batch_number ?? ('Batch #' + item.batch_id), quantity: formatNumber(item.quantity_dispatched),
  })),
  totals: [{ label: 'Total kuantitas dikirim', value: formatNumber((delivery.value?.items ?? []).reduce((sum, item) => sum + Number(item.quantity_dispatched || 0), 0)) }],
  notes: delivery.value?.notes,
  footer: 'Surat jalan untuk verifikasi serah terima barang. Tanda tangan penerima wajib dilengkapi pada dokumen fisik.',
}))
const previousDeliveries = computed(() => {
  return (orderDetail.value as any)?.deliveries ?? []
})

function getPreviouslyDispatched(distributionItemId: number): number {
  let total = 0

  for (const doc of previousDeliveries.value) {
    // Abaikan delivery yang sedang dibuka.
    if (Number(doc.id) === deliveryId.value) continue

    if (doc.status !== 'posted') continue

    for (const item of doc.items ?? []) {
      if (Number(item.distribution_item_id) === distributionItemId) {
        total += Number(item.quantity_dispatched || 0)
      }
    }
  }

  return total
}

function getDispatchableQuantity(item: { id: number | string; quantity: number | string }): number {
  return Math.max(0, Number(item.quantity) - getPreviouslyDispatched(Number(item.id)))
}

const availableBatches = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return batches.value
    .filter((batch) => {
      const remaining = Number(batch.quantity_remaining || 0)

      if (remaining <= 0) return false

      if (batch.status && batch.status !== 'available') {
        return false
      }

      if (batch.expired_at) {
        const expiry = new Date(`${batch.expired_at.substring(0, 10)}T00:00:00`)

        if (!Number.isNaN(expiry.getTime()) && expiry < today) {
          return false
        }
      }

      return true
    })
    .sort((a, b) => {
      // Batch dengan tanggal kedaluwarsa terdekat diprioritaskan.
      if (!a.expired_at) return 1
      if (!b.expired_at) return -1

      return a.expired_at.localeCompare(b.expired_at)
    })
})

const totalAllocated = computed(() =>
  Object.values(allocations).reduce((total, rows) => total + rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0), 0)
)

const canPost = computed(() => {
  return !!delivery.value && delivery.value.status === 'draft' && totalAllocated.value > 0
})

function extractItems(response: any): any[] {
  const candidates = [response?.data?.data?.items, response?.data?.items, response?.data?.data, response?.data]

  return candidates.find(Array.isArray) ?? []
}

function formatNumber(value: number | string): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
  }).format(Number(value || 0))
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '-'

  const date = new Date(`${value.substring(0, 10)}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date)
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
    draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    posted: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  }

  return classes[status] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

function getBatchesForProduct(productId: number | string) {
  return availableBatches.value.filter((batch) => Number(batch.product_id) === Number(productId))
}

function getBatch(id: number | null) {
  if (!id) return undefined

  return batches.value.find((batch) => Number(batch.id) === Number(id))
}

function addAllocation(distributionItemId: number) {
  if (!allocations[distributionItemId]) {
    allocations[distributionItemId] = []
  }

  allocations[distributionItemId].push({
    batch_id: null,
    quantity: null,
  })
}

function removeAllocation(distributionItemId: number, index: number) {
  allocations[distributionItemId]?.splice(index, 1)
}

function getAllocatedForBatch(batchId: number, currentRow?: AllocationRow) {
  let total = 0

  for (const rows of Object.values(allocations)) {
    for (const row of rows) {
      if (row === currentRow) continue

      if (Number(row.batch_id) === Number(batchId)) {
        total += Number(row.quantity || 0)
      }
    }
  }

  return total
}

function getBatchRemaining(batch: ProductBatch, currentRow: AllocationRow) {
  return Math.max(0, Number(batch.quantity_remaining) - getAllocatedForBatch(Number(batch.id), currentRow))
}

function getItemAllocated(distributionItemId: number) {
  return (allocations[distributionItemId] ?? []).reduce((total, row) => total + Number(row.quantity || 0), 0)
}

function getItemRemaining(item: { id: number | string; quantity: number | string }): number {
  return Math.max(0, getDispatchableQuantity(item) - getItemAllocated(Number(item.id)))
}

/**
 * Untuk dokumen yang sudah diposting, tampilkan kembali
 * batch dan kuantitas yang sudah tercatat di delivery_items.
 */
function initializePostedAllocations(items: DeliveryItem[]) {
  for (const item of items) {
    const distributionItemId = Number(item.distribution_item_id)

    if (!allocations[distributionItemId]) {
      allocations[distributionItemId] = []
    }

    allocations[distributionItemId].push({
      batch_id: Number(item.batch_id),
      quantity: Number(item.quantity_dispatched),
    })
  }
}

async function loadBatches() {
  try {
    const response = await api.get('/inventory/inventory-api/batches', {
      params: {
        per_page: 1000,
      },
    })

    batches.value = extractItems(response).map((item: any) => ({
      id: Number(item.id),
      product_id: Number(item.product_id),
      batch_number: String(item.batch_number ?? ''),
      expired_at: item.expired_at ?? null,
      quantity_remaining: item.quantity_remaining ?? 0,
      status: String(item.status ?? ''),
      product_name: item.product_name ?? '',
    }))
  } catch (e: unknown) {
    toast.error(getApiErrorMessage(e, 'Terjadi kesalahan saat Transaksi Data.'))
  }
}

async function loadDetail() {
  if (!Number.isInteger(deliveryId.value) || deliveryId.value <= 0 || !Number.isInteger(orderId.value) || orderId.value <= 0) {
    toast.error('ID pengiriman atau pesanan tidak valid.')
    goBack()
    return
  }

  loading.value = true

  try {
    const [orderResponse, deliveryResponse] = await Promise.all([
      distributionService.getOrderDetail(orderId.value),
      deliveryService.getDeliveryDetail(deliveryId.value),
    ])

    orderDetail.value = orderResponse
    deliveryDetail.value = deliveryResponse

    if (Number(deliveryResponse.delivery.distribution_order_id) !== orderId.value) {
      throw new Error('Dokumen pengiriman tidak terkait dengan pesanan tersebut.')
    }

    for (const item of orderItems.value) {
      const itemId = Number(item.id)

      allocations[itemId] = []

      if (deliveryResponse.delivery.status === 'draft') {
        allocations[itemId].push({
          batch_id: null,
          quantity: null,
        })
      }
    }

    if (deliveryResponse.delivery.status !== 'draft') {
      initializePostedAllocations(deliveryResponse.items ?? [])
    }

    await loadBatches()
  } catch (e: unknown) {
    toast.error(getApiErrorMessage(e, 'Terjadi kesalahan saat Transaksi Data.'))
  } finally {
    loading.value = false
  }
}

function buildAllocationPayload(): DeliveryAllocationPayload {
  const payload: DeliveryAllocationPayload = {}

  for (const [itemId, rows] of Object.entries(allocations)) {
    const validRows = rows.filter((row) => Number(row.batch_id) > 0 && Number(row.quantity) > 0)

    if (validRows.length > 0) {
      payload[Number(itemId)] = validRows.map((row) => ({
        batch_id: Number(row.batch_id),
        quantity: Number(row.quantity),
      }))
    }
  }

  return payload
}

function validateAllocations(): boolean {
  for (const item of orderItems.value) {
    const itemId = Number(item.id)
    const rows = allocations[itemId] ?? []

    let itemTotal = 0

    for (const row of rows) {
      if (!row.batch_id && !row.quantity) continue

      if (!row.batch_id || !row.quantity || Number(row.quantity) <= 0) {
        toast.warning('Pilih batch dan isi kuantitas pada setiap alokasi.')
        return false
      }

      const batch = getBatch(row.batch_id)

      if (!batch) {
        toast.warning('Batch yang dipilih tidak ditemukan.')
        return false
      }

      if (Number(batch.product_id) !== Number(item.product_id)) {
        toast.warning('Batch tidak sesuai dengan produk pesanan.')
        return false
      }

      if (Number(row.quantity) > getBatchRemaining(batch, row)) {
        toast.warning(`Kuantitas melebihi stok tersedia pada batch ${batch.batch_number}.`)
        return false
      }

      itemTotal += Number(row.quantity)
    }

    if (itemTotal > getDispatchableQuantity(item)) {
      toast.warning(`Total alokasi melebihi kuantitas pesanan untuk ${item.product_name || `produk #${item.product_id}`}.`)
      return false
    }
  }

  return true
}

async function postDelivery() {
  if (!delivery.value || !canPost.value) return

  if (!validateAllocations()) return

  const payload = buildAllocationPayload()

  if (Object.keys(payload).length === 0) {
    toast.warning('Belum ada alokasi batch untuk dikirim.')
    return
  }

  const confirmed = window.confirm('Posting pengiriman sekarang? Stok batch akan dikurangi sesuai alokasi.')

  if (!confirmed) return

  posting.value = true

  try {
    await deliveryService.postDelivery(deliveryId.value, payload)
    toast.success('Pengiriman berhasil diposting.')
    await loadDetail()
    emit('select', deliveryId.value)
  } catch (e: unknown) {
    toast.error(getApiErrorMessage(e, 'Terjadi kesalahan saat Transaksi Data.'))
  } finally {
    posting.value = false
  }
}

function goBack() {
  if (route.name === 'LogisticDeliveryDetail') {
    void router.push('/logistic/distribution-deliveries')
    return
  }
  emit('close')
}

onMounted(loadDetail)
</script>

<template>
  <div class="w-full">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h4 class="mb-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Detail Pengiriman</h4>
        <p class="text-slate-500 mb-0">Alokasi batch dan kuantitas pengiriman.</p>
      </div>

      <div class="flex items-center gap-2">
        <PrintDocumentButton :renderer="renderLogisticDocument" v-if="delivery" :document="printDeliveryDocument" purpose="document" label="Cetak surat jalan" />
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          @click="goBack"
        >
          <ArrowLeft class="h-4 w-4" />
          Kembali
        </button>
      </div>
    </div>

    <div
      v-if="loading"
      class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
    >
      <div class="p-5 text-center py-5">
        <div class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent text-primary-600"></div>
        <p class="text-slate-500 mt-2 mb-0">Memuat detail pengiriman...</p>
      </div>
    </div>

    <template v-else-if="delivery && order">
      <!-- Delivery Information -->
      <div class="mb-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <h5 class="mb-0 text-slate-900 dark:text-slate-100">Informasi Dokumen Pengiriman</h5>

          <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium" :class="deliveryStatusClass(delivery.status)">
            {{ deliveryStatusLabel(delivery.status) }}
          </span>
        </div>

        <div class="p-5 sm:p-6">
          <div class="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div class="col-span-12 md:col-span-4">
              <label class="text-slate-500 small">Nomor Pengiriman</label>
              <div class="font-semibold">
                {{ delivery.delivery_number }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-4">
              <label class="text-slate-500 small">Nomor Pesanan</label>
              <div class="font-semibold">
                {{ order.order_number }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-4">
              <label class="text-slate-500 small">Tanggal Pengiriman</label>
              <div>
                {{ formatDate(delivery.delivery_date) }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-6">
              <label class="text-slate-500 small">Penerima</label>
              <div>
                {{ delivery.recipient_name || '-' }}
              </div>
            </div>

            <div class="col-span-12 md:col-span-6">
              <label class="text-slate-500 small">Nomor Telepon</label>
              <div>
                {{ delivery.recipient_phone || '-' }}
              </div>
            </div>

            <div class="col-span-12">
              <label class="text-slate-500 small">Alamat Pengiriman</label>
              <div>
                {{ delivery.shipping_address || '-' }}
              </div>
            </div>

            <div class="col-span-12">
              <label class="text-slate-500 small">Catatan</label>
              <div>
                {{ delivery.notes || '-' }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Allocation -->
      <div class="mb-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <h5 class="mb-0 text-slate-900 dark:text-slate-100">Alokasi Batch</h5>
            <small class="text-slate-500">Pilih batch untuk setiap produk yang akan dikirim.</small>
          </div>

          <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 text-slate-600 dark:text-slate-300">
            Total alokasi: {{ formatNumber(totalAllocated) }}
          </span>
        </div>

        <div class="p-5 sm:p-6">
          <div v-if="delivery.status !== 'draft'" class="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
            Dokumen ini sudah diproses. Alokasi batch tidak dapat diubah.
          </div>

          <template v-else>
            <div v-for="item in orderItems" :key="String(item.id)" class="mb-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40">
              <div class="flex flex-wrap justify-between gap-2 mb-3">
                <div>
                  <h6 class="mb-1">
                    {{ item.product_name || `Produk #${item.product_id}` }}
                  </h6>
                  <small class="text-slate-500">
                    {{ item.sku || '-' }}
                  </small>
                </div>

                <div class="text-right">
                  <div class="small text-slate-500">Kuantitas pesanan</div>
                  <strong>{{ formatNumber(item.quantity) }}</strong>

                  <div class="small text-slate-500 mt-1">
                    Belum dikirim:
                    <strong class="text-primary-600">
                      {{ formatNumber(getDispatchableQuantity(item)) }}
                    </strong>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
                <div class="col-span-12 md:col-span-5">
                  <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300 small">Batch</label>
                </div>

                <div class="col-span-12 md:col-span-3">
                  <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300 small">Kuantitas Kirim</label>
                </div>

                <div class="col-span-12 md:col-span-3">
                  <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300 small">Stok Tersedia</label>
                </div>

                <div class="col-span-12 md:col-span-1"></div>
              </div>

              <div v-for="(row, index) in allocations[Number(item.id)]" :key="index" class="mb-3 grid grid-cols-1 items-end gap-3 md:grid-cols-12">
                <div class="col-span-12 md:col-span-5">
                  <select
                    v-model.number="row.batch_id"
                    class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none"
                    :disabled="posting"
                  >
                    <option :value="null">Pilih batch</option>

                    <option
                      v-for="batch in getBatchesForProduct(item.product_id)"
                      :key="batch.id"
                      :value="batch.id"
                      :disabled="getBatchRemaining(batch, row) <= 0 && Number(row.batch_id) !== Number(batch.id)"
                    >
                      {{ batch.batch_number }}
                      — Sisa
                      {{ formatNumber(getBatchRemaining(batch, row)) }}
                      — Exp:
                      {{ formatDate(batch.expired_at) }}
                    </option>
                  </select>
                </div>

                <div class="col-span-12 md:col-span-3">
                  <input
                    v-model.number="row.quantity"
                    type="number"
                    class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none"
                    min="0.001"
                    step="0.001"
                    placeholder="0"
                    :max="
                      row.batch_id && getBatch(Number(row.batch_id)) ? getBatchRemaining(getBatch(Number(row.batch_id))!, row) : undefined
                    "
                    :disabled="posting"
                  />
                </div>

                <div class="col-span-12 md:col-span-3">
                  <input
                    type="text"
                    class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-100 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:shadow-none"
                    readonly
                    :value="
                      row.batch_id && getBatch(Number(row.batch_id))
                        ? formatNumber(getBatchRemaining(getBatch(Number(row.batch_id))!, row))
                        : '-'
                    "
                  />
                </div>

                <div class="col-span-12 md:col-span-1">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200 w-full"
                    title="Hapus alokasi"
                    :disabled="posting"
                    @click="removeAllocation(Number(item.id), index)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div class="flex flex-wrap justify-between items-center mt-3">
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  :disabled="posting"
                  @click="addAllocation(Number(item.id))"
                >
                  <Plus class="h-4 w-4" />
                  Tambah Batch
                </button>

                <div class="small text-slate-500">
                  Dialokasikan:
                  <strong>
                    {{ formatNumber(getItemAllocated(Number(item.id))) }}
                  </strong>
                  /
                  {{ formatNumber(item.quantity) }}
                  · Sisa:
                  <strong>
                    {{ formatNumber(getItemRemaining(item)) }}
                  </strong>
                </div>
              </div>

              <div
                v-if="getBatchesForProduct(item.product_id).length === 0"
                class="rounded-lg border px-4 py-3 text-sm border-amber-200 bg-amber-50 text-amber-800 mt-3 mb-0"
              >
                Tidak ada batch dengan stok tersedia dan belum kedaluwarsa untuk produk ini.
              </div>
            </div>

            <div v-if="orderItems.length === 0" class="text-center text-slate-500 py-4">Tidak ada item pada pesanan ini.</div>
          </template>
        </div>
      </div>

      <!-- Footer Actions -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div class="p-5 flex flex-wrap justify-between items-center gap-3">
          <div>
            <div class="text-slate-500 small">Total kuantitas yang dialokasikan</div>
            <h5 class="mb-0 text-slate-900 dark:text-slate-100">
              {{ formatNumber(totalAllocated) }}
            </h5>
          </div>

          <div class="flex gap-2">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              @click="goBack"
            >
              Kembali
            </button>

            <button
              v-if="delivery.status === 'draft'"
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary-600/20 transition hover:-translate-y-0.5 hover:bg-primary-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="posting || !canPost"
              @click="postDelivery"
            >
              <span
                v-if="posting"
                class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent spinner-border-sm me-1"
              ></span>
              <Check class="h-4 w-4" />
              {{ posting ? 'Memproses...' : 'Posting Pengiriman' }}
            </button>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div class="p-5 text-center py-5">
        <FileX class="mx-auto h-9 w-9 text-slate-500" />
        <h6 class="mt-3">Dokumen pengiriman tidak ditemukan</h6>
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200 mt-2"
          @click="goBack"
        >
          Kembali
        </button>
      </div>
    </div>
  </div>
</template>
