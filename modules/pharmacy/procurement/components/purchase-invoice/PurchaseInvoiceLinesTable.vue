<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, Info, Package } from 'lucide-vue-next'
import type { InvoiceDraftLine } from '../../types/purchaseInvoice'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'

const props = defineProps<{
  draftLines: InvoiceDraftLine[]
  selectedLines: InvoiceDraftLine[]
  loadingReceipts: boolean
  saving: boolean
  hasSupplier: boolean
  formatCurrency: (value: number | string | null | undefined) => string
  formatNumber: (value: number | string | null | undefined) => string
}>()

const emit = defineEmits<{
  toggleLine: [line: InvoiceDraftLine]
}>()

const selectedCount = computed(() => props.draftLines.filter((line) => line.selected).length)
const allSelected = computed(() => props.draftLines.length > 0 && selectedCount.value === props.draftLines.length)
const partiallySelected = computed(() => selectedCount.value > 0 && !allSelected.value)

// ==================================================
// Helpers
// ==================================================

function getQuantityBase(line: InvoiceDraftLine): number {
  const quantity = Number(line.item.remaining_quantity_base)
  return Number.isFinite(quantity) && quantity > 0 ? quantity : 0
}

function getInvoiceQuantity(line: InvoiceDraftLine): number {
  const factor = Number(line.item.conversion_factor)
  const conversionFactor = Number.isFinite(factor) && factor > 0 ? factor : 1
  const quantity = Number(line.quantityBase)
  return Number.isFinite(quantity) ? quantity / conversionFactor : 0
}

function getLineSubtotal(line: InvoiceDraftLine): number {
  const quantity = getInvoiceQuantity(line)
  const unitCost = Number(line.item.unit_cost)
  if (!Number.isFinite(unitCost) || unitCost < 0) return 0
  return quantity * unitCost
}

function isLineInvalid(line: InvoiceDraftLine): boolean {
  if (!line.selected) return false
  const quantity = Number(line.quantityBase || 0)
  const maximum = getQuantityBase(line)
  return quantity <= 0 || quantity > maximum
}

function getPurchaseOrderLabel(line: InvoiceDraftLine): string {
  return line.receipt.purchase_order_id ? `PO #${line.receipt.purchase_order_id}` : 'Direct'
}

function handleToggle(line: InvoiceDraftLine) {
  if (props.saving || props.loadingReceipts) return
  emit('toggleLine', line)
}

function handleToggleAll() {
  if (props.saving || props.loadingReceipts) return
  const shouldSelect = !allSelected.value
  for (const line of props.draftLines) {
    if (line.selected !== shouldSelect) emit('toggleLine', line)
  }
}
</script>

