<script setup lang="ts">
import { computed, reactive } from 'vue'
import { X } from 'lucide-vue-next'

import type { GoodsReceiptItem } from '../types/goodsReceipt'
import type {
  GoodsReceiptPostPayload,
  GoodsReceiptBatchRow,
  GoodsReceiptSerialRow,
} from '../services/goodsReceiptService'

const props = defineProps<{
  items: GoodsReceiptItem[]
  loading?: boolean
}>()

const emit = defineEmits<{
  select: [payload: GoodsReceiptPostPayload]
  close: []
}>()

const rows = reactive<Record<number, GoodsReceiptBatchRow[]>>({})
const serialTexts = reactive<Record<number, string>>({})
const serialExpiries = reactive<Record<number, string>>({})

function isStockManaged(item: GoodsReceiptItem): boolean {
  return item.stock_managed == null || Number(item.stock_managed) !== 0
}

function isLotTracked(item: GoodsReceiptItem): boolean {
  return isStockManaged(item) && (item.tracking_method ?? 'lot') === 'lot'
}

function isNonStock(item: GoodsReceiptItem): boolean {
  return !isStockManaged(item)
}

function isUntracked(item: GoodsReceiptItem): boolean {
  return isStockManaged(item) && item.tracking_method === 'none'
}

function isSerial(item: GoodsReceiptItem): boolean {
  return isStockManaged(item) && item.tracking_method === 'serial'
}

function serialNumbers(item: GoodsReceiptItem): string[] {
  return (serialTexts[item.id] ?? '')
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean)
}

props.items.forEach((item) => {
  if (isLotTracked(item)) {
    rows[item.id] = [
      {
        batch_number: '',
        quantity: Number(item.quantity_received),
        expired_at: null,
      },
    ]
  }

  if (isSerial(item)) {
    serialTexts[item.id] = ''
    serialExpiries[item.id] = ''
  }
})

const totals = computed(() => {
  const result: Record<number, number> = {}

  props.items.forEach((item) => {
    result[item.id] = (rows[item.id] ?? []).reduce((sum, batch) => sum + Number(batch.quantity || 0), 0)
  })

  return result
})

function isQuantityValid(item: GoodsReceiptItem): boolean {
  const received = Number(item.quantity_received)
  const allocated = totals.value[item.id] ?? 0
  return Number.isFinite(received) && Math.abs(received - allocated) <= 0.0001
}

function isBatchValid(item: GoodsReceiptItem, batch: GoodsReceiptBatchRow): boolean {
  const quantity = Number(batch.quantity)
  return Number.isFinite(quantity) &&
    quantity > 0 &&
    (!item.requires_expiry || Boolean(batch.expired_at))
}

function isSerialValid(item: GoodsReceiptItem): boolean {
  const expected = Number(item.quantity_base ?? item.quantity_received)
  const values = serialNumbers(item)
  const unique = new Set(values.map((value) => value.toLocaleLowerCase()))

  return Number.isInteger(expected) &&
    expected > 0 &&
    values.length === expected &&
    unique.size === values.length &&
    values.every((value) => value.length <= 120) &&
    (!item.requires_expiry || Boolean(serialExpiries[item.id]))
}

const canSubmit = computed(() => {
  if (!props.items.length) return false

  return props.items.every((item) => {
    if (isNonStock(item) || isUntracked(item)) return true
    if (isSerial(item)) return isSerialValid(item)

    const batches = rows[item.id] ?? []
    return batches.length > 0 &&
      isQuantityValid(item) &&
      batches.every((batch) => isBatchValid(item, batch))
  })
})

function addBatch(itemId: number): void {
  if (props.loading) return
  if (!rows[itemId]) rows[itemId] = []

  rows[itemId].push({
    batch_number: '',
    quantity: 0,
    expired_at: null,
  })
}

function removeBatch(itemId: number, index: number): void {
  if (props.loading || !rows[itemId] || rows[itemId].length <= 1) return
  rows[itemId].splice(index, 1)
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 4,
  }).format(Number(value) || 0)
}

