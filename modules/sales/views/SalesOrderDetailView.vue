<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { salesOrderService, type SalesOrder } from '../services/salesOrderService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import SalesPageHeader from '../components/shared/SalesPageHeader.vue'
import SalesStatusBadge from '../components/shared/SalesStatusBadge.vue'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderSalesDocument } from '@/modules/sales/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

defineOptions({ name: 'SalesOrderDetailView' })
const route = useRoute()
const router = useRouter()
const order = ref<SalesOrder | null>(null)
const loading = ref(false)
const error = ref('')
const money = (v: number | string) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(v) || 0)
const printDocument = computed<PrintDocumentData>(() => ({
  title: 'Sales Order',
  number: order.value?.order_number ?? '—',
  date: order.value?.order_date ?? '—',
  status: order.value?.status ?? '—',
  partyLabel: 'Pelanggan',
  partyName: order.value?.customer_name ?? '—',
  metadata: [
    { label: 'Lokasi stok', value: order.value?.location_name ?? '—' },
    { label: 'Tanggal pengiriman diminta', value: order.value?.requested_delivery_date ?? '—' },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' },
    { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Produk' },
    { key: 'quantity', label: 'Dipesan', align: 'right' },
    { key: 'fulfilled', label: 'Terpenuhi', align: 'right' },
    { key: 'unit_price', label: 'Harga', align: 'right' },
    { key: 'subtotal', label: 'Subtotal', align: 'right' },
  ],
  rows: (order.value?.items ?? []).map((item, index) => ({
    no: index + 1, sku: item.sku ?? '—', product: item.product_name ?? '—',
    quantity: item.quantity, fulfilled: item.fulfilled_quantity,
    unit_price: money(item.unit_price), subtotal: money(item.subtotal),
  })),
  totals: [
    { label: 'Subtotal', value: money(order.value?.subtotal ?? 0) },
    { label: 'Diskon', value: money(order.value?.discount_amount ?? 0) },
    { label: 'Pajak', value: money(order.value?.tax_amount ?? 0) },
    { label: 'Total pesanan', value: money(order.value?.total_amount ?? 0) },
  ],
  notes: order.value?.notes,
}))

async function load(): Promise<void> {
  const id = Number(route.params.id)
  if (!Number.isInteger(id) || id < 1) { error.value = 'ID Sales Order tidak valid.'; return }
  loading.value = true
  try { order.value = await salesOrderService.detail(id) }
  catch (e) { error.value = e instanceof Error ? e.message : 'Detail Sales Order gagal dimuat.' }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <section class="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    <SalesPageHeader title="Detail Sales Order" :subtitle="order ? `Rincian dan perkembangan pesanan ${order.order_number}` : 'Memuat informasi pesanan…'" :breadcrumbs="[{ label: 'Sales' }, { label: 'Sales Orders', to: '/sales/orders' }, { label: 'Detail' }]">
      <template #actions><PrintDocumentButton :renderer="renderSalesDocument" v-if="order" :document="printDocument" purpose="document" label="Cetak SO" /><BaseButton variant="secondary" :disabled="loading" @click="router.push('/sales/orders')">Kembali ke daftar</BaseButton><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton></template>
    </SalesPageHeader>
    <div v-if="error" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
    <div v-if="loading && !order" class="rounded-2xl border border-slate-200 bg-white px-5 py-16 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">Memuat detail pesanan…</div>
    <template v-if="order">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Sales Order</p><h2 class="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{{ order.order_number }}</h2><p class="mt-1 text-sm text-slate-500">Dibuat pada {{ order.order_date }}</p></div>
          <SalesStatusBadge :status="order.status" />
        </div>
        <div class="mt-6 grid gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-4">
          <div><p class="text-xs text-slate-500">Pelanggan</p><p class="mt-1 font-medium text-slate-900 dark:text-white">{{ order.customer_name || ('Pelanggan #' + order.customer_id) }}</p></div>
          <div><p class="text-xs text-slate-500">Lokasi stok</p><p class="mt-1 font-medium text-slate-900 dark:text-white">{{ order.location_name || ('Lokasi #' + order.location_id) }}</p></div>
          <div><p class="text-xs text-slate-500">Tanggal pengiriman diminta</p><p class="mt-1 font-medium text-slate-900 dark:text-white">{{ order.requested_delivery_date || 'Belum ditentukan' }}</p></div>
          <div><p class="text-xs text-slate-500">Jumlah baris item</p><p class="mt-1 font-medium text-slate-900 dark:text-white">{{ order.items?.length ?? 0 }} item</p></div>
        </div>
        <div class="mt-6 grid gap-3 sm:grid-cols-3">
          <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60"><p class="text-xs text-slate-500">Nilai pesanan</p><p class="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{{ money(order.total_amount) }}</p></div>
          <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60"><p class="text-xs text-slate-500">Nilai terpenuhi</p><p class="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{{ money(order.fulfilled_amount) }}</p></div>
          <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60"><p class="text-xs text-slate-500">Sisa nilai</p><p class="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{{ money(Math.max(0, Number(order.total_amount) - Number(order.fulfilled_amount))) }}</p></div>
        </div>
        <div class="mt-5"><div class="mb-2 flex justify-between text-xs"><span class="font-medium text-slate-600 dark:text-slate-300">Progres pemenuhan</span><span class="tabular-nums text-slate-500">{{ order.total_amount > 0 ? Math.min(100, Math.round(Number(order.fulfilled_amount) / Number(order.total_amount) * 100)) : 0 }}%</span></div><div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div class="h-full rounded-full bg-primary-600 transition-all" :style="{ width: `${order.total_amount > 0 ? Math.min(100, Math.max(0, Number(order.fulfilled_amount) / Number(order.total_amount) * 100)) : 0}%` }" /></div></div>
        <div v-if="order.notes" class="mt-5 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800"><p class="text-xs font-medium text-slate-500">Catatan pesanan</p><p class="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{{ order.notes }}</p></div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
        <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold text-slate-900 dark:text-white">Rincian item pesanan</h2><p class="mt-1 text-xs text-slate-500">Kuantitas pesanan dibandingkan dengan kuantitas yang telah dipenuhi.</p></div>
        <div class="overflow-x-auto"><table class="w-full min-w-[760px] text-sm">
          <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400"><tr><th class="px-5 py-3 text-left">Produk</th><th class="px-5 py-3 text-right">Pesanan</th><th class="px-5 py-3 text-right">Terpenuhi</th><th class="px-5 py-3 text-right">Sisa</th><th class="px-5 py-3 text-right">Harga satuan</th><th class="px-5 py-3 text-right">Subtotal</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in order.items ?? []" :key="item.id"><td class="px-5 py-4 font-medium text-slate-800 dark:text-slate-200">{{ item.product_name || ('Produk #' + item.product_id) }}<p class="mt-0.5 text-xs text-slate-400">{{ item.sku || ('Item #' + item.id) }}</p></td><td class="px-5 py-4 text-right tabular-nums">{{ item.quantity }}</td><td class="px-5 py-4 text-right tabular-nums">{{ item.fulfilled_quantity }}</td><td class="px-5 py-4 text-right font-medium tabular-nums">{{ Math.max(0, Number(item.quantity) - Number(item.fulfilled_quantity)) }}</td><td class="px-5 py-4 text-right tabular-nums">{{ money(item.unit_price) }}</td><td class="px-5 py-4 text-right font-semibold tabular-nums">{{ money(item.subtotal) }}</td></tr>
            <tr v-if="!order.items?.length"><td colspan="6" class="px-5 py-12 text-center text-sm text-slate-500">Tidak ada rincian item pada pesanan ini.</td></tr>
          </tbody>
        </table></div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h2 class="font-semibold text-slate-900 dark:text-white">Jejak persetujuan</h2><p class="mt-1 text-xs text-slate-500">Catatan keputusan dan perubahan status pesanan.</p>
        <div v-if="order.approvals?.length" class="mt-5 space-y-4">
          <div v-for="(event, index) in order.approvals" :key="event.id" class="relative flex gap-3">
            <div class="flex w-6 shrink-0 justify-center"><span class="mt-1.5 h-2.5 w-2.5 rounded-full bg-primary-500 ring-4 ring-primary-50 dark:ring-primary-950" /><span v-if="index < order.approvals.length - 1" class="absolute bottom-0 left-[11px] top-5 w-px bg-slate-200 dark:bg-slate-800" /></div>
            <div class="min-w-0 flex-1 pb-3"><div class="flex flex-wrap items-center justify-between gap-2"><p class="text-sm font-semibold capitalize text-slate-800 dark:text-slate-200">{{ event.action }}</p><time class="text-xs text-slate-400">{{ event.created_at }}</time></div><p class="mt-1 text-xs text-slate-500">Operator #{{ event.actor_id }}</p><p v-if="event.notes" class="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-950/60 dark:text-slate-300">{{ event.notes }}</p></div>
          </div>
        </div>
        <p v-else class="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-950/60">Belum ada riwayat persetujuan.</p>
      </section>
      <div v-if="['approved','partially_fulfilled'].includes(order.status)" class="flex justify-end"><BaseButton @click="router.push('/sales/fulfillment')">Lanjut ke Fulfillment</BaseButton></div>
    </template>
  </section>
</template>