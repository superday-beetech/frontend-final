<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { salesOrderService, type SalesOrder, type SalesOrderStatus } from '../services/salesOrderService'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import TableRowActionMenu from '@/shared/components/ui/data/TableRowActionMenu.vue'
import type { TableRowAction } from '@/shared/components/ui/data/tableRowAction'
import SalesPageHeader from '../components/shared/SalesPageHeader.vue'
import SalesStatusBadge from '../components/shared/SalesStatusBadge.vue'

defineOptions({ name: 'SalesOrdersView' })

const router = useRouter()
const route = useRoute()
const pageTitle = computed(() => route.path.endsWith('/approvals') ? 'Persetujuan Pesanan' : route.path.endsWith('/history') ? 'Riwayat Pesanan' : 'Daftar Pesanan')
const rows = ref<SalesOrder[]>([])
const loading = ref(false)
const errorMessage = ref('')
const search = ref('')
const status = ref<SalesOrderStatus | ''>('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const lastPage = ref(1)
const busyId = ref<number | null>(null)
const actionDialogOpen = ref(false)
const pendingOrder = ref<SalesOrder | null>(null)
const pendingAction = ref<'approve' | 'reject' | 'cancel'>('approve')
const actionReason = ref('')

const statuses: Array<{ value: SalesOrderStatus | ''; label: string }> = [
  { value: '', label: 'Semua status' },
  { value: 'draft', label: 'Draft' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'partially_fulfilled', label: 'Dipenuhi sebagian' },
  { value: 'fulfilled', label: 'Selesai dipenuhi' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
]
const statusOptions = statuses.map((item) => ({ label: item.label, value: item.value }))

function money(value: number | string): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
}
async function load(): Promise<void> {
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await salesOrderService.list({ page: page.value, per_page: perPage.value, search: search.value || undefined, status: status.value })
    rows.value = result.items ?? []
    total.value = result.pagination?.total ?? rows.value.length
    lastPage.value = Math.max(1, result.pagination?.last_page ?? 1)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Gagal memuat Sales Order.'
  } finally {
    loading.value = false
  }
}
function orderActions(order: SalesOrder): TableRowAction[] {
  const actions: TableRowAction[] = [{ key: 'detail', label: 'Lihat detail' }]
  if (order.status === 'draft') {
    actions.push({ key: 'approve', label: 'Setujui' }, { key: 'reject', label: 'Tolak', danger: true })
  }
  if (['draft', 'approved', 'partially_fulfilled'].includes(order.status)) {
    actions.push({ key: 'cancel', label: 'Batalkan', danger: true })
  }
  return actions
}
function handleOrderRowAction(order: SalesOrder, action: string): void {
  if (action === 'detail') router.push(`/sales/orders/${order.id}`)
  else if (action === 'approve' || action === 'reject' || action === 'cancel') runAction(order, action)
}

function runAction(order: SalesOrder, action: 'approve' | 'reject' | 'cancel'): void {
  errorMessage.value = ''
  pendingOrder.value = order
  pendingAction.value = action
  actionReason.value = ''
  actionDialogOpen.value = true
}

async function confirmOrderAction(): Promise<void> {
  const order = pendingOrder.value
  if (!order || busyId.value !== null) return
  if (pendingAction.value !== 'approve' && !actionReason.value.trim()) {
    errorMessage.value = 'Alasan penolakan atau pembatalan wajib diisi.'
    return
  }
  busyId.value = order.id
  errorMessage.value = ''
  try {
    if (pendingAction.value === 'approve') await salesOrderService.approve(order.id)
    else if (pendingAction.value === 'reject') await salesOrderService.reject(order.id, actionReason.value.trim())
    else await salesOrderService.cancel(order.id, actionReason.value.trim())
    actionDialogOpen.value = false
    await load()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Aksi Sales Order gagal.'
  } finally {
    busyId.value = null
  }
}