function submit(): void {
  if (!canSubmit.value || props.loading) return

  const batchBreakdown: Record<number, GoodsReceiptBatchRow[]> = {}
  const serialBreakdown: Record<number, GoodsReceiptSerialRow[]> = {}

  props.items.forEach((item) => {
    if (isLotTracked(item)) {
      batchBreakdown[item.id] = (rows[item.id] ?? []).map((batch) => ({
        batch_number: batch.batch_number.trim(),
        quantity: Number(batch.quantity),
        expired_at: batch.expired_at || null,
      }))
    }

    if (isSerial(item)) {
      serialBreakdown[item.id] = serialNumbers(item).map((serialNumber) => ({
        serial_number: serialNumber,
        expired_at: serialExpiries[item.id] || null,
      }))
    }
  })

  emit('select', {
    ...(Object.keys(batchBreakdown).length > 0 ? { batch_breakdown: batchBreakdown } : {}),
    ...(Object.keys(serialBreakdown).length > 0 ? { serial_breakdown: serialBreakdown } : {}),
  })
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:border-sky-900/50 dark:bg-sky-900/20 dark:text-sky-200">
      Rincian mengikuti kebijakan produk: lot, serial, atau saldo tanpa tracking. Jumlah serial harus sama dengan kuantitas satuan dasar.
    </div>

    <div
      v-for="item in props.items"
      :key="item.id"
      class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ item.product_name || `Produk #${item.product_id}` }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500">
            SKU: {{ item.sku || '-' }}
            <span v-if="item.tracking_method">· Tracking {{ item.tracking_method }}</span>
          </p>
        </div>

        <div class="text-right">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Jumlah diterima</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {{ formatNumber(item.quantity_received) }} {{ item.unit_abbreviation || item.unit_name || '' }}
          </p>
        </div>
      </div>

      <div v-if="isNonStock(item)" class="p-4">
        <p class="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          Produk ini tidak dikelola sebagai persediaan. Posting penerimaan tidak mengubah saldo inventory.
        </p>
      </div>

      <div v-else-if="isUntracked(item)" class="p-4">
        <p class="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          Tracking lot tidak digunakan. Seluruh jumlah diterima akan masuk ke saldo produk tanpa batch.
        </p>
      </div>

      <div v-else-if="isSerial(item)" class="space-y-3 p-4">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Nomor serial <span class="text-rose-500">*</span>
          </label>
          <textarea
            v-model="serialTexts[item.id]"
            rows="5"
            spellcheck="false"
            autocomplete="off"
            placeholder="Masukkan satu nomor serial per baris"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
            :disabled="loading"
          />
          <p class="mt-1 text-xs text-slate-500">
            Terisi {{ serialNumbers(item).length }} dari {{ formatNumber(Number(item.quantity_base ?? item.quantity_received)) }} serial yang diperlukan.
          </p>
        </div>

        <div v-if="item.requires_expiry">
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Tanggal kedaluwarsa <span class="text-rose-500">*</span>
          </label>
          <input
            v-model="serialExpiries[item.id]"
            type="date"
            required
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
            :disabled="loading"
          />
          <p class="mt-1 text-xs text-slate-500">Tanggal ini diterapkan ke seluruh serial pada item penerimaan.</p>
        </div>
      </div>

      <div v-else class="space-y-3 p-4">
        <div
          v-for="(batch, index) in rows[item.id]"
          :key="index"
          class="grid grid-cols-12 items-end gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800"
        >
          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nomor Batch <span class="text-slate-400">(opsional)</span>
            </label>
            <input
              v-model="batch.batch_number"
              type="text"
              maxlength="80"
              autocomplete="off"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              placeholder="Nomor dari supplier"
              :disabled="loading"
            />
          </div>

          <div class="col-span-12 md:col-span-3">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Jumlah *</label>
            <input
              v-model.number="batch.quantity"
              type="number"
              min="0.0001"
              step="0.0001"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              :disabled="loading"
            />
          </div>

          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tanggal Kedaluwarsa
              <span v-if="item.requires_expiry" class="text-rose-500">*</span>
              <span v-else class="text-slate-400">(opsional)</span>
            </label>
            <input
              v-model="batch.expired_at"
              type="date"
              :required="Boolean(item.requires_expiry)"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              :disabled="loading"
            />
          </div>

          <div class="col-span-12 flex justify-end md:col-span-1">
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-900/20"
              :disabled="loading || rows[item.id].length <= 1"
              title="Hapus batch"
              aria-label="Hapus batch"
              @click="removeBatch(item.id, index)"
            >
              <X :size="16" :stroke-width="2" />
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-xs font-medium text-primary-700 transition hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-primary-900/30 dark:text-primary-200 dark:hover:bg-primary-900/40"
            :disabled="loading"
            @click="addBatch(item.id)"
          >
            <span class="text-base font-semibold leading-none" aria-hidden="true">+</span>
            Tambah Batch
          </button>

          <div class="flex items-center gap-2 text-xs">
            <span class="text-slate-500">Total alokasi:</span>
            <span
              class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ring-1 ring-inset"
              :class="isQuantityValid(item)
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-200 dark:ring-emerald-700/40'
                : 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-900/20 dark:text-rose-200 dark:ring-rose-700/40'"
            >
              {{ formatNumber(totals[item.id] ?? 0) }} / {{ formatNumber(item.quantity_received) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <button
        type="button"
        class="inline-flex items-center rounded-lg bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        :disabled="loading"
        @click="emit('close')"
      >
        Batal
      </button>

      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!canSubmit || loading"
        @click="submit"
      >
        <span v-if="loading" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-r-white" />
        {{ loading ? 'Memposting...' : 'Posting Goods Receipt' }}
      </button>
    </div>
  </div>
</template>
