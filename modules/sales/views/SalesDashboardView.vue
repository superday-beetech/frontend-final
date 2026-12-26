<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { salesOrderService } from '../services/salesOrderService'
import { salesFulfillmentService, salesInvoiceService } from '../services/salesWorkflowService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

defineOptions({ name: 'SalesDashboardView' })
const router = useRouter()
const loading = ref(false)
const error = ref('')
const orderCount = ref(0)
const pendingOrders = ref(0)
const fulfillmentCount = ref(0)
const invoiceSummary = ref({ invoiced_total: 0, paid_total: 0, outstanding_total: 0, open_count: 0 })
const outstanding = computed(() => Number(invoiceSummary.value.outstanding_total || 0))
const revenue = computed(() => Number(invoiceSummary.value.invoiced_total || 0))
const money = (v: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0)
async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [orders, fulfillments, invoices] = await Promise.all([
      salesOrderService.list({ page: 1, per_page: 1 }),
      salesFulfillmentService.list({ page: 1, per_page: 1 }),
      salesInvoiceService.list({ page: 1, per_page: 1 }),
    ])
    orderCount.value = orders.pagination?.total ?? 0
    pendingOrders.value = (await salesOrderService.list({ page: 1, per_page: 100, status: 'draft' })).pagination?.total ?? 0
    fulfillmentCount.value = fulfillments.pagination?.total ?? 0
    invoiceSummary.value = invoices.summary ?? { invoiced_total: 0, paid_total: 0, outstanding_total: 0, open_count: 0 }
  } catch (e) { error.value = e instanceof Error ? e.message : 'Dashboard Sales gagal dimuat.' }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <section class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p class="text-sm font-medium text-primary-600">ACN ERP</p><h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Sales Dashboard</h1><p class="mt-1 text-sm text-gray-500">Ringkasan pesanan, pemenuhan barang, invoice, dan piutang pelanggan.</p></div><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton></header>
    <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{{ error }}</div>
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <button type="button" class="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900" @click="router.push('/sales/orders')"><p class="text-sm text-slate-500">Total Sales Orders</p><p class="mt-2 text-2xl font-semibold">{{ orderCount }}</p><p class="mt-1 text-xs text-slate-500">Seluruh pesanan</p></button>
      <button type="button" class="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900" @click="router.push('/sales/orders/approvals')"><p class="text-sm text-slate-500">Menunggu persetujuan</p><p class="mt-2 text-2xl font-semibold">{{ pendingOrders }}</p><p class="mt-1 text-xs text-slate-500">Draft yang perlu diproses</p></button>
      <button type="button" class="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900" @click="router.push('/sales/fulfillment')"><p class="text-sm text-slate-500">Dokumen fulfillment</p><p class="mt-2 text-2xl font-semibold">{{ fulfillmentCount }}</p><p class="mt-1 text-xs text-slate-500">Pemenuhan tercatat</p></button>
      <button type="button" class="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900" @click="router.push('/sales/invoices')"><p class="text-sm text-slate-500">Piutang invoice</p><p class="mt-2 text-xl font-semibold">{{ money(outstanding) }}</p><p class="mt-1 text-xs text-slate-500">Invoice terbuka: {{ invoiceSummary.open_count }}</p></button>
      <button type="button" class="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-primary-300 dark:border-slate-700 dark:bg-slate-900" @click="router.push('/sales/invoices')"><p class="text-sm text-slate-500">Nilai invoice</p><p class="mt-2 text-xl font-semibold">{{ money(revenue) }}</p><p class="mt-1 text-xs text-slate-500">Akumulasi seluruh invoice aktif unit</p></button>
    </div>
    <section class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"><div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-semibold text-slate-900 dark:text-white">Alur operasional Sales</h2><p class="mt-1 text-sm text-slate-500">POS tetap terpisah sebagai penjualan langsung.</p></div><BaseButton @click="router.push('/sales/orders/new')">Buat Sales Order</BaseButton></div><div class="mt-5 grid gap-2 text-center text-sm sm:grid-cols-5"><div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><strong>Sales Order</strong><p class="mt-1 text-xs text-slate-500">Draft & approval</p></div><div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><strong>Reservasi</strong><p class="mt-1 text-xs text-slate-500">Kunci stok tersedia</p></div><div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><strong>Fulfillment</strong><p class="mt-1 text-xs text-slate-500">Barang keluar</p></div><div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><strong>Invoice</strong><p class="mt-1 text-xs text-slate-500">Piutang & jurnal</p></div><div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><strong>Payment</strong><p class="mt-1 text-xs text-slate-500">Pelunasan piutang</p></div></div><div class="mt-4 flex flex-wrap gap-2"><BaseButton variant="secondary" @click="router.push('/sales/orders')">Daftar Pesanan</BaseButton><BaseButton variant="secondary" @click="router.push('/sales/fulfillment')">Fulfillment</BaseButton><BaseButton variant="secondary" @click="router.push('/sales/invoices')">Sales Invoices</BaseButton><BaseButton variant="secondary" @click="router.push('/sales/pos')">POS</BaseButton></div></section>
  </section>
</template>
