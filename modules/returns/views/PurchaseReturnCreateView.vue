<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertCircle, ArrowDownLeft, CheckCircle2, ClipboardList, Package, RefreshCw, Save, Truck } from '@lucide/vue'
import { http as api } from '@/core/api/client'
import { formatCurrency } from '@/modules/sales/utils/format'
import returnsService from '@/modules/returns/services/returnsService'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import MobileDateCanvasInput from '@/shared/components/ui/mobile/MobileDateCanvasInput.vue'
import { useToast } from '@/shared/composables/useToast'
import { maxPurchaseReturnReceiptQuantity, toPurchaseReturnBaseQuantity } from '@/modules/returns/utils/purchaseReturnUnits'

interface GoodsReceiptItem {
  id: number
  product_id: number
  product_name: string
  sku?: string | null
  quantity_received: number
  conversion_factor: number
  unit_name?: string | null
  unit_cost: number
}

interface GoodsReceipt {
  id: number
  receipt_number: string
  purchase_order_id: number
  order_number?: string | null
  supplier_name?: string | null
  received_date: string
  status: string
  items: GoodsReceiptItem[]
}

interface ProductBatch {
  id: number
  goods_receipt_item_id: number
  product_id: number
  batch_number: string
  expired_at?: string | null
  received_quantity: number
  quantity_remaining: number
  unit_cost: number
  status: string
}

interface ReturnItemForm {
  goodsReceiptItemId: number
  productId: number
  productName: string
  sku: string
  receivedQuantity: number
  conversionFactor: number
  unitName: string
  unitCost: number
  batchId: number | ''
  quantity: number
  notes: string
  batches: ProductBatch[]
}

interface ApiEnvelope<T> {
  data?: { data?: T; message?: string }
}

const emit = defineEmits<{ created: [] }>()
const toast = useToast()
const receipts = ref<GoodsReceipt[]>([])
const selectedReceiptId = ref<number | ''>('')
const selectedReceipt = ref<GoodsReceipt | null>(null)
const items = ref<ReturnItemForm[]>([])
const loadingReceipts = ref(false)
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
  return `PR-${date}-${suffix}`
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

const receiptOptions = computed(() => receipts.value.map(receipt => ({
  label: `${receipt.receipt_number} · ${receipt.supplier_name || 'Supplier'}`,
  value: receipt.id,
  description: receipt.order_number ? `PO ${receipt.order_number}` : undefined,
})))

const totalQuantity = computed(() => items.value.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0))
const totalAmount = computed(() => items.value.reduce((sum, item) => sum + (Number(item.quantity) || 0) * item.unitCost, 0))
const selectedLineCount = computed(() => items.value.filter(item => Number(item.quantity) > 0).length)
const canSubmit = computed(() =>
  !!selectedReceipt.value &&
  selectedLineCount.value > 0 &&
  !loadingDetail.value &&
  !submitting.value &&
  !createdReturnId.value
)

function setError(message: string): void {
  errorMessage.value = message
  successMessage.value = ''
}

async function loadReceipts(): Promise<void> {
  loadingReceipts.value = true
  errorMessage.value = ''
  try {
    const response = await api.get('/procurement/goods-receipt-api', { params: { page: 1, per_page: 100 } })
    const data = unwrap<GoodsReceipt[] | { items?: GoodsReceipt[] }>(response)
    const rows = Array.isArray(data) ? data : data?.items ?? []
    receipts.value = rows.filter(receipt => receipt.status === 'posted')
  } catch (error) {
    setError(responseMessage(error, 'Gagal memuat daftar Goods Receipt.'))
  } finally {
    loadingReceipts.value = false
  }
}

function clearSelectedReceipt(): void {
  selectedReceipt.value = null
  items.value = []
  createdReturnId.value = null
  successMessage.value = ''
}

