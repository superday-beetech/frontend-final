<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  FileText,
  Package,
  PackageCheck,
  RefreshCw,
  StickyNote,
  Truck,
  XCircle,
} from 'lucide-vue-next'

import GoodsReceiptBatchModal from './GoodsReceiptBatchModal.vue'

import goodsReceiptService, { type GoodsReceiptPostPayload } from '../services/goodsReceiptService'

import type { GoodsReceipt } from '../types/goodsReceipt'

import { useToast } from '@/shared/composables/useToast'
import { formatNumber } from '@/core/utils/formatter.ts'

const toast = useToast()

const props = defineProps<{
  receiptId: number
}>()

const emit = defineEmits<{
  select: [id: number]
  close: []
}>()

// ======================================================
// STATE
// ======================================================

const receipt = ref<GoodsReceipt | null>(null)
const loading = ref(false)
const posting = ref(false)
const showBatchForm = ref(false)
const loadError = ref('')

// ======================================================
// COMPUTED
// ======================================================

const receiptItems = computed(() => receipt.value?.items ?? [])

const isDraft = computed(() => receipt.value?.status === 'draft')

const totalQuantity = computed(() => {
  return receiptItems.value.reduce((total, item) => total + Number(item.quantity_received || 0), 0)
})

const totalAmount = computed(() => {
  return receiptItems.value.reduce((total, item) => {
    const quantity = Number(item.quantity_received || 0)
    const unitCost = Number(item.unit_cost || 0)

    return total + quantity * unitCost
  }, 0)
})

const totalProducts = computed(() => receiptItems.value.length)

function itemProgressPercent(item: (typeof receiptItems.value)[number]): number {
  const ordered = Number(item.ordered_quantity || 0)
  const received = Number(item.quantity_received_total || 0)

  if (ordered <= 0) return 0

  return Math.min(100, (received / ordered) * 100)
}

function itemRemaining(item: (typeof receiptItems.value)[number]): number {
  if (item.quantity_remaining !== undefined && item.quantity_remaining !== null) {
    return Math.max(0, Number(item.quantity_remaining))
  }

  return Math.max(
    0,
    Number(item.ordered_quantity || 0) - Number(item.quantity_received_total || 0) - Number(item.quantity_reserved_total || 0)
  )
}

const statusLabel = computed(() => {
  switch (receipt.value?.status) {
    case 'draft':
      return 'Draft'
    case 'posted':
      return 'Sudah Diposting'
    case 'cancelled':
      return 'Dibatalkan'
    default:
      return receipt.value?.status || 'Tidak diketahui'
  }
})

const statusDescription = computed(() => {
  switch (receipt.value?.status) {
    case 'draft':
      return 'Penerimaan masih berupa draft dan kuantitasnya direservasi. Stok belum bertambah.'
    case 'posted':
      return 'Penerimaan sudah diposting ke persediaan dan batch telah dicatat.'
    case 'cancelled':
      return 'Dokumen penerimaan ini telah dibatalkan.'
    default:
      return 'Status dokumen belum dapat dikenali.'
  }
})

const statusClasses = computed(() => {
  switch (receipt.value?.status) {
    case 'posted':
      return {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
        dot: 'bg-emerald-500',
        panel: 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-900/10',
      }

    case 'draft':
      return {
        badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
        dot: 'bg-amber-500',
        panel: 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-900/10',
      }

    case 'cancelled':
      return {
        badge: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        dot: 'bg-slate-400',
        panel: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/30',
      }

    default:
      return {
        badge: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        dot: 'bg-slate-400',
        panel: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/30',
      }
  }
})

