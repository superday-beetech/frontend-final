<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useToast } from '@/shared/composables/useToast'
import { useModal } from '@/shared/composables/useModal'
import { getApiErrorMessage } from '@/core/api/errors'

import goodsReceiptService from '../services/goodsReceiptService'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'
import GoodsReceiptFormModal from '../components/GoodsReceiptFormModal.vue'
import GoodsReceiptDetailModal from '../components/good-receipt/GoodsReceiptDetailModal.vue'

import type { GoodsReceipt, GoodsReceiptPayload, GoodsReceiptPagination, GoodsReceiptStatus } from '../types/goodsReceipt'

import type { OptionItem } from '@/shared/composables/useOption'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

const toast = useToast()
const modalStore = useModal()

const loading = ref(false)
const saving = ref(false)
const exporting = ref(false)

const receipts = ref<GoodsReceipt[]>([])
const search = ref('')
const status = ref<GoodsReceiptStatus | ''>('')

const pagination = ref<GoodsReceiptPagination>({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 0,
  has_next: false,
  has_prev: false,
})

let listRequestSequence = 0

const statusOptions: OptionItem[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'posted', label: 'Posted' },
  { value: 'cancelled', label: 'Cancelled' },
]

const formatNumber = (value: number): string => new Intl.NumberFormat('id-ID').format(Number(value) || 0)

const rangeStart = computed(() => (pagination.value.total > 0 ? (pagination.value.page - 1) * pagination.value.per_page + 1 : 0))

const rangeEnd = computed(() => Math.min(pagination.value.page * pagination.value.per_page, pagination.value.total))

const totalPages = computed(() => Math.max(1, pagination.value.total_pages))

/**
 * Sequence guard:
 * respons request yang lebih lama tidak boleh menimpa hasil filter terbaru.
 */
async function loadReceipts(page = 1): Promise<boolean> {
  const requestId = ++listRequestSequence

  loading.value = true

  try {
    const result = await goodsReceiptService.getAll({
      page,
      per_page: pagination.value.per_page,
      search: search.value.trim() || undefined,
      status: status.value || undefined,
    })

    if (requestId !== listRequestSequence) return false

    if (!result || !Array.isArray(result.items) || !result.pagination) {
      throw new Error('Format data Goods Receipt dari server tidak valid.')
    }

    receipts.value = result.items
    pagination.value = result.pagination

    return true
  } catch (error) {
    if (requestId !== listRequestSequence) return false

    receipts.value = []

    pagination.value = {
      ...pagination.value,
      page: 1,
      total: 0,
      total_pages: 0,
      has_next: false,
      has_prev: false,
    }

    toast.error(getApiErrorMessage(error, 'Gagal memuat daftar penerimaan barang.'))

    return false
  } finally {
    if (requestId === listRequestSequence) {
      loading.value = false
    }
  }
}

function searchReceipts(): void {
  void loadReceipts(1)
}

function changeStatus(value: unknown): void {
  status.value = (value as GoodsReceiptStatus) || ''
  void loadReceipts(1)
}

function changePage(page: number): void {
  if (loading.value || page < 1 || page > pagination.value.total_pages) {
    return
  }

  void loadReceipts(page)
}

function openCreateModal(): void {
  if (saving.value || loading.value) return

  modalStore.open({
    title: 'Buat Goods Receipt',
    component: GoodsReceiptFormModal,
    size: 'xl',
    centered: true,

    onSelect: async (value: unknown) => {
      await createReceipt(value as GoodsReceiptPayload)
    },
  })
}

/**
 * Simpan GR dan refresh daftar adalah dua proses berbeda.
 *
 * Bila create berhasil tetapi refresh daftar gagal:
 * - GR tetap dianggap berhasil dibuat.
 * - Modal ditutup.
 * - Pesan refresh gagal berasal dari loadReceipts().
 */
async function createReceipt(payload: GoodsReceiptPayload): Promise<void> {
  if (saving.value) return

  saving.value = true
  modalStore.setBusy(true)

  try {
    const createdReceipt = await goodsReceiptService.create(payload)

    if (!createdReceipt) {
      throw new Error('Goods Receipt gagal dibuat atau respons server kosong.')
    }

    const receiptId = Number(createdReceipt.id)

    if (!Number.isInteger(receiptId) || receiptId <= 0) {
      throw new Error('Goods Receipt berhasil diproses, tetapi ID penerimaan tidak valid.')
    }

    toast.success('Goods Receipt berhasil dibuat sebagai draft.')

    await modalStore.open({
      title: `Detail Goods Receipt - ${createdReceipt.receipt_number}`,
      component: GoodsReceiptDetailModal,
      props: {
        receiptId,
        onBack: () => modalStore.close(),
      },
      size: 'xl',
      centered: true,
      onSelect: async () => {
        await loadReceipts(pagination.value.page)
      },
    })
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal menyimpan Goods Receipt.'))
  } finally {
    saving.value = false
    modalStore.setBusy(false)
  }
}

