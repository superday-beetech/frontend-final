<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { salesOrderService, type SalesOrder } from '../services/salesOrderService'
import { salesFulfillmentService } from '../services/salesWorkflowService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import SalesPageHeader from '../components/shared/SalesPageHeader.vue'
import SalesStatusBadge from '../components/shared/SalesStatusBadge.vue'

defineOptions({ name: 'SalesFulfillmentView' })
const router = useRouter()
interface FulfillmentLine { sales_order_item_id: number; product_id: number; ordered: number; fulfilled: number; quantity: number; unit_price: number }
const orders = ref<SalesOrder[]>([])
const rows = ref<Array<{ id: number; fulfillment_number: string; sales_order_id: number; status: string; fulfilled_at: string }>>([])
const selected = ref<SalesOrder | null>(null)
const lines = ref<FulfillmentLine[]>([])
const modalOpen = ref(false)
const loading = ref(false)
const saving = ref(false)
const fulfillmentKey = ref('')
const fulfillmentSignature = ref('')
const dueDate = ref('')
const error = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const lastPage = ref(1)
const money = (v: number | string) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(v) || 0)
const fulfillmentValue = computed(() => lines.value.reduce((sum, line) => sum + line.quantity * line.unit_price, 0))

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [orderResult, fulfillmentResult] = await Promise.all([
      salesOrderService.list({ page: 1, per_page: 100 }),
      salesFulfillmentService.list({ page: page.value, per_page: perPage.value }),
    ])
    orders.value = (orderResult.items ?? []).filter((order) => ['approved', 'partially_fulfilled'].includes(order.status))
    rows.value = fulfillmentResult.items ?? []
    total.value = fulfillmentResult.pagination?.total ?? rows.value.length
    lastPage.value = Math.max(1, fulfillmentResult.pagination?.last_page ?? 1)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal memuat data fulfillment.'
  } finally { loading.value = false }
}
async function openOrder(order: SalesOrder): Promise<void> {
  error.value = ''
  try {
    const detail = await salesOrderService.detail(order.id)
    selected.value = detail
    fulfillmentKey.value = ''
    fulfillmentSignature.value = ''
    dueDate.value = ''
    lines.value = (detail.items ?? []).map((item) => ({
      sales_order_item_id: item.id,
      product_id: item.product_id,
      ordered: Number(item.quantity),
      fulfilled: Number(item.fulfilled_quantity),
      quantity: Math.max(0, Number(item.quantity) - Number(item.fulfilled_quantity)),
      unit_price: Number(item.unit_price),
    })).filter((item) => item.quantity > 0)
    modalOpen.value = true
  } catch (e) { error.value = e instanceof Error ? e.message : 'Detail pesanan gagal dimuat.' }
}
async function postFulfillment(): Promise<void> {
  if (!selected.value || saving.value) return
  const items = lines.value.filter((line) => line.quantity > 0)
  if (!items.length || items.some((line) => !Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > line.ordered - line.fulfilled + 0.000001)) {
    error.value = 'Kuantitas pemenuhan harus positif dan tidak boleh melebihi sisa pesanan.'
    return
  }
  const signature = JSON.stringify({
    items: items.map((line) => ({ sales_order_item_id: line.sales_order_item_id, quantity: line.quantity })).sort((a, b) => a.sales_order_item_id - b.sales_order_item_id),
    due_date: dueDate.value || null,
  })
  if (signature !== fulfillmentSignature.value) {
    fulfillmentSignature.value = signature
    fulfillmentKey.value = crypto.randomUUID()
  }
  saving.value = true
  error.value = ''
  try {
    await salesFulfillmentService.create(selected.value.id, {
      idempotency_key: fulfillmentKey.value,
      due_date: dueDate.value || null,
      items: items.map((line) => ({ sales_order_item_id: line.sales_order_item_id, quantity: line.quantity })),
    })
    modalOpen.value = false
    fulfillmentKey.value = ''
    fulfillmentSignature.value = ''
    await load()
  } catch (e) { error.value = e instanceof Error ? e.message : 'Posting fulfillment gagal.' }
  finally { saving.value = false }
}
function changePage(value: number): void { page.value = value; void load() }
onMounted(load)
</script>

