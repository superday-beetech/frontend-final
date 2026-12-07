<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { useModal } from '@/shared/composables/useModal'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import type { OptionItem } from '@/shared/composables/useOption'

import purchaseOrderService from '../services/purchaseOrderService'
import type { PurchaseOrder } from '../types/purchaseOrder'
import type { GoodsReceiptPayload } from '../types/goodsReceipt'

import { getApiErrorMessage } from '@/core/api/errors'
import { formatCurrency } from '@/modules/sales/utils/format'
import { getLocalDate, toNumber } from '../utils/purchaseOrderMath'

/**
 * P0-2 (frontend siap, backend pending):
 * Form ini MEMBACA `quantity_received` dan `quantity_remaining` dari
 * `GET /purchase-orders/:id`. Jika backend belum mengirimnya, dipakai
 * fallback:
 *   quantity_received_total = 0
 *   quantity_remaining      = quantity_ordered
 * sehingga perilaku lama tetap sama sampai backend siap — begitu backend
 * mengirim field tersebut, form otomatis membatasi sisa qty.
 *
 * P0-3 (backend wajib):
 * Validasi sisa qty tetap harus transaksional di backend saat posting GR.
 * Clamp frontend di sini hanya mencegah salah ketik, bukan jaminan
 * integritas data.
 */

interface PurchaseOrderOption {
  id: number
  order_number: string
  supplier_name?: string
  status: string
}

interface ReceiptFormItem {
  purchase_order_item_id: number
  product_id: number
  product_name: string
  sku: string
  /** Total qty yang dipesan di PO. */
  quantity_ordered: number
  /** Total qty yang sudah diterima sebelumnya (dari GR posted). */
  quantity_received_total: number
  /** Sisa qty yang masih bisa diterima. */
  quantity_remaining: number
  /** Input user untuk penerimaan ini. */
  quantity_received: number
  unit_cost: number
  notes: string
}

/**
 * P1-1: Status yang boleh menerima barang sebaiknya ditentukan backend
 * (mis. endpoint `/purchase-orders/receivable` atau flag `can_receive`).
 */
const RECEIVABLE_STATUSES = ['approved', 'ordered', 'partial'] as const

const emit = defineEmits<{
  select: [payload: GoodsReceiptPayload]
  close: []
}>()

// ==================================================
// Modal State
// ==================================================

const modalStore = useModal()
const isBusy = computed(() => modalStore.state.busy)

// ==================================================
// Local State
// ==================================================

const loadingOrders = ref(false)
const loadingOrderDetail = ref(false)

const loadOrdersError = ref('')
const loadDetailError = ref('')

const purchaseOrders = ref<PurchaseOrderOption[]>([])
const selectedOrder = ref<PurchaseOrder | null>(null)

const form = reactive({
  receipt_number: '',
  purchase_order_id: 0,
  received_date: getLocalDate(),
  supplier_delivery_number: '',
  notes: '',
  items: [] as ReceiptFormItem[],
})

// ==================================================
// Validation
// ==================================================

const invalidItems = computed(() =>
  form.items.filter((item) => {
    const received = toNumber(item.quantity_received)
    return received < 0 || received > item.quantity_remaining
  })
)

const hasInvalidItems = computed(() => invalidItems.value.length > 0)
const hasAnyReceipt = computed(() => form.items.some((item) => toNumber(item.quantity_received) > 0))

/** Total sisa qty semua item — untuk pesan jika PO tidak punya sisa sama sekali. */
const totalRemaining = computed(() => form.items.reduce((sum, item) => sum + Math.max(0, item.quantity_remaining), 0))

const canSubmit = computed(
  () =>
    !isBusy.value &&
    form.receipt_number.trim() !== '' &&
    form.purchase_order_id > 0 &&
    form.received_date !== '' &&
    form.items.length > 0 &&
    hasAnyReceipt.value &&
    !hasInvalidItems.value
)

// ==================================================
// Helpers
// ==================================================

const formatNumber = (value: number) => new Intl.NumberFormat('id-ID').format(value || 0)

function clampReceived(value: number, max: number): number {
  const n = toNumber(value)
  if (!Number.isFinite(n)) return 0
  return Math.min(Math.max(0, n), Math.max(0, max))
}

/**
 * Ambil `quantity_received` dan `quantity_remaining` dari item PO.
 * Fallback: jika backend belum mengirim, anggap belum ada penerimaan.
 */
function resolveQuantityProgress(item: {
  quantity: number | string
  quantity_received?: number | string | null
  quantity_remaining?: number | string | null
}): { receivedTotal: number; remaining: number } {
  const ordered = toNumber(item.quantity)
  const receivedTotal = Math.max(0, toNumber(item.quantity_received ?? 0))

  const remaining =
    item.quantity_remaining !== undefined && item.quantity_remaining !== null
      ? Math.max(0, toNumber(item.quantity_remaining))
      : Math.max(0, ordered - receivedTotal)

  return { receivedTotal, remaining }
}