function openDetailModal(receipt: GoodsReceipt): void {
  const receiptId = Number(receipt.id)

  if (!Number.isInteger(receiptId) || receiptId <= 0) {
    toast.error('ID Goods Receipt tidak valid.')
    return
  }

  modalStore.open({
    title: `Detail Goods Receipt - ${receipt.receipt_number}`,
    component: GoodsReceiptDetailModal,
    props: {
      receiptId,
      onBack: () => modalStore.close(),
    },
    size: 'xl',
    centered: true,

    onSelect: async () => {
      await loadReceipts(pagination.value.page)
    },
  })
}

const statusTheme: Record<string, { badge: string; dot: string }> = {
  posted: {
    badge:
      'bg-gradient-to-r from-emerald-50 via-emerald-50 to-teal-50 text-emerald-700 ring-emerald-500/20 dark:from-emerald-500/10 dark:via-emerald-500/10 dark:to-teal-500/10 dark:text-emerald-300 dark:ring-emerald-400/30',
    dot: 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]',
  },

  draft: {
    badge:
      'bg-gradient-to-r from-amber-50 via-amber-50 to-orange-50 text-amber-700 ring-amber-500/20 dark:from-amber-500/10 dark:via-amber-500/10 dark:to-orange-500/10 dark:text-amber-300 dark:ring-amber-400/30',
    dot: 'bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.15)]',
  },

  cancelled: {
    badge:
      'bg-gradient-to-r from-slate-100 via-slate-100 to-zinc-100 text-slate-600 ring-slate-400/20 dark:from-slate-500/10 dark:via-slate-500/10 dark:to-zinc-500/10 dark:text-slate-400 dark:ring-slate-400/20',
    dot: 'bg-slate-400 shadow-[0_0_0_3px_rgba(148,163,184,0.15)]',
  },
}

function statusBadgeClass(value: string): string {
  return statusTheme[value]?.badge ?? statusTheme.cancelled.badge
}

function statusDotClass(value: string): string {
  return statusTheme[value]?.dot ?? statusTheme.cancelled.dot
}


async function downloadReport(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value) return
  exporting.value = true
  try {
    const params = { search: search.value.trim() || undefined, status: status.value || undefined }
    const blob = format === 'csv'
      ? await goodsReceiptService.exportCsv(params)
      : await goodsReceiptService.exportExcel(params)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `goods-receipt.${format === 'csv' ? 'csv' : 'xlsx'}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success(`Ekspor Goods Receipt ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal mengekspor Goods Receipt.'))
  } finally {
    exporting.value = false
  }
}

async function printReport(): Promise<void> {
  if (loading.value || exporting.value) return
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Jendela PDF diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }
  exporting.value = true
  try {
    printWindow.document.write('<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan laporan Goods Receipt...</body></html>')
    printWindow.document.close()
    const blob = await goodsReceiptService.exportPdf({
      search: search.value.trim() || undefined,
      status: status.value || undefined,
    })
    await printerConfigurationService.printPdfForPurpose('report', blob, printWindow)
  } catch (error) {
    printWindow.close()
    toast.error(getApiErrorMessage(error, 'Gagal menyiapkan PDF Goods Receipt.'))
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  void loadReceipts(1)
})
</script>

