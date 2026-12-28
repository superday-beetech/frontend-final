<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, RefreshCw, CheckCircle2, XCircle, PackageCheck, Clock3, FileText, Building2, CalendarDays, Truck } from '@lucide/vue'
import purchaseOrderService from '../services/purchaseOrderService'
import goodsReceiptService from '../services/goodsReceiptService'
import GoodsReceiptFormModal from '../components/GoodsReceiptFormModal.vue'
import GoodsReceiptDetailModal from '../components/good-receipt/GoodsReceiptDetailModal.vue'
import { useModal } from '@/shared/composables/useModal'
import type { PurchaseOrderDetail, PurchaseOrderStatus } from '../types/purchaseOrder'
import type { GoodsReceipt, GoodsReceiptPayload } from '../types/goodsReceipt'
import { formatDate } from '@/core/utils/formatter'
import { formatCurrency, formatDateTime } from '@/modules/sales/utils/format'
import { useToast } from '@/shared/composables/useToast'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { confirm } = useConfirm()
const modalStore = useModal()
const auth = useAuthStore()
const order = ref<PurchaseOrderDetail | null>(null)
const receipts = ref<GoodsReceipt[]>([])
const loading = ref(false)
const processing = ref(false)
const errorMessage = ref('')

const statusLabels: Record<PurchaseOrderStatus, string> = {
  draft: 'Draft', pending: 'Menunggu Persetujuan', approved: 'Disetujui',
  ordered: 'Dipesan', partial: 'Diterima Sebagian', received: 'Diterima Lengkap',
  cancelled: 'Dibatalkan', rejected: 'Ditolak',
}
const statusClass = computed(() => {
  const status = order.value?.status
  if (status === 'received') return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  if (status === 'partial' || status === 'pending') return 'bg-amber-50 text-amber-700 ring-amber-200'
  if (status === 'cancelled' || status === 'rejected') return 'bg-rose-50 text-rose-700 ring-rose-200'
  return 'bg-slate-100 text-slate-700 ring-slate-200'
})
const receivedQty = computed(() => (order.value?.items ?? []).reduce((sum, item) => sum + Number(item.quantity_received || 0), 0))
const orderedQty = computed(() => (order.value?.items ?? []).reduce((sum, item) => sum + Number(item.quantity || 0), 0))
const receiptProgress = computed(() => orderedQty.value > 0 ? Math.min(100, receivedQty.value / orderedQty.value * 100) : 0)
const activeStep = computed(() => order.value?.workflow_steps?.find(step => step.status === 'waiting') ?? null)
const can = (permission: string | string[]) => auth.isSuperadmin || auth.hasPermission(permission)
const canApprove = computed(() => Boolean(order.value?.status === 'pending' && can(activeStep.value?.required_permission || 'procurement.purchase-api.approve')))
const canReceive = computed(() => Boolean(
  order.value && ['approved', 'ordered', 'partial'].includes(order.value.status)
  && order.value.items.some(item => remaining(item) > 0)
))
const hasReceivedGoods = computed(() => Boolean(order.value && ['approved', 'ordered', 'partial'].includes(order.value.status)))

async function load(): Promise<void> {
  const id = Number(route.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    errorMessage.value = 'ID Purchase Order tidak valid.'
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await purchaseOrderService.getById(id)
    if (response.error || !response.data) throw new Error(response.message || 'Detail Purchase Order tidak ditemukan.')
    order.value = response.data
    const first = await goodsReceiptService.getAll({ purchase_order_id: id, page: 1, per_page: 100 })
    if (!first) throw new Error('Riwayat penerimaan gagal dimuat.')
    const rows = [...first.items]
    for (let page = 2; page <= first.pagination.total_pages; page += 1) {
      const next = await goodsReceiptService.getAll({ purchase_order_id: id, page, per_page: 100 })
      if (!next) throw new Error(`Riwayat penerimaan halaman ${page} gagal dimuat.`)
      rows.push(...next.items)
    }
    receipts.value = rows
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Gagal memuat Purchase Order.'
    toast.error(errorMessage.value)
  } finally {
    loading.value = false
  }
}

async function openReceiptDetail(receiptId: number, startPosting = false): Promise<void> {
  const current = order.value
  if (!current || !Number.isInteger(receiptId) || receiptId <= 0) return

  const receipt = await goodsReceiptService.getById(receiptId)
  if (!receipt || Number(receipt.purchase_order_id) !== Number(current.id)) {
    throw new Error('Goods Receipt tidak sesuai dengan Purchase Order yang sedang dibuka.')
  }

  await modalStore.open({
    title: `Detail Goods Receipt - ${receipt.receipt_number}`,
    component: GoodsReceiptDetailModal,
    size: 'xl',
    centered: true,
    props: {
      receiptId,
      startPosting,
      onBack: async () => { await load() },
    },
    onSelect: async () => { await load() },
  })
}

