<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { Plus } from '@lucide/vue'
import FinanceExportActions from './FinanceExportActions.vue'
import BaseMultiSelect from '@/shared/components/ui/form/BaseMultiSelect.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { http as api } from '@/core/api/client'
import { useToast } from '@/shared/composables/useToast'
import { useModal } from '@/shared/composables/useModal'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useAuthStore } from '@/modules/auth'

import financeService from '../services/financeService'
import type { CustomerPaymentPayload } from '../types/finance'

import CustomerPaymentFormModal, { type CustomerOption, type DistributionOrderOption } from './CustomerPaymentFormModal.vue'
import { formatCurrency } from '@/modules/finance/utils/format'
import { formatDate } from '@/core/utils/formatter.ts'

const toast = useToast()
const authStore = useAuthStore()
const confirmDialog = useConfirm()

interface CustomerPaymentRow {
  id: number
  payment_number: string
  customer_id: number
  distribution_order_id?: number | null
  sale_id?: number | null
  sales_invoice_id?: number | null
  payment_date: string
  amount: number
  payment_method: string
  reference_number?: string | null
  notes?: string | null
}

const modalStore = useModal()

const payments = ref<CustomerPaymentRow[]>([])
const customers = ref<CustomerOption[]>([])
const distributionOrders = ref<DistributionOrderOption[]>([])
const loading = ref(false)
const search = ref('')
const selectedIds = ref<Array<string | number>>([])
const filters = reactive({ date_from: '', date_to: '' })
const paymentOptions = computed(() => payments.value.map(item => ({ id: item.id, label: item.payment_number + ' · ' + formatDate(item.payment_date) })))

const distributionOrderNumbers = computed(() => new Map(distributionOrders.value.map(order => [order.id, order.order_number])))

const customerNames = computed(() => {
  return new Map(customers.value.map((customer) => [customer.id, customer.name]))
})

const filteredPayments = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return payments.value.filter((payment) => {
    if (selectedIds.value.length && !selectedIds.value.some(id => Number(id) === payment.id)) return false
    if (!keyword) return true
    const customerName = customerNames.value.get(payment.customer_id) ?? ''

    return (
      payment.payment_number.toLowerCase().includes(keyword) ||
      customerName.toLowerCase().includes(keyword) ||
      payment.payment_method.toLowerCase().includes(keyword) ||
      String(payment.distribution_order_id ?? '').includes(keyword) ||
      String(payment.reference_number ?? '').toLowerCase().includes(keyword) ||
      String(payment.notes ?? '').toLowerCase().includes(keyword)
    )
  })
})

const currentPage = ref(1)
const perPage = ref(25)
const totalPages = computed(() => Math.ceil(filteredPayments.value.length / perPage.value))
const paginatedPayments = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  return filteredPayments.value.slice(start, start + perPage.value)
})
function setPerPage(value: number): void {
  perPage.value = value
  currentPage.value = 1
}
watch([search, selectedIds, () => filters.date_from, () => filters.date_to], () => { currentPage.value = 1 })

const totalPayment = computed(() => filteredPayments.value.reduce((total, payment) => total + Number(payment.amount || 0), 0))

function unwrapResponse(response: any): any {
  return response?.data?.data ?? response?.data ?? response
}

function formatPaymentMethod(value: string): string {
  const labels: Record<string, string> = {
    cash: 'Tunai',
    transfer: 'Transfer',
    debit: 'Debit',
    credit: 'Kredit',
  }

  return labels[value] ?? value ?? '-'
}

async function loadCustomers(): Promise<void> {
  try {
    const response = await api.get('/master/customer-api')
    const body = unwrapResponse(response)
    const rows = Array.isArray(body) ? body : (body?.items ?? body?.customers ?? [])

    customers.value = rows
      .map((row: any) => ({
        id: Number(row.id),
        name: String(row.name ?? row.customer_name ?? row.company_name ?? ''),
      }))
      .filter((row: CustomerOption) => row.id > 0 && row.name !== '')
  } catch (error) {
    console.error('Gagal memuat pelanggan:', error)
    toast.error('Gagal memuat data pelanggan.')
  }
}

