<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Plus, RefreshCw, ClipboardList, Trash2 } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseDatePicker from '@/shared/components/ui/form/BaseDatePicker.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import TableRowActionMenu from '@/shared/components/ui/data/TableRowActionMenu.vue'
import type { TableRowAction } from '@/shared/components/ui/data/tableRowAction'
import productService, { type Product } from '@/modules/master/services/productService'
import { inventoryService } from '../services/inventoryService'
import type {
  InventoryAdjustment,
  InventoryAdjustmentDetail,
  InventoryAdjustmentItem,
  InventoryAdjustmentPayload,
  InventoryLocation,
  ProductBatch,
} from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderInventoryDocument } from '@/modules/inventory/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

interface AdjustmentLine {
  key: number
  product_id: number | null
  tracking_method: 'none' | 'lot' | 'serial'
  batch_id: number | null
  direction: 'in' | 'out'
  quantity: string
  unit_cost: number
  notes: string
  batches: ProductBatch[]
}

const toast = useToast()
const loading = ref(false)
const saving = ref(false)
const postingId = ref<number | null>(null)
const cancellingId = ref<number | null>(null)
const products = ref<Product[]>([])
const locations = ref<InventoryLocation[]>([])
const rows = ref<InventoryAdjustment[]>([])
const selectedDetail = ref<InventoryAdjustmentDetail | null>(null)
const printAdjustmentDocument = computed<PrintDocumentData>(() => ({
  title: 'Bukti Stock Adjustment',
  number: String(selectedDetail.value?.adjustment.adjustment_number ?? '—'),
  date: selectedDetail.value?.adjustment.adjustment_date ?? '—',
  status: selectedDetail.value?.adjustment.status ?? '—',
  metadata: [
    { label: 'Lokasi', value: selectedDetail.value?.adjustment.location_name ?? selectedDetail.value?.adjustment.location_code ?? '—' },
    { label: 'Alasan', value: selectedDetail.value?.adjustment.reason ?? '—' },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' }, { key: 'product', label: 'Produk' },
    { key: 'identity', label: 'Batch / Serial' }, { key: 'direction', label: 'Arah' },
    { key: 'quantity', label: 'Qty', align: 'right' }, { key: 'cost', label: 'Nilai', align: 'right' },
  ],
  rows: (selectedDetail.value?.items ?? []).map((line, index) => ({
    no: index + 1, product: line.product_name ?? line.sku ?? ('Produk #' + line.product_id),
    identity: line.serial_number ?? line.lot_code ?? line.batch_number ?? 'Tanpa batch',
    direction: line.direction === 'in' ? 'Masuk' : 'Keluar', quantity: line.quantity,
    cost: formatCurrency(line.cost_amount),
  })),
  totals: [
    { label: 'Nilai penambahan', value: formatCurrency(selectedDetail.value?.adjustment.total_gain_value ?? 0) },
    { label: 'Nilai pengurangan', value: formatCurrency(selectedDetail.value?.adjustment.total_loss_value ?? 0) },
  ],
  notes: selectedDetail.value?.adjustment.notes,
}))

const detailLoading = ref(false)
const showForm = ref(false)

const form = reactive({
  adjustment_number: '',
  adjustment_date: new Date().toISOString().slice(0, 10),
  location_id: null as number | null,
  reason: '',
  notes: '',
})
const itemLines = ref<AdjustmentLine[]>([])

function createLine(): AdjustmentLine {
  return {
    key: Date.now() + Math.floor(Math.random() * 100000),
    product_id: null,
    tracking_method: 'lot',
    batch_id: null,
    direction: 'out',
    quantity: '',
    unit_cost: 0,
    notes: '',
    batches: [],
  }
}

const locationOptions = computed(() => locations.value.map((item) => ({
  label: `${item.location_code} — ${item.location_name}`,
  value: Number(item.id),
})))
const productOptions = computed(() => products.value.map((item) => ({
  label: `${item.sku} — ${item.name}`,
  value: Number(item.id),
  keywords: item.barcode ?? '',
})))
const directionOptions = [
  { label: 'Penambahan stok', value: 'in' },
  { label: 'Pengurangan stok', value: 'out' },
]