async function loadReceiptDetail(): Promise<void> {
  const requestVersion = ++detailRequestVersion
  const receiptId = Number(selectedReceiptId.value)
  clearSelectedReceipt()
  errorMessage.value = ''

  if (!receiptId) {
    loadingDetail.value = false
    return
  }

  loadingDetail.value = true
  try {
    const response = await api.get(`/procurement/goods-receipt-api/show/${receiptId}`)
    const receipt = unwrap<GoodsReceipt>(response)
    if (requestVersion !== detailRequestVersion) return
    if (!receipt || !Array.isArray(receipt.items)) throw new Error('Struktur detail Goods Receipt tidak valid.')
    if (receipt.status !== 'posted') throw new Error('Hanya Goods Receipt berstatus posted yang dapat diretur.')

    const mappedItems = await Promise.all(receipt.items.map(async receiptItem => {
      const conversionFactor = Number(receiptItem.conversion_factor)
      if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
        throw new Error(`Faktor konversi produk ${receiptItem.product_name} tidak valid pada Goods Receipt.`)
      }

      const batchResponse = await api.get('/inventory/inventory-api/batches', {
        params: { page: 1, per_page: 100, product_id: receiptItem.product_id, status: 'available' },
      })
      const batchData = unwrap<ProductBatch[] | { items?: ProductBatch[] }>(batchResponse)
      const batches = (Array.isArray(batchData) ? batchData : batchData?.items ?? []).filter(batch =>
        Number(batch.goods_receipt_item_id) === Number(receiptItem.id) &&
        batch.status === 'available' &&
        Number(batch.quantity_remaining) > 0
      )
      return {
        goodsReceiptItemId: Number(receiptItem.id),
        productId: Number(receiptItem.product_id),
        productName: receiptItem.product_name,
        sku: receiptItem.sku || '',
        receivedQuantity: Number(receiptItem.quantity_received),
        conversionFactor,
        unitName: receiptItem.unit_name || 'satuan penerimaan',
        unitCost: Number(receiptItem.unit_cost),
        batchId: '' as number | '',
        quantity: 0,
        notes: '',
        batches,
      }
    }))

    if (requestVersion !== detailRequestVersion) return
    selectedReceipt.value = receipt
    items.value = mappedItems
  } catch (error) {
    if (requestVersion === detailRequestVersion) {
      clearSelectedReceipt()
      setError(responseMessage(error, 'Gagal memuat detail Goods Receipt.'))
    }
  } finally {
    if (requestVersion === detailRequestVersion) loadingDetail.value = false
  }
}

function selectedBatch(item: ReturnItemForm): ProductBatch | undefined {
  return item.batches.find(batch => Number(batch.id) === Number(item.batchId))
}

function maxReturnQuantity(item: ReturnItemForm): number {
  const batch = selectedBatch(item)
  // Batch balances are stored in the product's base unit, while the return form
  // is entered in the Goods Receipt unit. Convert only at the API boundary.
  return batch ? maxPurchaseReturnReceiptQuantity(Number(batch.quantity_remaining), item.receivedQuantity, item.conversionFactor) : 0
}

function onBatchChange(item: ReturnItemForm): void {
  const maximum = maxReturnQuantity(item)
  if (item.quantity > maximum) item.quantity = maximum
}

