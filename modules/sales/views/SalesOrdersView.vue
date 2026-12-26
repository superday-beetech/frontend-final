<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { salesOrderService, type SalesOrder, type SalesOrderStatus } from '../services/salesOrderService'

defineOptions({ name: 'SalesOrdersView' })

const router = useRouter()
const rows = ref<SalesOrder[]>([])
const loading = ref(false)
const errorMessage = ref('')
const search = ref('')
const status = ref<SalesOrderStatus | ''>('')
const page = ref(1)
const perPage = 20
const total = ref(0)
const lastPage = ref(1)
const busyId = ref<number | null>(null)

const statuses: Array<{ value: SalesOrderStatus | ''; label: string }> = [
  { value: '', label: 'Semua status' },
  { value: 'draft', label: 'Draft' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'partially_fulfilled', label: 'Dipenuhi sebagian' },
  { value: 'fulfilled', label: 'Selesai dipenuhi' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
]
const canPrevious = computed(() => page.value > 1)
const canNext = computed(() => page.value < lastPage.value)

function statusLabel(value: string): string {
  return statuses.find((item) => item.value === value)?.label ?? value
}
function money(value: number | string): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
}
async function load(): Promise<void> {
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await salesOrderService.list({ page: page.value, per_page: perPage, search: search.value || undefined, status: status.value })
    rows.value = result.items ?? []
    total.value = result.pagination?.total ?? rows.value.length
    lastPage.value = Math.max(1, result.pagination?.last_page ?? 1)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Gagal memuat Sales Order.'
  } finally {
    loading.value = false
  }
}
async function runAction(order: SalesOrder, action: 'approve' | 'reject' | 'cancel'): Promise<void> {
  if (busyId.value !== null) return
  let reason = ''
  if (action !== 'approve') {
    reason = window.prompt(action === 'reject' ? 'Alasan penolakan:' : 'Alasan pembatalan:')?.trim() ?? ''
    if (!reason) return
  } else if (!window.confirm(\`Setujui \${order.order_number} dan reservasi stoknya?\`)) return
  busyId.value = order.id
  try {
    if (action === 'approve') await salesOrderService.approve(order.id)
    else if (action === 'reject') await salesOrderService.reject(order.id, reason)
    else await salesOrderService.cancel(order.id, reason)
    await load()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Aksi Sales Order gagal.'
  } finally {
    busyId.value = null
  }
}
function applySearch(): void { page.value = 1; void load() }
function goToPage(next: number): void { page.value = next; void load() }

onMounted(load)
</script>

<template>
  <section class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="text-sm font-medium text-primary-600">Sales</p>
        <h1 class="text-2xl font-semibold tracking-tight text-gray-900 dark:text-white">Sales Orders</h1>
        <p class="mt-1 text-sm text-gray-500">Pesanan tidak langsung, persetujuan, dan reservasi stok.</p>
      </div>
      <div class="flex gap-2"><button type="button" class="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 dark:border-gray-600 dark:text-gray-200" @click="load">Muat ulang</button><button type="button" class="rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700" @click="router.push('/sales/orders/new')">Buat Sales Order</button></div>
    </header>

    <div class="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900 sm:grid-cols-[1fr_220px_auto]">
      <input v-model="search" type="search" placeholder="Cari nomor pesanan atau catatan..." class="min-w-0 rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-600" @keyup.enter="applySearch">
      <select v-model="status" class="rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm dark:border-gray-600" @change="applySearch">
        <option v-for="item in statuses" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
      <button type="button" class="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-800" @click="applySearch">Terapkan</button>
    </div>

    <div v-if="errorMessage" role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{{ errorMessage }}</div>

    <div class="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div class="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
        <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ total }} pesanan</span>
        <button type="button" class="text-sm font-medium text-primary-600 hover:text-primary-700" :disabled="loading" @click="load">Muat ulang</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[850px] text-left text-sm">
          <thead class="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            <tr><th class="px-4 py-3">Nomor / Tanggal</th><th class="px-4 py-3">Pelanggan</th><th class="px-4 py-3 text-right">Total</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Tindakan</th></tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="order in rows" :key="order.id" class="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
              <td class="px-4 py-3"><div class="font-semibold text-gray-900 dark:text-white">{{ order.order_number }}</div><div class="mt-1 text-xs text-gray-500">{{ order.order_date }}</div></td>
              <td class="px-4 py-3 text-gray-600 dark:text-gray-300">#{{ order.customer_id }}</td>
              <td class="px-4 py-3 text-right font-medium tabular-nums text-gray-900 dark:text-white">{{ money(order.total_amount) }}</td>
              <td class="px-4 py-3"><span class="inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">{{ statusLabel(order.status) }}</span></td>
              <td class="px-4 py-3"><div class="flex justify-end gap-2">
                <button v-if="order.status === 'draft'" type="button" class="rounded-md bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50" :disabled="busyId === order.id" @click="runAction(order, 'approve')">Setujui & Reservasi</button>
                <button v-if="order.status === 'draft'" type="button" class="rounded-md border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-700 disabled:opacity-50 dark:border-amber-800 dark:text-amber-300" :disabled="busyId === order.id" @click="runAction(order, 'reject')">Tolak</button>
                <button v-if="['draft','approved','partially_fulfilled'].includes(order.status)" type="button" class="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 disabled:opacity-50 dark:border-red-900 dark:text-red-300" :disabled="busyId === order.id" @click="runAction(order, 'cancel')">Batalkan</button>
                <button type="button" class="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 dark:border-gray-600 dark:text-gray-300" @click="router.push(\`/sales/orders/\${order.id}\`)">Detail</button>
              </div></td>
            </tr>
            <tr v-if="!loading && rows.length === 0"><td colspan="5" class="px-4 py-12 text-center text-sm text-gray-500">Belum ada Sales Order untuk filter ini.</td></tr>
            <tr v-if="loading"><td colspan="5" class="px-4 py-12 text-center text-sm text-gray-500">Memuat Sales Order...</td></tr>
          </tbody>
        </table>
      </div>
      <footer class="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-sm dark:border-gray-700">
        <span class="text-gray-500">Halaman {{ page }} dari {{ lastPage }}</span>
        <div class="flex gap-2"><button class="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-40 dark:border-gray-600" :disabled="!canPrevious || loading" @click="goToPage(page - 1)">Sebelumnya</button><button class="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-40 dark:border-gray-600" :disabled="!canNext || loading" @click="goToPage(page + 1)">Berikutnya</button></div>
      </footer>
    </div>
  </section>
</template>