// ==================================================
// Load Purchase Orders
// ==================================================

async function loadPurchaseOrders(): Promise<void> {
  loadingOrders.value = true
  loadOrdersError.value = ''

  try {
    const response = await purchaseOrderService.getAll({ page: 1, per_page: 100 })
    const result = response.data

    purchaseOrders.value = (result?.items ?? [])
      .filter((order: PurchaseOrder) => (RECEIVABLE_STATUSES as readonly string[]).includes(order.status))
      .map((order: PurchaseOrder) => ({
        id: order.id,
        order_number: order.order_number,
        supplier_name: order.supplier_name,
        status: order.status,
      }))
  } catch (error) {
    loadOrdersError.value = getApiErrorMessage(error, 'Gagal memuat Purchase Order.')
  } finally {
    loadingOrders.value = false
  }
}

// ==================================================
// Select Purchase Order
// ==================================================

async function selectPurchaseOrder(orderId?: number): Promise<void> {
  const requestedId = orderId ?? form.purchase_order_id

  selectedOrder.value = null
  form.items = []
  loadDetailError.value = ''

  if (!requestedId) return

  loadingOrderDetail.value = true

  try {
    const response = await purchaseOrderService.getById(requestedId)
    const order = response.data

    // Abaikan hasil jika user sudah ganti PO saat request berjalan.
    if (form.purchase_order_id !== requestedId) return

    if (!order) {
      selectedOrder.value = null
      form.items = []
      return
    }

    selectedOrder.value = order
    form.items = (order.items ?? []).map((item) => {
      const { receivedTotal, remaining } = resolveQuantityProgress(item)

      return {
        purchase_order_item_id: Number(item.id),
        product_id: Number(item.product_id),
        product_name: item.product_name ?? '-',
        sku: item.sku ?? '-',
        quantity_ordered: toNumber(item.quantity),
        quantity_received_total: receivedTotal,
        quantity_remaining: remaining,
        quantity_received: 0,
        unit_cost: Number(item.unit_cost),
        notes: '',
      }
    })
  } catch (error) {
    if (form.purchase_order_id === requestedId) {
      loadDetailError.value = getApiErrorMessage(error, 'Gagal memuat detail Purchase Order.')
    }
  } finally {
    if (form.purchase_order_id === requestedId) {
      loadingOrderDetail.value = false
    }
  }
}

// ==================================================
// Submit
// ==================================================

/**
 * P0-1: `submit()` TIDAK mengelola state loading lokal. Loading dikontrol
 * parent via `useModal().state.busy`. Parent WAJIB reset `busy` di blok
 * `finally` setelah API selesai, agar form tidak terkunci saat API gagal.
 */
function submit(): void {
  if (!canSubmit.value) return

  const payload: GoodsReceiptPayload = {
    receipt_number: form.receipt_number.trim(),
    purchase_order_id: form.purchase_order_id,
    received_date: form.received_date,
    supplier_delivery_number: form.supplier_delivery_number.trim() || null,
    notes: form.notes.trim() || null,
    items: form.items
      .map((item) => ({
        purchase_order_item_id: item.purchase_order_item_id,
        // Clamp ke sisa qty — bukan ke qty ordered.
        quantity_received: clampReceived(item.quantity_received, item.quantity_remaining),
        unit_cost: item.unit_cost,
        notes: item.notes.trim() || null,
      }))
      .filter((item) => item.quantity_received > 0),
  }

  emit('select', payload)
}

// ==================================================
// Options
// ==================================================

const purchaseOrderOptions = computed<OptionItem[]>(() =>
  purchaseOrders.value.map((order) => ({
    value: order.id,
    label: order.order_number,
    description: order.supplier_name,
    keywords: `${order.order_number} ${order.supplier_name ?? ''}`,
  }))
)

// ==================================================
// Lifecycle
// ==================================================

onMounted(loadPurchaseOrders)
</script>

