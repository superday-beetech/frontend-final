<script setup lang="ts">
import { computed, ref } from 'vue'
import { salesService } from '../../../services/salesService'
import PosIcon from '../shared/PosIcon.vue'
import { formatCurrency, formatDateTime } from '../../../utils/format.js'
import type { Sale } from '../../../types/sales.js'

const props = withDefaults(defineProps<{
  transactions: Sale[]
  loading?: boolean
  disabled?: boolean
}>(), {
  loading: false,
  disabled: false,
})

const emit = defineEmits<{ refresh: []; resume: [sale: Sale] }>()

const detailSale = ref<Sale | null>(null)
const detailLoading = ref(false)
const detailError = ref('')

async function openDetails(sale: Sale): Promise<void> {
  detailSale.value = sale
  detailLoading.value = true
  detailError.value = ''
  try {
    const detail = await salesService.getSale(Number(sale.id), { cashierScope: 'mine' })
    if (!detail || Number(detail.id) !== Number(sale.id)) {
      throw new Error('Detail transaksi tidak valid.')
    }
    detailSale.value = detail
  } catch (error) {
    detailError.value = error instanceof Error ? error.message : 'Gagal memuat detail transaksi.'
  } finally {
    detailLoading.value = false
  }
}

function retryDetails(): void {
  const sale = detailSale.value
  if (sale) void openDetails(sale)
}

function resumeDetails(): void {
  const sale = detailSale.value
  if (!sale || detailLoading.value || detailError.value || props.disabled) return
  emit('resume', sale)
  closeDetails()
}

function closeDetails(): void {
  if (detailLoading.value) return
  detailSale.value = null
  detailError.value = ''
}

function numeric(value: unknown): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function quantityLabel(value: unknown): string {
  return numeric(value).toLocaleString('id-ID', { maximumFractionDigits: 3 })
}

const totalValue = computed(() =>
  props.transactions.reduce((sum, sale) => sum + Number(sale.total_amount || 0), 0)
)

function itemCount(sale: Sale): string {
  if (!Array.isArray(sale.items)) return 'Lihat detail'
  const quantity = sale.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  return `${quantity} item`
}
</script>

