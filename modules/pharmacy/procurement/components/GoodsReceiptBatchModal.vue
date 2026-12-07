<script setup lang="ts">
import { computed, reactive } from 'vue'

import type { GoodsReceiptItem } from '../types/goodsReceipt'
import type { GoodsReceiptPostPayload, GoodsReceiptBatchRow } from '../services/goodsReceiptService'
import { X } from 'lucide-vue-next'

const props = defineProps<{
  items: GoodsReceiptItem[]
  loading?: boolean
}>()

const emit = defineEmits<{
  select: [payload: GoodsReceiptPostPayload]
  close: []
}>()

const rows = reactive<Record<number, GoodsReceiptBatchRow[]>>({})

props.items.forEach((item) => {
  rows[item.id] = [
    {
      batch_number: '',
      quantity: Number(item.quantity_received),
      expired_at: null,
    },
  ]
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

function isBatchValid(batch: GoodsReceiptBatchRow): boolean {
  const quantity = Number(batch.quantity)

  return batch.batch_number.trim() !== '' && Number.isFinite(quantity) && quantity > 0
}

const canSubmit = computed(() => {
  if (!props.items.length) return false

  return props.items.every((item) => {
    const batches = rows[item.id] ?? []

    return batches.length > 0 && isQuantityValid(item) && batches.every(isBatchValid)
  })
})

function addBatch(itemId: number): void {
  if (props.loading) return

  if (!rows[itemId]) {
    rows[itemId] = []
  }

  rows[itemId].push({
    batch_number: '',
    quantity: 0,
    expired_at: null,
  })
}

function removeBatch(itemId: number, index: number): void {
  if (props.loading) return
  if (!rows[itemId] || rows[itemId].length <= 1) return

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

  props.items.forEach((item) => {
    batchBreakdown[item.id] = (rows[item.id] ?? []).map((batch) => ({
      batch_number: batch.batch_number.trim(),
      quantity: Number(batch.quantity),
      expired_at: batch.expired_at || null,
    }))
  })

  emit('select', { batch_breakdown: batchBreakdown })
}
</script>

<template>
  <div class="space-y-4">
    <!-- Informasi -->
    <div
      class="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:border-sky-900/50 dark:bg-sky-900/20 dark:text-sky-200"
    >
      <span
        class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold"
        aria-hidden="true"
      >
        i
      </span>

      <p>
        Bagi jumlah penerimaan ke dalam satu atau beberapa batch.
        <span class="font-semibold">Total jumlah batch harus sama dengan jumlah yang diterima.</span>
      </p>
    </div>

    <!-- Daftar produk -->
    <div
      v-for="item in props.items"
      :key="item.id"
      class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <!-- Header produk -->
      <div
        class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40"
      >
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ item.product_name || `Produk #${item.product_id}` }}
          </p>

          <p class="mt-0.5 text-xs text-slate-500">
            SKU:
            <span class="font-medium text-slate-700 dark:text-slate-300">
              {{ item.sku || '-' }}
            </span>
          </p>
        </div>

        <div class="text-right">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Jumlah diterima</p>

          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {{ formatNumber(item.quantity_received) }}
          </p>
        </div>
      </div>

      <!-- Form batch -->
      <div class="space-y-3 p-4">
        <div
          v-for="(batch, index) in rows[item.id]"
          :key="index"
          class="grid grid-cols-12 items-end gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800"
        >
          <!-- Nomor batch -->
          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nomor Batch
              <span class="text-rose-500">*</span>
            </label>

            <input
              v-model="batch.batch_number"
              type="text"
              maxlength="100"
              autocomplete="off"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              placeholder="Sesuai label produsen"
              :disabled="loading"
            />
          </div>

          <!-- Jumlah -->
          <div class="col-span-12 md:col-span-3">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Jumlah
              <span class="text-rose-500">*</span>
            </label>

            <input
              v-model.number="batch.quantity"
              type="number"
              min="0.0001"
              step="0.0001"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              :disabled="loading"
            />
          </div>

          <!-- Kedaluwarsa -->
          <div class="col-span-12 md:col-span-4">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Tanggal Kedaluwarsa</label>

            <input
              v-model="batch.expired_at"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
              :disabled="loading"
            />
          </div>

          <!-- Hapus batch -->
          <div class="col-span-12 md:col-span-1">
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-900/20"
              :disabled="loading || rows[item.id].length <= 1"
              title="Hapus batch"
              aria-label="Hapus batch"
              @click="removeBatch(item.id, index)"
            >
              <X :size="16" :stroke-width="2" />
            </button>
          </div>
        </div>

        <!-- Footer produk -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-xs font-medium text-primary-700 transition hover:bg-primary-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-primary-900/30 dark:text-primary-200 dark:hover:bg-primary-900/40"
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
              :class="
                isQuantityValid(item)
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-200 dark:ring-emerald-700/40'
                  : 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-900/20 dark:text-rose-200 dark:ring-rose-700/40'
              "
            >
              {{ formatNumber(totals[item.id] ?? 0) }}
              <span class="mx-1 opacity-50">/</span>
              {{ formatNumber(item.quantity_received) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer modal -->
    <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <button
        type="button"
        class="inline-flex items-center rounded-lg bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        :disabled="loading"
        @click="emit('close')"
      >
        Batal
      </button>

      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!canSubmit || loading"
        @click="submit"
      >
        <span v-if="loading" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-r-white" />

        {{ loading ? 'Memposting...' : 'Posting Goods Receipt' }}
      </button>
    </div>
  </div>
</template>