<template>
  <section class="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">
    <SalesPageHeader title="Fulfillment" subtitle="Penuhi barang dari Sales Order yang telah disetujui. Kuantitas yang diposting akan mengurangi stok dan membentuk Sales Invoice." :breadcrumbs="[{ label: 'Sales' }, { label: 'Fulfillment' }]">
      <template #actions><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton><BaseButton variant="secondary" @click="router.push('/sales/fulfillment/deliveries')">Riwayat pengiriman</BaseButton></template>
    </SalesPageHeader>
    <div v-if="error" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>

    <section class="rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-semibold text-slate-900 dark:text-white">Pesanan siap dipenuhi</h2><p class="mt-1 text-xs text-slate-500">Hanya pesanan disetujui atau dipenuhi sebagian yang ditampilkan.</p></div><span class="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">{{ orders.length }} pesanan</span></div></div>
      <div class="grid gap-3 p-4 sm:p-5 xl:grid-cols-2">
        <article v-for="order in orders" :key="order.id" class="rounded-xl border border-slate-200 p-4 transition hover:border-primary-200 dark:border-slate-800 dark:hover:border-primary-800">
          <div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Sales Order</p><h3 class="mt-1 truncate font-semibold text-slate-900 dark:text-white">{{ order.order_number }}</h3><p class="mt-1 text-xs text-slate-500">{{ order.order_date }} · Pelanggan #{{ order.customer_id }}</p></div><SalesStatusBadge :status="order.status" /></div>
          <div class="mt-4 flex items-end justify-between gap-3"><div><p class="text-xs text-slate-500">Nilai pesanan</p><p class="mt-1 font-semibold tabular-nums text-slate-900 dark:text-white">{{ money(order.total_amount) }}</p></div><BaseButton size="sm" @click="openOrder(order)">Proses pemenuhan</BaseButton></div>
          <p class="mt-3 text-[11px] leading-5 text-slate-500">Pastikan jumlah yang dipenuhi sesuai barang yang benar-benar disiapkan untuk pelanggan.</p>
        </article>
        <div v-if="loading && orders.length === 0" class="col-span-full rounded-xl bg-slate-50 px-4 py-12 text-center text-sm text-slate-500 dark:bg-slate-950/50">Memuat pesanan…</div>
        <div v-else-if="!loading && orders.length === 0" class="col-span-full rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center dark:border-slate-700"><p class="font-medium text-slate-700 dark:text-slate-200">Tidak ada pesanan yang perlu dipenuhi</p><p class="mt-1 text-sm text-slate-500">Pesanan akan muncul setelah disetujui.</p></div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold text-slate-900 dark:text-white">Riwayat fulfillment</h2><p class="mt-1 text-xs text-slate-500">{{ total }} dokumen pemenuhan tercatat.</p></div>
      <div class="overflow-x-auto"><table class="w-full min-w-[700px] text-left text-sm">
        <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400"><tr><th class="px-5 py-3">Nomor fulfillment</th><th class="px-5 py-3">Sales Order</th><th class="px-5 py-3">Tanggal posting</th><th class="px-5 py-3">Status</th></tr></thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="row in rows" :key="row.id" class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"><td class="px-5 py-4 font-semibold text-slate-800 dark:text-slate-200">{{ row.fulfillment_number }}</td><td class="px-5 py-4 text-slate-600 dark:text-slate-400">SO #{{ row.sales_order_id }}</td><td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ row.fulfilled_at }}</td><td class="px-5 py-4"><SalesStatusBadge :status="row.status" size="sm" /></td></tr><tr v-if="!loading && rows.length === 0"><td colspan="4" class="px-5 py-12 text-center text-sm text-slate-500">Belum ada dokumen fulfillment.</td></tr></tbody>
      </table></div>
      <div class="p-4 sm:px-5"><TablePaginationBar :current-page="page" :total-pages="lastPage" :total-items="total" :per-page="perPage" :loading="loading" item-label="dokumen" @update:page="changePage" @update:per-page="(value) => { perPage = value; page = 1; void load() }" /></div>
    </section>

    <BaseModal :open="modalOpen" title="Proses fulfillment" :description="selected?.order_number ?? ''" max-width="xl" :busy="saving" @close="modalOpen = false">
      <div class="space-y-4">
        <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
        <div class="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200"><strong>Periksa kuantitas aktual.</strong> Isi jumlah barang yang benar-benar dipenuhi. Pemenuhan parsial diperbolehkan; sisa pesanan tetap terbuka.</div>
        <BaseInput v-model="dueDate" label="Jatuh tempo invoice (opsional)" type="date" />
        <div class="space-y-3">
          <div v-for="line in lines" :key="line.sales_order_item_id" class="grid gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-[minmax(0,1fr)_150px] sm:items-center">
            <div class="min-w-0"><p class="font-semibold text-slate-800 dark:text-slate-200">Produk #{{ line.product_id }}</p><p class="mt-1 text-xs text-slate-500">Pesanan {{ line.ordered }} · Terpenuhi {{ line.fulfilled }} · Sisa {{ line.ordered-line.fulfilled }}</p><p class="mt-1 text-xs text-slate-500">{{ money(line.unit_price) }} per unit</p></div>
            <BaseInput v-model.number="line.quantity" type="number" label="Jumlah dipenuhi" :min="0" :max="line.ordered-line.fulfilled" step="0.001" />
          </div>
        </div>
        <div class="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-950/60"><span class="text-sm text-slate-500">Nilai pemenuhan ini</span><strong class="text-base tabular-nums text-slate-900 dark:text-white">{{ money(fulfillmentValue) }}</strong></div>
      </div>
      <template #footer><BaseButton variant="secondary" :disabled="saving" @click="modalOpen=false">Kembali</BaseButton><BaseButton :loading="saving" :disabled="!lines.some(line => line.quantity > 0)" @click="postFulfillment">Posting & buat invoice</BaseButton></template>
    </BaseModal>
  </section>
</template>