<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertCircle, ArrowUpLeft, CheckCircle2, ClipboardList, Package, RefreshCw, Save, Truck } from '@lucide/vue'
import { http as api } from '@/core/api/client'
import { formatCurrency } from '@/modules/sales/utils/format'
import returnsService from '@/modules/returns/services/returnsService'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import MobileDateCanvasInput from '@/shared/components/ui/mobile/MobileDateCanvasInput.vue'
import { useToast } from '@/shared/composables/useToast'

interface Delivery {
  id: number
  delivery_number: string
  order_number?: string | null
  recipient_name?: string | null
  delivery_date: string
  status: string
}

interface DeliveryItem {
  id: number
  product_id: number
  product_name: string
  sku?: string | null
  batch_id: number
  batch_number?: string | null
  quantity_dispatched: number
  unit_price: number
}

interface DeliveryDetail {
  delivery: Delivery
  items: DeliveryItem[]
}

interface ReturnItemForm {
  deliveryItemId: number
  productName: string
  sku: string
  batchNumber: string
  batchId: number
  dispatchedQuantity: number
  unitPrice: number
  quantity: number
  restockable: boolean
  conditionNotes: string
}

interface ApiEnvelope<T> {
  data?: { data?: T; message?: string }
}

const emit = defineEmits<{ created: [] }>()
const toast = useToast()
const deliveries = ref<Delivery[]>([])
const selectedDeliveryId = ref<number | ''>('')
const selectedDelivery = ref<Delivery | null>(null)
const items = ref<ReturnItemForm[]>([])
const loadingDeliveries = ref(false)
const loadingDetail = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const createdReturnId = ref<number | null>(null)
let detailRequestVersion = 0

function localDate(): string {
  const date = new Date()
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function generateReturnNumber(): string {
  const date = localDate().replaceAll('-', '')
  const suffix = globalThis.crypto?.randomUUID?.().slice(0, 8).toUpperCase() ?? Math.random().toString(36).slice(2, 10).toUpperCase()
  return `SR-${date}-${suffix}`
}

function unwrap<T>(response: ApiEnvelope<T>): T | undefined {
  return response?.data?.data
}

function responseMessage(error: unknown, fallback: string): string {
  const value = error as { response?: { data?: { message?: unknown } }; message?: string }
  const message = value?.response?.data?.message
  if (typeof message === 'string' && message.trim()) return message
  if (Array.isArray(message)) return message.join(', ')
  return value?.message || fallback
}

const form = ref({
  return_number: generateReturnNumber(),
  return_date: localDate(),
  reason: '',
  notes: '',
})

const deliveryOptions = computed(() => deliveries.value.map(delivery => ({
  label: `${delivery.delivery_number} · ${delivery.recipient_name || 'Penerima'}`,
  value: delivery.id,
  description: delivery.order_number ? `Order ${delivery.order_number}` : undefined,
})))
const restockOptions = [
  { label: 'Layak masuk stok', value: 'true', description: 'Barang dapat dijual atau digunakan kembali setelah pemeriksaan.' },
  { label: 'Tidak layak masuk stok', value: 'false', description: 'Barang dipisahkan dan tidak menambah stok tersedia.' },
]
const totalQuantity = computed(() => items.value.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0))
const totalRestockable = computed(() => items.value.reduce((sum, item) => sum + (item.restockable ? Number(item.quantity) || 0 : 0), 0))
const totalAmount = computed(() => items.value.reduce((sum, item) => sum + (Number(item.quantity) || 0) * item.unitPrice, 0))
const selectedLineCount = computed(() => items.value.filter(item => Number(item.quantity) > 0).length)
const canSubmit = computed(() =>
  !!selectedDelivery.value &&
  selectedLineCount.value > 0 &&
  !loadingDetail.value &&
  !submitting.value &&
  !createdReturnId.value
)

function setError(message: string): void {
  errorMessage.value = message
  successMessage.value = ''
}

async function loadDeliveries(): Promise<void> {
  loadingDeliveries.value = true
  errorMessage.value = ''
  try {
    const response = await api.get('/logistic/delivery-api', { params: { page: 1, per_page: 100, status: 'posted' } })
    const data = unwrap<Delivery[] | { items?: Delivery[] }>(response)
    const rows = Array.isArray(data) ? data : data?.items ?? []
    deliveries.value = rows.filter(delivery => delivery.status === 'posted')
  } catch (error) {
    setError(responseMessage(error, 'Gagal memuat daftar pengiriman.'))
  } finally {
    loadingDeliveries.value = false
  }
}

function clearSelectedDelivery(): void {
  selectedDelivery.value = null
  items.value = []
  createdReturnId.value = null
  successMessage.value = ''
}