function batchOptions(line: AdjustmentLine) {
  return line.batches.map((item) => ({
    label: item.serial_number
      ? `Serial ${item.serial_number}`
      : `${item.lot_code || item.batch_number || 'Batch'} · Sisa ${item.quantity_remaining}`,
    value: Number(item.id),
    description: item.expired_at ? `Kedaluwarsa: ${item.expired_at}` : undefined,
  }))
}

function onBatchChange(line: AdjustmentLine, value: string | number | null): void {
  line.batch_id = value === null || value === '' ? null : Number(value)
  if (line.direction === 'in' && line.batch_id) {
    const batch = line.batches.find((item) => Number(item.id) === Number(line.batch_id))
    if (batch) line.unit_cost = Number(batch.unit_cost ?? 0)
  }
}

function onDirectionChange(line: AdjustmentLine, value: string | number | null): void {
  line.direction = value === 'in' ? 'in' : 'out'
  if (line.direction === 'in' && line.batch_id) {
    const batch = line.batches.find((item) => Number(item.id) === Number(line.batch_id))
    if (batch) line.unit_cost = Number(batch.unit_cost ?? 0)
  }
}

function trackingLabel(line: AdjustmentLine): string {
  return ({
    none: 'Tanpa tracking',
    lot: 'Lot / Batch',
    serial: 'Serial number',
  })[line.tracking_method]
}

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

async function onProductChange(line: AdjustmentLine, value: string | number | null): Promise<void> {
  line.product_id = value === null || value === '' ? null : Number(value)
  line.batch_id = null
  line.batches = []
  if (!line.product_id) return

  try {
    const policy = await inventoryService.getProductPolicy(line.product_id)
    if (!policy.stock_managed) {
      line.product_id = null
      toast.warning('Produk ini tidak menggunakan pengelolaan stok.')
      return
    }
    line.tracking_method = policy.tracking_method
    if (policy.tracking_method !== 'none') {
      const result = await inventoryService.getBatches({
        page: 1,
        per_page: 100,
        product_id: line.product_id,
      })
      line.batches = result.items ?? []
    }
  } catch (error) {
    line.product_id = null
    toast.error(getApiErrorMessage(error))
  }
}

function openForm(): void {
  form.adjustment_date = new Date().toISOString().slice(0, 10)
  form.adjustment_number = makeAdjustmentNumber()
  form.reason = ''
  form.notes = ''
  form.location_id = locations.value.find((item) => Number(item.is_default) === 1)?.id ?? locations.value[0]?.id ?? null
  itemLines.value = [createLine()]
  showForm.value = true
}

function addLine(): void {
  itemLines.value.push(createLine())
}

function removeLine(index: number): void {
  if (itemLines.value.length <= 1) {
    toast.warning('Dokumen harus memiliki minimal satu item.')
    return
  }
  itemLines.value.splice(index, 1)
}

function buildItems(): InventoryAdjustmentItem[] | null {
  const result: InventoryAdjustmentItem[] = []
  for (let index = 0; index < itemLines.value.length; index++) {
    const line = itemLines.value[index]
    const quantity = Number(line.quantity)
    if (!line.product_id || !Number.isFinite(quantity) || quantity <= 0) {
      toast.warning(`Produk dan kuantitas item ${index + 1} wajib diisi dengan benar.`)
      return null
    }
    if (line.tracking_method !== 'none' && !line.batch_id) {
      toast.warning(`Batch atau serial item ${index + 1} wajib dipilih.`)
      return null
    }
    if (line.tracking_method === 'serial' && quantity !== 1) {
      toast.warning(`Kuantitas item serial ${index + 1} harus tepat satu unit.`)
      return null
    }
    if (line.direction === 'in' && (!Number.isFinite(line.unit_cost) || line.unit_cost <= 0)) {
      toast.warning(`Biaya per unit item masuk ${index + 1} harus diisi lebih dari nol.`)
      return null
    }

    const common = {
      product_id: line.product_id,
      direction: line.direction,
      quantity,
      ...(line.direction === 'in' ? { unit_cost: line.unit_cost } : {}),
      notes: line.notes.trim() || null,
    }
    if (line.tracking_method === 'none') {
      result.push({ ...common, tracking_method: 'none', batch_id: null })
    } else if (line.tracking_method === 'lot') {
      result.push({ ...common, tracking_method: 'lot', batch_id: line.batch_id as number })
    } else {
      const serial = line.batches.find((batch) => Number(batch.id) === Number(line.batch_id))?.serial_number
      if (!serial) {
        toast.warning(`Serial number item ${index + 1} tidak valid.`)
        return null
      }
      result.push({ ...common, tracking_method: 'serial', serial_number: serial, quantity: 1 })
    }
  }
  return result
}

