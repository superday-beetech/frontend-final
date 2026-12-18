<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Plus, RefreshCw, ClipboardList, CheckCircle2 } from 'lucide-vue-next'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseDatePicker from '@/shared/components/ui/form/BaseDatePicker.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseCurrencyInput from '@/shared/components/ui/form/BaseCurrencyInput.vue'
import productService, { type Product } from '@/modules/master/services/productService'
import { inventoryService } from '../services/inventoryService'
import type {
  InventoryAdjustment,
  InventoryAdjustmentPayload,
  InventoryLocation,
  ProductBatch,
} from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

const toast = useToast()
const loading = ref(false)
const saving = ref(false)
const postingId = ref<number | null>(null)
const products = ref<Product[]>([])
const locations = ref<InventoryLocation[]>([])
const batches = ref<ProductBatch[]>([])
const rows = ref<InventoryAdjustment[]>([])
const showForm = ref(false)

const form = reactive({
  adjustment_number: '',
  adjustment_date: new Date().toISOString().slice(0, 10),
  location_id: null as number | null,
  reason: '',
  notes: '',
  product_id: null as number | null,
  tracking_method: 'lot' as 'none' | 'lot' | 'serial',
  batch_id: null as number | null,
  direction: 'out' as 'in' | 'out',
  quantity: '',
  unit_cost: 0,
  item_notes: '',
})

const locationOptions = computed(() => locations.value.map((item) => ({
  label: `${item.location_code} — ${item.location_name}`,
  value: Number(item.id),
})))
const productOptions = computed(() => products.value.map((item) => ({
  label: `${item.sku} — ${item.name}`,
  value: Number(item.id),
  keywords: item.barcode ?? '',
})))
const batchOptions = computed(() => batches.value
  .filter((item) => Number(item.product_id) === Number(form.product_id))
  .map((item) => ({
    label: item.serial_number
      ? `Serial ${item.serial_number}`
      : `${item.lot_code || item.batch_number || 'Batch'} · Sisa ${item.quantity_remaining}`,
    value: Number(item.id),
    description: item.expired_at ? `Kedaluwarsa: ${item.expired_at}` : undefined,
  })))
const trackingLabel = computed(() => ({
  none: 'Tanpa tracking',
  lot: 'Lot / Batch',
  serial: 'Serial number',
})[form.tracking_method])
const directionOptions = [
  { label: 'Penambahan stok', value: 'in' },
  { label: 'Pengurangan stok', value: 'out' },
]

function makeAdjustmentNumber(): string {
  const date = form.adjustment_date.replaceAll('-', '')
  return `ADJ-${date}-${String(Date.now()).slice(-6)}`
}

async function loadData(): Promise<void> {
  loading.value = true
  try {
    const [locationResult, productResult, adjustmentResult] = await Promise.all([
      inventoryService.getLocations({ is_active: true }),
      productService.getAll({ page: 1, per_page: 100, is_active: 1 }),
      inventoryService.getAdjustments({ page: 1, per_page: 50 }),
    ])
    locations.value = locationResult
    products.value = productResult.data.data?.items ?? []
    rows.value = adjustmentResult.items ?? []
    if (!form.location_id) {
      const defaultLocation = locations.value.find((item) => Number(item.is_default) === 1)
      form.location_id = defaultLocation ? Number(defaultLocation.id) : null
    }
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    loading.value = false
  }
}

async function onProductChange(value: string | number | null): Promise<void> {
  form.product_id = value === null || value === '' ? null : Number(value)
  form.batch_id = null
  batches.value = []
  if (!form.product_id) return
  try {
    const policy = await inventoryService.getProductPolicy(form.product_id)
    if (!policy.stock_managed) {
      form.product_id = null
      toast.warning('Produk ini tidak menggunakan pengelolaan stok.')
      return
    }
    form.tracking_method = policy.tracking_method
    await loadBatches()
  } catch (error) {
    form.product_id = null
    toast.error(getApiErrorMessage(error))
  }
}

