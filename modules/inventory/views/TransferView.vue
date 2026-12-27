<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeftRight, Plus, RefreshCw, MapPin, Package, ClipboardList, X, CheckCircle2, Clock3, Ban, Printer } from '@lucide/vue'
import { getApiErrorMessage } from '@/core/api/errors'
import { formatNumber } from '@/core/utils/formatter'
import { useToast } from '@/shared/composables/useToast'
import { inventoryService } from '../services/inventoryService'
import type { InventoryLocation, InventoryTransfer, ProductBatch, StockOverview } from '../types/inventory'
import InventoryTransferForm from '../components/InventoryTransferForm.vue'
import { printTransportService } from '@/modules/templates/services/printTransportService'
import type { PrintDocumentData } from '@/modules/templates/types/print'
import { renderInventoryDocument } from '@/modules/inventory/printing/documentRenderer'

const toast = useToast()

const locations = ref<InventoryLocation[]>([])
const transfers = ref<InventoryTransfer[]>([])
const batches = ref<ProductBatch[]>([])
const untrackedProducts = ref<StockOverview[]>([])

const loading = ref(false)
const loadingBatches = ref(false)
const saving = ref(false)
const postingId = ref<number | null>(null)
const printingTransferId = ref<number | null>(null)

const showForm = ref(false)
const showLocationForm = ref(false)

const locationForm = ref({
  location_code: '',
  location_name: '',
  location_type: 'warehouse',
  is_default: false,
})

const form = ref({
  from_location_id: 0,
  to_location_id: 0,
  quantity: 1,
  notes: '',
})

const draftCount = computed(() => transfers.value.filter((item) => item.status === 'draft').length)

const postedCount = computed(() => transfers.value.filter((item) => ['posted', 'received'].includes(item.status)).length)

function statusLabel(status: InventoryTransfer['status']): string {
  const labels: Record<InventoryTransfer['status'], string> = {
    draft: 'Draft',
    posted: 'Diposting',
    in_transit: 'Dalam perjalanan',
    received: 'Diterima',
    cancelled: 'Dibatalkan',
  }

  return labels[status] ?? status
}

function statusClass(status: InventoryTransfer['status']): string {
  const classes: Record<InventoryTransfer['status'], string> = {
    draft: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300',
    posted: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300',
    in_transit: 'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-400/10 dark:text-blue-300',
    received: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300',
    cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-400/10 dark:text-rose-300',
  }

  return classes[status]
}

function formatDate(value: string): string {
  if (!value) return '-'

  const datePart = value.slice(0, 10)
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart)

  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

async function loadLocations(): Promise<void> {
  const result = await inventoryService.getLocations({
    is_active: true,
  })

  // API IDs may be serialized as strings; normalize them before strict comparisons
  // and before passing the selected ID to Number-typed child props.
  locations.value = result.map((location) => ({
    ...location,
    id: Number(location.id),
  }))

  if (!locations.value.some((location) => location.id === form.value.from_location_id)) {
    const defaultLocation = locations.value.find((location) => Number(location.is_default) === 1)

    form.value.from_location_id = defaultLocation?.id ?? locations.value[0]?.id ?? 0
  }

  if (
    !locations.value.some((location) => location.id === form.value.to_location_id) ||
    form.value.to_location_id === form.value.from_location_id
  ) {
    form.value.to_location_id = locations.value.find((location) => location.id !== form.value.from_location_id)?.id ?? 0
  }
}

async function handleTransferSourceChange(locationId: number): Promise<void> {
  form.value.from_location_id = locationId
  await loadBatches()
}

async function loadBatches(): Promise<void> {
  batches.value = []
  untrackedProducts.value = []

  if (!form.value.from_location_id) return

  loadingBatches.value = true

  try {
    const [batchResult, stockResult] = await Promise.all([
      inventoryService.getBatches({
        page: 1,
        per_page: 100,
        location_id: form.value.from_location_id,
        exact_location: true,
        status: 'available',
      }),
      inventoryService.getStockOverview({
        page: 1,
        per_page: 100,
        location_id: form.value.from_location_id,
        exact_location: true,
      }),
    ])

    batches.value = batchResult.items.filter((batch) => Number(batch.location_available ?? 0) > 0)
    untrackedProducts.value = stockResult.items.filter((product) =>
      product.tracking_method === 'none' &&
      Number(product.stock_managed) === 1 &&
      Number(product.available_stock) > 0
    )
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat batch pada lokasi asal.'))
  } finally {
    loadingBatches.value = false
  }
}

