<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Clock3, FileText, PackageCheck, RefreshCw, Search, Wallet } from '@lucide/vue'
import { getApiErrorMessage } from '@/core/api/errors'
import { useToast } from '@/shared/composables/useToast'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import purchaseOrderService from '../services/purchaseOrderService'
import { formatCurrency } from '@/modules/sales/utils/format'

type PaymentStatus = 'not_received' | 'not_invoiced' | 'unpaid' | 'partial' | 'paid'
interface MonitoringOrder {
  id: number
  order_number: string
  order_date: string
  expected_date?: string | null
  order_status: string
  order_amount: string
  supplier_name: string
  received_amount: string
  invoiced_amount: string
  return_credit_amount: string
  uninvoiced_return_amount?: string
  paid_amount: string
  outstanding_amount: string
  overdue_amount: string
  payment_status: PaymentStatus
}
interface MonitoringItem {
  purchase_order_item_id: number
  product_id: number
  sku?: string
  product_name: string
  unit_name?: string
  invoice_numbers?: string | null
  ordered_quantity: string
  received_quantity: string
  received_amount: string
  invoiced_amount: string
  return_credit_amount: string
  uninvoiced_return_amount?: string
  paid_amount: string
  outstanding_amount: string
  unbilled_received_amount: string
  payment_status: PaymentStatus
}
interface MonitoringDetail {
  id: number
  order_number: string
  supplier_name: string
  order_amount: string
  received_amount: string
  invoiced_amount: string
  return_credit_amount: string
  paid_amount: string
  outstanding_amount: string
  payments: Array<{ id: number; payment_number: string; payment_date: string; payment_method: string; reference_number?: string | null; invoice_number: string; allocated_amount: string; allocation_date: string }>
  items: MonitoringItem[]
}
const toast = useToast()
const loading = ref(false)
const detailLoadingId = ref<number | null>(null)
const orders = ref<MonitoringOrder[]>([])
const detail = ref<MonitoringDetail | null>(null)
const expandedId = ref<number | null>(null)
const allocationMethod = ref('')
const summary = reactive({
  total_orders: 0,
  received_amount: '0',
  invoiced_amount: '0',
  return_credit_amount: '0',
  unbilled_received_amount: '0',
  paid_amount: '0',
  outstanding_amount: '0',
  overdue_amount: '0',
})
const filters = reactive({ search: '' })
const pagination = reactive({ page: 1, per_page: 20, total: 0, total_pages: 0 })
let detailRequestSequence = 0
let disposed = false

const statusLabels: Record<PaymentStatus, string> = {
  not_received: 'Belum diterima',
  not_invoiced: 'Belum ditagih',
  unpaid: 'Belum dibayar',
  partial: 'Dibayar sebagian',
  paid: 'Lunas',
}
const statusClasses: Record<PaymentStatus, string> = {
  not_received: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  not_invoiced: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20',
  unpaid: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20',
  partial: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/20',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20',
}
function statusLabel(status: PaymentStatus): string { return statusLabels[status] ?? status }
function statusClass(status: PaymentStatus): string { return statusClasses[status] ?? statusClasses.not_received }
function money(value: unknown): string { return formatCurrency(typeof value === 'string' || typeof value === 'number' ? value : 0) }
function date(value?: string | null): string {
  if (!value) return '-'
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(parsed)
}
async function loadMonitoring(page = pagination.page): Promise<void> {
  if (loading.value || disposed) return
  loading.value = true
  try {
    const result = await purchaseOrderService.getPaymentMonitoring({
      search: filters.search.trim() || undefined,
      page,
      per_page: pagination.per_page,
    })
    if (disposed) return
    if (!result) {
      orders.value = []
      Object.assign(summary, {
        total_orders: 0,
        received_amount: '0',
        invoiced_amount: '0',
        return_credit_amount: '0',
        unbilled_received_amount: '0',
        paid_amount: '0',
        outstanding_amount: '0',
        overdue_amount: '0',
      })
      Object.assign(pagination, { page: 1, per_page: pagination.per_page, total: 0, total_pages: 0 })
      allocationMethod.value = ''
      return
    }
    orders.value = result.items ?? []
    Object.assign(summary, result.summary ?? {})
    Object.assign(pagination, result.pagination ?? {})
    allocationMethod.value = result.allocation_method ?? ''
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat monitoring pembayaran supplier.'))
  } finally {
    loading.value = false
  }
}
async function toggleDetail(order: MonitoringOrder): Promise<void> {
  if (expandedId.value === order.id) {
    expandedId.value = null
    detail.value = null
    detailRequestSequence++
    return
  }
  expandedId.value = order.id
  detail.value = null
  const requestId = ++detailRequestSequence
  detailLoadingId.value = order.id
  try {
    const result = await purchaseOrderService.getPaymentMonitoringDetail(order.id)
    if (disposed || requestId !== detailRequestSequence || expandedId.value !== order.id) return
    if (!result) {
      detail.value = null
      toast.error('Rincian pembayaran PO tidak tersedia.')
      return
    }
    detail.value = result
  } catch (error) {
    if (requestId === detailRequestSequence) {
      expandedId.value = null
      toast.error(getApiErrorMessage(error, 'Gagal memuat rincian pembayaran barang.'))
    }
  } finally {
    if (requestId === detailRequestSequence) detailLoadingId.value = null
  }
}
function search(): void {
  expandedId.value = null
  detail.value = null
  void loadMonitoring(1)
}
function changePerPage(value: number): void {
  pagination.per_page = value
  void loadMonitoring(1)
}
onMounted(() => { void loadMonitoring(1) })
onBeforeUnmount(() => { disposed = true; detailRequestSequence++ })
</script>