// ======================================================
// FORMATTERS
// ======================================================

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function formatDate(value?: string | null): string {
  if (!value) return '-'

  const datePart = String(value).split('T')[0]
  const parts = datePart.split('-')

  if (parts.length !== 3) return value

  const [year, month, day] = parts

  if (!year || !month || !day) return value

  return `${day}/${month}/${year}`
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (
      error as {
        response?: {
          data?: {
            message?: string
          }
        }
      }
    ).response

    if (response?.data?.message) {
      return response.data.message
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

// ======================================================
// STATUS
// ======================================================

function statusIcon(value?: string) {
  switch (value) {
    case 'posted':
      return CheckCircle2
    case 'draft':
      return Clock3
    case 'cancelled':
      return XCircle
    default:
      return AlertCircle
  }
}

// ======================================================
// DATA
// ======================================================

async function loadDetail(): Promise<void> {
  loading.value = true
  loadError.value = ''

  try {
    receipt.value = (await goodsReceiptService.getById(props.receiptId)) ?? null

    if (!receipt.value) {
      loadError.value = 'Data Goods Receipt tidak ditemukan.'
    }
  } catch (error: unknown) {
    loadError.value = getErrorMessage(error, 'Gagal memuat detail Goods Receipt.')

    toast.error(loadError.value)
  } finally {
    loading.value = false
  }
}

// ======================================================
// BATCH & POSTING
// ======================================================

function openBatchForm(): void {
  if (!receipt.value || receipt.value.status !== 'draft' || !receipt.value.items?.length || posting.value) {
    return
  }

  showBatchForm.value = true
}

function closeBatchForm(): void {
  if (posting.value) return

  showBatchForm.value = false
}

async function handleBatchPosting(payload: GoodsReceiptPostPayload): Promise<void> {
  if (!receipt.value || receipt.value.status !== 'draft' || posting.value) {
    return
  }

  posting.value = true

  try {
    await goodsReceiptService.post(props.receiptId, payload)

    toast.success('Goods Receipt berhasil diposting.')

    showBatchForm.value = false

    await loadDetail()

    emit('select', props.receiptId)
  } catch (error: unknown) {
    toast.error(getErrorMessage(error, 'Gagal mem-post Goods Receipt.'))
  } finally {
    posting.value = false
  }
}

// ======================================================
// LIFECYCLE
// ======================================================

onMounted(loadDetail)
</script>

<template>
  <div class="space-y-5">
    <!-- ============================================== -->
    <!-- LOADING STATE -->
    <!-- ============================================== -->

    <div
      v-if="loading"
      class="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="relative flex h-11 w-11 items-center justify-center">
        <div
          class="absolute inset-0 animate-spin rounded-full border-[3px] border-slate-200 border-t-primary-600 dark:border-slate-700 dark:border-t-primary-400"
        />
        <Package :size="19" class="text-slate-500" />
      </div>

      <div class="text-center">
        <p class="text-sm font-semibold text-slate-800 dark:text-slate-200">Memuat detail penerimaan</p>

        <p class="mt-1 text-xs text-slate-500">Sedang mengambil informasi Goods Receipt...</p>
      </div>
    </div>

    <!-- ============================================== -->
    <!-- ERROR / NOT FOUND STATE -->
    <!-- ============================================== -->

    <div
      v-else-if="loadError || !receipt"
      class="flex flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-12 text-center dark:border-amber-900/50 dark:bg-amber-900/10"
    >
      <div
        class="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300"
      >
        <AlertCircle :size="24" />
      </div>

      <h3 class="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">Detail penerimaan tidak tersedia</h3>

      <p class="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
        {{ loadError || 'Data Goods Receipt tidak ditemukan.' }}
      </p>

      <button
        type="button"
        class="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700"
        @click="loadDetail"
      >
        <RefreshCw :size="15" />
        Coba Lagi
      </button>
    </div>

    <!-- ============================================== -->
    <!-- RECEIPT DETAIL -->
    <!-- ============================================== -->

    <template v-else>
      <!-- HEADER -->
      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
          <div class="flex min-w-0 items-start gap-3">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300"
            >
              <ClipboardList :size="23" />
            </div>

            <div class="min-w-0">
              <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Goods Receipt</p>

              <h2 class="mt-1 break-all text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl">
                {{ receipt.receipt_number }}
              </h2>

              <p class="mt-1 text-xs text-slate-500">Detail dokumen penerimaan barang</p>
            </div>
          </div>

          <!-- STATUS -->
          <div class="flex flex-col items-start gap-1.5 sm:items-end">
            <span class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold" :class="statusClasses.badge">
              <span class="h-2 w-2 rounded-full" :class="statusClasses.dot" />

              {{ statusLabel }}
            </span>

            <span class="text-xs text-slate-500">
              {{ statusDescription }}
            </span>
          </div>
        </div>

        <!-- STATUS INFORMATION -->
        <div class="flex items-start gap-2 border-t px-4 py-3 sm:px-5" :class="statusClasses.panel">
          <component :is="statusIcon(receipt.status)" :size="17" class="mt-0.5 shrink-0" />

          <p class="text-xs leading-relaxed">
            {{ statusDescription }}
          </p>
        </div>
      </section>

      <!-- SUMMARY CARDS -->
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <!-- TOTAL PRODUCTS -->
        <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Jenis Produk</span>

            <div
              class="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300"
            >
              <Package :size="17" />
            </div>
          </div>

          <p class="mt-3 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {{ formatNumber(totalProducts) }}
          </p>

          <p class="mt-1 text-xs text-slate-500">Baris produk dalam penerimaan</p>
        </div>

        <!-- TOTAL QUANTITY -->
        <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Total Kuantitas</span>

            <div
              class="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-300"
            >
              <PackageCheck :size="17" />
            </div>
          </div>

          <p class="mt-3 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {{ formatNumber(totalQuantity) }}
          </p>

          <p class="mt-1 text-xs text-slate-500">Akumulasi jumlah barang diterima</p>
        </div>

        <!-- TOTAL AMOUNT -->
        <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Nilai Penerimaan</span>

            <div
              class="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
            >
              <CircleDollarSign :size="18" />
            </div>
          </div>

          <p class="mt-3 break-all text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {{ formatCurrency(totalAmount) }}
          </p>

          <p class="mt-1 text-xs text-slate-500">Perhitungan jumlah × harga satuan</p>
        </div>
      </section>

      <!-- ============================================== -->
      <!-- DOCUMENT INFORMATION -->
      <!-- ============================================== -->

      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
          <FileText :size="17" class="text-slate-500" />

          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Informasi Dokumen</h3>
        </div>

        <div class="grid grid-cols-1 gap-x-8 gap-y-5 p-4 sm:grid-cols-2 sm:p-5">
          <!-- RECEIPT NUMBER -->
          <div class="flex gap-3">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <ClipboardList :size="17" />
            </div>

            <div class="min-w-0">
              <p class="text-xs text-slate-500">Nomor Penerimaan</p>

              <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ receipt.receipt_number || '-' }}
              </p>
            </div>
          </div>

          <!-- PURCHASE ORDER -->
          <div class="flex gap-3">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <FileText :size="17" />
            </div>

            <div class="min-w-0">
              <p class="text-xs text-slate-500">Nomor Purchase Order</p>

              <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ receipt.order_number || '-' }}
              </p>
            </div>
          </div>

          <!-- SUPPLIER -->
          <div class="flex gap-3">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <Building2 :size="17" />
            </div>

            <div class="min-w-0">
              <p class="text-xs text-slate-500">Supplier</p>

              <p class="mt-1 wrap-break-word text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ receipt.supplier_name || '-' }}
              </p>
            </div>
          </div>

          <!-- RECEIVED DATE -->
          <div class="flex gap-3">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <CalendarDays :size="17" />
            </div>

            <div class="min-w-0">
              <p class="text-xs text-slate-500">Tanggal Penerimaan</p>

              <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ formatDate(receipt.received_date) }}
              </p>
            </div>
          </div>

          <!-- DELIVERY NUMBER -->
          <div class="flex gap-3">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <Truck :size="17" />
            </div>

            <div class="min-w-0">
              <p class="text-xs text-slate-500">Nomor Surat Jalan</p>

              <p class="mt-1 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ receipt.supplier_delivery_number || '-' }}
              </p>
            </div>
          </div>

          <!-- STATUS -->
          <div class="flex gap-3">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <component :is="statusIcon(receipt.status)" :size="17" />
            </div>

            <div class="min-w-0">
              <p class="text-xs text-slate-500">Status Dokumen</p>

              <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ statusLabel }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- ============================================== -->
      <!-- ITEM DETAILS -->
      <!-- ============================================== -->

      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
          <div class="flex items-center gap-2">
            <Package :size="18" class="text-slate-500" />

            <div>
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Rincian Barang</h3>

              <p class="mt-0.5 text-xs text-slate-500">Daftar barang yang diterima dari supplier</p>
            </div>
          </div>

          <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {{ totalProducts }} Produk
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="min-w-[1050px] w-full text-sm">
            <thead>
              <tr class="bg-slate-50 dark:bg-slate-800/60">
                <th class="w-12 px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">No.</th>

                <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Produk</th>

                <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Qty GR Ini</th>

                <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-emerald-700">Total Diterima</th>

                <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-amber-700">Draft GR</th>

                <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Dipesan</th>

                <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Sisa</th>

                <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Progress</th>

                <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Batch</th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="(item, index) in receiptItems"
                :key="item.id"
                class="align-top transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <td class="px-4 py-3 text-center text-xs tabular-nums text-slate-400">
                  {{ index + 1 }}
                </td>

                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">
                    {{ item.product_name || `Produk #${item.product_id}` }}
                  </p>

                  <p class="mt-1 text-xs text-slate-500">
                    SKU: {{ item.sku || '-' }}
                    <span v-if="item.unit_name">· {{ item.unit_name }}</span>
                  </p>
                </td>

                <!-- QTY PADA DOKUMEN GR INI -->
                <td class="px-4 py-3 text-right">
                  <span class="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {{ formatNumber(Number(item.quantity_received || 0)) }}
                  </span>
                </td>

                <!-- AKUMULASI GR POSTED -->
                <td class="px-4 py-3 text-right">
                  <span class="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {{ formatNumber(Number(item.quantity_received_total || 0)) }}
                  </span>
                </td>

                <!-- AKUMULASI GR DRAFT -->
                <td class="px-4 py-3 text-right">
                  <span class="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    {{ formatNumber(Number(item.quantity_reserved_total || 0)) }}
                  </span>
                </td>

                <!-- QTY ASLI PO -->
                <td class="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                  {{ formatNumber(Number(item.ordered_quantity || 0)) }}
                </td>

                <!-- SISA SETELAH POSTED DAN RESERVASI -->
                <td class="px-4 py-3 text-right">
                  <span class="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {{ formatNumber(itemRemaining(item)) }}
                  </span>
                </td>

                <!-- PROGRESS HANYA DARI GR POSTED -->
                <td class="min-w-40 px-4 py-3">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {{ itemProgressPercent(item).toFixed(1) }}%
                    </span>
                  </div>

                  <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div class="h-full rounded-full bg-emerald-500 transition-all" :style="{ width: `${itemProgressPercent(item)}%` }" />
                  </div>

                  <p class="mt-1 text-[11px] text-slate-500">Berdasarkan GR Posted</p>
                </td>

                <!-- BATCH -->
                <td class="min-w-48 px-4 py-3">
                  <div v-if="item.batches?.length" class="space-y-2">
                    <div v-for="batch in item.batches" :key="batch.id" class="rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <p class="font-semibold text-slate-800 dark:text-slate-100">
                        {{ batch.batch_number }}
                      </p>

                      <p class="mt-1 text-xs text-slate-500">
                        Masuk: {{ formatNumber(Number(batch.received_quantity || 0)) }} satuan dasar
                      </p>

                      <p class="text-xs text-slate-500">
                        Sisa stok: {{ formatNumber(Number(batch.quantity_remaining || 0)) }} satuan dasar
                      </p>

                      <p class="text-xs text-slate-500">Kedaluwarsa: {{ formatDate(batch.expired_at) }}</p>
                    </div>
                  </div>

                  <span v-else class="text-xs text-slate-400">
                    {{ receipt.status === 'draft' ? 'Belum diposting' : 'Tidak ada data batch' }}
                  </span>
                </td>
              </tr>

              <tr v-if="!receiptItems.length">
                <td colspan="9" class="px-4 py-12 text-center">
                  <div class="flex flex-col items-center gap-2 text-slate-400">
                    <Package :size="28" />
                    <p class="text-sm font-medium">Tidak ada detail barang</p>
                    <p class="text-xs">Dokumen ini belum memiliki rincian produk.</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ============================================== -->
      <!-- DOCUMENT NOTES -->
      <!-- ============================================== -->

      <section
        v-if="receipt.notes"
        class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <StickyNote :size="17" class="text-slate-500" />

          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Catatan Penerimaan</h3>
        </div>

        <div class="p-4">
          <p class="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {{ receipt.notes }}
          </p>
        </div>
      </section>

      <!-- ============================================== -->
      <!-- POSTING INFORMATION -->
      <!-- ============================================== -->

      <section
        v-if="isDraft && !showBatchForm"
        class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-900/10"
      >
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        >
          <Clock3 :size="18" />
        </div>

        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-amber-900 dark:text-amber-200">Penerimaan belum diposting</h3>

          <p class="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            Periksa kembali rincian barang. Lanjutkan ke pembagian batch untuk menyelesaikan proses posting penerimaan.
          </p>
        </div>
      </section>

      <section
        v-else-if="receipt.status === 'posted'"
        class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-900/10"
      >
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
        >
          <CheckCircle2 :size="18" />
        </div>

        <div>
          <h3 class="text-sm font-semibold text-emerald-900 dark:text-emerald-200">Penerimaan telah diposting</h3>

          <p class="mt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
            Dokumen ini telah melewati proses posting. Rincian penerimaan ditampilkan dalam mode baca.
          </p>
        </div>
      </section>

      <!-- ============================================== -->
      <!-- BATCH FORM -->
      <!-- ============================================== -->

      <section
        v-if="showBatchForm && isDraft"
        class="overflow-hidden rounded-xl border border-primary-200 bg-white shadow-sm dark:border-primary-900/60 dark:bg-slate-900"
      >
        <div
          class="flex items-center gap-3 border-b border-primary-100 bg-primary-50/60 px-4 py-3 dark:border-primary-900/50 dark:bg-primary-900/20"
        >
          <div
            class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300"
          >
            <PackageCheck :size="19" />
          </div>

          <div>
            <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Pembagian Batch</h3>

            <p class="mt-0.5 text-xs text-slate-500">Alokasikan jumlah penerimaan ke setiap batch.</p>
          </div>
        </div>

        <div class="p-4">
          <GoodsReceiptBatchModal :items="receipt.items || []" :loading="posting" @select="handleBatchPosting" @close="closeBatchForm" />
        </div>
      </section>
    </template>

    <!-- ============================================== -->
    <!-- FOOTER ACTIONS -->
    <!-- ============================================== -->

    <div v-if="!loading" class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
      <div class="text-xs text-slate-500">
        <span v-if="receipt">Dokumen {{ receipt.receipt_number }}</span>
      </div>

      <div class="flex items-center gap-2">
        <!-- CLOSE BATCH -->
        <button
          v-if="showBatchForm"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          :disabled="posting"
          @click="closeBatchForm"
        >
          Kembali ke Detail
        </button>

        <!-- CLOSE DETAIL -->
        <button
          v-else
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          @click="emit('close')"
        >
          Tutup
        </button>

        <!-- POST -->
        <button
          v-if="receipt && isDraft && !showBatchForm"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
          :disabled="posting || !receipt.items?.length"
          @click="openBatchForm"
        >
          <PackageCheck :size="17" />
          Posting Penerimaan
        </button>
      </div>
    </div>
  </div>
</template>
