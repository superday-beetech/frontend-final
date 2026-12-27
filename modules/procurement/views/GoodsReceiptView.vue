<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Plus, Search, Eye, FileSpreadsheet, FileText, Printer, RefreshCw, MoreHorizontal, Trash2, RotateCcw } from '@lucide/vue'

import { useToast } from '@/shared/composables/useToast'
import { useModal } from '@/shared/composables/useModal'
import { getApiErrorMessage } from '@/core/api/errors'

import goodsReceiptService from '../services/goodsReceiptService'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'
import GoodsReceiptFormModal from '../components/GoodsReceiptFormModal.vue'
import GoodsReceiptDetailModal from '../components/good-receipt/GoodsReceiptDetailModal.vue'

import type { GoodsReceipt, GoodsReceiptPayload, GoodsReceiptPagination, GoodsReceiptStatus } from '../types/goodsReceipt'

import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import type { OptionItem } from '@/shared/composables/useOption'

const toast = useToast()
const modalStore = useModal()

const loading = ref(false)
const saving = ref(false)
const exporting = ref(false)

const receipts = ref<GoodsReceipt[]>([])
const search = ref('')
const status = ref<GoodsReceiptStatus | ''>('')

const activeActionMenu = ref<HTMLDetailsElement | null>(null)
const actionMenuStyle = ref<Record<string, string>>({})
function updateActionMenuPosition(): void {
  const menu = activeActionMenu.value
  const trigger = menu?.querySelector<HTMLElement>('summary')
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const width = 176
  const padding = 8
  const height = Math.min(420, window.innerHeight * 0.65)
  const below = window.innerHeight - rect.bottom - padding
  const above = rect.top - padding
  const placeAbove = below < Math.min(height, 220) && above > below
  const left = Math.min(Math.max(padding, rect.right - width), window.innerWidth - width - padding)
  actionMenuStyle.value = {
    position: 'fixed',
    left: left + 'px',
    width: width + 'px',
    zIndex: '10070',
    maxHeight: height + 'px',
    ...(placeAbove ? { bottom: window.innerHeight - rect.top + 4 + 'px' } : { top: rect.bottom + 4 + 'px' }),
  }
}
function handleActionMenuReposition(): void { if (activeActionMenu.value?.open) updateActionMenuPosition() }

function closeActionMenus(except?: HTMLDetailsElement): void {
  if (!except) activeActionMenu.value = null;
  document.querySelectorAll<HTMLDetailsElement>('details[data-row-actions][open]').forEach((menu) => {
    if (menu !== except) menu.open = false
  })
}

function handleActionMenuToggle(event: Event): void {
  const menu = event.currentTarget as HTMLDetailsElement | null
  if (menu?.open) {
    closeActionMenus(menu)
    activeActionMenu.value = menu
    updateActionMenuPosition()
  } else if (activeActionMenu.value === menu) {
    activeActionMenu.value = null
  }
}

function handleActionMenuPointerDown(event: PointerEvent): void {
  const target = event.target
  if (target instanceof Element && (target.closest('details[data-row-actions]') || target.closest('[data-row-action-panel]'))) return
  closeActionMenus()
}

function handleActionMenuKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeActionMenus()
}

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

