<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { salesOrderService, type SalesOrder } from '../services/salesOrderService'
import { salesFulfillmentService } from '../services/salesWorkflowService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'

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
  <section class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div><p class="text-sm font-medium text-primary-600">Sales</p><h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Fulfillment</h1><p class="mt-1 text-sm text-gray-500">Penuhi barang berdasarkan stok yang sudah direservasi. Posting akan mengurangi stok dan membentuk Sales Invoice.</p></div>
      <div class="flex gap-2"><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton><BaseButton variant="secondary" @click="router.push('/sales/fulfillment/deliveries')">Riwayat Pengiriman</BaseButton></div>
    </header>
    <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
    <section class="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <h2 class="font-semibold text-gray-900 dark:text-white">Pesanan siap dipenuhi</h2>
      <p class="mt-1 text-xs text-gray-500">Hanya Sales Order yang sudah disetujui dan memiliki reservasi aktif.</p>
      <div class="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
        <div v-for="order in orders" :key="order.id" class="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div><div class="font-semibold text-gray-900 dark:text-white">{{ order.order_number }}</div><div class="text-xs text-gray-500">{{ order.order_date }} · Pelanggan #{{ order.customer_id }}</div><div class="mt-1 text-sm text-gray-600 dark:text-gray-300">{{ money(order.total_amount) }} · {{ order.status === 'approved' ? 'Disetujui' : 'Dipenuhi sebagian' }}</div></div>
          <BaseButton size="sm" @click="openOrder(order)">Proses fulfillment</BaseButton>
        </div>
        <div v-if="!loading && orders.length === 0" class="py-8 text-center text-sm text-gray-500">Tidak ada pesanan yang menunggu pemenuhan.</div>
      </div>
    </section>
    <section class="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div class="border-b border-gray-200 px-4 py-3 font-semibold dark:border-gray-700">Riwayat fulfillment</div>
      <div class="overflow-x-auto"><table class="w-full min-w-[600px] text-left text-sm"><thead class="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-800"><tr><th class="px-4 py-3">Nomor</th><th class="px-4 py-3">Sales Order</th><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Status</th></tr></thead><tbody class="divide-y divide-gray-100 dark:divide-gray-800"><tr v-for="row in rows" :key="row.id"><td class="px-4 py-3 font-medium">{{ row.fulfillment_number }}</td><td class="px-4 py-3">#{{ row.sales_order_id }}</td><td class="px-4 py-3">{{ row.fulfilled_at }}</td><td class="px-4 py-3">{{ row.status }}</td></tr><tr v-if="!loading && rows.length===0"><td colspan="4" class="px-4 py-8 text-center text-slate-500">Belum ada fulfillment.</td></tr></tbody></table></div>
      <div class="p-4"><TablePaginationBar :current-page="page" :total-pages="lastPage" :total-items="total" :per-page="perPage" :loading="loading" item-label="fulfillment" @update:page="changePage" @update:per-page="(value) => { perPage = value; page = 1; void load() }" /></div>
    </section>
    <BaseModal :open="modalOpen" title="Proses Fulfillment" :description="selected?.order_number ?? ''" max-width="xl" :busy="saving" @close="modalOpen = false">
      <div class="space-y-3">
        <p class="text-sm text-slate-500">Masukkan kuantitas yang benar-benar dipenuhi. Nilai akan menjadi dasar invoice untuk pengiriman ini.</p>
        <BaseInput v-model="dueDate" label="Jatuh tempo invoice (opsional)" type="date" />
        <div v-for="line in lines" :key="line.sales_order_item_id" class="grid grid-cols-[1fr_130px] items-center gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <div><div class="font-medium text-slate-800 dark:text-white">Produk #{{ line.product_id }}</div><div class="text-xs text-slate-500">Pesanan {{ line.ordered }} · Sudah dipenuhi {{ line.fulfilled }} · Sisa {{ line.ordered-line.fulfilled }}</div><div class="text-xs text-slate-500">{{ money(line.unit_price) }}/unit</div></div>
          <BaseInput v-model.number="line.quantity" type="number" label="Dipenuhi" :min="0" :max="line.ordered-line.fulfilled" step="0.001" />
        </div>
        <div class="flex justify-between border-t border-slate-200 pt-3 text-sm dark:border-slate-700"><span>Nilai barang</span><strong>{{ money(fulfillmentValue) }}</strong></div>
      </div>
      <template #footer><BaseButton variant="secondary" :disabled="saving" @click="modalOpen=false">Tutup</BaseButton><BaseButton :loading="saving" @click="postFulfillment">Posting & Buat Invoice</BaseButton></template>
    </BaseModal>
  </section>
</template>