async function loadTransfers(): Promise<void> {
  const result = await inventoryService.getTransfers({
    page: 1,
    per_page: 100,
  })

  transfers.value = result.items
}

async function loadData(): Promise<void> {
  if (loading.value) return

  loading.value = true

  try {
    await loadLocations()

    await Promise.all([loadBatches(), loadTransfers()])
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat data transfer inventory.'))
  } finally {
    loading.value = false
  }
}

function resetLocationForm(): void {
  locationForm.value = {
    location_code: '',
    location_name: '',
    location_type: 'warehouse',
    is_default: false,
  }
}

function resetTransferForm(): void {
  form.value.quantity = 1
  form.value.notes = ''
}

async function createLocation(): Promise<void> {
  const code = locationForm.value.location_code.trim()
  const name = locationForm.value.location_name.trim()

  if (!code || !name) {
    toast.warning('Kode dan nama lokasi wajib diisi.')
    return
  }

  saving.value = true

  try {
    await inventoryService.createLocation({
      location_code: code,
      location_name: name,
      location_type: locationForm.value.location_type,
      is_default: locationForm.value.is_default,
    })

    toast.success('Lokasi inventory berhasil dibuat.')

    resetLocationForm()
    showLocationForm.value = false

    await loadLocations()
    await loadBatches()
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal membuat lokasi inventory.'))
  } finally {
    saving.value = false
  }
}

// Direct posting always persists a draft first so a posting failure remains recoverable.
async function createDraftFromPayload(
  payload: {
    from_location_id: number
    to_location_id: number
    notes: string | null
    items: Array<{ batch_id: number | null; product_id?: number; quantity: number }>
  },
  action: 'draft' | 'post',
): Promise<void> {
  if (saving.value) return

  saving.value = true

  try {
    const created = await inventoryService.createTransfer(payload)

    if (action === 'post') {
      try {
        await inventoryService.postTransfer(created.id)
        toast.success('Transfer berhasil disimpan dan diposting. Stok telah diperbarui.')
      } catch (error) {
        toast.error(
          `Draft transfer tersimpan, tetapi gagal diposting: ${getApiErrorMessage(error, 'Silakan posting dari daftar transfer.')}`,
        )
      }
    } else {
      toast.success('Draft transfer berhasil disimpan.')
    }

    showForm.value = false
    resetTransferForm()
    await Promise.all([loadBatches(), loadTransfers()])
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal menyimpan transfer.'))
  } finally {
    saving.value = false
  }
}


async function printTransfer(transfer: InventoryTransfer): Promise<void> {
  if (transfer.status === 'draft' || printingTransferId.value !== null) return
  printingTransferId.value = Number(transfer.id)
  try {
    const result = await inventoryService.getMovements({
      reference_type: 'inventory_transfer',
      reference_id: transfer.id,
      per_page: 1000,
    })
    const outbound = result.items.filter(item => Number(item.quantity_out) > 0)
    if (outbound.length === 0) throw new Error('Rincian mutasi transfer belum tersedia. Dokumen tidak dapat dicetak tanpa rincian item.')
    const document: PrintDocumentData = {
      title: 'Bukti Transfer Stok',
      number: transfer.transfer_number,
      date: transfer.transfer_date,
      status: statusLabel(transfer.status),
      metadata: [
        { label: 'Lokasi asal', value: transfer.from_location_name ?? transfer.from_location_code ?? transfer.from_location_id },
        { label: 'Lokasi tujuan', value: transfer.to_location_name ?? transfer.to_location_code ?? transfer.to_location_id },
      ],
      columns: [
        { key: 'no', label: 'No', align: 'center' }, { key: 'sku', label: 'SKU' },
        { key: 'product', label: 'Produk' }, { key: 'batch', label: 'Batch / Serial' },
        { key: 'quantity', label: 'Qty dipindahkan', align: 'right' },
        { key: 'cost', label: 'Biaya/unit', align: 'right' },
        { key: 'value', label: 'Nilai', align: 'right' },
      ],
      rows: outbound.map((item, index) => ({
        no: index + 1, sku: item.sku, product: item.product_name,
        batch: item.serial_number ?? item.lot_code ?? item.batch_number ?? 'Tanpa batch',
        quantity: formatNumber(item.quantity_out), cost: new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(item.unit_cost || 0)),
        value: new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(item.quantity_out || 0) * Number(item.unit_cost || 0)),
      })),
      notes: transfer.notes,
      footer: 'Bukti transfer stok antar lokasi. Periksa kuantitas dan identitas batch/serial saat penerimaan.',
    }
    await printTransportService.print('document', renderInventoryDocument(document))
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Bukti transfer gagal dicetak.'))
  } finally {
    printingTransferId.value = null
  }
}

