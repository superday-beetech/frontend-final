<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, AlertCircle, Package, RefreshCw, StickyNote } from '@lucide/vue'

import GoodsReceiptHeader from './detail/GoodsReceiptHeader.vue'
import GoodsReceiptSummary from './detail/GoodsReceiptSummary.vue'
import GoodsReceiptInfoSection from './detail/GoodsReceiptInfoSection.vue'
import GoodsReceiptItemsTable from './detail/GoodsReceiptItemsTable.vue'
import GoodsReceiptBatchList from './detail/GoodsReceiptBatchList.vue'
import GoodsReceiptBatchModal from '../GoodsReceiptBatchModal.vue'

import goodsReceiptService, { type GoodsReceiptPostPayload } from '../../services/goodsReceiptService'

import type { GoodsReceipt } from '../../types/goodsReceipt'

import { useToast } from '@/shared/composables/useToast'

const toast = useToast()

const props = defineProps<{
  receiptId: number
  startPosting?: boolean
  returnToPurchaseOrder?: () => void | Promise<void>
}>()

const emit = defineEmits<{
  select: [id: number]
  close: []
}>()

const receipt = ref<GoodsReceipt | null>(null)
const loading = ref(false)
const posting = ref(false)
const returningToPurchaseOrder = ref(false)
const showBatchForm = ref(false)
const loadError = ref('')

let requestSequence = 0

const receiptItems = computed(() => receipt.value?.items ?? [])
const isDraft = computed(() => receipt.value?.status === 'draft')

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

async function loadDetail(): Promise<void> {
  const currentRequest = ++requestSequence

  loading.value = true
  loadError.value = ''

  try {
    const result = await goodsReceiptService.getById(props.receiptId)

    if (currentRequest !== requestSequence) return

    receipt.value = result ?? null

    if (!receipt.value) {
      showBatchForm.value = false
      loadError.value = 'Data Goods Receipt tidak ditemukan.'
      return
    }

    // Aksi dari riwayat PO langsung membuka alokasi lot/serial setelah detail valid.
    showBatchForm.value = Boolean(
      props.startPosting &&
      receipt.value.status === 'draft' &&
      receipt.value.items?.length
    )
  } catch (error: unknown) {
    if (currentRequest !== requestSequence) return

    receipt.value = null
    loadError.value = getErrorMessage(error, 'Gagal memuat detail Goods Receipt.')

    toast.error(loadError.value)
  } finally {
    if (currentRequest === requestSequence) {
      loading.value = false
    }
  }
}

async function returnToPurchaseOrder(): Promise<void> {
  if (!props.returnToPurchaseOrder || posting.value || returningToPurchaseOrder.value) return

  returningToPurchaseOrder.value = true

  try {
    await props.returnToPurchaseOrder()
  } catch (error: unknown) {
    toast.error(getErrorMessage(error, 'Gagal kembali ke Purchase Order asal.'))
  } finally {
    returningToPurchaseOrder.value = false
  }
}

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

watch(
  () => props.receiptId,
  () => {
    showBatchForm.value = false
    receipt.value = null
    void loadDetail()
  }
)

onMounted(() => {
  void loadDetail()
})
</script>

<template>
  <div class="space-y-5" tabindex="-1" data-autofocus>
    <!-- Loading -->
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

    <!-- Error -->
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

    <!-- Detail -->
    <template v-else>
      <GoodsReceiptHeader :receipt-number="receipt.receipt_number" :status="receipt.status" />

      <GoodsReceiptSummary :items="receiptItems" />

      <GoodsReceiptInfoSection :receipt="receipt" />

      <GoodsReceiptItemsTable :items="receiptItems" />

      <!-- Catatan -->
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

      <GoodsReceiptBatchList :items="receiptItems" :status="receipt.status" />

      <!-- Status dan instruksi -->
      <section
        v-if="isDraft && !showBatchForm"
        class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-900/10"
      >
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        >
          <Package :size="18" />
        </div>

        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-amber-900 dark:text-amber-200">Penerimaan belum diposting</h3>
          <p class="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            Periksa rincian barang, lalu lanjutkan untuk melengkapi rincian lot atau serial sesuai kebijakan produk.
          </p>
        </div>
      </section>

      <section
        v-else-if="receipt.status === 'posted'"
        class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-900/10"
      >
        <h3 class="text-sm font-semibold text-emerald-900 dark:text-emerald-200">Penerimaan telah diposting</h3>
        <p class="mt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
          Dokumen ini telah melewati proses posting. Rincian penerimaan ditampilkan dalam mode baca.
        </p>
      </section>

      <!-- Form pembagian batch -->
      <section
        v-if="showBatchForm && isDraft"
        class="overflow-hidden rounded-xl border border-primary-200 bg-white shadow-sm dark:border-primary-900/60 dark:bg-slate-900"
      >
        <div class="border-b border-primary-100 bg-primary-50/60 px-4 py-3 dark:border-primary-900/50 dark:bg-primary-900/20">
          <h3 class="text-sm font-semibold text-primary-900 dark:text-primary-200">Rincian Tracking Penerimaan</h3>
          <p class="mt-1 text-xs text-primary-800 dark:text-primary-300">Lengkapi rincian lot atau serial sesuai jumlah penerimaan dan kebijakan produk.</p>
        </div>

        <div class="p-4">
          <GoodsReceiptBatchModal :items="receiptItems" :loading="posting" @select="handleBatchPosting" @close="closeBatchForm" />
        </div>
      </section>

      <!-- Actions -->
      <div class="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <button
          v-if="props.returnToPurchaseOrder"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          :disabled="posting || returningToPurchaseOrder"
          @click="returnToPurchaseOrder"
        >
          <span v-if="returningToPurchaseOrder" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-r-slate-700" />
          <ArrowLeft v-if="!returningToPurchaseOrder" :size="16" aria-hidden="true" />
          {{ returningToPurchaseOrder ? 'Membuka PO...' : 'Kembali' }}
        </button>
        <div class="ml-auto flex flex-wrap justify-end gap-2">
        <button
          v-if="isDraft && !showBatchForm"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="posting || !receiptItems.length"
          @click="openBatchForm"
        >
          Lanjutkan Posting
        </button>

        <button
          v-if="showBatchForm && isDraft"
          type="button"
          class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200"
          :disabled="posting"
          @click="closeBatchForm"
        >
          Kembali ke Detail
        </button>

        <button
          type="button"
          class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          :disabled="posting"
          @click="emit('close')"
        >
          Tutup
        </button>
        </div>
      </div>
    </template>
  </div>
</template>