<template>
  <section class="flex h-full min-h-0 flex-col bg-slate-50/70 dark:bg-slate-950">
    <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-5">
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900">
            <PosIcon name="pause-circle" :size="20" />
          </span>
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Transaksi ditahan</h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pilih transaksi untuk melanjutkan proses kasir.</p>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          :disabled="loading"
          @click="emit('refresh')"
        >
          <PosIcon name="refresh-cw" :size="14" :class="{ 'animate-spin': loading }" />
          <span class="hidden sm:inline">Muat ulang</span>
        </button>
      </div>
      <div class="mt-3 grid grid-cols-2 gap-2">
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Jumlah transaksi</p>
          <p class="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{{ transactions.length }}</p>
        </div>
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Total nilai tertahan</p>
          <p class="mt-0.5 truncate text-base font-bold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(totalValue) }}</p>
        </div>
      </div>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
      <div v-if="loading && !transactions.length" class="grid gap-3 sm:grid-cols-2">
        <div v-for="n in 4" :key="n" class="h-36 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>

      <div v-else-if="!transactions.length" class="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center dark:border-slate-700 dark:bg-slate-900">
        <span class="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
          <PosIcon name="receipt-text" :size="26" />
        </span>
        <h4 class="mt-4 text-sm font-bold text-slate-800 dark:text-slate-100">Belum ada transaksi tertahan</h4>
        <p class="mt-1 max-w-xs text-xs leading-5 text-slate-500 dark:text-slate-400">Transaksi yang ditahan akan muncul di sini dan dapat dilanjutkan kapan saja.</p>
      </div>

      <div v-else class="grid gap-3 sm:grid-cols-2">
        <article
          v-for="sale in transactions"
          :key="sale.id"
          class="group flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-800"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">{{ sale.sale_number }}</p>
              <p class="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{{ sale.customer_name || 'Pelanggan umum' }}</p>
            </div>
            <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900">
              <span class="size-1.5 rounded-full bg-amber-500" />
              DITAHAN
            </span>
          </div>

          <div class="my-3 grid grid-cols-2 gap-2 border-y border-dashed border-slate-200 py-2.5 dark:border-slate-700">
            <div class="min-w-0">
              <p class="text-[10px] font-medium text-slate-400">Waktu transaksi</p>
              <p class="mt-1 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">{{ formatDateTime(sale.sale_date) }}</p>
            </div>
            <div class="min-w-0 text-right">
              <p class="text-[10px] font-medium text-slate-400">Jumlah item</p>
              <p class="mt-1 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">{{ itemCount(sale) }}</p>
            </div>
          </div>

          <div class="mt-auto flex items-end justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[10px] font-medium text-slate-400">Total transaksi</p>
              <p class="mt-0.5 truncate text-base font-extrabold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(sale.total_amount) }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <button
                type="button"
                class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                @click="openDetails(sale)"
              >
                <PosIcon name="eye" :size="14" />
                Detail
              </button>
              <button
                type="button"
                class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-900"
                :disabled="disabled"
                @click="emit('resume', sale)"
              >
                <PosIcon name="play" :size="13" />
                Lanjutkan
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
    <Teleport to="body">
      <div
        v-if="detailSale"
        class="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-6"
        role="presentation"
        @click.self="closeDetails"
        @keydown.esc="closeDetails"
      >
        <section
          class="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          role="dialog"
          aria-modal="true"
          aria-labelledby="held-sale-detail-title"
        >
          <header class="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
            <div class="flex min-w-0 items-center gap-3">
              <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                <PosIcon name="receipt-text" :size="19" />
              </span>
              <div class="min-w-0">
                <h3 id="held-sale-detail-title" class="text-sm font-bold text-slate-900 dark:text-white">Detail transaksi</h3>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ detailSale.sale_number }}</p>
              </div>
            </div>
            <button type="button" class="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Tutup detail" :disabled="detailLoading" @click="closeDetails">
              <PosIcon name="x" :size="18" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <div v-if="detailLoading" class="space-y-3">
              <div class="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              <div class="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            </div>
            <div v-else-if="detailError" class="flex min-h-48 flex-col items-center justify-center text-center">
              <p class="text-sm font-semibold text-rose-600 dark:text-rose-400">{{ detailError }}</p>
              <button type="button" class="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700" @click="retryDetails">Coba lagi</button>
            </div>
            <template v-else>
              <div class="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div>
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Pelanggan</p>
                  <p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ detailSale.customer_name || 'Pelanggan umum' }}</p>
                </div>
                <div>
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Tanggal transaksi</p>
                  <p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{{ formatDateTime(detailSale.sale_date) }}</p>
                </div>
                <div>
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</p>
                  <span class="mt-1 inline-flex rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">DITAHAN</span>
                </div>
                <div>
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Catatan</p>
                  <p class="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{{ detailSale.notes || 'Tidak ada catatan' }}</p>
                </div>
              </div>

              <div class="mt-5">
                <div class="mb-2 flex items-center justify-between gap-2">
                  <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">Rincian barang</h4>
                  <span class="text-[11px] text-slate-500">{{ detailSale.items?.length || 0 }} baris</span>
                </div>
                <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table class="w-full min-w-[620px] text-left text-xs">
                    <thead class="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-800/70">
                      <tr>
                        <th class="px-3 py-3 font-bold">Produk</th>
                        <th class="px-3 py-3 text-right font-bold">Qty</th>
                        <th class="px-3 py-3 text-right font-bold">Harga</th>
                        <th class="px-3 py-3 text-right font-bold">Diskon</th>
                        <th class="px-3 py-3 text-right font-bold">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr v-for="item in detailSale.items || []" :key="item.id" class="text-slate-700 dark:text-slate-200">
                        <td class="px-3 py-3">
                          <p class="font-semibold">{{ item.product_name || 'Produk #' + item.product_id }}</p>
                          <p class="mt-0.5 text-[10px] text-slate-400">{{ item.sku || '-' }}<span v-if="item.unit_name"> · {{ item.unit_name }}</span></p>
                          <p v-if="item.batch_number || item.expired_at" class="mt-0.5 text-[10px] text-slate-400">Batch: {{ item.batch_number || '-' }} · ED: {{ item.expired_at || '-' }}</p>
                        </td>
                        <td class="px-3 py-3 text-right tabular-nums">{{ quantityLabel(item.quantity) }}</td>
                        <td class="px-3 py-3 text-right tabular-nums">{{ formatCurrency(item.unit_price) }}</td>
                        <td class="px-3 py-3 text-right tabular-nums">{{ formatCurrency(item.discount_amount) }}</td>
                        <td class="px-3 py-3 text-right font-semibold tabular-nums">{{ formatCurrency(item.subtotal) }}</td>
                      </tr>
                      <tr v-if="!detailSale.items?.length">
                        <td colspan="5" class="px-3 py-8 text-center text-slate-500">Detail barang tidak tersedia.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
                <div v-if="detailSale.additional_charges?.length" class="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 class="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">Biaya tambahan</h4>
                  <div v-for="charge in detailSale.additional_charges" :key="charge.id" class="flex justify-between gap-3 py-1.5 text-xs">
                    <span class="text-slate-600 dark:text-slate-300">{{ charge.label }}</span>
                    <span class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">{{ formatCurrency(charge.amount) }}</span>
                  </div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div class="space-y-2 text-xs">
                    <div class="flex justify-between gap-3"><span class="text-slate-500">Subtotal</span><span class="font-semibold tabular-nums">{{ formatCurrency(detailSale.subtotal) }}</span></div>
                    <div class="flex justify-between gap-3"><span class="text-slate-500">Diskon transaksi</span><span class="font-semibold tabular-nums">{{ formatCurrency(detailSale.discount_amount) }}</span></div>
                    <div class="flex justify-between gap-3"><span class="text-slate-500">Pajak</span><span class="font-semibold tabular-nums">{{ formatCurrency(detailSale.tax_amount) }}</span></div>
                    <div class="flex justify-between gap-3"><span class="text-slate-500">Biaya tambahan</span><span class="font-semibold tabular-nums">{{ formatCurrency(detailSale.additional_charges_total || 0) }}</span></div>
                    <div class="my-2 border-t border-dashed border-slate-300 dark:border-slate-700" />
                    <div class="flex items-center justify-between gap-3"><span class="font-bold text-slate-800 dark:text-slate-100">Total</span><span class="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">{{ formatCurrency(detailSale.total_amount) }}</span></div>
                  </div>
                </div>
              </div>
            </template>
          </div>

          <footer class="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6 dark:border-slate-800 dark:bg-slate-900">
            <button type="button" class="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="detailLoading" @click="closeDetails">Tutup</button>
            <button type="button" class="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 text-xs font-bold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50" :disabled="disabled || detailLoading || !!detailError" @click="resumeDetails">
              <PosIcon name="play" :size="14" />
              Lanjutkan transaksi
            </button>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>