<template>
  <div class="min-w-0 space-y-5">
    <PageHeader
      title="Monitoring Pembelian & Pembayaran Supplier"
      subtitle="Telusuri penerimaan, tagihan, pembayaran, dan sisa kewajiban sampai ke setiap barang dalam PO."
    >
      <template #actions>
        <BaseButton variant="secondary" :disabled="loading" :loading="loading" @click="loadMonitoring(pagination.page)">
          <RefreshCw class="h-4 w-4" />
          Muat ulang
        </BaseButton>
      </template>
    </PageHeader>

    <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-7">
      <article class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500">Total PO <FileText class="h-4 w-4" /></div>
        <p class="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">{{ summary.total_orders.toLocaleString('id-ID') }}</p>
      </article>
      <article class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500">Nilai barang diterima <PackageCheck class="h-4 w-4" /></div>
        <p class="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ money(summary.received_amount) }}</p>
      </article>
      <article class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500">Nilai invoice <FileText class="h-4 w-4" /></div>
        <p class="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ money(summary.invoiced_amount) }}</p>
      </article>
      <article class="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
        <div class="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-300">Kredit retur <RefreshCw class="h-4 w-4" /></div>
        <p class="mt-2 text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300">{{ money(summary.return_credit_amount) }}</p>
      </article>
      <article class="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
        <div class="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-300">Diterima belum ditagih <Clock3 class="h-4 w-4" /></div>
        <p class="mt-2 text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300">{{ money(summary.unbilled_received_amount) }}</p>
      </article>
      <article class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500">Pembayaran teralokasi <Wallet class="h-4 w-4" /></div>
        <p class="mt-2 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{{ money(summary.paid_amount) }}</p>
      </article>
      <article class="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/20">
        <div class="flex items-center justify-between text-xs font-medium text-rose-700 dark:text-rose-300">Sisa tagihan <AlertTriangle class="h-4 w-4" /></div>
        <p class="mt-2 text-lg font-bold tabular-nums text-rose-700 dark:text-rose-300">{{ money(summary.outstanding_amount) }}</p>
        <p class="mt-1 text-[11px] text-rose-600 dark:text-rose-400">Terlambat: {{ money(summary.overdue_amount) }}</p>
      </article>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div class="min-w-0 flex-1">
          <BaseInput v-model="filters.search" label="Cari PO atau supplier" placeholder="Nomor PO / nama supplier" :icon="Search" clearable @keyup.enter="search" />
        </div>
        <div class="flex gap-2">
          <BaseButton :disabled="loading" :loading="loading" @click="search"><Search class="h-4 w-4" /> Cari</BaseButton>
          <BaseButton variant="secondary" :disabled="loading && !filters.search" @click="filters.search = ''; search()">Reset</BaseButton>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-5">
        <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Posisi pembayaran per Purchase Order</h2>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Buka satu PO untuk melihat status pembayaran setiap barang.</p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1180px] text-sm">
          <thead class="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <tr>
              <th class="w-10 px-3 py-3"></th>
              <th class="px-4 py-3 text-left">Purchase Order / Supplier</th>
              <th class="px-4 py-3 text-left">Tanggal</th>
              <th class="px-4 py-3 text-right">Diterima</th>
              <th class="px-4 py-3 text-right">Ditagihkan</th>
              <th class="px-4 py-3 text-right">Kredit retur</th>
              <th class="px-4 py-3 text-right">Dibayar</th>
              <th class="px-4 py-3 text-right">Sisa tagihan</th>
              <th class="px-4 py-3 text-left">Status pembayaran</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading && orders.length === 0"><td colspan="9" class="px-4 py-12 text-center text-slate-500">Memuat data monitoring...</td></tr>
            <tr v-else-if="orders.length === 0"><td colspan="9" class="px-4 py-12 text-center text-slate-500">Belum ada data Purchase Order.</td></tr>
            <template v-for="order in orders" :key="order.id">
              <tr class="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td class="px-3 py-3 text-center">
                  <button type="button" class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" :aria-label="`Rincian ${order.order_number}`" @click="toggleDetail(order)">
                    <ChevronDown v-if="expandedId === order.id" class="h-4 w-4" />
                    <ChevronRight v-else class="h-4 w-4" />
                  </button>
                </td>
                <td class="px-4 py-3">
                  <p class="font-semibold text-primary-700 dark:text-primary-300">{{ order.order_number }}</p>
                  <p class="mt-0.5 text-xs text-slate-500">{{ order.supplier_name }}</p>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">{{ date(order.order_date) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">{{ money(order.received_amount) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">{{ money(order.invoiced_amount) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-amber-700 dark:text-amber-300">{{ money(order.return_credit_amount) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-emerald-700 dark:text-emerald-300">{{ money(order.paid_amount) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{{ money(order.outstanding_amount) }}</td>
                <td class="px-4 py-3"><span class="inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset" :class="statusClass(order.payment_status)">{{ statusLabel(order.payment_status) }}</span><p v-if="Number(order.overdue_amount) > 0" class="mt-1 text-[11px] text-rose-600 dark:text-rose-300">Terlambat {{ money(order.overdue_amount) }}</p></td>
              </tr>
              <tr v-if="expandedId === order.id">
                <td colspan="9" class="bg-slate-50/80 px-4 py-4 dark:bg-slate-950/40">
                  <div v-if="detailLoadingId === order.id" class="py-5 text-center text-sm text-slate-500">Memuat rincian item dan alokasi pembayaran...</div>
                  <div v-else-if="detail" class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div><h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Rincian barang · {{ detail.order_number }}</h3><p class="mt-0.5 text-xs text-slate-500">{{ detail.supplier_name }}</p></div>
                      <div class="flex flex-wrap items-center gap-3 text-right text-xs text-slate-500">
                        <span>Kredit retur <strong class="ml-1 text-amber-700 dark:text-amber-300">{{ money(detail.return_credit_amount) }}</strong></span>
                        <span>Total dibayar <strong class="ml-1 text-emerald-700 dark:text-emerald-300">{{ money(detail.paid_amount) }}</strong></span>
                      </div>
                    </div>
                    <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                      <table class="w-full min-w-[1080px] text-xs">
                        <thead class="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-800">
                          <tr><th class="px-3 py-2.5 text-left">Barang</th><th class="px-3 py-2.5 text-right">Qty PO</th><th class="px-3 py-2.5 text-right">Qty diterima</th><th class="px-3 py-2.5 text-right">Nilai diterima</th><th class="px-3 py-2.5 text-right">Ditagihkan</th><th class="px-3 py-2.5 text-right">Kredit retur</th><th class="px-3 py-2.5 text-right">Dibayar</th><th class="px-3 py-2.5 text-right">Sisa invoice</th><th class="px-3 py-2.5 text-left">Status</th></tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                          <tr v-for="item in detail.items" :key="item.purchase_order_item_id">
                            <td class="px-3 py-3"><p class="font-semibold text-slate-800 dark:text-slate-100">{{ item.product_name }}</p><p class="mt-0.5 text-[10px] text-slate-500">{{ item.sku || '-' }}</p><p v-if="item.invoice_numbers" class="mt-1 text-[10px] text-primary-600 dark:text-primary-300">Invoice: {{ item.invoice_numbers }}</p></td>
                            <td class="px-3 py-3 text-right tabular-nums">{{ Number(item.ordered_quantity).toLocaleString('id-ID') }} {{ item.unit_name || '' }}</td>
                            <td class="px-3 py-3 text-right tabular-nums">{{ Number(item.received_quantity).toLocaleString('id-ID') }}</td>
                            <td class="px-3 py-3 text-right tabular-nums">{{ money(item.received_amount) }}</td>
                            <td class="px-3 py-3 text-right tabular-nums">{{ money(item.invoiced_amount) }}</td>
                            <td class="px-3 py-3 text-right font-semibold tabular-nums text-amber-700 dark:text-amber-300">{{ money(item.return_credit_amount) }}</td>
                            <td class="px-3 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{{ money(item.paid_amount) }}</td>
                            <td class="px-3 py-3 text-right tabular-nums">{{ money(item.outstanding_amount) }}</td>
                            <td class="px-3 py-3"><span class="inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ring-1 ring-inset" :class="statusClass(item.payment_status)">{{ statusLabel(item.payment_status) }}</span><p v-if="Number(item.unbilled_received_amount) > 0" class="mt-1 text-[10px] text-amber-700 dark:text-amber-300">Belum ditagih: {{ money(item.unbilled_received_amount) }}</p></td>
                          </tr>
                          <tr v-if="detail.items.length === 0"><td colspan="9" class="px-3 py-6 text-center text-slate-500">PO belum memiliki rincian barang.</td></tr>
                        </tbody>
                      </table>
                    </div>
                    <section class="space-y-2">
                      <h4 class="text-xs font-semibold text-slate-800 dark:text-slate-100">Riwayat pembayaran yang dialokasikan</h4>
                      <div v-if="detail.payments.length === 0" class="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700">Belum ada pembayaran yang dialokasikan ke invoice PO ini.</div>
                      <div v-else class="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                        <table class="w-full min-w-[720px] text-xs">
                          <thead class="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-800"><tr><th class="px-3 py-2 text-left">Tanggal alokasi</th><th class="px-3 py-2 text-left">Nomor pembayaran</th><th class="px-3 py-2 text-left">Invoice</th><th class="px-3 py-2 text-left">Metode</th><th class="px-3 py-2 text-left">Referensi</th><th class="px-3 py-2 text-right">Nominal alokasi</th></tr></thead>
                          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            <tr v-for="payment in detail.payments" :key="payment.id">
                              <td class="px-3 py-2.5">{{ date(payment.allocation_date) }}</td>
                              <td class="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-100">{{ payment.payment_number }}</td>
                              <td class="px-3 py-2.5">{{ payment.invoice_number }}</td>
                              <td class="px-3 py-2.5">{{ payment.payment_method }}</td>
                              <td class="px-3 py-2.5">{{ payment.reference_number || '-' }}</td>
                              <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{{ money(payment.allocated_amount) }}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </section>
                    <p class="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400"><CheckCircle2 class="mt-0.5 h-3.5 w-3.5 shrink-0" /> {{ allocationMethod }}</p>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="border-t border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-5">
        <TablePaginationBar :current-page="pagination.page" :total-pages="pagination.total_pages" :total-items="pagination.total" :per-page="pagination.per_page" :loading="loading" item-label="Purchase Order" @update:page="loadMonitoring" @update:per-page="changePerPage" />
      </div>
    </section>
    <p class="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400"><Clock3 class="mt-0.5 h-4 w-4 shrink-0" /> Status pembayaran dihitung dari invoice berstatus posted. Pembayaran yang belum dialokasikan ke invoice tidak mengurangi tagihan barang.</p>
  </div>
</template>