function changePerPage(value: number): void {
  if (!Number.isInteger(value) || value < 1 || value === pagination.value.per_page) return
  pagination.value.per_page = value
  void loadReceipts(1)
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

async function voidPostedReceipt(receipt: GoodsReceipt): Promise<void> {
  if (saving.value || loading.value || receipt.status !== 'posted') return
  const receiptId = Number(receipt.id)
  if (!Number.isInteger(receiptId) || receiptId <= 0) {
    toast.error('ID Goods Receipt tidak valid.')
    return
  }
  const reason = window.prompt(`Alasan pembatalan Goods Receipt ${receipt.receipt_number}:`)
  if (!reason?.trim()) return
  if (!window.confirm(`Batalkan GR ${receipt.receipt_number}? Stok dan jurnal akan dibalik. Proses ditolak otomatis jika stok sudah dipakai, ada reservasi, invoice, atau retur.`)) return

  saving.value = true
  try {
    await goodsReceiptService.voidPosted(receiptId, reason.trim())
    toast.success('Goods Receipt berhasil dibatalkan dengan pembalikan stok dan jurnal.')
    await loadReceipts(pagination.value.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Goods Receipt tidak dapat dibatalkan.'))
  } finally {
    saving.value = false
  }
}

async function deleteDraftReceipt(receipt: GoodsReceipt): Promise<void> {
  if (saving.value || loading.value || receipt.status !== 'draft') return
  const receiptId = Number(receipt.id)
  if (!Number.isInteger(receiptId) || receiptId <= 0) {
    toast.error('ID Goods Receipt tidak valid.')
    return
  }
  if (!window.confirm(`Hapus draft Goods Receipt ${receipt.receipt_number}? Kuantitas reservasi PO akan dilepas.`)) return

  saving.value = true
  try {
    await goodsReceiptService.deleteDraft(receiptId)
    toast.success('Draft Goods Receipt berhasil dihapus dan reservasi PO dilepas.')
    await loadReceipts(pagination.value.page)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal menghapus draft Goods Receipt.'))
  } finally {
    saving.value = false
  }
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
  document.addEventListener('pointerdown', handleActionMenuPointerDown)
  document.addEventListener('keydown', handleActionMenuKeydown)
  window.addEventListener('resize', handleActionMenuReposition)
  window.addEventListener('scroll', handleActionMenuReposition, true)
  void loadReceipts(1)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleActionMenuPointerDown)
  document.removeEventListener('keydown', handleActionMenuKeydown)
  window.removeEventListener('resize', handleActionMenuReposition)
  window.removeEventListener('scroll', handleActionMenuReposition, true)
})
</script>

