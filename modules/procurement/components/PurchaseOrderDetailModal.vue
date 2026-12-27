<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GoodsReceipt } from '../types/goodsReceipt'
import { formatDate } from '@/core/utils/formatter'
import { formatCurrency, formatDateTime } from '@/modules/sales/utils/format'
import type { PurchaseOrderDetail, PurchaseOrderStatus } from '../types/purchaseOrder'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderProcurementDocument } from '@/modules/procurement/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const props = defineProps<{
  order: PurchaseOrderDetail
  receiptHistory?: GoodsReceipt[]
  receiptHistoryLoading?: boolean
  openReceiptHandler?: (receiptId: number) => void | Promise<void>
}>()

const emit = defineEmits<{
  close: []
  select: [action: 'edit' | 'submit' | 'approve' | 'reject' | 'receive' | 'cancel']
}>()
const openingReceiptId = ref<number | null>(null)
const authStore = useAuthStore()
const printDocument = computed<PrintDocumentData>(() => ({
  title: 'Purchase Order',
  number: props.order.order_number,
  date: formatDateTime(props.order.order_date),
  status: statusLabels[props.order.status] ?? props.order.status,
  partyLabel: 'Supplier',
  partyName: props.order.supplier_name ?? '—',
  partyDetails: [props.order.supplier_phone, props.order.supplier_address].filter((value): value is string => Boolean(value)),
  metadata: [{ label: 'Estimasi kedatangan', value: props.order.expected_date ? formatDateTime(props.order.expected_date) : '—' }],
  columns: [
    { key: 'no', label: 'No', align: 'center' },
    { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Nama barang' },
    { key: 'quantity', label: 'Qty', align: 'right' },
    { key: 'unit', label: 'Satuan' },
    { key: 'unit_cost', label: 'Harga', align: 'right' },
    { key: 'subtotal', label: 'Subtotal', align: 'right' },
  ],
  rows: props.order.items.map((item, index) => ({
    no: index + 1, sku: item.sku ?? '—', product: item.product_name ?? '—',
    quantity: formatQuantity(item.quantity), unit: item.unit_abbreviation ?? item.unit_name ?? '—',
    unit_cost: formatCurrency(item.unit_cost), subtotal: formatCurrency(item.subtotal),
  })),
  totals: [
    { label: 'Subtotal', value: formatCurrency(props.order.subtotal) },
    { label: 'Diskon', value: formatCurrency(props.order.discount_amount) },
    { label: 'Pajak', value: formatCurrency(props.order.tax_amount) },
    { label: 'Total PO', value: formatCurrency(props.order.total_amount) },
  ],
  notes: props.order.notes,
}))


async function handleOpenReceipt(receiptId: number): Promise<void> {
  const handler = props.openReceiptHandler
  if (!handler || !Number.isInteger(receiptId) || receiptId <= 0 || openingReceiptId.value !== null) return

  openingReceiptId.value = receiptId
  try {
    await handler(receiptId)
  } catch (error) {
    console.error('Gagal membuka detail Goods Receipt:', error)
  } finally {
    openingReceiptId.value = null
  }
}

const currentWorkflowStep = computed(() =>
  (props.order.workflow_steps ?? []).find((step) => step.status === 'waiting') ?? null
)

const currentWorkflowPermission = computed(() => currentWorkflowStep.value?.required_permission || 'procurement.purchase-api.approve')
const canProcessWorkflowStep = computed(() => authStore.isSuperadmin || authStore.hasPermission(currentWorkflowPermission.value))
const canSubmitPurchaseOrder = computed(() => authStore.isSuperadmin || authStore.hasPermission('procurement.purchase-api.submit'))
const canRejectPurchaseOrder = computed(() => (authStore.isSuperadmin || authStore.hasPermission('procurement.purchase-api.reject')) && canProcessWorkflowStep.value)

const workflowActionLabel = computed(() => {
  const step = currentWorkflowStep.value
  if (!step) return 'Proses Persetujuan'
  if (step.step_key === 'review') return 'Selesaikan Review'
  if (step.step_key === 'final_approve') return 'Setujui Akhir'
  return 'Setujui Tahap Ini'
})

const canReceive = computed(() =>
  ['approved', 'ordered', 'partial'].includes(props.order.status) &&
  props.order.items.some((item) => remaining(item) > 0)
)

const statusLabels: Record<PurchaseOrderStatus, string> = {
  draft: 'Draft',
  pending: 'Menunggu Persetujuan',
  approved: 'Disetujui',
  ordered: 'Dipesan',
  partial: 'Diterima Sebagian',
  received: 'Diterima Lengkap',
  cancelled: 'Dibatalkan',
  rejected: 'Ditolak',
}

const statusClasses = computed(() => {
  switch (props.order.status) {
    case 'received':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
    case 'partial':
      return 'bg-orange-50 text-orange-700 ring-orange-600/20'
    case 'pending':
      return 'bg-amber-50 text-amber-700 ring-amber-600/20'
    case 'cancelled':
    case 'rejected':
      return 'bg-rose-50 text-rose-700 ring-rose-600/20'
    case 'draft':
      return 'bg-slate-100 text-slate-700 ring-slate-500/20'
    default:
      return 'bg-primary-50 text-primary-700 ring-primary-600/20'
  }
})

function number(value: unknown): number {
  const result = Number(value ?? 0)
  return Number.isFinite(result) ? result : 0
}

function formatQuantity(value: unknown): string {
  return number(value).toLocaleString('id-ID', {
    maximumFractionDigits: 4,
  })
}

/**
 * quantity_summary dari API memakai skala DECIMAL database (mis. "3.000 tab").
 * Parse bagian angka sebagai angka desimal, lalu format dengan locale Indonesia
 * agar tiga unit tampil "3 tab", sementara 3000 unit tetap "3.000 tab".
 */
function formatQuantitySummary(value: string | null | undefined): string {
  if (!value) return '—'

  return value.split(' · ').map((part) => {
    const match = part.trim().match(/^(-?\d+(?:\.\d+)?)\s+(.+)$/)
    if (!match) return part.trim()

    return `${formatQuantity(match[1])} ${match[2].trim()}`
  }).join(' · ')
}

function progress(item: PurchaseOrderDetail['items'][number]): number {
  const ordered = number(item.quantity)
  if (ordered <= 0) return 0

  return Math.min(100, (number(item.quantity_received) / ordered) * 100)
}

function remaining(item: PurchaseOrderDetail['items'][number]): number {
  // Gunakan nilai dari backend sebagai sumber utama.
  // Fallback hanya untuk response lama yang belum memiliki field tersebut.
  if (item.quantity_remaining !== undefined && item.quantity_remaining !== null) {
    return number(item.quantity_remaining)
  }

  return Math.max(0, number(item.quantity) - number(item.quantity_received) - number(item.quantity_reserved))
}
</script>

<template>
  <div class="space-y-6">\n    <div class="flex justify-end"><PrintDocumentButton :renderer="renderProcurementDocument" :document="printDocument" purpose="document" label="Cetak PO" /></div>
    <!-- HEADER -->
    <div class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nomor PO</p>
        <p class="mt-1 text-sm font-semibold text-slate-900">
          {{ order.order_number }}
        </p>
      </div>

      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Status</p>
        <div class="mt-1">
          <span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset" :class="statusClasses">
            {{ statusLabels[order.status] || order.status }}
          </span>
        </div>
      </div>

      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Supplier</p>
        <p class="mt-1 text-sm font-semibold text-slate-900">
          {{ order.supplier_name || '-' }}
        </p>
        <p v-if="order.supplier_phone" class="text-xs text-slate-500">
          {{ order.supplier_phone }}
        </p>
      </div>

      <div class="space-y-3">
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Tanggal Order</p>
          <p class="mt-1 text-sm text-slate-900">{{ formatDateTime(order.order_date) }}</p>
        </div>

        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Estimasi Kedatangan</p>
          <p class="mt-1 text-sm text-slate-900">{{ formatDateTime(order.expected_date) }}</p>
        </div>
      </div>

      <div class="sm:col-span-2">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Alamat Supplier</p>
        <p class="mt-1 text-sm text-slate-900">{{ order.supplier_address || '-' }}</p>
      </div>
    </div>

    <!-- ITEM PROGRESS -->
    <section>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-semibold text-slate-900">Progres Penerimaan Barang</h3>
          <p class="mt-1 text-xs text-slate-500">
            Penerimaan dihitung dari GR yang sudah diposting. Draft GR ditampilkan sebagai reservasi.
          </p>
        </div>
      </div>

      <div class="overflow-x-auto rounded-lg ring-1 ring-slate-200">
        <table class="min-w-[1050px] w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">Produk</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Dipesan</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-emerald-700">Diterima</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-amber-700">Draft GR</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Sisa</th>
              <th class="min-w-40 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">Progress</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Harga</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Subtotal</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="item in order.items || []" :key="item.id" class="align-top hover:bg-slate-50/60">
              <td class="px-4 py-3">
                <p class="font-medium text-slate-900">
                  {{ item.product_name || `Produk #${item.product_id}` }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{ item.sku || '-' }}
                  <span v-if="item.unit_name">· {{ item.unit_name }}</span>
                  <span v-if="item.unit_abbreviation">({{ item.unit_abbreviation }})</span>
                </p>
              </td>

              <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
                {{ formatQuantity(item.quantity) }}
              </td>

              <td class="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                {{ formatQuantity(item.quantity_received) }}
              </td>

              <td class="px-4 py-3 text-right font-semibold tabular-nums text-amber-700">
                {{ formatQuantity(item.quantity_reserved) }}
              </td>

              <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                {{ formatQuantity(remaining(item)) }}
              </td>

              <td class="px-4 py-3">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="font-medium tabular-nums text-slate-700">{{ progress(item).toFixed(1) }}%</span>
                  <span class="text-slate-500">{{ formatQuantity(item.quantity_received) }}/{{ formatQuantity(item.quantity) }}</span>
                </div>

                <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div class="h-full rounded-full bg-emerald-500 transition-all" :style="{ width: `${progress(item)}%` }" />
                </div>

                <p class="mt-1 text-[11px] text-slate-500">Tidak termasuk Draft GR</p>
              </td>

              <td class="px-4 py-3 text-right tabular-nums text-slate-700">
                {{ formatCurrency(item.unit_cost) }}
              </td>

              <td class="px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                {{ formatCurrency(item.subtotal) }}
              </td>
            </tr>

            <tr v-if="!order.items?.length">
              <td colspan="8" class="px-4 py-8 text-center text-sm text-slate-500">Tidak ada item Purchase Order.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- RECEIPT HISTORY -->
    <section class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-semibold text-slate-900">Riwayat Penerimaan</h3>
          <p class="mt-1 text-xs text-slate-500">Seluruh Goods Receipt yang tercatat untuk Purchase Order ini.</p>
        </div>
        <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {{ receiptHistory?.length ?? 0 }} GR
        </span>
      </div>

      <div v-if="receiptHistoryLoading" class="rounded-lg border border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
        Memuat riwayat penerimaan...
      </div>
      <div v-else-if="!receiptHistory?.length" class="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
        <p class="text-sm font-medium text-slate-700">Belum ada penerimaan barang</p>
        <p class="mt-1 text-xs text-slate-500">Goods Receipt yang dibuat untuk PO ini akan muncul di sini.</p>
      </div>
      <div v-else class="overflow-x-auto rounded-lg ring-1 ring-slate-200">
        <table class="min-w-[680px] w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">Nomor GR</th>
              <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">Tanggal</th>
              <th class="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">Status</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Total Qty</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Item</th>
              <th class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="receipt in receiptHistory" :key="receipt.id" class="hover:bg-slate-50/70">
              <td class="px-4 py-3 font-semibold text-slate-900">{{ receipt.receipt_number }}</td>
              <td class="px-4 py-3 whitespace-nowrap text-slate-600">{{ formatDate(receipt.received_date) }}</td>
              <td class="px-4 py-3 text-center">
                <span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold"
                  :class="receipt.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : receipt.status === 'cancelled' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'">
                  {{ receipt.status === 'posted' ? 'Posted' : receipt.status === 'cancelled' ? 'Dibatalkan' : 'Draft' }}
                </span>
              </td>
              <td class="px-4 py-3 text-right font-medium tabular-nums text-slate-800">
                {{ formatQuantitySummary(receipt.quantity_summary) }}
              </td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatQuantity(receipt.item_count ?? receipt.items?.length ?? 0) }}</td>
              <td class="px-4 py-3 text-right">
                <button type="button" class="font-semibold text-primary-700 hover:text-primary-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="!props.openReceiptHandler || openingReceiptId !== null"
                  @click="handleOpenReceipt(Number(receipt.id))">{{ openingReceiptId === Number(receipt.id) ? 'Membuka...' : 'Lihat Detail' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- SUMMARY -->
    <div class="flex justify-end">
      <dl class="w-full space-y-2 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200 sm:max-w-sm">
        <div class="flex items-center justify-between text-sm">
          <dt class="text-slate-600">Subtotal</dt>
          <dd class="font-medium tabular-nums text-slate-900">
            {{ formatCurrency(order.subtotal) }}
          </dd>
        </div>

        <div class="flex items-center justify-between text-sm">
          <dt class="text-slate-600">Diskon</dt>
          <dd class="font-medium tabular-nums text-slate-900">
            {{ formatCurrency(order.discount_amount) }}
          </dd>
        </div>

        <div class="flex items-center justify-between text-sm">
          <dt class="text-slate-600">Pajak</dt>
          <dd class="font-medium tabular-nums text-slate-900">
            {{ formatCurrency(order.tax_amount) }}
          </dd>
        </div>

        <div class="flex items-center justify-between border-t border-slate-200 pt-3">
          <dt class="text-sm font-semibold text-slate-900">Total</dt>
          <dd class="text-base font-bold tabular-nums text-primary-600">
            {{ formatCurrency(order.total_amount) }}
          </dd>
        </div>
      </dl>
    </div>

    <!-- NOTES -->
    <div v-if="order.notes" class="rounded-lg border border-slate-200 bg-white p-4">
      <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Catatan</p>
      <p class="mt-1 whitespace-pre-line text-sm text-slate-700">{{ order.notes }}</p>
    </div>

    <!-- SEQUENTIAL WORKFLOW -->
    <section v-if="order.workflow_steps?.length" class="space-y-3 rounded-xl border border-primary-100 bg-primary-50/40 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-semibold text-slate-900">Alur Persetujuan · Putaran {{ order.workflow_round }}</h3>
          <p class="mt-1 text-xs text-slate-500">Tahapan mengikuti kebijakan unit. Hak proses setiap tahap ditentukan oleh permission RBAC. Satu operator dapat menangani beberapa tahap bila memiliki permission terkait; pembagian role dapat digunakan untuk memisahkan petugas.</p>
        </div>
        <span class="text-xs font-semibold text-primary-700">
          {{ order.workflow_complete ? 'Selesai' : currentWorkflowStep ? 'Menunggu: ' + currentWorkflowStep.step_label : 'Belum diajukan' }}
        </span>
      </div>
      <ol class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="step in order.workflow_steps" :key="step.id" class="rounded-lg border bg-white p-3"
          :class="step.status === 'waiting' ? 'border-primary-300 ring-1 ring-primary-200' : 'border-slate-200'">
          <div class="flex items-center gap-2">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              :class="step.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : step.status === 'waiting' ? 'bg-primary-100 text-primary-700' : step.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500'">
              {{ step.step_order }}
            </span>
            <p class="text-xs font-semibold text-slate-800">{{ step.step_label }}</p>
          </div>
          <p class="mt-2 text-[11px] font-medium"
            :class="step.status === 'approved' ? 'text-emerald-700' : step.status === 'waiting' ? 'text-primary-700' : step.status === 'rejected' ? 'text-rose-700' : 'text-slate-500'">
            {{ step.status === 'approved' ? 'Selesai' : step.status === 'waiting' ? 'Tahap aktif' : step.status === 'rejected' ? 'Ditolak' : step.status === 'skipped' ? 'Dilewati' : 'Menunggu giliran' }}
          </p>
          <p v-if="step.actor_id" class="mt-1 text-[11px] text-slate-500">User #{{ step.actor_id }} · {{ step.acted_at ? formatDateTime(step.acted_at) : '' }}</p>
          <p v-if="step.reason" class="mt-1 text-[11px] text-rose-700">{{ step.reason }}</p>
        </li>
      </ol>
    </section>

    <!-- APPROVAL AUDIT -->
    <section v-if="order.approval_events?.length" class="space-y-3">
      <div><h3 class="text-sm font-semibold text-slate-900">Riwayat Persetujuan</h3><p class="mt-1 text-xs text-slate-500">Jejak pengajuan, persetujuan, penolakan, dan pembatalan Purchase Order.</p></div>
      <ol class="space-y-3 border-l border-slate-200 pl-4">
        <li v-for="event in order.approval_events" :key="event.id" class="relative">
          <span class="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary-500 ring-4 ring-white" />
          <p class="text-xs font-semibold text-slate-800">{{ event.event_type === "submitted" ? "Diajukan" : event.event_type === "resubmitted" ? "Diajukan ulang" : event.event_type === "approved" || event.event_type === "step_approved" ? "Tahap disetujui" : event.event_type === "cancelled" ? "Dibatalkan" : "Ditolak" }}</p>
          <p class="mt-0.5 text-[11px] text-slate-500">{{ formatDateTime(event.created_at) }} · User #{{ event.actor_id ?? "-" }}</p>
          <p v-if="event.reason" class="mt-1 whitespace-pre-line text-xs text-rose-700">{{ event.reason }}</p>
        </li>
      </ol>
    </section>
    <!-- ACTIONS -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
      <div class="flex flex-wrap gap-2">
        <button
          v-if="order.status === 'draft'"
          type="button"
          class="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          @click="emit('select', 'edit')"
        >
          Edit PO
        </button>
        <button v-if="['draft', 'rejected'].includes(order.status) && canSubmitPurchaseOrder" type="button" class="inline-flex items-center justify-center rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-primary-700" @click="emit('select', 'submit')">
          {{ order.status === 'rejected' ? 'Ajukan Ulang PO' : 'Ajukan Persetujuan' }}
        </button>
        <button v-if="order.status === 'pending' && canProcessWorkflowStep" type="button" class="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700" @click="emit('select', 'approve')">{{ workflowActionLabel }}</button>
        <button v-if="order.status === 'pending' && canRejectPurchaseOrder" type="button" class="inline-flex items-center justify-center rounded-lg border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50" @click="emit('select', 'reject')">Tolak PO</button>
        <button
          v-if="['draft', 'pending', 'rejected', 'approved', 'ordered', 'partial'].includes(order.status)"
          type="button"
          class="inline-flex items-center justify-center rounded-lg border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
          @click="emit('select', 'cancel')"
        >
          {{ ['approved', 'ordered', 'partial'].includes(order.status) ? 'Batalkan Sisa PO' : 'Batalkan PO' }}
        </button>
        <button
          v-if="canReceive"
          type="button"
          class="inline-flex items-center justify-center rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-primary-700"
          @click="emit('select', 'receive')"
        >
          Buat Goods Receipt
        </button>
      </div>
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
        @click="emit('close')"
      >
        Tutup
      </button>
    </div>
  </div>
</template>