async function loadBatches(): Promise<void> {
  form.batch_id = null
  if (!form.product_id) {
    batches.value = []
    return
  }
  try {
    const result = await inventoryService.getBatches({
      page: 1,
      per_page: 100,
      product_id: form.product_id,
    })
    batches.value = result.items ?? []
  } catch (error) {
    batches.value = []
    toast.error(getApiErrorMessage(error))
  }
}

function openForm(): void {
  form.adjustment_number = makeAdjustmentNumber()
  form.adjustment_date = new Date().toISOString().slice(0, 10)
  form.reason = ''
  form.notes = ''
  form.product_id = null
  form.tracking_method = 'lot'
  form.batch_id = null
  form.direction = 'out'
  form.quantity = ''
  form.unit_cost = 0
  form.item_notes = ''
  batches.value = []
  showForm.value = true
}

async function saveDraft(): Promise<void> {
  if (saving.value) return
  const quantity = Number(form.quantity)
  if (!form.location_id || !form.product_id || !form.reason.trim() || !Number.isFinite(quantity) || quantity <= 0) {
    toast.warning('Lokasi, produk, alasan, dan kuantitas wajib diisi dengan benar.')
    return
  }
  if (form.tracking_method === 'lot' && !form.batch_id) {
    toast.warning('Pilih batch untuk produk yang menggunakan tracking lot.')
    return
  }
  if (form.tracking_method === 'serial' && !form.batch_id) {
    toast.warning('Pilih serial number yang akan disesuaikan.')
    return
  }
  if (form.tracking_method === 'serial' && quantity !== 1) {
    toast.warning('Kuantitas produk serial harus tepat satu unit.')
    return
  }

  const selectedBatch = batches.value.find((item) => Number(item.id) === Number(form.batch_id))
  const item = {
    product_id: form.product_id,
    tracking_method: form.tracking_method,
    direction: form.direction,
    quantity,
    ...(form.tracking_method === 'lot' ? { batch_id: form.batch_id } : {}),
    ...(form.tracking_method === 'serial' ? { serial_number: selectedBatch?.serial_number ?? '' } : {}),
    ...(form.direction === 'in' ? { unit_cost: form.unit_cost } : {}),
    notes: form.item_notes.trim() || null,
  }
  const payload = {
    adjustment_number: form.adjustment_number,
    adjustment_date: form.adjustment_date,
    location_id: form.location_id,
    reason: form.reason.trim(),
    notes: form.notes.trim() || null,
    items: [item],
  } as InventoryAdjustmentPayload

  saving.value = true
  try {
    await inventoryService.createAdjustment(payload)
    toast.success('Draft stock adjustment berhasil disimpan.')
    showForm.value = false
    await loadData()
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}

async function postDraft(item: InventoryAdjustment): Promise<void> {
  const id = Number(item.id)
  if (!Number.isSafeInteger(id) || id < 1 || postingId.value !== null) return
  if (!window.confirm(`Posting ${item.adjustment_number}? Stok, mutasi, dan jurnal persediaan akan diperbarui dalam satu transaksi.`)) return
  postingId.value = id
  try {
    await inventoryService.postAdjustment(id)
    toast.success('Stock adjustment berhasil diposting.')
    await loadData()
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    postingId.value = null
  }
}

function formatCurrency(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value ?? 0))
}

