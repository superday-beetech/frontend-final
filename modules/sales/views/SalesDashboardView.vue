<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { salesOrderService } from '../services/salesOrderService'
import { salesFulfillmentService, salesInvoiceService } from '../services/salesWorkflowService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import SalesPageHeader from '../components/shared/SalesPageHeader.vue'
import SalesMetricCard from '../components/shared/SalesMetricCard.vue'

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
  <section class="mx-auto w-full max-w-[1600px] space-y-6 p-4 sm:p-6">
    <SalesPageHeader
      title="Sales Dashboard"
      subtitle="Pantau pesanan pelanggan, pemenuhan barang, penagihan, dan penerimaan pembayaran dalam satu alur."
      :breadcrumbs="[{ label: 'Sales' }, { label: 'Dashboard' }]"
    >
      <template #actions>
        <BaseButton variant="secondary" :disabled="loading" @click="load">{{ loading ? 'Memuat…' : 'Muat ulang' }}</BaseButton>
        <BaseButton @click="router.push('/sales/orders/new')">Buat Sales Order</BaseButton>
      </template>
    </SalesPageHeader>

    <div v-if="error" role="alert" class="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
      <span class="font-semibold">Data belum tersedia.</span><span>{{ error }}</span>
    </div>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <SalesMetricCard label="Total pesanan" :value="orderCount.toLocaleString('id-ID')" hint="Seluruh Sales Order" />
      <SalesMetricCard label="Menunggu persetujuan" :value="pendingOrders.toLocaleString('id-ID')" hint="Pesanan berstatus draft" tone="warning" />
      <SalesMetricCard label="Dokumen fulfillment" :value="fulfillmentCount.toLocaleString('id-ID')" hint="Riwayat pemenuhan barang" />
      <SalesMetricCard label="Nilai invoice" :value="money(revenue)" hint="Total invoice yang tercatat" tone="primary" />
      <SalesMetricCard label="Piutang terbuka" :value="money(outstanding)" :hint="`Invoice terbuka: ${invoiceSummary.open_count}`" tone="warning" />
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-white">Siklus operasional Sales</h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Setiap tahap meneruskan dokumen ke proses berikutnya tanpa mengulang pencatatan.</p>
        </div>
        <span class="w-fit rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">Order to cash</span>
      </div>
      <div class="mt-6 grid gap-3 md:grid-cols-5">
        <div v-for="(step, index) in [
          { title: 'Sales Order', description: 'Buat pesanan dan minta persetujuan', route: '/sales/orders' },
          { title: 'Persetujuan', description: 'Validasi pesanan dan reservasi stok', route: '/sales/orders/approvals' },
          { title: 'Fulfillment', description: 'Penuhi barang sesuai kuantitas', route: '/sales/fulfillment' },
          { title: 'Sales Invoice', description: 'Bentuk tagihan dari pemenuhan', route: '/sales/invoices' },
          { title: 'Pembayaran', description: 'Terima dan alokasikan pembayaran', route: '/finance/customer-payments' },
        ]" :key="step.title" class="relative">
          <button type="button" class="group h-full w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-primary-300 hover:bg-primary-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-primary-700 dark:hover:bg-primary-950/20" @click="router.push(step.route)">
            <div class="flex items-center justify-between">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">{{ index + 1 }}</span>
              <span class="text-xs text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary-600">→</span>
            </div>
            <h3 class="mt-4 text-sm font-semibold text-slate-900 dark:text-white">{{ step.title }}</h3>
            <p class="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{{ step.description }}</p>
          </button>
        </div>
      </div>
    </section>

    <section class="grid gap-4 lg:grid-cols-2">
      <div class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between gap-3">
          <div><h2 class="font-semibold text-slate-900 dark:text-white">Kelola pesanan</h2><p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Pantau status dan tindak lanjuti permintaan pelanggan.</p></div>
          <BaseButton variant="secondary" size="sm" @click="router.push('/sales/orders')">Lihat pesanan</BaseButton>
        </div>
        <div class="mt-4 flex flex-wrap gap-2">
          <BaseButton @click="router.push('/sales/orders/new')">Buat pesanan</BaseButton>
          <BaseButton variant="secondary" @click="router.push('/sales/orders/approvals')">Persetujuan</BaseButton>
          <BaseButton variant="secondary" @click="router.push('/sales/orders/history')">Riwayat</BaseButton>
        </div>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between gap-3">
          <div><h2 class="font-semibold text-slate-900 dark:text-white">Pemenuhan & penagihan</h2><p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Lanjutkan pesanan yang disetujui sampai menjadi piutang dan pembayaran.</p></div>
          <BaseButton variant="secondary" size="sm" @click="router.push('/sales/invoices')">Lihat invoice</BaseButton>
        </div>
        <div class="mt-4 flex flex-wrap gap-2">
          <BaseButton variant="secondary" @click="router.push('/sales/fulfillment')">Proses fulfillment</BaseButton>
          <BaseButton variant="secondary" @click="router.push('/sales/fulfillment/deliveries')">Riwayat pengiriman</BaseButton>
          <BaseButton variant="secondary" @click="router.push('/finance/customer-payments')">Pembayaran pelanggan</BaseButton>
        </div>
      </div>
    </section>
  </section>
</template>