<template>
  <div class="space-y-4">
    <!-- Receipt number -->
    <div>
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
        Nomor Penerimaan
        <span class="text-rose-600">*</span>
      </label>
      <input
        v-model="form.receipt_number"
        type="text"
        maxlength="50"
        :disabled="isBusy"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        placeholder="Contoh: GR-2026-0001"
      />
    </div>

    <!-- PO + date -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <OptionSelect
          v-model.number="form.purchase_order_id"
          label="Purchase Order"
          required
          :options="purchaseOrderOptions"
          :placeholder="loadingOrders ? 'Memuat PO...' : 'Pilih PO'"
          search-placeholder="Cari nomor PO atau supplier..."
          :disabled="loadingOrders || loadingOrderDetail || isBusy"
          @update:model-value="(value) => selectPurchaseOrder(Number(value))"
        />

        <p v-if="loadingOrders" class="mt-1 text-xs text-slate-500">Memuat daftar PO...</p>
        <p v-else-if="loadOrdersError" class="mt-1 text-xs text-rose-600">{{ loadOrdersError }}</p>
        <p v-else-if="purchaseOrders.length === 0" class="mt-1 text-xs text-slate-500">Tidak ada PO yang dapat menerima barang.</p>
      </div>

      <div>
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Tanggal Penerimaan
          <span class="text-rose-600">*</span>
        </label>
        <input
          v-model="form.received_date"
          type="date"
          :disabled="isBusy"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>
    </div>

    <!-- Delivery number -->
    <div>
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Surat Jalan Supplier</label>
      <input
        v-model="form.supplier_delivery_number"
        type="text"
        maxlength="100"
        :disabled="isBusy"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        placeholder="Nomor surat jalan"
      />
    </div>

    <!-- Selected PO summary -->
    <div v-if="selectedOrder" class="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nomor PO</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ selectedOrder.order_number }}
          </p>
        </div>
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Supplier</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ selectedOrder.supplier_name || '-' }}
          </p>
        </div>
      </div>
    </div>

    <!-- Loading detail -->
    <div
      v-if="loadingOrderDetail"
      class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-r-primary-600" />
      Memuat detail PO...
    </div>

    <!-- Detail error -->
    <div
      v-else-if="loadDetailError"
      class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-200"
    >
      {{ loadDetailError }}
    </div>

    <!-- Items -->
    <template v-else-if="form.items.length > 0">
      <div>
        <h3 class="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Item Penerimaan</h3>

        <!-- Banner: PO tidak punya sisa -->
        <div
          v-if="totalRemaining <= 0"
          class="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-200"
        >
          Semua item pada Purchase Order ini sudah diterima penuh.
        </div>

        <div class="overflow-x-auto rounded-lg ring-1 ring-slate-200 dark:ring-slate-800">
          <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead class="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th class="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Produk
                </th>
                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Qty PO
                </th>
                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Sudah Diterima
                </th>
                <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Sisa
                </th>
                <th class="w-32 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Qty Diterima
                </th>
                <th class="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Harga Satuan
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
              <tr
                v-for="item in form.items"
                :key="item.purchase_order_item_id"
                class="transition hover:bg-slate-50/60 dark:hover:bg-slate-800/50"
                :class="item.quantity_remaining <= 0 ? 'bg-slate-50/40 dark:bg-slate-800/20' : ''"
              >
                <td class="px-4 py-2.5">
                  <p class="font-medium text-slate-900 dark:text-slate-100">
                    {{ item.product_name }}
                  </p>
                  <p class="text-xs text-slate-500">{{ item.sku }}</p>
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                  {{ formatNumber(item.quantity_ordered) }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-400">
                  {{ formatNumber(item.quantity_received_total) }}
                </td>
                <td
                  class="px-3 py-2.5 text-right tabular-nums font-semibold"
                  :class="item.quantity_remaining > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'"
                >
                  {{ formatNumber(item.quantity_remaining) }}
                </td>
                <td class="px-4 py-2.5">
                  <input
                    v-model.number="item.quantity_received"
                    type="number"
                    min="0"
                    :max="item.quantity_remaining"
                    step="0.001"
                    :disabled="isBusy || item.quantity_remaining <= 0"
                    :class="[
                      'w-full rounded-md border bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800',
                      toNumber(item.quantity_received) > item.quantity_remaining
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500'
                        : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/20 dark:border-slate-700',
                    ]"
                  />
                  <p v-if="toNumber(item.quantity_received) > item.quantity_remaining" class="mt-1 text-[10px] text-rose-600">
                    Melebihi sisa qty ({{ formatNumber(item.quantity_remaining) }}).
                  </p>
                  <p v-else-if="item.quantity_remaining <= 0" class="mt-1 text-[10px] text-slate-400">Sudah diterima penuh.</p>
                </td>
                <td class="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                  {{ formatCurrency(item.unit_cost) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p class="mt-2 text-xs text-slate-500">Isi jumlah aktual yang diterima. Item dengan jumlah nol tidak akan dikirim.</p>
      </div>
    </template>

    <!-- Empty state -->
    <div
      v-else-if="form.purchase_order_id > 0"
      class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-200"
    >
      Purchase Order ini tidak memiliki item.
    </div>

    <!-- Notes -->
    <div>
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</label>
      <textarea
        v-model="form.notes"
        rows="2"
        :disabled="isBusy"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        placeholder="Catatan penerimaan..."
      />
    </div>

    <!-- Actions -->
    <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <button
        type="button"
        class="inline-flex items-center rounded-lg bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        :disabled="isBusy"
        @click="emit('close')"
      >
        Batal
      </button>

      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:opacity-50"
        :disabled="!canSubmit"
        @click="submit"
      >
        <span v-if="isBusy" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-r-white" />
        Simpan Draft
      </button>
    </div>
  </div>
</template>