<template>
  <div class="min-w-0 space-y-5">
    <PageHeader
      title="Goods Receipt"
      subtitle="Kelola penerimaan barang dari supplier, pantau status, dan lanjutkan proses posting persediaan."
    >
      <template #actions>
        <BaseButton variant="secondary" :disabled="loading || exporting" :loading="exporting" @click="printReport">
          <Printer class="h-4 w-4" />
          Cetak PDF
        </BaseButton>
        <BaseButton variant="secondary" :disabled="loading || exporting" @click="downloadReport('excel')">
          <FileSpreadsheet class="h-4 w-4" />
          Excel
        </BaseButton>
        <BaseButton variant="secondary" :disabled="loading || exporting" @click="downloadReport('csv')">
          <FileText class="h-4 w-4" />
          CSV
        </BaseButton>
        <BaseButton :disabled="saving || loading || exporting" @click="openCreateModal">
          <Plus class="h-4 w-4" />
          Buat Penerimaan
        </BaseButton>
      </template>
    </PageHeader>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Filter Goods Receipt</h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Cari nomor penerimaan, Purchase Order, atau supplier.</p>
        </div>
        <span class="text-xs text-slate-500 dark:text-slate-400">Filter dapat dikombinasikan</span>
      </div>

      <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(240px,1.5fr)_minmax(180px,1fr)_auto]">
        <BaseInput
          v-model="search"
          label="Pencarian"
          placeholder="Nomor GR, nomor PO, atau supplier"
          :icon="Search"
          clearable
          @keyup.enter="searchReceipts"
        />
        <div>
          <label class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Status</label>
          <OptionSelect
            v-model="status"
            :options="statusOptions"
            placeholder="Semua Status"
            :searchable="false"
          />
        </div>
        <div class="flex flex-wrap gap-2">
          <BaseButton :disabled="loading" :loading="loading" @click="searchReceipts">
            <Search class="h-4 w-4" />
            Cari
          </BaseButton>
          <BaseButton variant="secondary" :disabled="loading" @click="status = ''; search = ''; searchReceipts()">
            Reset
          </BaseButton>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Daftar Penerimaan Barang</h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Detail penerimaan dan proses posting tetap mengikuti alur Goods Receipt.</p>
        </div>
        <div class="flex items-center gap-3">
          <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {{ pagination.total }} GR
          </span>
          <BaseButton
            variant="ghost"
            size="sm"
            icon-only
            title="Muat ulang daftar"
            aria-label="Muat ulang daftar Goods Receipt"
            :disabled="loading"
            :loading="loading"
            @click="loadReceipts(pagination.page)"
          >
            <RefreshCw class="h-4 w-4" />
          </BaseButton>
        </div>
      </div>

      <div class="w-full overflow-x-auto">
        <table class="w-full min-w-[820px] border-collapse text-sm">
          <thead class="bg-slate-50/90 dark:bg-slate-800/60">
            <tr class="border-b border-slate-200 dark:border-slate-700">
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nomor Penerimaan</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Purchase Order</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Supplier</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tanggal Terima</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
              <th class="w-20 px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading && receipts.length === 0">
              <td colspan="6" class="px-4 py-14 text-center">
                <span class="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <span class="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-r-primary-600" />
                  Memuat Goods Receipt...
                </span>
              </td>
            </tr>
            <tr v-else-if="receipts.length === 0">
              <td colspan="6" class="px-4 py-14 text-center">
                <div class="mx-auto flex max-w-sm flex-col items-center">
                  <span class="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                    <FileText class="h-5 w-5" />
                  </span>
                  <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">Goods Receipt tidak ditemukan</p>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Ubah kata kunci atau filter, atau buat penerimaan baru.</p>
                  <BaseButton class="mt-3" size="sm" variant="secondary" :disabled="loading" @click="status = ''; search = ''; searchReceipts()">Reset filter</BaseButton>
                </div>
              </td>
            </tr>
            <tr
              v-for="receipt in receipts"
              v-else
              :key="receipt.id"
              class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
            >
              <td class="px-4 py-3.5">
                <button
                  type="button"
                  class="text-left font-semibold text-primary-700 transition hover:text-primary-800 hover:underline dark:text-primary-300 dark:hover:text-primary-200"
                  @click="closeActionMenus(); openDetailModal(receipt)"
                >
                  {{ receipt.receipt_number }}
                </button>
                <p class="mt-0.5 text-[11px] text-slate-400">ID #{{ receipt.id }}</p>
              </td>
              <td class="px-4 py-3.5">
                <span class="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {{ receipt.order_number || '-' }}
                </span>
              </td>
              <td class="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-200">{{ receipt.supplier_name || '-' }}</td>
              <td class="whitespace-nowrap px-4 py-3.5 text-slate-600 dark:text-slate-300">{{ receipt.received_date || '-' }}</td>
              <td class="px-4 py-3.5">
                <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset" :class="statusBadgeClass(receipt.status)">
                  <span class="h-1.5 w-1.5 rounded-full" :class="statusDotClass(receipt.status)" />
                  {{ receipt.status === 'posted' ? 'Posted' : receipt.status === 'draft' ? 'Draft' : 'Cancelled' }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-center">
                <details data-row-actions :data-row-id="receipt.id" class="group relative inline-block text-left" @toggle="handleActionMenuToggle">
                  <summary
                    class="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 [&::-webkit-details-marker]:hidden"
                    :aria-label="'Aksi untuk ' + receipt.receipt_number"
                    title="Aksi lainnya"
                  >
                    <MoreHorizontal class="h-5 w-5" />
                  </summary>
                  <Teleport to="body">
                  <div v-if="activeActionMenu?.dataset.rowId === String(receipt.id)" :style="actionMenuStyle" data-row-action-panel class="max-h-[min(65vh,420px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl shadow-slate-900/20 dark:border-slate-700 dark:bg-slate-900" @click="closeActionMenus()">
                    <button type="button" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800" @click="openDetailModal(receipt)">
                      <Eye class="h-4 w-4 text-slate-400" />
                      Lihat detail
                    </button>
                    <button
                      v-if="receipt.status === 'draft'"
                      type="button"
                      class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                      :disabled="saving"
                      @click="closeActionMenus(); deleteDraftReceipt(receipt)"
                    >
                      <Trash2 class="h-4 w-4" />
                      Hapus draft
                    </button>
                    <button
                      v-if="receipt.status === 'posted'"
                      type="button"
                      class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                      :disabled="saving"
                      @click="closeActionMenus(); voidPostedReceipt(receipt)"
                    >
                      <RotateCcw class="h-4 w-4" />
                      Batalkan posted
                    </button>
                  </div>
                  </Teleport>
                </details>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="loading && receipts.length > 0" class="h-0.5 overflow-hidden bg-slate-100 dark:bg-slate-800">
        <div class="h-full w-1/3 animate-pulse bg-primary-500" />
      </div>
      <div class="px-4 py-4 sm:px-5">
        <TablePaginationBar
          :current-page="pagination.page"
          :total-pages="pagination.total_pages"
          :total-items="pagination.total"
          :per-page="pagination.per_page"
          :loading="loading"
          item-label="Goods Receipt"
          @update:page="loadReceipts"
          @update:per-page="changePerPage"
        />
      </div>
    </section>
  </div>
</template>