async function createGoodsReceipt(): Promise<void> {
  const current = order.value
  if (!current || !canReceive.value || processing.value) return

  await modalStore.open({
    title: `Goods Receipt - ${current.order_number}`,
    component: GoodsReceiptFormModal,
    size: 'xl',
    centered: true,
    props: {
      initialPurchaseOrderId: Number(current.id),
      returnToPurchaseOrder: async () => { await load() },
      onOpenReceipt: async (receiptId: number) => {
        try {
          await openReceiptDetail(receiptId, true)
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Gagal membuka detail Goods Receipt.')
        }
      },
    },
    onSelect: async (payload: unknown) => {
      if (processing.value) return
      processing.value = true
      modalStore.setBusy(true)
      try {
        const receipt = await goodsReceiptService.create(payload as GoodsReceiptPayload)
        if (!receipt || !Number.isInteger(Number(receipt.id))) {
          throw new Error('Goods Receipt tidak berhasil dikonfirmasi server.')
        }
        toast.success('Goods Receipt tersimpan sebagai Draft. Stok belum berubah sampai GR diposting.')
        await load()
        await openReceiptDetail(Number(receipt.id))
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Gagal membuat Goods Receipt.')
      } finally {
        processing.value = false
        modalStore.setBusy(false)
      }
    },
  })
}

async function cancelRemaining(): Promise<void> {
  const current = order.value
  const cancellableStatuses = ['draft', 'pending', 'rejected', 'approved', 'ordered', 'partial']
  if (!current || !cancellableStatuses.includes(current.status) || processing.value) return

  const partialCancellation = ['approved', 'ordered', 'partial'].includes(current.status)
  const actionLabel = partialCancellation ? 'Batalkan Sisa PO' : 'Batalkan PO'
  const accepted = await confirm({
    title: actionLabel,
    message: partialCancellation
      ? `Batalkan sisa kuantitas PO ${current.order_number}? Riwayat GR yang sudah posted tetap dipertahankan.`
      : `Batalkan PO ${current.order_number}? Riwayat persetujuan tetap tercatat.`,
    confirmText: partialCancellation ? 'Ya, Batalkan Sisa' : 'Ya, Batalkan PO',
    variant: 'danger',
    closeOnBackdrop: false,
  })
  if (!accepted) return

  const reason = window.prompt('Masukkan alasan pembatalan sisa Purchase Order:')?.trim() ?? ''
  if (!reason) {
    toast.warning('Pembatalan dibatalkan karena alasan belum diisi.')
    return
  }

  processing.value = true
  try {
    const response = await purchaseOrderService.cancel(Number(current.id), reason)
    if (response.error) throw new Error(response.message || 'Gagal membatalkan Purchase Order.')
    toast.success(partialCancellation ? 'Sisa Purchase Order berhasil dibatalkan.' : 'Purchase Order berhasil dibatalkan.')
    await load()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal membatalkan sisa Purchase Order.')
  } finally {
    processing.value = false
  }
}

async function runAction(action: 'submit' | 'approve' | 'reject' | 'cancel'): Promise<void> {
  const current = order.value
  if (!current || processing.value) return
  if (action === 'submit' && (!['draft', 'rejected'].includes(current.status) || !can('procurement.purchase-api.submit'))) return
  if (action === 'approve' && !canApprove.value) return
  if (action === 'reject' && (current.status !== 'pending' || !can('procurement.purchase-api.reject') || !canApprove.value)) return
  if (action === 'cancel') { await cancelRemaining(); return }

  const labels = { submit: 'ajukan', approve: 'setujui tahap aktif', reject: 'tolak', cancel: 'batalkan' }
  const accepted = await confirm({
    title: action === 'cancel' ? 'Batalkan Purchase Order' : 'Konfirmasi tindakan',
    message: `Anda yakin ingin ${labels[action]} PO ${current.order_number}?`,
    confirmText: 'Lanjutkan',
    variant: action === 'cancel' || action === 'reject' ? 'danger' : 'primary',
    closeOnBackdrop: false,
  })
  if (!accepted) return
  let reason = ''
  if (action === 'reject' || action === 'cancel') {
    reason = window.prompt(action === 'reject' ? 'Alasan penolakan (wajib):' : 'Alasan pembatalan (wajib):')?.trim() ?? ''
    if (!reason) {
      toast.warning('Tindakan dibatalkan karena alasan wajib belum diisi.')
      return
    }
  }
  processing.value = true
  try {
    const response = action === 'submit'
      ? await purchaseOrderService.submit(current.id)
      : action === 'approve'
        ? await purchaseOrderService.approve(current.id, activeStep.value?.id)
        : await purchaseOrderService.reject(current.id, reason)
    if (response.error) throw new Error(response.message || 'Tindakan Purchase Order gagal.')
    toast.success('Tindakan Purchase Order berhasil diproses.')
    await load()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Tindakan Purchase Order gagal.')
  } finally {
    processing.value = false
  }
}