onMounted(loadData)
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-400/10 dark:text-primary-300">
          <ClipboardList class="h-5 w-5" />
        </div>
        <div>
          <h1 class="text-xl font-semibold text-slate-900 dark:text-white">Stock Adjustment</h1>
          <p class="text-sm text-slate-500 dark:text-slate-400">Koreksi persediaan di luar proses stock opname dengan jejak mutasi dan jurnal.</p>
        </div>
      </div>
      <div class="flex gap-2">
        <button type="button" class="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm dark:border-slate-700" :disabled="loading" @click="loadData">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" /> Muat ulang
        </button>
        <button type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white" @click="openForm">
          <Plus class="h-4 w-4" /> Buat adjustment
        </button>
      </div>
    </header>

    <div v-if="showForm" class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="font-semibold text-slate-900 dark:text-white">Dokumen penyesuaian baru</h2>
        <span class="text-xs text-slate-500">Simpan sebagai draft sebelum posting</span>
      </div>
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BaseInput v-model="form.adjustment_number" label="Nomor dokumen" readonly />
        <BaseDatePicker v-model="form.adjustment_date" label="Tanggal penyesuaian" />
        <BaseSelect v-model="form.location_id" label="Gudang / lokasi" :options="locationOptions" placeholder="Pilih lokasi" />
        <BaseSelect :model-value="form.product_id" label="Produk" :options="productOptions" placeholder="Cari produk" searchable @update:model-value="onProductChange" />
        <BaseInput :model-value="trackingLabel" label="Kebijakan tracking produk" readonly />
        <BaseSelect
          v-if="form.tracking_method !== 'none'"
          v-model="form.batch_id"
          label="Batch / serial"
          :options="batchOptions"
          placeholder="Pilih batch atau serial"
          searchable
        />
        <BaseSelect v-model="form.direction" label="Jenis penyesuaian" :options="directionOptions" />
        <BaseInput v-model="form.quantity" label="Kuantitas" type="number" placeholder="0.000" />
        <BaseCurrencyInput v-if="form.direction === 'in'" v-model="form.unit_cost" label="Biaya per unit" />
        <div class="md:col-span-2 xl:col-span-3">
          <BaseInput v-model="form.reason" label="Alasan penyesuaian" placeholder="Barang rusak, ditemukan, hilang, koreksi input..." maxlength="120" />
        </div>
        <div class="md:col-span-2 xl:col-span-3">
          <BaseTextarea v-model="form.notes" label="Catatan dokumen" :rows="2" />
        </div>
      </div>
      <div class="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-slate-700" :disabled="saving" @click="showForm = false">Batal</button>
        <button type="button" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="saving" @click="saveDraft">{{ saving ? 'Menyimpan...' : 'Simpan draft' }}</button>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Riwayat penyesuaian persediaan</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950">
            <tr>
              <th class="px-4 py-3">Nomor / tanggal</th>
              <th class="px-4 py-3">Lokasi</th>
              <th class="px-4 py-3">Alasan</th>
              <th class="px-4 py-3">Nilai masuk</th>
              <th class="px-4 py-3">Nilai keluar</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading"><td colspan="7" class="px-4 py-8 text-center text-slate-500">Memuat dokumen...</td></tr>
            <tr v-else-if="!rows.length"><td colspan="7" class="px-4 py-8 text-center text-slate-500">Belum ada stock adjustment.</td></tr>
            <tr v-for="item in rows" :key="item.id">
              <td class="px-4 py-3">
                <p class="font-medium text-slate-900 dark:text-white">{{ item.adjustment_number }}</p>
                <p class="text-xs text-slate-500">{{ item.adjustment_date }}</p>
              </td>
              <td class="px-4 py-3">{{ item.location_name || item.location_code || '-' }}</td>
              <td class="px-4 py-3">{{ item.reason }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.total_gain_value) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.total_loss_value) }}</td>
              <td class="px-4 py-3"><span class="rounded-full px-2 py-1 text-xs" :class="item.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">{{ item.status }}</span></td>
              <td class="px-4 py-3 text-right">
                <button v-if="item.status === 'draft'" type="button" class="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50" :disabled="postingId !== null" @click="postDraft(item)">
                  <CheckCircle2 class="h-3.5 w-3.5" /> {{ postingId === Number(item.id) ? 'Posting...' : 'Posting' }}
                </button>
                <span v-else class="text-xs text-slate-400">Selesai</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