async function loadDeliveryDetail(): Promise<void> {
  const requestVersion = ++detailRequestVersion
  const deliveryId = Number(selectedDeliveryId.value)
  clearSelectedDelivery()
  errorMessage.value = ''
  if (!deliveryId) {
    loadingDetail.value = false
    return
  }

  loadingDetail.value = true
  try {
    const response = await api.get(`/logistic/delivery-api/show/${deliveryId}`)
    const detail = unwrap<DeliveryDetail>(response)
    if (requestVersion !== detailRequestVersion) return
    if (!detail?.delivery || !Array.isArray(detail.items)) throw new Error('Struktur detail pengiriman tidak valid.')
    if (detail.delivery.status !== 'posted') throw new Error('Hanya pengiriman berstatus posted yang dapat diretur.')

    selectedDelivery.value = detail.delivery
    items.value = detail.items.map(item => ({
      deliveryItemId: Number(item.id),
      productName: item.product_name,
      sku: item.sku || '',
      batchNumber: item.batch_number || '',
      batchId: Number(item.batch_id),
      dispatchedQuantity: Number(item.quantity_dispatched),
      unitPrice: Number(item.unit_price),
      quantity: 0,
      restockable: true,
      conditionNotes: '',
    }))
  } catch (error) {
    if (requestVersion === detailRequestVersion) {
      clearSelectedDelivery()
      setError(responseMessage(error, 'Gagal memuat detail pengiriman.'))
    }
  } finally {
    if (requestVersion === detailRequestVersion) loadingDetail.value = false
  }
}

function validateForm(): ReturnItemForm[] | null {
  if (!form.value.return_number.trim()) {
    setError('Nomor Sales Return wajib diisi.')
    return null
  }
  if (!form.value.return_date) {
    setError('Tanggal retur wajib diisi.')
    return null
  }
  if (!selectedDelivery.value || !selectedDeliveryId.value) {
    setError('Pilih pengiriman terlebih dahulu.')
    return null
  }

  const selectedItems = items.value.filter(item => Number(item.quantity) > 0)
  if (!selectedItems.length) {
    setError('Masukkan kuantitas pada minimal satu barang yang diretur.')
    return null
  }
  for (const item of selectedItems) {
    const quantity = Number(item.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > item.dispatchedQuantity) {
      setError(`Kuantitas retur ${item.productName} tidak valid. Maksimal ${item.dispatchedQuantity}.`)
      return null
    }
  }
  return selectedItems
}

async function submitReturn(): Promise<void> {
  if (submitting.value || createdReturnId.value) return
  errorMessage.value = ''
  successMessage.value = ''

  const selectedItems = validateForm()
  if (!selectedItems) return

  submitting.value = true
  try {
    const response = await returnsService.createSales({
      return_number: form.value.return_number.trim(),
      delivery_id: Number(selectedDeliveryId.value),
      return_date: form.value.return_date,
      reason: form.value.reason.trim(),
      notes: form.value.notes.trim(),
      items: selectedItems.map(item => ({
        delivery_item_id: item.deliveryItemId,
        quantity: Number(item.quantity),
        restockable: item.restockable,
        condition_notes: item.conditionNotes.trim(),
      })),
    })
    const returnId = Number(response.data?.data?.return_id)
    if (!Number.isInteger(returnId) || returnId < 1) throw new Error('Server tidak mengembalikan ID Sales Return yang valid.')

    createdReturnId.value = returnId
    successMessage.value = response.data?.message || 'Draft Sales Return berhasil dibuat.'
    toast.success('Draft Sales Return berhasil dibuat.', form.value.return_number)
    emit('created')
  } catch (error) {
    setError(responseMessage(error, 'Gagal membuat Sales Return.'))
    toast.error('Gagal membuat Sales Return.', errorMessage.value)
  } finally {
    submitting.value = false
  }
}

onMounted(loadDeliveries)
</script>