async function saveDraft(): Promise<void> {
  if (saving.value) return
  if (!form.location_id || !form.reason.trim()) {
    toast.warning('Lokasi dan alasan penyesuaian wajib diisi.')
    return
  }
  const items = buildItems()
  if (!items) return

  const payload: InventoryAdjustmentPayload = {
    adjustment_number: form.adjustment_number,
    adjustment_date: form.adjustment_date,
    location_id: form.location_id,
    reason: form.reason.trim(),
    notes: form.notes.trim() || null,
    items,
  }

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

function adjustmentActions(item: InventoryAdjustment): TableRowAction[] {
  return item.status === 'draft'
    ? [{ key: 'post', label: postingId.value === Number(item.id) ? 'Posting…' : 'Posting', disabled: postingId.value !== null || cancellingId.value !== null },
       { key: 'cancel', label: cancellingId.value === Number(item.id) ? 'Membatalkan…' : 'Batalkan', danger: true, disabled: postingId.value !== null || cancellingId.value !== null }]
    : []
}
function handleAdjustmentAction(item: InventoryAdjustment, action: string): void {
  if (action === 'post') void postDraft(item)
  else if (action === 'cancel') void cancelDraft(item)
}

async function openDetail(item: InventoryAdjustment): Promise<void> {
  const id = Number(item.id)
  if (!Number.isSafeInteger(id) || id < 1 || detailLoading.value) return
  detailLoading.value = true
  try {
    selectedDetail.value = await inventoryService.getAdjustmentDetail(id)
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    detailLoading.value = false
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

async function cancelDraft(item: InventoryAdjustment): Promise<void> {
  const id = Number(item.id)
  if (!Number.isSafeInteger(id) || id < 1 || cancellingId.value !== null) return
  if (!window.confirm(`Batalkan draft ${item.adjustment_number}? Tidak ada perubahan stok karena dokumen belum diposting.`)) return
  cancellingId.value = id
  try {
    await inventoryService.cancelAdjustment(id)
    toast.success('Draft stock adjustment berhasil dibatalkan.')
    await loadData()
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    cancellingId.value = null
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
        <div class="md:col-span-2 xl:col-span-3">
          <BaseInput v-model="form.reason" label="Alasan penyesuaian" placeholder="Barang rusak, ditemukan, hilang, koreksi input..." maxlength="120" />
        </div>
        <div class="md:col-span-2 xl:col-span-3">
          <BaseTextarea v-model="form.notes" label="Catatan dokumen" :rows="2" />
        </div>
      </div>

      <div class="mt-6 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Item penyesuaian</h3>
          <button type="button" class="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold dark:border-slate-700" @click="addLine">
            <Plus class="h-3.5 w-3.5" /> Tambah item
          </button>
        </div>

        <div v-for="(line, index) in itemLines" :key="line.key" class="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <div class="mb-3 flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Item {{ index + 1 }}</span>
            <button type="button" class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-40" :disabled="itemLines.length <= 1" @click="removeLine(index)">
              <Trash2 class="h-3.5 w-3.5" /> Hapus
            </button>
          </div>
          <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <BaseSelect :model-value="line.product_id" label="Produk" :options="productOptions" placeholder="Cari produk" searchable @update:model-value="onProductChange(line, $event)" />
            <BaseInput :model-value="trackingLabel(line)" label="Kebijakan tracking" readonly />
            <BaseSelect
              v-if="line.tracking_method !== 'none'"
              :model-value="line.batch_id"
              label="Batch / serial"
              :options="batchOptions(line)"
              placeholder="Pilih batch atau serial"
              searchable
              @update:model-value="onBatchChange(line, $event)"
            />
            <BaseSelect :model-value="line.direction" label="Jenis penyesuaian" :options="directionOptions" @update:model-value="onDirectionChange(line, $event)" />
            <BaseInput v-model="line.quantity" label="Kuantitas" type="number" placeholder="0.000" />
            <BaseInput v-if="line.direction === 'in'" :model-value="line.unit_cost" label="Biaya per unit" type="number" step="0.000001" placeholder="0.000000" @update:model-value="line.unit_cost = Number($event)" />
            <div class="md:col-span-2">
              <BaseInput v-model="line.notes" label="Catatan item" placeholder="Keterangan khusus item (opsional)" />
            </div>
          </div>
        </div>
      </div>

      <div class="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-slate-700" :disabled="saving" @click="showForm = false">Batal</button>
        <button type="button" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="saving" @click="saveDraft">{{ saving ? 'Menyimpan...' : 'Simpan draft' }}</button>
      </div>
    </div>

    <div v-if="selectedDetail" class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Detail {{ selectedDetail.adjustment.adjustment_number }}</h2>
          <p class="mt-1 text-xs text-slate-500">{{ selectedDetail.adjustment.location_name }} · {{ selectedDetail.adjustment.adjustment_date }} · {{ selectedDetail.adjustment.status }}</p>
        </div>
        <div class="flex items-center gap-2"><PrintDocumentButton :renderer="renderInventoryDocument" :document="printAdjustmentDocument" purpose="document" label="Cetak bukti" /><button type="button" class="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700" @click="selectedDetail = null">Tutup detail</button></div>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950">
            <tr>
              <th class="px-4 py-3">Produk</th>
              <th class="px-4 py-3">Identitas</th>
              <th class="px-4 py-3">Arah</th>
              <th class="px-4 py-3 text-right">Kuantitas</th>
              <th class="px-4 py-3 text-right">Biaya/unit</th>
              <th class="px-4 py-3 text-right">Nilai</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="line in selectedDetail.items" :key="line.id">
              <td class="px-4 py-3"><p class="font-medium">{{ line.product_name }}</p><p class="text-xs text-slate-500">{{ line.sku }}</p></td>
              <td class="px-4 py-3">{{ line.serial_number || line.lot_code || line.batch_number || 'Tanpa batch' }}</td>
              <td class="px-4 py-3">{{ line.direction === 'in' ? 'Masuk' : 'Keluar' }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ line.quantity }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(line.unit_cost) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(line.cost_amount) }}</td>
            </tr>
          </tbody>
        </table>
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
                <button type="button" class="font-medium text-primary-700 hover:underline dark:text-primary-300" :disabled="detailLoading" @click="openDetail(item)">{{ item.adjustment_number }}</button>
                <p class="text-xs text-slate-500">{{ item.adjustment_date }}</p>
              </td>
              <td class="px-4 py-3">{{ item.location_name || item.location_code || '-' }}</td>
              <td class="px-4 py-3">{{ item.reason }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.total_gain_value) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatCurrency(item.total_loss_value) }}</td>
              <td class="px-4 py-3"><span class="rounded-full px-2 py-1 text-xs" :class="item.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : item.status === 'cancelled' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'">{{ item.status }}</span></td>
              <td class="px-4 py-3 text-right">
                <TableRowActionMenu :actions="adjustmentActions(item)" @select="action => handleAdjustmentAction(item, action)" />
                <span v-if="item.status !== 'draft'" class="text-xs text-slate-400">{{ item.status === 'cancelled' ? 'Dibatalkan' : 'Selesai' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>