<template>
  <div class="relative space-y-6">
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -top-24 right-0 -z-10 h-72 w-72 rounded-full bg-primary-500/10 blur-3xl dark:bg-primary-500/10"
    />

    <div
      aria-hidden="true"
      class="pointer-events-none absolute -bottom-32 left-10 -z-10 h-72 w-72 rounded-full bg-fuchsia-500/5 blur-3xl dark:bg-fuchsia-500/10"
    />

    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="flex items-center gap-2.5">
        <span
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-primary-500 to-primary-700 text-white shadow-lg shadow-primary-500/30"
        >
          <i class="ti ti-package-import text-lg" />
        </span>

        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Goods Receipt</h1>

          <p class="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">Pengelolaan penerimaan barang dari supplier</p>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button type="button" class="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="loading || exporting" @click="printReport">Cetak / PDF</button>
        <button type="button" class="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="loading || exporting" @click="downloadReport('csv')">CSV</button>
        <button type="button" class="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" :disabled="loading || exporting" @click="downloadReport('excel')">Excel</button>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-linear-to-br from-primary-500 via-primary-600 to-primary-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-600/30 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="saving || loading || exporting"
          @click="openCreateModal"
        >
          <i class="ti ti-plus text-base" />
          Buat Penerimaan
        </button>
      </div>
    </div>

    <!-- Main card -->
    <div
      class="overflow-hidden rounded-3xl border border-white/60 bg-white/80 shadow-2xl shadow-slate-900/5 ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/70 dark:ring-white/5"
    >
      <div class="space-y-5 p-4 sm:p-6">
        <!-- Filters -->
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div
            class="group flex w-full max-w-xl items-stretch rounded-xl shadow-sm ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-primary-500/40 dark:ring-slate-700"
          >
            <div class="relative flex-1">
              <i class="ti ti-search pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />

              <input
                v-model="search"
                type="search"
                class="w-full rounded-l-xl border-0 bg-white/70 py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:bg-slate-900/60 dark:text-slate-100"
                placeholder="Cari nomor GR, PO, supplier..."
                @keyup.enter="searchReceipts"
              />
            </div>

            <button
              type="button"
              class="rounded-r-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              :disabled="loading"
              @click="searchReceipts"
            >
              Cari
            </button>
          </div>

          <div class="w-full lg:w-48">
            <BaseSelect
              v-model="status"
              :options="statusOptions"
              placeholder="Semua Status"
              :searchable="false"
              @update:model-value="changeStatus"
            />
          </div>

          <div class="lg:ml-auto">
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200"
              :disabled="loading"
              @click="loadReceipts(pagination.page)"
            >
              <i class="ti ti-refresh" :class="{ 'animate-spin': loading }" />
              Muat Ulang
            </button>
          </div>
        </div>

        <!-- Loading -->
        <div v-if="loading" class="flex flex-col items-center justify-center gap-3 py-14">
          <div
            class="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-r-primary-600 dark:border-slate-700 dark:border-r-primary-400"
          />

          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Memuat data penerimaan...</p>
        </div>

        <!-- Table -->
        <div
          v-else
          class="overflow-x-auto rounded-2xl border border-slate-200/70 bg-white/60 shadow-inner dark:border-slate-800 dark:bg-slate-900/40"
        >
          <table class="min-w-full text-sm">
            <thead>
              <tr class="bg-slate-50 dark:bg-slate-800/80">
                <th class="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Nomor Penerimaan
                </th>

                <th class="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Purchase Order
                </th>

                <th class="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Supplier
                </th>

                <th class="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Tanggal Terima
                </th>

                <th class="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Status
                </th>

                <th class="px-4 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Aksi
                </th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100/80 dark:divide-slate-800/70">
              <tr
                v-for="(receipt, index) in receipts"
                :key="receipt.id"
                class="group transition-colors hover:bg-primary-50/50 dark:hover:bg-primary-500/5"
                :style="{ animationDelay: `${index * 25}ms` }"
              >
                <td class="px-4 py-3.5">
                  <span class="font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                    {{ receipt.receipt_number }}
                  </span>
                </td>

                <td class="px-4 py-3.5">
                  <span
                    class="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {{ receipt.order_number || '-' }}
                  </span>
                </td>

                <td class="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                  {{ receipt.supplier_name || '-' }}
                </td>

                <td class="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                  {{ receipt.received_date }}
                </td>

                <td class="px-4 py-3.5">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset"
                    :class="statusBadgeClass(receipt.status)"
                  >
                    <span class="h-1.5 w-1.5 rounded-full" :class="statusDotClass(receipt.status)" />
                    {{ receipt.status }}
                  </span>
                </td>

                <td class="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-primary-500/30 bg-white/70 px-3 py-1.5 text-xs font-semibold text-primary-700 shadow-sm hover:bg-primary-50 dark:bg-slate-900/50 dark:text-primary-300"
                    title="Detail"
                    @click="openDetailModal(receipt)"
                  >
                    <i class="ti ti-eye" />
                    Detail
                  </button>
                </td>
              </tr>

              <tr v-if="receipts.length === 0">
                <td colspan="6" class="px-4 py-16 text-center">
                  <div class="mx-auto flex max-w-xs flex-col items-center gap-3">
                    <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <i class="ti ti-package-off text-2xl" />
                    </div>

                    <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Belum ada data Goods Receipt.</p>

                    <p class="text-xs text-slate-400">Coba ubah filter atau buat penerimaan baru.</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div
          v-if="!loading && pagination.total > 0"
          class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40"
        >
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
            Menampilkan
            <strong class="text-slate-700 dark:text-slate-200">{{ rangeStart }}–{{ rangeEnd }}</strong>
            dari
            <strong class="text-slate-700 dark:text-slate-200">
              {{ formatNumber(pagination.total) }}
            </strong>
            data
          </p>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200"
              :disabled="!pagination.has_prev || loading"
              @click="changePage(pagination.page - 1)"
            >
              <i class="ti ti-chevron-left" />
              Sebelumnya
            </button>

            <span class="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Halaman
              <strong class="text-slate-900 dark:text-white">
                {{ pagination.page }}
              </strong>
              / {{ totalPages }}
            </span>

            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200"
              :disabled="!pagination.has_next || loading"
              @click="changePage(pagination.page + 1)"
            >
              Berikutnya
              <i class="ti ti-chevron-right" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
tbody tr {
  animation: rowFadeIn 0.4s ease both;
}

@keyframes rowFadeIn {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