<template>
  <div class="w-full space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex items-start gap-3">
        <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
          <ArrowUpLeft class="size-5" />
        </div>
        <div>
          <h3 class="text-base font-semibold text-slate-900 dark:text-white">Buat Sales Return</h3>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Catat barang yang dikembalikan pelanggan berdasarkan pengiriman posted.</p>
        </div>
      </div>
      <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <ClipboardList class="size-3.5" /> Dokumen draft
      </span>
    </header>

    <div v-if="errorMessage" role="alert" class="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
      <AlertCircle class="mt-0.5 size-4 shrink-0" /><p class="min-w-0 flex-1">{{ errorMessage }}</p><button type="button" class="text-xs font-semibold underline" @click="errorMessage = ''">Tutup</button>
    </div>
    <div v-if="successMessage" role="status" class="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
      <CheckCircle2 class="mt-0.5 size-4 shrink-0" /><div class="min-w-0 flex-1"><p class="font-semibold">{{ successMessage }}</p><p class="mt-1 text-xs">Nomor {{ form.return_number }} · ID {{ createdReturnId }} · Status Draft</p></div>
    </div>

    <section class="overflow-visible rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800"><ClipboardList class="size-4 text-primary-600" /><h4 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Informasi retur</h4></div>
      <div class="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
        <BaseInput v-model="form.return_number" label="Nomor Sales Return" :disabled="submitting || !!createdReturnId" required />
        <MobileDateCanvasInput v-model="form.return_date" label="Tanggal retur" :disabled="submitting || !!createdReturnId" />
        <div>
          <BaseSelect v-model="selectedDeliveryId" label="Pengiriman sumber" :options="deliveryOptions" placeholder="Pilih pengiriman" :disabled="loadingDeliveries || loadingDetail || submitting || !!createdReturnId" @update:model-value="loadDeliveryDetail" />
          <p v-if="loadingDeliveries" class="mt-1.5 text-xs text-slate-500">Memuat daftar pengiriman...</p>
          <p v-else-if="!deliveries.length" class="mt-1.5 text-xs text-slate-500">Tidak ada pengiriman posted yang tersedia.</p>
        </div>
        <BaseInput v-model="form.reason" label="Alasan retur" placeholder="Contoh: barang tidak sesuai pesanan" :disabled="submitting || !!createdReturnId" />
        <BaseInput v-model="form.notes" label="Catatan umum" placeholder="Catatan tambahan (opsional)" :disabled="submitting || !!createdReturnId" />
      </div>
      <div v-if="selectedDelivery" class="mx-5 mb-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50 sm:grid-cols-3">
        <div><p class="text-xs text-slate-500">Nomor pengiriman</p><p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ selectedDelivery.delivery_number }}</p></div>
        <div><p class="text-xs text-slate-500">Nomor order</p><p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ selectedDelivery.order_number || '—' }}</p></div>
        <div><p class="text-xs text-slate-500">Penerima</p><p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ selectedDelivery.recipient_name || '—' }}</p></div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800"><div class="flex items-center gap-2"><Package class="size-4 text-primary-600" /><h4 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Rincian barang dikembalikan</h4></div><span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ items.length }} produk</span></div>
      <div v-if="loadingDetail" class="flex flex-col items-center justify-center gap-2 px-5 py-12 text-sm text-slate-500"><RefreshCw class="size-5 animate-spin text-primary-600" /><span>Memuat detail pengiriman...</span></div>
      <div v-else-if="!selectedDelivery" class="flex flex-col items-center justify-center px-5 py-12 text-center"><Truck class="size-8 text-slate-300 dark:text-slate-600" /><p class="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">Pilih pengiriman untuk memulai retur</p><p class="mt-1 text-xs text-slate-500">Hanya pengiriman yang sudah diposting yang dapat dipilih.</p></div>
      <div v-else-if="!items.length" class="px-5 py-10 text-center text-sm text-slate-500">Pengiriman ini tidak memiliki rincian barang.</div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[900px] text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400"><tr><th class="px-5 py-3">Produk</th><th class="px-4 py-3">Batch terkirim</th><th class="px-4 py-3 text-right">Dikirim</th><th class="w-32 px-4 py-3">Qty retur</th><th class="min-w-52 px-4 py-3">Kondisi stok</th><th class="min-w-48 px-4 py-3">Catatan kondisi</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in items" :key="item.deliveryItemId" class="align-top">
              <td class="px-5 py-4"><p class="font-semibold text-slate-800 dark:text-slate-100">{{ item.productName }}</p><p v-if="item.sku" class="mt-1 text-xs text-slate-500">{{ item.sku }}</p></td>
              <td class="px-4 py-4 text-slate-600 dark:text-slate-300">{{ item.batchNumber || '—' }}<p v-if="item.batchId" class="mt-1 text-xs text-slate-400">ID {{ item.batchId }}</p></td>
              <td class="px-4 py-4 text-right tabular-nums text-slate-600 dark:text-slate-300">{{ item.dispatchedQuantity }}</td>
              <td class="px-4 py-3"><BaseInput v-model.number="item.quantity" type="number" min="0" step="0.001" :max="item.dispatchedQuantity" :disabled="submitting || !!createdReturnId" /><p class="mt-1 text-xs text-slate-500">Maks. {{ item.dispatchedQuantity }}</p></td>
              <td class="px-4 py-3"><BaseSelect :model-value="String(item.restockable)" :options="restockOptions" :disabled="submitting || !!createdReturnId || item.quantity <= 0" @update:model-value="value => item.restockable = value === 'true'" /></td>
              <td class="px-4 py-3"><BaseInput v-model="item.conditionNotes" placeholder="Contoh: segel rusak" :disabled="submitting || !!createdReturnId || item.quantity <= 0" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/70 sm:flex-row sm:items-center sm:justify-between">
      <div class="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:gap-8">
        <div><p class="text-xs text-slate-500">Baris dipilih</p><p class="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ selectedLineCount }}</p></div>
        <div><p class="text-xs text-slate-500">Total kuantitas</p><p class="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ totalQuantity }}</p></div>
        <div><p class="text-xs text-slate-500">Masuk kembali ke stok</p><p class="mt-1 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{{ totalRestockable }}</p></div>
        <div class="col-span-2 sm:col-span-1"><p class="text-xs text-slate-500">Estimasi nilai retur</p><p class="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalAmount) }}</p></div>
      </div>
      <BaseButton type="button" :disabled="!canSubmit" @click="submitReturn"><span v-if="submitting" class="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" /><Save v-else class="mr-2 size-4" />{{ submitting ? 'Menyimpan draft...' : createdReturnId ? 'Draft tersimpan' : 'Simpan draft retur' }}</BaseButton>
    </section>
  </div>
</template>