async function postTransfer(transfer: InventoryTransfer): Promise<void> {
  if (transfer.status !== 'draft' || postingId.value !== null) return

  const confirmed = window.confirm(`Posting transfer ${transfer.transfer_number}? Stok lokasi asal dan tujuan akan diperbarui.`)

  if (!confirmed) return

  postingId.value = transfer.id

  try {
    await inventoryService.postTransfer(transfer.id)

    toast.success('Transfer berhasil diposting.')

    await Promise.all([loadBatches(), loadTransfers()])
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memposting transfer.'))
  } finally {
    postingId.value = null
  }
}

function openTransferForm(): void {
  resetTransferForm()
  showLocationForm.value = false
  showForm.value = true
}

function openLocationForm(): void {
  showForm.value = false
  showLocationForm.value = true
}

onMounted(loadData)
</script>

<template>
  <section class="w-full space-y-6">
    <header class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <div class="flex items-center gap-2">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-400/10 dark:text-primary-400"
          >
            <ArrowLeftRight class="h-5 w-5" />
          </div>
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Transfer Stok</h1>
            <p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Pemindahan stok antar lokasi dalam organisasi.</p>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          :disabled="loading || saving"
          @click="loadData"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          Muat ulang
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          :disabled="loading || saving"
          @click="openLocationForm"
        >
          <MapPin class="h-4 w-4" />
          Tambah lokasi
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="loading || saving || locations.length < 2"
          @click="openTransferForm"
        >
          <Plus class="h-4 w-4" />
          Buat transfer
        </button>
      </div>
    </header>

    <div class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-500 dark:text-slate-400">Total dokumen</span>
          <ClipboardList class="h-5 w-5 text-slate-400" />
        </div>
        <p class="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          {{ transfers.length }}
        </p>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-500 dark:text-slate-400">Menunggu posting</span>
          <Clock3 class="h-5 w-5 text-amber-500" />
        </div>
        <p class="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          {{ draftCount }}
        </p>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-500 dark:text-slate-400">Sudah diposting</span>
          <CheckCircle2 class="h-5 w-5 text-emerald-500" />
        </div>
        <p class="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          {{ postedCount }}
        </p>
      </div>
    </div>

    <form
      v-if="showLocationForm"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" @click.self="showLocationForm = false"
      @submit.prevent="createLocation"
    >
      <div class="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-slate-100">Tambah lokasi inventory</h2>
          <p class="mt-1 text-xs text-slate-500">Daftarkan lokasi penyimpanan baru untuk unit aktif.</p>
        </div>
        <button
          type="button"
          class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Tutup form lokasi"
          :disabled="saving"
          @click="showLocationForm = false"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <div class="grid gap-4 p-5 md:grid-cols-2">
        <label class="space-y-1.5 text-sm">
          <span class="font-medium text-slate-700 dark:text-slate-300">Kode lokasi</span>
          <input
            v-model="locationForm.location_code"
            type="text"
            maxlength="40"
            required
            placeholder="WH-01"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            :disabled="saving"
          />
        </label>

        <label class="space-y-1.5 text-sm">
          <span class="font-medium text-slate-700 dark:text-slate-300">Nama lokasi</span>
          <input
            v-model="locationForm.location_name"
            type="text"
            maxlength="120"
            required
            placeholder="Gudang Utama"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            :disabled="saving"
          />
        </label>

        <label class="space-y-1.5 text-sm">
          <span class="font-medium text-slate-700 dark:text-slate-300">Jenis lokasi</span>
          <select
            v-model="locationForm.location_type"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            :disabled="saving"
          >
            <option value="warehouse">Gudang</option>
            <option value="store">Toko</option>
            <option value="rack">Rak</option>
            <option value="transit">Transit</option>
            <option value="other">Lainnya</option>
          </select>
        </label>

        <label class="flex items-center gap-2 self-end pb-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            v-model="locationForm.is_default"
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            :disabled="saving"
          />
          Jadikan lokasi default unit
        </label>
      </div>

      <div class="flex justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
        <button
          type="button"
          class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          :disabled="saving"
          @click="showLocationForm = false"
        >
          Batal
        </button>
        <button
          type="submit"
          class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:opacity-50"
          :disabled="saving"
        >
          {{ saving ? 'Menyimpan...' : 'Simpan lokasi' }}
        </button>
      </div>
      </div>
    </form>

    <section
      v-if="showForm"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" @click.self="showForm = false"
    >
      <div class="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-5 flex items-center justify-between">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-white">Buat draft transfer</h2>
          <p class="mt-1 text-xs text-slate-500">Tentukan lokasi asal, tujuan, batch, dan jumlah yang dipindahkan.</p>
        </div>
        <button
          type="button"
          class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          :disabled="saving"
          aria-label="Tutup form transfer"
          @click="showForm = false"
        >
          <X class="h-5 w-5" />
        </button>
      </div>
      <InventoryTransferForm
        :locations="locations"
        :batches="batches"
        :untracked-products="untrackedProducts"
        :loading-batches="loadingBatches"
        :saving="saving"
        :initial-from-location-id="form.from_location_id"
        @submit="createDraftFromPayload"
        @update:from-location-id="handleTransferSourceChange"
        @cancel="showForm = false"
      />
      </div>
    </section>

    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div
        class="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
      >
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-slate-100">Riwayat transfer</h2>
          <p class="mt-1 text-xs text-slate-500">Dokumen transfer stok antar lokasi.</p>
        </div>
        <span class="text-xs text-slate-500">{{ transfers.length }} dokumen ditampilkan</span>
      </div>

      <div v-if="loading" class="flex flex-col items-center justify-center gap-3 px-5 py-14">
        <RefreshCw class="h-6 w-6 animate-spin text-primary-500" />
        <p class="text-sm text-slate-500">Memuat data transfer...</p>
      </div>

      <div v-else-if="transfers.length === 0" class="flex flex-col items-center justify-center px-5 py-14 text-center">
        <div class="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
          <Package class="h-6 w-6" />
        </div>
        <h3 class="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">Belum ada transfer stok</h3>
        <p class="mt-1 max-w-sm text-sm text-slate-500">Dokumen transfer yang dibuat akan ditampilkan di sini.</p>
        <button
          v-if="locations.length >= 2"
          type="button"
          class="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-primary-700"
          @click="openTransferForm"
        >
          <Plus class="h-4 w-4" />
          Buat transfer pertama
        </button>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-[850px] w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-950">
            <tr>
              <th class="px-5 py-3">Nomor dokumen</th>
              <th class="px-5 py-3">Lokasi asal</th>
              <th class="px-5 py-3">Lokasi tujuan</th>
              <th class="px-5 py-3">Tanggal</th>
              <th class="px-5 py-3">Status</th>
              <th class="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="transfer in transfers" :key="transfer.id" class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td class="whitespace-nowrap px-5 py-3.5">
                <span class="font-medium text-slate-900 dark:text-slate-100">
                  {{ transfer.transfer_number }}
                </span>
              </td>

              <td class="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                {{ transfer.from_location_name || '-' }}
              </td>

              <td class="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                {{ transfer.to_location_name || '-' }}
              </td>

              <td class="whitespace-nowrap px-5 py-3.5 text-slate-600 dark:text-slate-300">
                {{ formatDate(transfer.transfer_date) }}
              </td>

              <td class="px-5 py-3.5">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset"
                  :class="statusClass(transfer.status)"
                >
                  <Clock3 v-if="transfer.status === 'draft'" class="h-3.5 w-3.5" />
                  <CheckCircle2 v-else-if="transfer.status === 'posted'" class="h-3.5 w-3.5" />
                  <Ban v-else class="h-3.5 w-3.5" />
                  {{ statusLabel(transfer.status) }}
                </span>
              </td>

              <td class="whitespace-nowrap px-5 py-3.5 text-right">
                <button
                  v-if="transfer.status === 'draft'"
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="postingId !== null || saving"
                  @click="postTransfer(transfer)"
                >
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  {{ postingId === transfer.id ? 'Memproses...' : 'Posting' }}
                </button>
                <button
                  type="button"
                  class="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  :disabled="transfer.status === 'draft' || printingTransferId !== null"
                  :title="transfer.status === 'draft' ? 'Posting transfer terlebih dahulu agar rincian mutasi tersedia.' : 'Cetak bukti transfer'"
                  @click="printTransfer(transfer)"
                >
                  <Printer class="h-3.5 w-3.5" />
                  {{ printingTransferId === Number(transfer.id) ? 'Menyiapkan…' : 'Cetak' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div
      v-if="locations.length < 2 && !loading"
      class="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-400/5"
    >
      <MapPin class="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div>
        <p class="text-sm font-medium text-amber-800 dark:text-amber-300">Minimal dua lokasi aktif diperlukan.</p>
        <p class="mt-1 text-sm text-amber-700 dark:text-amber-400">Tambahkan lokasi asal dan tujuan sebelum membuat transfer stok.</p>
      </div>
    </div>
  </section>
</template>
