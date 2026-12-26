<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { salesOrderService, type SalesOrder } from '../services/salesOrderService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

defineOptions({ name: 'SalesOrderDetailView' })
const route = useRoute()
const router = useRouter()
const order = ref<SalesOrder | null>(null)
const loading = ref(false)
const error = ref('')
const money = (v: number | string) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(v) || 0)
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
  <section class="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
    <header class="flex items-start justify-between gap-3"><div><p class="text-sm font-medium text-primary-600">Sales / Sales Orders</p><h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Detail Pesanan</h1></div><BaseButton variant="secondary" @click="router.push('/sales/orders')">Kembali</BaseButton></header>
    <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{{ error }}</div>
    <div v-if="loading" class="rounded-xl border p-8 text-center text-sm text-slate-500">Memuat detail...</div>
    <template v-if="order">
      <section class="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-3">
        <div><p class="text-xs text-slate-500">Nomor pesanan</p><p class="mt-1 font-semibold text-slate-900 dark:text-white">{{ order.order_number }}</p></div>
        <div><p class="text-xs text-slate-500">Pelanggan</p><p class="mt-1 font-semibold">#{{ order.customer_id }}</p></div>
        <div><p class="text-xs text-slate-500">Status</p><p class="mt-1 font-semibold">{{ order.status }}</p></div>
        <div><p class="text-xs text-slate-500">Tanggal pesanan</p><p class="mt-1">{{ order.order_date }}</p></div>
        <div><p class="text-xs text-slate-500">Tanggal pengiriman diminta</p><p class="mt-1">{{ order.requested_delivery_date || '—' }}</p></div>
        <div><p class="text-xs text-slate-500">Lokasi stok</p><p class="mt-1">#{{ order.location_id }}</p></div>
        <div><p class="text-xs text-slate-500">Total pesanan</p><p class="mt-1 font-semibold">{{ money(order.total_amount) }}</p></div>
        <div><p class="text-xs text-slate-500">Nilai terpenuhi</p><p class="mt-1 font-semibold">{{ money(order.fulfilled_amount) }}</p></div>
        <div><p class="text-xs text-slate-500">Catatan</p><p class="mt-1">{{ order.notes || '—' }}</p></div>
      </section>
      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div class="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">Rincian item</div>
        <div class="overflow-x-auto"><table class="w-full min-w-[650px] text-sm"><thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th class="px-4 py-3 text-left">Produk</th><th class="px-4 py-3 text-right">Pesanan</th><th class="px-4 py-3 text-right">Terpenuhi</th><th class="px-4 py-3 text-right">Sisa</th><th class="px-4 py-3 text-right">Harga</th><th class="px-4 py-3 text-right">Subtotal</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="item in order.items ?? []" :key="item.id"><td class="px-4 py-3">#{{ item.product_id }}</td><td class="px-4 py-3 text-right">{{ item.quantity }}</td><td class="px-4 py-3 text-right">{{ item.fulfilled_quantity }}</td><td class="px-4 py-3 text-right">{{ Number(item.quantity)-Number(item.fulfilled_quantity) }}</td><td class="px-4 py-3 text-right">{{ money(item.unit_price) }}</td><td class="px-4 py-3 text-right">{{ money(item.subtotal) }}</td></tr></tbody></table></div>
      </section>
      <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"><h2 class="font-semibold">Riwayat persetujuan</h2><div v-for="event in order.approvals ?? []" :key="event.id" class="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800"><span>{{ event.action }} · {{ event.notes || '—' }}</span><span class="text-xs text-slate-500">{{ event.created_at }}</span></div><p v-if="!order.approvals?.length" class="py-3 text-sm text-slate-500">Belum ada riwayat tindakan.</p></section>
      <div v-if="['approved','partially_fulfilled'].includes(order.status)" class="flex justify-end"><BaseButton @click="router.push('/sales/fulfillment')">Lanjut ke Fulfillment</BaseButton></div>
    </template>
  </section>
</template>