async function loadDistributionOrders(): Promise<void> {
  try {
    const response = await api.get('/distribution/distribution-api')
    const body = unwrapResponse(response)
    const rows = Array.isArray(body) ? body : (body?.items ?? body?.orders ?? [])

    distributionOrders.value = rows
      .map((row: any) => ({
        id: Number(row.id),
        order_number: String(row.order_number ?? row.orderNumber ?? `DO-${row.id}`),
        customer_id: Number(row.customer_id),
        total_amount: Number(row.total_amount ?? 0),
        status: String(row.status ?? ''),
      }))
      .filter((row: DistributionOrderOption) => row.id > 0 && row.customer_id > 0 && row.status !== 'cancelled')
  } catch (error) {
    console.error('Gagal memuat pesanan distribusi:', error)
    toast.error('Gagal memuat daftar pesanan distribusi.')
  }
}

async function loadPayments(): Promise<void> {
  loading.value = true

  try {
    const params: Record<string, string> = {}
    if (filters.date_from) params.date_from = filters.date_from
    if (filters.date_to) params.date_to = filters.date_to
    const rows = await financeService.getAllCustomerPayments(params)
    payments.value = rows
  } catch (error) {
    console.error('Gagal memuat pembayaran pelanggan:', error)
    toast.error('Gagal memuat daftar pembayaran pelanggan.')
  } finally {
    loading.value = false
  }
}

async function savePayment(payload: CustomerPaymentPayload): Promise<boolean> {
  const accepted = await confirmDialog.confirmAction(
    'Konfirmasi Pembayaran Pelanggan',
    `Catat penerimaan sebesar ${formatCurrency(payload.amount)} pada tanggal ${formatDate(payload.payment_date)}?`,
    'primary'
  )
  if (!accepted) return false

  try {
    await financeService.createCustomerPayment(payload)
    toast.success('Pembayaran pelanggan berhasil disimpan.')
    await loadPayments()
    return true
  } catch (error: any) {
    console.error('Gagal menyimpan pembayaran pelanggan:', error)
    const message = error?.response?.data?.messages?.error ?? error?.response?.data?.message ?? 'Gagal menyimpan pembayaran pelanggan.'
    toast.error(message)
    return false
  }
}

function openCreateModal(): void {
  if (customers.value.length === 0) {
    toast.warning('Data pelanggan belum tersedia.')
    return
  }

  modalStore.open({
    title: 'Tambah Pembayaran Pelanggan',
    component: CustomerPaymentFormModal,
    size: 'lg',
    centered: true,
    props: {
      customers: customers.value,
      distributionOrders: distributionOrders.value,
    },
    onSelect: async (value: unknown) => {
      if (typeof value !== 'object' || value === null || !('customer_id' in value)) {
        return
      }

      const payload = value as CustomerPaymentPayload

      modalStore.setBusy(true)
      const saved = await savePayment(payload)
      modalStore.setBusy(false)
      if (saved) modalStore.close()
    },
  })
}

onMounted(async () => {
  await Promise.all([loadCustomers(), loadDistributionOrders(), loadPayments()])
})
</script>