function validateForm(): ReturnItemForm[] | null {
  if (!form.value.return_number.trim()) {
    setError('Nomor Purchase Return wajib diisi.')
    return null
  }
  if (!form.value.return_date) {
    setError('Tanggal retur wajib diisi.')
    return null
  }
  if (!selectedReceipt.value || !selectedReceiptId.value) {
    setError('Pilih Goods Receipt terlebih dahulu.')
    return null
  }

  const selectedItems = items.value.filter(item => Number(item.quantity) > 0)
  if (!selectedItems.length) {
    setError('Masukkan kuantitas pada minimal satu barang yang diretur.')
    return null
  }

  for (const item of selectedItems) {
    if (!item.batchId) {
      setError(`Pilih batch untuk produk ${item.productName}.`)
      return null
    }
    const quantity = Number(item.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > maxReturnQuantity(item)) {
      setError(`Kuantitas retur ${item.productName} melebihi batas batch yang tersedia.`)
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
    const response = await returnsService.createPurchase({
      return_number: form.value.return_number.trim(),
      goods_receipt_id: Number(selectedReceiptId.value),
      return_date: form.value.return_date,
      reason: form.value.reason.trim(),
      notes: form.value.notes.trim(),
      items: selectedItems.map(item => ({
        goods_receipt_item_id: item.goodsReceiptItemId,
        batch_id: Number(item.batchId),
        // The backend return ledger and stock movements use base quantities.
        quantity: toPurchaseReturnBaseQuantity(Number(item.quantity), item.conversionFactor),
        notes: item.notes.trim(),
      })),
    })
    const returnId = Number(response.data?.data?.return_id)
    if (!Number.isInteger(returnId) || returnId < 1) throw new Error('Server tidak mengembalikan ID Purchase Return yang valid.')

    createdReturnId.value = returnId
    successMessage.value = response.data?.message || 'Draft Purchase Return berhasil dibuat.'
    toast.success('Draft Purchase Return berhasil dibuat.', form.value.return_number)
    emit('created')
  } catch (error) {
    setError(responseMessage(error, 'Gagal membuat Purchase Return.'))
    toast.error('Gagal membuat Purchase Return.', errorMessage.value)
  } finally {
    submitting.value = false
  }
}

onMounted(loadReceipts)
</script>

<template>
  <div class="w-full space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex items-start gap-3">
        <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <ArrowDownLeft class="size-5" />
        </div>
        <div>
          <h3 class="text-base font-semibold text-slate-900 dark:text-white">Buat Purchase Return</h3>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Retur barang ke pemasok berdasarkan Goods Receipt yang sudah diposting.</p>
        </div>
      </div>
      <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <ClipboardList class="size-3.5" /> Dokumen draft
      </span>
    </header>

    <div v-if="errorMessage" role="alert" class="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
      <AlertCircle class="mt-0.5 size-4 shrink-0" />
      <p class="min-w-0 flex-1">{{ errorMessage }}</p>
      <button type="button" class="text-xs font-semibold underline" @click="errorMessage = ''">Tutup</button>
    </div>
    <div v-if="successMessage" role="status" class="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
      <CheckCircle2 class="mt-0.5 size-4 shrink-0" />
      <div class="min-w-0 flex-1">
        <p class="font-semibold">{{ successMessage }}</p>
        <p class="mt-1 text-xs">Nomor {{ form.return_number }} · ID {{ createdReturnId }} · Status Draft</p>
      </div>
    </div>

    <section class="overflow-visible rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <ClipboardList class="size-4 text-primary-600" />
        <h4 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Informasi retur</h4>
      </div>
      <div class="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
        <BaseInput v-model="form.return_number" label="Nomor Purchase Return" :disabled="submitting || !!createdReturnId" required />
        <div>
          <MobileDateCanvasInput v-model="form.return_date" label="Tanggal retur" :disabled="submitting || !!createdReturnId" />
        </div>
        <div>
          <BaseSelect v-model="selectedReceiptId" label="Goods Receipt sumber" :options="receiptOptions" placeholder="Pilih Goods Receipt" :disabled="loadingReceipts || loadingDetail || submitting || !!createdReturnId" @update:model-value="loadReceiptDetail" />
          <p v-if="loadingReceipts" class="mt-1.5 text-xs text-slate-500">Memuat daftar penerimaan...</p>
          <p v-else-if="!receipts.length" class="mt-1.5 text-xs text-slate-500">Tidak ada Goods Receipt posted yang tersedia.</p>
        </div>
        <BaseInput v-model="form.reason" label="Alasan retur" placeholder="Contoh: barang rusak atau tidak sesuai" :disabled="submitting || !!createdReturnId" />
        <BaseInput v-model="form.notes" label="Catatan umum" placeholder="Catatan tambahan (opsional)" :disabled="submitting || !!createdReturnId" />
      </div>

      <div v-if="selectedReceipt" class="mx-5 mb-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50 sm:grid-cols-3">
        <div><p class="text-xs text-slate-500">Goods Receipt</p><p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ selectedReceipt.receipt_number }}</p></div>
        <div><p class="text-xs text-slate-500">Purchase Order</p><p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ selectedReceipt.order_number || '—' }}</p></div>
        <div><p class="text-xs text-slate-500">Pemasok</p><p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ selectedReceipt.supplier_name || '—' }}</p></div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div class="flex items-center gap-2"><Package class="size-4 text-primary-600" /><h4 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Rincian barang retur</h4></div>
        <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ items.length }} produk</span>
      </div>

      <div v-if="loadingDetail" class="flex flex-col items-center justify-center gap-2 px-5 py-12 text-sm text-slate-500">
        <RefreshCw class="size-5 animate-spin text-primary-600" /><span>Memuat detail penerimaan dan batch...</span>
      </div>
      <div v-else-if="!selectedReceipt" class="flex flex-col items-center justify-center px-5 py-12 text-center">
        <Truck class="size-8 text-slate-300 dark:text-slate-600" />
        <p class="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">Pilih Goods Receipt untuk memulai retur</p>
        <p class="mt-1 text-xs text-slate-500">Hanya penerimaan yang sudah diposting yang dapat dipilih.</p>
      </div>
      <div v-else-if="!items.length" class="px-5 py-10 text-center text-sm text-slate-500">Goods Receipt ini tidak memiliki rincian barang.</div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[850px] text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <tr><th class="px-5 py-3">Produk</th><th class="px-4 py-3">Batch sumber</th><th class="px-4 py-3 text-right">Diterima</th><th class="w-32 px-4 py-3">Qty retur (satuan GR)</th><th class="px-4 py-3 text-right">Harga satuan</th><th class="min-w-40 px-4 py-3">Catatan</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in items" :key="item.goodsReceiptItemId" class="align-top">
              <td class="px-5 py-4"><p class="font-semibold text-slate-800 dark:text-slate-100">{{ item.productName }}</p><p v-if="item.sku" class="mt-1 text-xs text-slate-500">{{ item.sku }}</p></td>
              <td class="min-w-56 px-4 py-3">
                <BaseSelect v-model="item.batchId" :options="item.batches.map(batch => ({ label: batch.batch_number + ' · Sisa ' + (Number(batch.quantity_remaining) / item.conversionFactor).toLocaleString('id-ID', { maximumFractionDigits: 3 }) + ' ' + item.unitName, value: batch.id, description: batch.expired_at ? 'Kedaluwarsa ' + batch.expired_at : undefined }))" placeholder="Pilih batch" :disabled="submitting || !!createdReturnId || !item.batches.length" @update:model-value="onBatchChange(item)" />
                <p v-if="!item.batches.length" class="mt-1 text-xs text-rose-600">Tidak ada batch tersedia.</p>
              </td>
              <td class="px-4 py-4 text-right tabular-nums text-slate-600 dark:text-slate-300">{{ item.receivedQuantity }}</td>
              <td class="px-4 py-3">
                <BaseInput v-model.number="item.quantity" type="number" min="0" step="0.001" :max="maxReturnQuantity(item)" :disabled="submitting || !!createdReturnId || !item.batchId" />
                <p class="mt-1 text-xs text-slate-500">Maks. {{ maxReturnQuantity(item) }} {{ item.unitName }}</p>
              </td>
              <td class="px-4 py-4 text-right tabular-nums text-slate-600 dark:text-slate-300">{{ formatCurrency(item.unitCost) }}</td>
              <td class="px-4 py-3"><BaseInput v-model="item.notes" placeholder="Opsional" :disabled="submitting || !!createdReturnId" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/70 sm:flex-row sm:items-center sm:justify-between">
      <div class="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:gap-8">
        <div><p class="text-xs text-slate-500">Baris dipilih</p><p class="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ selectedLineCount }}</p></div>
        <div><p class="text-xs text-slate-500">Total kuantitas</p><p class="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ totalQuantity }}</p></div>
        <div class="col-span-2 sm:col-span-1"><p class="text-xs text-slate-500">Estimasi nilai retur</p><p class="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalAmount) }}</p></div>
      </div>
      <BaseButton type="button" :disabled="!canSubmit" @click="submitReturn">
        <span v-if="submitting" class="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
        <Save v-else class="mr-2 size-4" />
        {{ submitting ? 'Menyimpan draft...' : createdReturnId ? 'Draft tersimpan' : 'Simpan draft retur' }}
      </BaseButton>
    </section>
  </div>
</template>