function quantity(value: unknown): string {
  const n = Number(value ?? 0)
  return (Number.isFinite(n) ? n : 0).toLocaleString('id-ID', { maximumFractionDigits: 4 })
}
function remaining(item: PurchaseOrderDetail['items'][number]): number {
  if (item.quantity_remaining !== undefined && item.quantity_remaining !== null) return Number(item.quantity_remaining)
  return Math.max(0, Number(item.quantity) - Number(item.quantity_received) - Number(item.quantity_reserved))
}
function progress(item: PurchaseOrderDetail['items'][number]): number {
  const total = Number(item.quantity)
  return total > 0 ? Math.min(100, Number(item.quantity_received) / total * 100) : 0
}
onMounted(load)
</script>

<template>
  <main class="min-w-0 space-y-6 pb-8">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <button type="button" class="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50" aria-label="Kembali" @click="router.back()">
          <ArrowLeft class="h-5 w-5" />
        </button>
        <div>
          <p class="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Procurement / Purchase Order</p>
          <h1 class="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Detail Purchase Order</h1>
          <p class="mt-1 text-sm text-slate-500">Workspace transaksi, penerimaan, dan persetujuan pembelian.</p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <BaseButton variant="secondary" :disabled="loading || processing" @click="load"><RefreshCw class="h-4 w-4" /> Segarkan</BaseButton>
        <BaseButton v-if="order && ['draft','rejected'].includes(order.status) && can('procurement.purchase-api.submit')" :disabled="processing" @click="runAction('submit')"><CheckCircle2 class="h-4 w-4" /> Ajukan PO</BaseButton>
        <BaseButton v-if="canReceive" :disabled="processing || loading" @click="createGoodsReceipt"><PackageCheck class="h-4 w-4" /> Buat Goods Receipt</BaseButton>
        <BaseButton v-if="canApprove" :disabled="processing" @click="runAction('approve')"><CheckCircle2 class="h-4 w-4" /> Setujui Tahap</BaseButton>
        <BaseButton v-if="order?.status === 'pending' && can('procurement.purchase-api.reject') && canApprove" variant="secondary" :disabled="processing" @click="runAction('reject')"><XCircle class="h-4 w-4" /> Tolak</BaseButton>
        <BaseButton v-if="order && ['draft','pending','rejected','approved','ordered','partial'].includes(order.status)" variant="danger" :disabled="processing" @click="cancelRemaining">{{ hasReceivedGoods ? 'Batalkan Sisa PO' : 'Batalkan PO' }}</BaseButton>
      </div>
    </div>

    <div v-if="loading && !order" class="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500">Memuat detail Purchase Order...</div>
    <div v-else-if="errorMessage && !order" class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{{ errorMessage }}</div>
    <template v-else-if="order">
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-xl font-bold tracking-tight text-slate-900">{{ order.order_number }}</h2>
              <span class="rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset" :class="statusClass">{{ statusLabels[order.status] }}</span>
            </div>
            <p class="mt-2 text-sm text-slate-500">Dibuat {{ formatDateTime(order.created_at || order.order_date) }} <span v-if="order.updated_at">· Diperbarui {{ formatDateTime(order.updated_at) }}</span></p>
          </div>
          <div class="text-left sm:text-right">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nilai Purchase Order</p>
            <p class="mt-1 text-2xl font-bold tabular-nums text-slate-900">{{ formatCurrency(order.total_amount) }}</p>
          </div>
        </div>
        <div class="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4 sm:p-6">
          <div class="flex gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Building2 class="h-5 w-5" /></span><div class="min-w-0"><p class="text-xs text-slate-500">Supplier</p><p class="mt-1 break-words text-sm font-semibold text-slate-900">{{ order.supplier_name || '—' }}</p><p class="mt-1 text-xs text-slate-500">{{ order.supplier_phone || order.supplier_email || 'Kontak tidak tersedia' }}</p></div></div>
          <div class="flex gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><CalendarDays class="h-5 w-5" /></span><div><p class="text-xs text-slate-500">Tanggal Order</p><p class="mt-1 text-sm font-semibold text-slate-900">{{ formatDate(order.order_date) }}</p><p class="mt-1 text-xs text-slate-500">Estimasi: {{ formatDate(order.expected_date) }}</p></div></div>
          <div class="flex gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Truck class="h-5 w-5" /></span><div><p class="text-xs text-slate-500">Metode Pengadaan</p><p class="mt-1 text-sm font-semibold text-slate-900">{{ order.purchase_mode === 'pickup' ? 'Ambil sendiri' : 'Dikirim supplier' }}</p><p class="mt-1 text-xs text-slate-500">{{ order.supplier_address || 'Alamat supplier tidak tersedia' }}</p></div></div>
          <div class="flex gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><PackageCheck class="h-5 w-5" /></span><div class="min-w-0 flex-1"><p class="text-xs text-slate-500">Penerimaan Barang</p><p class="mt-1 text-sm font-semibold text-slate-900">{{ quantity(receivedQty) }} / {{ quantity(orderedQty) }} unit</p><div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-emerald-500 transition-all" :style="{ width: receiptProgress + '%' }" /></div><p class="mt-1 text-xs text-slate-500">{{ receiptProgress.toFixed(1) }}% diterima (GR posted)</p></div></div>
        </div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4"><div><h3 class="font-semibold text-slate-900">Rincian Barang</h3><p class="mt-1 text-xs text-slate-500">Kuantitas dipesan, penerimaan aktual, reservasi draft GR, dan sisa pesanan.</p></div><span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{{ order.items.length }} item</span></div>
        <div class="overflow-x-auto"><table class="min-w-[900px] w-full text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th class="px-5 py-3 text-left">Produk</th><th class="px-4 py-3 text-right">Dipesan</th><th class="px-4 py-3 text-right">Diterima</th><th class="px-4 py-3 text-right">Draft GR</th><th class="px-4 py-3 text-right">Sisa</th><th class="px-4 py-3 text-left">Progres</th><th class="px-4 py-3 text-right">Harga</th><th class="px-5 py-3 text-right">Subtotal</th></tr></thead>
          <tbody class="divide-y divide-slate-100"><tr v-for="item in order.items" :key="item.id" class="align-top hover:bg-slate-50/70"><td class="px-5 py-4"><p class="font-semibold text-slate-900">{{ item.product_name || 'Produk #' + item.product_id }}</p><p class="mt-1 text-xs text-slate-500">{{ item.sku || 'Tanpa SKU' }} · {{ item.unit_name || item.unit_abbreviation || '—' }}</p><p v-if="item.notes" class="mt-1 text-xs text-slate-500">{{ item.notes }}</p></td><td class="px-4 py-4 text-right font-medium tabular-nums">{{ quantity(item.quantity) }}</td><td class="px-4 py-4 text-right font-semibold tabular-nums text-emerald-700">{{ quantity(item.quantity_received) }}</td><td class="px-4 py-4 text-right tabular-nums text-amber-700">{{ quantity(item.quantity_reserved) }}</td><td class="px-4 py-4 text-right font-semibold tabular-nums">{{ quantity(remaining(item)) }}</td><td class="px-4 py-4"><div class="flex justify-between gap-2 text-xs"><span>{{ progress(item).toFixed(1) }}%</span><span class="text-slate-400">{{ quantity(item.quantity_received) }}/{{ quantity(item.quantity) }}</span></div><div class="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-emerald-500" :style="{ width: progress(item) + '%' }" /></div></td><td class="px-4 py-4 text-right tabular-nums">{{ formatCurrency(item.unit_cost) }}</td><td class="px-5 py-4 text-right font-semibold tabular-nums">{{ formatCurrency(item.subtotal) }}</td></tr><tr v-if="!order.items.length"><td colspan="8" class="px-5 py-10 text-center text-slate-500">Tidak ada rincian item.</td></tr></tbody>
        </table></div>
        <div class="flex justify-end border-t border-slate-100 p-5"><dl class="w-full space-y-2 sm:max-w-sm"><div class="flex justify-between text-sm"><dt class="text-slate-500">Subtotal</dt><dd class="font-medium">{{ formatCurrency(order.subtotal) }}</dd></div><div class="flex justify-between text-sm"><dt class="text-slate-500">Diskon</dt><dd class="font-medium">{{ formatCurrency(order.discount_amount) }}</dd></div><div class="flex justify-between text-sm"><dt class="text-slate-500">Pajak</dt><dd class="font-medium">{{ formatCurrency(order.tax_amount) }}</dd></div><div class="flex justify-between border-t border-slate-200 pt-3"><dt class="font-semibold text-slate-900">Total PO</dt><dd class="text-lg font-bold text-primary-700">{{ formatCurrency(order.total_amount) }}</dd></div></dl></div>
      </section>

      <section class="grid gap-6 xl:grid-cols-2">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div class="flex items-center gap-2"><Clock3 class="h-5 w-5 text-primary-600" /><h3 class="font-semibold text-slate-900">Alur Persetujuan</h3></div><p class="mt-1 text-xs text-slate-500">Status setiap tahap sesuai snapshot workflow PO ini.</p><ol v-if="order.workflow_steps?.length" class="mt-4 space-y-3"><li v-for="step in order.workflow_steps" :key="step.id" class="flex gap-3"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold" :class="step.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : step.status === 'waiting' ? 'bg-primary-100 text-primary-700' : step.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500'">{{ step.step_order }}</span><div class="min-w-0 flex-1"><div class="flex flex-wrap justify-between gap-2"><p class="text-sm font-semibold text-slate-800">{{ step.step_label }}</p><span class="text-xs text-slate-500">{{ step.status === 'approved' ? 'Selesai' : step.status === 'waiting' ? 'Tahap aktif' : step.status === 'rejected' ? 'Ditolak' : step.status === 'skipped' ? 'Dilewati' : 'Menunggu' }}</span></div><p v-if="step.acted_at" class="mt-1 text-xs text-slate-500">{{ formatDateTime(step.acted_at) }} · User #{{ step.actor_id ?? '—' }}</p><p v-if="step.reason" class="mt-1 text-xs text-rose-700">{{ step.reason }}</p></div></li></ol><p v-else class="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Belum ada tahapan workflow yang tercatat.</p></div>
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div class="flex items-center gap-2"><FileText class="h-5 w-5 text-primary-600" /><h3 class="font-semibold text-slate-900">Riwayat Persetujuan</h3></div><ol v-if="order.approval_events?.length" class="mt-4 space-y-4 border-l border-slate-200 pl-4"><li v-for="event in order.approval_events" :key="event.id" class="relative"><span class="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary-500 ring-4 ring-white" /><p class="text-sm font-semibold text-slate-800">{{ event.event_type === 'submitted' ? 'Diajukan' : event.event_type === 'resubmitted' ? 'Diajukan ulang' : event.event_type === 'approved' || event.event_type === 'step_approved' ? 'Tahap disetujui' : event.event_type === 'cancelled' ? 'Dibatalkan' : 'Ditolak' }}</p><p class="mt-1 text-xs text-slate-500">{{ formatDateTime(event.created_at) }} · User #{{ event.actor_id ?? '—' }}</p><p v-if="event.reason" class="mt-1 text-xs text-rose-700">{{ event.reason }}</p></li></ol><p v-else class="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Belum ada riwayat persetujuan.</p></div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white shadow-sm"><div class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h3 class="font-semibold text-slate-900">Riwayat Penerimaan Barang</h3><p class="mt-1 text-xs text-slate-500">Goods Receipt yang terhubung dengan Purchase Order ini.</p></div><span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{{ receipts.length }} GR</span></div><div v-if="receipts.length" class="overflow-x-auto"><table class="min-w-[650px] w-full text-sm"><thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th class="px-5 py-3 text-left">Nomor GR</th><th class="px-4 py-3 text-left">Tanggal</th><th class="px-4 py-3 text-center">Status</th><th class="px-5 py-3 text-right">Jumlah Item</th></tr></thead><tbody class="divide-y divide-slate-100"><tr v-for="receipt in receipts" :key="receipt.id"><td class="px-5 py-3 font-semibold text-slate-800">{{ receipt.receipt_number }}</td><td class="px-4 py-3 text-slate-600">{{ formatDate(receipt.received_date) }}</td><td class="px-4 py-3 text-center"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="receipt.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : receipt.status === 'cancelled' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'">{{ receipt.status === 'posted' ? 'Posted' : receipt.status === 'cancelled' ? 'Dibatalkan' : 'Draft' }}</span></td><td class="px-5 py-3 text-right tabular-nums">{{ quantity(receipt.item_count ?? receipt.items?.length ?? 0) }}</td></tr></tbody></table></div><p v-else class="px-5 py-10 text-center text-sm text-slate-500">Belum ada Goods Receipt untuk PO ini.</p></section>
      <section v-if="order.notes" class="rounded-2xl border border-slate-200 bg-white p-5"><h3 class="text-sm font-semibold text-slate-900">Catatan Purchase Order</h3><p class="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{{ order.notes }}</p></section>
    </template>
  </main>
</template>