<template>
  <div class="w-full">
    <div class="mb-3 flex justify-end"><FinanceExportActions kind="customer" :filters="{ search, date_from: filters.date_from, date_to: filters.date_to, selected_ids: selectedIds.map(Number) }" /></div>
    <div class="flex flex-wrap justify-between items-center mb-4 gap-2">
      <div>
        <h4 class="mb-1">Pembayaran Pelanggan</h4>
        <p class="text-slate-500 mb-0">Kelola penerimaan pembayaran dari pelanggan.</p>
      </div>

      <button
        v-if="authStore.hasPermission('finance.customer_payments.create')"
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700"
        @click="openCreateModal"
      >
        <Plus class="mr-1 h-4 w-4" aria-hidden="true" />
        Tambah Pembayaran
      </button>
    </div>

    <div class="grid grid-cols-12 gap-3 mb-4">
      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Total Pembayaran</div>
            <h4 class="mb-0">{{ formatCurrency(totalPayment) }}</h4>
          </div>
        </div>
      </div>

      <div class="col-span-12 md:col-span-6 xl:col-span-4">
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 h-full">
          <div class="p-5">
            <div class="text-slate-500 mb-2">Jumlah Transaksi</div>
            <h4 class="mb-0">{{ filteredPayments.length }}</h4>
          </div>
        </div>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="p-5">
        <div class="grid grid-cols-12 items-center mb-3">
          <div class="col-span-12 md:col-span-6">
            <h5 class="mb-0">Riwayat Pembayaran</h5>
          </div>

          <div class="col-span-12 md:col-span-6 mt-3 md:mt-0">
            <input
              v-model="search"
              type="search"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Cari nomor, pelanggan, atau metode..."
            />
          </div>
        </div>

        <div class="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="text-sm text-slate-600 dark:text-slate-300">Dari tanggal<input v-model="filters.date_from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
          <label class="text-sm text-slate-600 dark:text-slate-300">Sampai tanggal<input v-model="filters.date_to" type="date" :min="filters.date_from || undefined" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
        </div>
        <div class="mb-3 flex justify-end gap-2">
          <button type="button" class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadPayments">Terapkan tanggal</button>
          <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" :disabled="loading" @click="filters.date_from = ''; filters.date_to = ''; loadPayments()">Reset tanggal</button>
        </div>
        <div class="mb-3 max-w-xl"><BaseMultiSelect v-model="selectedIds" :options="paymentOptions" label="Saring pembayaran terpilih" placeholder="Pilih nomor pembayaran..." /></div>
        <div class="mb-2 text-xs text-slate-500">{{ selectedIds.length ? selectedIds.length + " pembayaran dipilih" : "Semua pembayaran ditampilkan" }}</div>
        <div class="w-full overflow-x-auto">
          <table
            class="w-full border-collapse text-sm [&_tbody_tr:hover]:bg-slate-50 dark:[&_tbody_tr:hover]:bg-slate-800/50 align-middle mb-0"
          >
            <thead>
              <tr>
                <th>Nomor Pembayaran</th>
                <th>Tanggal</th>
                <th>Pelanggan</th>
                <th>Dokumen sumber / alokasi</th>
                <th>Metode</th>
                <th class="text-right">Jumlah</th>
              </tr>
            </thead>

            <tbody>
              <tr v-if="loading">
                <td colspan="6" class="text-center py-4">Memuat data pembayaran...</td>
              </tr>

              <tr v-else-if="filteredPayments.length === 0">
                <td colspan="6" class="text-center text-slate-500 py-4">Belum ada data pembayaran pelanggan.</td>
              </tr>

              <tr v-for="payment in paginatedPayments" :key="payment.id">
                <td class="font-semibold">
                  {{ payment.payment_number }}
                </td>
                <td>{{ formatDate(payment.payment_date) }}</td>
                <td>
                  {{ customerNames.get(payment.customer_id) ?? `Pelanggan #${payment.customer_id}` }}
                </td>
                <td>
                  {{ payment.sales_invoice_id ? `Sales Invoice #${payment.sales_invoice_id}` : payment.sale_id ? `Penjualan POS #${payment.sale_id}` : payment.distribution_order_id ? (distributionOrderNumbers.get(payment.distribution_order_id) ?? `#${payment.distribution_order_id}`) : 'Uang muka · belum dialokasikan' }}
                </td>
                <td>{{ formatPaymentMethod(payment.payment_method) }}</td>
                <td class="text-right font-semibold">
                  {{ formatCurrency(payment.amount) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          :current-page="currentPage"
          :total-pages="totalPages"
          :total-items="filteredPayments.length"
          :per-page="perPage"
          :loading="loading"
          item-label="pembayaran"
          @update:page="currentPage = $event"
          @update:per-page="setPerPage"
        />
      </div>
    </div>
  </div>
</template>
