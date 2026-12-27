<script setup lang="ts">
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { Plus } from '@lucide/vue'
import FinanceExportActions from './FinanceExportActions.vue'
import BaseMultiSelect from '@/shared/components/ui/form/BaseMultiSelect.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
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
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderFinanceDocument } from '@/modules/finance/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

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


function customerPaymentDocument(payment: CustomerPaymentRow): PrintDocumentData {
  return {
    title: 'Kuitansi Pembayaran Pelanggan',
    number: payment.payment_number,
    date: payment.payment_date,
    status: 'Tercatat',
    partyLabel: 'Pelanggan',
    partyName: customerNames.value.get(payment.customer_id) ?? ('Pelanggan #' + payment.customer_id),
    metadata: [
      { label: 'Metode pembayaran', value: formatPaymentMethod(payment.payment_method) },
      { label: 'Referensi', value: payment.reference_number ?? '—' },
      { label: 'Sales Invoice', value: payment.sales_invoice_id ?? '—' },
      { label: 'Transaksi POS', value: payment.sale_id ?? '—' },
    ],
    columns: [{ key: 'description', label: 'Keterangan' }, { key: 'amount', label: 'Jumlah', align: 'right' }],
    rows: [{ description: 'Pembayaran pelanggan', amount: formatCurrency(payment.amount) }],
    totals: [{ label: 'Total diterima', value: formatCurrency(payment.amount) }],
    notes: payment.notes,
  }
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
  <section class="space-y-5">
    <PageHeader title="Pembayaran Pelanggan" subtitle="Catat dan telusuri penerimaan pelanggan, termasuk pembayaran invoice, transaksi penjualan, pesanan distribusi, dan uang muka." :breadcrumbs="[{ label: 'Sales' }, { label: 'Customer Payments' }]">
      <template #actions>
        <FinanceExportActions kind="customer" :filters="{ search, date_from: filters.date_from, date_to: filters.date_to, selected_ids: selectedIds.map(Number) }" />
        <BaseButton v-if="authStore.hasPermission('finance.customer_payments.create')" @click="openCreateModal"><Plus class="h-4 w-4" />Tambah pembayaran</BaseButton>
      </template>
    </PageHeader>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900"><p class="text-xs font-medium text-slate-500">Total pembayaran terfilter</p><p class="mt-2 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalPayment) }}</p><p class="mt-1 text-xs text-slate-500">Berdasarkan filter aktif</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900"><p class="text-xs font-medium text-slate-500">Jumlah transaksi</p><p class="mt-2 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">{{ filteredPayments.length.toLocaleString('id-ID') }}</p><p class="mt-1 text-xs text-slate-500">Penerimaan yang ditemukan</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900"><p class="text-xs font-medium text-slate-500">Rata-rata pembayaran</p><p class="mt-2 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(filteredPayments.length ? totalPayment / filteredPayments.length : 0) }}</p><p class="mt-1 text-xs text-slate-500">Per transaksi pada hasil filter</p></div>
    </div>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5">
        <div class="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div class="min-w-0 flex-1"><h2 class="font-semibold text-slate-900 dark:text-white">Riwayat pembayaran</h2><p class="mt-1 text-xs text-slate-500">Cari nomor pembayaran, nama pelanggan, metode, atau referensi dokumen.</p><BaseInput v-model="search" class="mt-3 max-w-xl" type="search" placeholder="Cari pembayaran…" /></div>
          <div class="grid gap-3 sm:grid-cols-2 xl:w-[440px]">
            <BaseInput v-model="filters.date_from" label="Dari tanggal" type="date" />
            <BaseInput v-model="filters.date_to" label="Sampai tanggal" type="date" :min="filters.date_from || undefined" />
            <div class="flex gap-2 sm:col-span-2 sm:justify-end"><BaseButton variant="secondary" :disabled="loading" @click="loadPayments">Terapkan tanggal</BaseButton><BaseButton variant="ghost" :disabled="loading || (!filters.date_from && !filters.date_to)" @click="filters.date_from = ''; filters.date_to = ''; loadPayments()">Reset tanggal</BaseButton></div>
          </div>
        </div>
        <div class="mt-4 max-w-xl"><BaseMultiSelect v-model="selectedIds" :options="paymentOptions" label="Filter nomor pembayaran" placeholder="Pilih nomor pembayaran tertentu…" /></div>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>{{ selectedIds.length ? selectedIds.length + ' pembayaran dipilih' : 'Semua pembayaran ditampilkan' }}</span><span>{{ filteredPayments.length }} hasil</span></div>
      </div>

      <div class="hidden overflow-x-auto lg:block">
        <table class="w-full min-w-[950px] text-left text-sm">
          <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400"><tr><th class="px-5 py-3">Nomor pembayaran</th><th class="px-5 py-3">Tanggal</th><th class="px-5 py-3">Pelanggan</th><th class="px-5 py-3">Dokumen sumber / alokasi</th><th class="px-5 py-3">Metode</th><th class="px-5 py-3 text-right">Jumlah</th><th class="px-5 py-3">Dokumen</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading"><td colspan="7" class="px-5 py-12 text-center text-sm text-slate-500">Memuat pembayaran…</td></tr>
            <tr v-else-if="filteredPayments.length === 0"><td colspan="6" class="px-5 py-12 text-center"><p class="font-medium text-slate-700 dark:text-slate-200">Pembayaran tidak ditemukan</p><p class="mt-1 text-xs text-slate-500">Ubah filter atau catat pembayaran pelanggan baru.</p></td></tr>
            <tr v-for="payment in paginatedPayments" :key="payment.id" class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
              <td class="px-5 py-4 font-semibold text-slate-900 dark:text-white">{{ payment.payment_number }}</td><td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ formatDate(payment.payment_date) }}</td><td class="px-5 py-4">{{ customerNames.get(payment.customer_id) ?? `Pelanggan #${payment.customer_id}` }}</td>
              <td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ payment.sales_invoice_id ? `Sales Invoice #${payment.sales_invoice_id}` : payment.sale_id ? `Penjualan POS #${payment.sale_id}` : payment.distribution_order_id ? (distributionOrderNumbers.get(payment.distribution_order_id) ?? `#${payment.distribution_order_id}`) : 'Uang muka · belum dialokasikan' }}</td>
              <td class="px-5 py-4">{{ formatPaymentMethod(payment.payment_method) }}</td><td class="px-5 py-4 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(payment.amount) }}</td><td class="px-5 py-4"><PrintDocumentButton :renderer="renderFinanceDocument" :document="customerPaymentDocument(payment)" purpose="document" label="Cetak" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
        <article v-for="payment in paginatedPayments" :key="payment.id" class="space-y-2 p-4">
          <div class="flex items-start justify-between gap-3"><div><p class="font-semibold text-slate-900 dark:text-white">{{ payment.payment_number }}</p><p class="mt-1 text-xs text-slate-500">{{ formatDate(payment.payment_date) }} · {{ formatPaymentMethod(payment.payment_method) }}</p></div><strong class="text-sm tabular-nums">{{ formatCurrency(payment.amount) }}</strong></div>
          <p class="text-sm text-slate-700 dark:text-slate-300">{{ customerNames.get(payment.customer_id) ?? `Pelanggan #${payment.customer_id}` }}</p>
          <p class="text-xs text-slate-500">{{ payment.sales_invoice_id ? `Sales Invoice #${payment.sales_invoice_id}` : payment.sale_id ? `Penjualan POS #${payment.sale_id}` : payment.distribution_order_id ? (distributionOrderNumbers.get(payment.distribution_order_id) ?? `#${payment.distribution_order_id}`) : 'Uang muka · belum dialokasikan' }}</p>
        </article>
        <div v-if="!loading && filteredPayments.length===0" class="px-4 py-10 text-center text-sm text-slate-500">Pembayaran tidak ditemukan.</div>
      </div>
      <div class="border-t border-slate-200 p-4 dark:border-slate-800 sm:px-5"><TablePaginationBar :current-page="currentPage" :total-pages="totalPages" :total-items="filteredPayments.length" :per-page="perPage" :loading="loading" item-label="pembayaran" @update:page="currentPage = $event" @update:per-page="setPerPage" /></div>
    </section>
  </section>
</template>