function applySearch(): void { page.value = 1; void load() }
function goToPage(next: number): void { page.value = next; void load() }

watch(() => route.path, (path) => {
  status.value = path.endsWith('/approvals') ? 'draft' : ''
  page.value = 1
  void load()
})
onMounted(() => {
  status.value = route.path.endsWith('/approvals') ? 'draft' : ''
  void load()
})
</script>

<template>
  <section class="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">
    <SalesPageHeader
      :title="pageTitle"
      subtitle="Kelola pesanan pelanggan dari draft, persetujuan, sampai pemenuhan. Persetujuan akan memicu reservasi stok sesuai kebijakan persediaan."
      :breadcrumbs="[{ label: 'Sales' }, { label: 'Sales Orders' }, { label: pageTitle }]"
    >
      <template #actions>
        <BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton>
        <BaseButton @click="router.push('/sales/orders/new')">Buat Sales Order</BaseButton>
      </template>
    </SalesPageHeader>

    <div class="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[minmax(0,1fr)_220px_auto_auto]">
      <BaseInput v-model="search" type="search" placeholder="Cari nomor pesanan, pelanggan, atau catatan…" size="md" @keyup.enter="applySearch" />
      <BaseSelect v-model="status" :options="statusOptions" label="Status pesanan" placeholder="Semua status" :clearable="false" @update:model-value="applySearch" />
      <BaseButton class="self-end" :disabled="loading" @click="applySearch">Terapkan</BaseButton>
      <BaseButton class="self-end" variant="ghost" :disabled="loading && !search && !status" @click="search = ''; status = ''; applySearch()">Reset</BaseButton>
    </div>

    <div v-if="errorMessage" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ errorMessage }}</div>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div><h2 class="text-sm font-semibold text-slate-900 dark:text-white">Daftar pesanan</h2><p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{{ total.toLocaleString('id-ID') }} pesanan ditemukan</p></div>
        <span v-if="loading" class="text-xs text-slate-400">Memuat data…</span>
      </div>

      <div class="hidden overflow-x-auto md:block">
        <table class="w-full min-w-[900px] text-left text-sm">
          <thead class="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
            <tr><th class="px-5 py-3">Nomor pesanan</th><th class="px-5 py-3">Pelanggan</th><th class="px-5 py-3">Tanggal</th><th class="px-5 py-3 text-right">Total</th><th class="px-5 py-3">Status</th><th class="px-5 py-3 text-right">Tindakan</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="order in rows" :key="order.id" class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <td class="px-5 py-4"><button type="button" class="font-semibold text-primary-700 hover:underline dark:text-primary-300" @click="router.push(`/sales/orders/${order.id}`)">{{ order.order_number }}</button><p class="mt-1 text-xs text-slate-400">SO · #{{ order.id }}</p></td>
              <td class="px-5 py-4 text-slate-700 dark:text-slate-300">{{ order.customer_name || ('Pelanggan #' + order.customer_id) }}</td>
              <td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ order.order_date }}</td>
              <td class="px-5 py-4 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{{ money(order.total_amount) }}</td>
              <td class="px-5 py-4"><SalesStatusBadge :status="order.status" /></td>
              <td class="px-5 py-4"><div class="flex justify-end"><TableRowActionMenu :actions="orderActions(order)" :disabled="busyId === order.id" @select="action => handleOrderRowAction(order, action)" /></div></td>
            </tr>
            <tr v-if="!loading && rows.length === 0"><td colspan="6" class="px-5 py-16 text-center"><p class="font-medium text-slate-700 dark:text-slate-200">Belum ada pesanan</p><p class="mt-1 text-sm text-slate-500">Ubah filter atau buat Sales Order baru.</p><BaseButton class="mt-4" size="sm" @click="router.push('/sales/orders/new')">Buat Sales Order</BaseButton></td></tr>
            <tr v-if="loading && rows.length === 0"><td colspan="6" class="px-5 py-16 text-center text-sm text-slate-500">Memuat daftar pesanan…</td></tr>
          </tbody>
        </table>
      </div>

      <div class="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
        <article v-for="order in rows" :key="order.id" class="space-y-3 p-4">
          <div class="flex items-start justify-between gap-3"><div class="min-w-0"><button type="button" class="truncate text-left font-semibold text-primary-700 dark:text-primary-300" @click="router.push(`/sales/orders/${order.id}`)">{{ order.order_number }}</button><p class="mt-1 text-xs text-slate-500">{{ order.order_date }} · Pelanggan #{{ order.customer_id }}</p></div><SalesStatusBadge :status="order.status" size="sm" /></div>
          <p class="text-base font-semibold tabular-nums text-slate-900 dark:text-white">{{ money(order.total_amount) }}</p>
          <div class="flex flex-wrap gap-2">
            <BaseButton v-if="order.status === 'draft'" size="sm" :loading="busyId === order.id" @click="runAction(order, 'approve')">Setujui</BaseButton>
            <BaseButton v-if="order.status === 'draft'" variant="secondary" size="sm" :disabled="busyId === order.id" @click="runAction(order, 'reject')">Tolak</BaseButton>
            <BaseButton v-if="['draft','approved','partially_fulfilled'].includes(order.status)" variant="danger" size="sm" :disabled="busyId === order.id" @click="runAction(order, 'cancel')">Batalkan</BaseButton>
            <BaseButton variant="ghost" size="sm" @click="router.push(`/sales/orders/${order.id}`)">Lihat detail</BaseButton>
          </div>
        </article>
        <div v-if="!loading && rows.length === 0" class="px-4 py-12 text-center text-sm text-slate-500">Tidak ada pesanan untuk filter ini.</div>
      </div>

      <div class="border-t border-slate-200 p-4 dark:border-slate-800 sm:px-5">
        <TablePaginationBar :current-page="page" :total-pages="lastPage" :total-items="total" :per-page="perPage" :loading="loading" item-label="pesanan" @update:page="goToPage" @update:per-page="(value) => { perPage = value; page = 1; void load() }" />
      </div>
    </section>

    <BaseModal :open="actionDialogOpen" :title="pendingAction === 'approve' ? 'Setujui Sales Order' : pendingAction === 'reject' ? 'Tolak Sales Order' : 'Batalkan Sales Order'" :description="pendingOrder ? pendingOrder.order_number : ''" max-width="md" centered :busy="busyId !== null" @close="actionDialogOpen = false">
      <div class="space-y-4">
        <div v-if="errorMessage" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ errorMessage }}</div>
        <div v-if="pendingAction === 'approve'" class="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
          <p class="font-semibold">Konfirmasi persetujuan</p><p class="mt-1 leading-6">Pesanan akan disetujui dan sistem akan mencoba melakukan reservasi stok sesuai item pesanan. Persetujuan tidak sama dengan pengeluaran barang.</p>
        </div>
        <div v-else><p class="text-sm leading-6 text-slate-600 dark:text-slate-300">Alasan wajib dicatat agar keputusan dapat ditelusuri dalam riwayat pesanan.</p><BaseTextarea v-model="actionReason" class="mt-3" label="Alasan" :rows="3" :required="true" placeholder="Tuliskan alasan yang jelas…" /></div>
      </div>
      <template #footer>
        <BaseButton variant="secondary" :disabled="busyId !== null" @click="actionDialogOpen = false">Kembali</BaseButton>
        <BaseButton :variant="pendingAction === 'reject' || pendingAction === 'cancel' ? 'danger' : 'primary'" :loading="busyId !== null" :disabled="pendingAction !== 'approve' && !actionReason.trim()" @click="confirmOrderAction">{{ pendingAction === 'approve' ? 'Setujui & reservasi' : pendingAction === 'reject' ? 'Tolak pesanan' : 'Batalkan pesanan' }}</BaseButton>
      </template>
    </BaseModal>
  </section>
</template>