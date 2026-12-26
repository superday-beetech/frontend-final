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
function runAction(order: SalesOrder, action: 'approve' | 'reject' | 'cancel'): void {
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
  <section class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="text-sm font-medium text-primary-600">Sales</p>
        <h1 class="text-2xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ pageTitle }}</h1>
        <p class="mt-1 text-sm text-gray-500">Kelola pesanan pelanggan, persetujuan, dan riwayat transaksi Sales Order.</p>
      </div>
      <div class="flex gap-2"><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton><BaseButton @click="router.push('/sales/orders/new')">Buat Sales Order</BaseButton></div>
    </header>

    <div class="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900 sm:grid-cols-[1fr_220px_auto]">
      <BaseInput v-model="search" type="search" placeholder="Cari nomor pesanan atau catatan..." size="md" @keyup.enter="applySearch" />
      <BaseSelect v-model="status" :options="statusOptions" label="Status pesanan" placeholder="Semua status" :clearable="false" @update:model-value="applySearch" />
      <BaseButton variant="secondary" @click="applySearch">Terapkan</BaseButton>
    </div>

    <div v-if="errorMessage" role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{{ errorMessage }}</div>

    <div class="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div class="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
        <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ total }} pesanan</span>
        <BaseButton variant="ghost" size="sm" :disabled="loading" @click="load">Muat ulang</BaseButton>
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
                <BaseButton v-if="order.status === 'draft'" size="sm" :loading="busyId === order.id" @click="runAction(order, 'approve')">Setujui & Reservasi</BaseButton>
                <BaseButton v-if="order.status === 'draft'" variant="secondary" size="sm" :disabled="busyId === order.id" @click="runAction(order, 'reject')">Tolak</BaseButton>
                <BaseButton v-if="['draft','approved','partially_fulfilled'].includes(order.status)" variant="danger" size="sm" :disabled="busyId === order.id" @click="runAction(order, 'cancel')">Batalkan</BaseButton>
                <BaseButton variant="ghost" size="sm" @click="router.push(`/sales/orders/${order.id}`)">Detail</BaseButton>
              </div></td>
            </tr>
            <tr v-if="!loading && rows.length === 0"><td colspan="5" class="px-4 py-12 text-center text-sm text-gray-500">Belum ada Sales Order untuk filter ini.</td></tr>
            <tr v-if="loading"><td colspan="5" class="px-4 py-12 text-center text-sm text-gray-500">Memuat Sales Order...</td></tr>
          </tbody>
        </table>
      </div>
      <div class="p-4">
        <TablePaginationBar
          :current-page="page"
          :total-pages="lastPage"
          :total-items="total"
          :per-page="perPage"
          :loading="loading"
          item-label="pesanan"
          @update:page="goToPage"
          @update:per-page="(value) => { perPage = value; page = 1; void load() }"
        />
      </div>
    </div>
    <BaseModal
      :open="actionDialogOpen"
      :title="pendingAction === 'approve' ? 'Setujui Sales Order' : pendingAction === 'reject' ? 'Tolak Sales Order' : 'Batalkan Sales Order'"
      :description="pendingOrder ? pendingOrder.order_number : ''"
      max-width="md"
      centered
      :busy="busyId !== null"
      @close="actionDialogOpen = false"
    >
      <div class="space-y-3">
        <p v-if="pendingAction === 'approve'" class="text-sm text-slate-600 dark:text-slate-300">
          Pesanan akan disetujui dan sistem akan melakukan reservasi stok sesuai item pesanan.
        </p>
        <p v-else class="text-sm text-slate-600 dark:text-slate-300">
          Berikan alasan agar keputusan penolakan atau pembatalan tercatat dalam riwayat transaksi.
        </p>
        <BaseTextarea
          v-if="pendingAction !== 'approve'"
          v-model="actionReason"
          label="Alasan"
          :rows="3"
          :required="true"
          placeholder="Tuliskan alasan..."
        />
      </div>
      <template #footer>
        <BaseButton variant="secondary" :disabled="busyId !== null" @click="actionDialogOpen = false">Kembali</BaseButton>
        <BaseButton
          :variant="pendingAction === 'reject' || pendingAction === 'cancel' ? 'danger' : 'primary'"
          :loading="busyId !== null"
          :disabled="pendingAction !== 'approve' && !actionReason.trim()"
          @click="confirmOrderAction"
        >
          {{ pendingAction === 'approve' ? 'Setujui & Reservasi' : pendingAction === 'reject' ? 'Tolak Pesanan' : 'Batalkan Pesanan' }}
        </BaseButton>
      </template>
    </BaseModal>
  </section>
</template>