<template>
  <!-- ✅ flex-col & h-full agar mengisi sisi kanan layout -->
  <section class="flex flex-col h-full overflow-hidden p-5">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-2 shrink-0">
      <div class="flex items-center gap-2">
        <Package class="size-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
        <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-100">Item Goods Receipt</h3>
      </div>

      <span class="text-xs text-slate-500 dark:text-slate-400">{{ selectedLines.length }} dari {{ draftLines.length }} item dipilih</span>
    </div>

    <!-- Loading -->
    <div
      v-if="loadingReceipts"
      class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 py-10 mt-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400 shrink-0"
    >
      <span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
      Memuat Goods Receipt...
    </div>

    <!-- Belum pilih supplier -->
    <div
      v-else-if="!hasSupplier"
      class="rounded-lg border border-slate-200 px-5 py-10 mt-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400 shrink-0"
    >
      <Info class="mx-auto mb-2 size-7 text-slate-300 dark:text-slate-600" aria-hidden="true" />
      <p>Pilih supplier untuk memuat Goods Receipt.</p>
    </div>

    <!-- Tidak ada item -->
    <div
      v-else-if="draftLines.length === 0"
      class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 mt-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-200 shrink-0"
    >
      <div class="flex items-start gap-2">
        <AlertTriangle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>Tidak ada item Goods Receipt yang masih dapat ditagihkan.</p>
      </div>
    </div>

    <!-- ✅ Tabel (Scrollable Area) -->
    <div v-else class="flex-1 overflow-auto mt-4 rounded-lg ring-1 ring-slate-200 dark:ring-slate-800 relative custom-scrollbar">
      <table class="w-full min-w-[800px] border-collapse text-sm">
        <!-- ✅ Sticky Header: Agar judul kolom tidak hilang saat scroll -->
        <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/95 backdrop-blur-sm shadow-sm">
          <tr>
            <th class="w-[90px] px-3 py-2.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <label class="inline-flex cursor-pointer items-center justify-center gap-2 normal-case">
                <input
                  type="checkbox"
                  :checked="allSelected"
                  :indeterminate="partiallySelected"
                  :disabled="saving || loadingReceipts || draftLines.length === 0"
                  class="h-4 w-4 cursor-pointer rounded border-slate-300 text-primary-600 focus:ring-2 focus:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900"
                  aria-label="Pilih semua item Goods Receipt"
                  @change="handleToggleAll"
                />
                <span>Pilih Semua</span>
              </label>
            </th>
            <th class="px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Produk</th>
            <th class="px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Referensi
            </th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Sisa Qty
            </th>
            <th class="w-[140px] px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Qty Invoice
            </th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Harga Satuan
            </th>
            <th class="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Subtotal
            </th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr
            v-for="line in draftLines"
            :key="line.key"
            class="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
            :class="isLineInvalid(line) ? 'bg-rose-50/40 dark:bg-rose-900/10' : ''"
          >
            <td class="px-3 py-2.5 text-center">
              <input
                type="checkbox"
                :checked="line.selected"
                :disabled="saving"
                class="h-4 w-4 cursor-pointer rounded border-slate-300 text-primary-600 focus:ring-2 focus:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900"
                :aria-label="`Pilih item ${line.item.product_name}`"
                @change="handleToggle(line)"
              />
            </td>

            <td class="px-3 py-2.5">
              <p class="font-medium text-slate-900 dark:text-slate-100">
                {{ line.item.product_name }}
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400">{{ line.item.sku || '-' }} · {{ line.item.unit_name || 'Unit' }}</p>
            </td>

            <td class="px-3 py-2.5">
              <p class="font-mono text-xs font-medium text-slate-700 dark:text-slate-300">
                {{ line.receipt.receipt_number }}
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ getPurchaseOrderLabel(line) }}
              </p>
            </td>

            <td class="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
              {{ formatNumber(getQuantityBase(line)) }}
            </td>

            <td class="px-3 py-2.5 text-right">
              <div class="flex flex-col items-end">
                <BaseButtonSpin
                  v-model="line.quantityBase"
                  :min="0"
                  :max="getQuantityBase(line)"
                  :step="1"
                  :disabled="!line.selected || saving"
                  size="sm"
                  width="w-28"
                  variant="pill"
                  :class="[
                    isLineInvalid(line)
                      ? '[&>div]:border-rose-400 [&>div]:focus-within:border-rose-500 [&>div]:focus-within:ring-rose-500/20'
                      : '',
                  ]"
                />
                <p v-if="isLineInvalid(line)" class="mt-1 text-[10px] text-rose-600 text-right w-28">
                  Maks {{ formatNumber(getQuantityBase(line)) }}
                </p>
              </div>
            </td>

            <td class="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
              {{ formatCurrency(line.item.unit_cost) }}
            </td>

            <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              {{ formatCurrency(getLineSubtotal(line)) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Info Alert di Bawah (Shrink-0 agar tidak ikut ter-scroll) -->
    <div
      class="flex items-start gap-2 rounded-lg bg-blue-50 p-3 mt-4 text-xs text-blue-700 dark:bg-blue-950/30 dark:text-blue-300 shrink-0"
    >
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        Masukkan jumlah barang sesuai
        <strong>faktur dari supplier</strong>
        . Sistem akan otomatis menyesuaikan dengan satuan stok gudang Anda.
      </p>
    </div>
  </section>
</template>
