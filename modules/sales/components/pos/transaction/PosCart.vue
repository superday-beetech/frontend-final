<script setup lang="ts">
import { ref, watch, nextTick, onMounted, computed } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import { formatCurrency, formatNumber } from '../../../utils/format.ts'
import PosCartItem from '../transaction/PosCartItem.vue'
import PosConfirmDialog from '../shared/PosConfirmDialog.vue'
import { usePosHost } from '../../../composables/ui/usePosHost.ts'
import type { PosCartItem as CartItem, DiscountMode, ProductSearchResult, ProductUnitOption } from '../../../types/sales.ts'
import { ScanLine } from 'lucide-vue-next'

const props = defineProps<{
  items: CartItem[]
  subtotal: number
  disabled?: boolean
  shortcut?: string
  keyword: string
  results: ProductSearchResult[]
  loadingSearch?: boolean
  saleNumber?: string | null
  syncing?: boolean
  online?: boolean
  pendingSyncCount?: number
  failedSyncCount?: number
  heldCount?: number
}>()

const emit = defineEmits<{
  quantityChange: [productId: number, unitId: number, value: number | null]
  priceChange: [productId: number, unitId: number, value: number]
  discountModeChange: [productId: number, unitId: number, value: DiscountMode]
  discountChange: [productId: number, unitId: number, value: number]
  noteChange: [productId: number, unitId: number, value: string]
  remove: [productId: number, unitId: number]
  clear: []
  'update:keyword': [value: string]
  search: []
  enter: []
  select: [product: ProductSearchResult, unitId: number]
  sync: []
  heldTransactions: []
  'sales-history': []
}>()

const host = usePosHost()

const searchInputRef = ref<InstanceType<typeof BaseInput> | null>(null)
const resultsRef = ref<HTMLElement | null>(null)
const activeIndex = ref(-1)

const selectedProduct = ref<ProductSearchResult | null>(null)

// const totalQty = computed(() => props.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0))
const totalItems = computed(() => props.items.length)
const availableUnits = computed<ProductUnitOption[]>(() => {
  return (selectedProduct.value?.units ?? []).filter((unit) => {
    const conversionFactor = Number(unit.conversion_factor)
    const price = unit.selling_price

    return (
      Number.isFinite(conversionFactor) &&
      conversionFactor > 0 &&
      price !== null &&
      price !== undefined &&
      Number.isFinite(Number(price)) &&
      Number(price) >= 0
    )
  })
})

// ============================================
// WATCH HASIL PENCARIAN
// ============================================
watch(
  () => props.results,
  (newResults, oldResults) => {
    if (newResults.length > 0 && (!oldResults || oldResults.length === 0)) {
      activeIndex.value = 0
    } else if (newResults.length === 0) {
      activeIndex.value = -1
      selectedProduct.value = null
    } else if (activeIndex.value >= newResults.length) {
      activeIndex.value = newResults.length - 1
    }

    nextTick(() => {
      searchInputRef.value?.focus()
    })
  }
)

watch(activeIndex, async () => {
  await nextTick()

  const rows = resultsRef.value?.querySelectorAll('tr')

  if (rows && activeIndex.value >= 0) {
    ;(rows[activeIndex.value] as HTMLElement | undefined)?.scrollIntoView({
      block: 'nearest',
    })
  }
})

// ============================================
// KEYBOARD NAVIGATION
// ============================================
function move(step: 1 | -1): void {
  const total = props.results.length

  if (!total) return

  if (activeIndex.value < 0) {
    activeIndex.value = 0
  } else {
    activeIndex.value = (activeIndex.value + step + total) % total
  }

  nextTick(() => searchInputRef.value?.focus())
}

function focusSearch(): void {
  searchInputRef.value?.focus()
}

defineExpose({ focusSearch })

function handleInputValue(value: string): void {
  selectedProduct.value = null
  emit('update:keyword', value)
}

function handleEnter(): void {
  if (selectedProduct.value) return

  const picked = props.results[activeIndex.value]

  if (picked) {
    selectProduct(picked)
  } else {
    emit('enter')
  }
}

function handleEscape(): void {
  if (selectedProduct.value) {
    selectedProduct.value = null
    return
  }

  if (props.keyword || props.results.length) {
    clearSearch()
  }
}

function clearSearch(): void {
  selectedProduct.value = null
  activeIndex.value = -1

  emit('update:keyword', '')

  nextTick(() => searchInputRef.value?.focus())
}

// ============================================
// PEMILIHAN PRODUK DAN SATUAN
// ============================================
function selectProduct(product: ProductSearchResult): void {
  if (props.disabled || isOutOfStock(product)) return

  selectedProduct.value = product
}

function addSelectedUnit(unit: ProductUnitOption): void {
  const product = selectedProduct.value

  if (!product || props.disabled) return

  emit('select', product, Number(unit.unit_id))

  selectedProduct.value = null
  clearSearch()
}

// ============================================
// HAPUS KERANJANG
// ============================================
function handleClearCart(): void {
  if (!props.items.length || props.disabled) return

  host.openModal(PosConfirmDialog, {
    title: 'Konfirmasi Hapus',
    props: {
      message: 'Semua produk dalam keranjang akan dihapus. Tindakan ini tidak dapat dibatalkan.',
      confirmText: 'Ya, Kosongkan',
      confirmClass: 'danger',
      onSelect: (confirmed: boolean) => {
        if (confirmed) emit('clear')

        if (typeof (host as any).closeModal === 'function') {
          ;(host as any).closeModal()
        } else if (typeof (host as any).close === 'function') {
          ;(host as any).close()
        }
      },
    },
  })
}

// ============================================
// STOK
// ============================================
function isOutOfStock(product: ProductSearchResult): boolean {
  if (product.stock_available === undefined || product.stock_available === null) {
    return false
  }

  return Number(product.stock_available) <= 0
}

onMounted(() => {
  nextTick(() => searchInputRef.value?.focus())
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <!-- HEADER: PENCARIAN -->
    <div class="pos-search-card shrink-0 sticky top-0 px-2 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md pb-1">
      <div class="flex items-center gap-2">
        <div class="relative flex-1 group">
          <!-- <PosIcon
            name="scan-line"
            class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary-500 transition-colors"
            :size="18"
          /> -->

          <BaseInput
            ref="searchInputRef"
            id="pos-search-input"
            :model-value="keyword"
            size="sm"
            class="w-full"
            autocomplete="off"
            placeholder="Scan barcode / SKU / cari nama item..."
            :disabled="disabled"
            :icon="ScanLine"
            @update:model-value="handleInputValue"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.enter.prevent="handleEnter"
            @keydown.esc="handleEscape"
          />

          <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <span v-if="loadingSearch" class="pos-spinner pos-spinner-sm text-primary-600"></span>

            <button
              v-if="keyword"
              type="button"
              class="flex size-5 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
              @click="clearSearch"
              title="Hapus pencarian"
            >
              <PosIcon name="x" :size="10" />
            </button>

            <span
              v-if="!keyword && !loadingSearch"
              class="pointer-events-none rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-400"
            >
              {{ shortcut || 'F1' }}
            </span>
          </div>
        </div>

        <button
          v-if="items.length"
          type="button"
          class="pos-button pos-button-sm pos-button-soft-secondary"
          :disabled="disabled"
          title="Kosongkan keranjang"
          @click="handleClearCart"
        >
          <PosIcon name="trash-2" :size="14" />
        </button>
      </div>
    </div>

    <!-- AKSI UTAMA POS -->
    <nav aria-label="Aksi transaksi" class="grid shrink-0 grid-cols-3 gap-2 px-2">
      <button
        type="button"
        class="group flex min-w-0 items-center gap-2 rounded-xl border border-amber-200 bg-linear-to-br from-amber-50 to-white px-2.5 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-900/70 dark:from-amber-950/50 dark:to-slate-900 dark:hover:border-amber-700"
        :disabled="disabled"
        title="Lihat dan lanjutkan transaksi yang ditahan"
        @click="emit('heldTransactions')"
      >
        <span
          class="relative flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"
        >
          <PosIcon name="pause-circle" :size="17" />
          <span
            v-if="heldCount"
            class="absolute -right-1.5 -top-1.5 flex min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-rose-600 px-1 text-[9px] font-extrabold leading-[13px] text-white dark:border-slate-900"
          >
            {{ heldCount > 99 ? '99+' : heldCount }}
          </span>
        </span>
        <span class="min-w-0">
          <span class="block truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">Ditahan</span>
          <span class="block truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {{ heldCount ? heldCount + ' transaksi' : 'Tidak ada' }}
          </span>
        </span>
      </button>
      <button
        type="button"
        class="group flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary-400 focus:ring-offset-1 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-primary-700"
        title="Buka riwayat penjualan"
        @click="emit('sales-history')"
      >
        <span
          class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300"
        >
          <PosIcon name="history" :size="17" />
        </span>
        <span class="min-w-0">
          <span class="block truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">Riwayat</span>
          <span class="block truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">Penjualan</span>
        </span>
      </button>
      <button
        type="button"
        class="group flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-1 disabled:cursor-wait disabled:opacity-60 dark:bg-slate-900"
        :class="
          failedSyncCount
            ? 'border-rose-200 bg-rose-50/70 hover:border-rose-300 dark:border-rose-900/70 dark:bg-rose-950/30'
            : 'border-emerald-200 bg-emerald-50/70 hover:border-emerald-300 dark:border-emerald-900/70 dark:bg-emerald-950/30'
        "
        :disabled="syncing || online === false || (!pendingSyncCount && !failedSyncCount)"
        :title="online === false ? 'Perangkat offline. Antrean akan tersinkron saat koneksi pulih.' : 'Sinkronkan transaksi offline'"
        @click="emit('sync')"
      >
        <span
          class="relative flex size-8 shrink-0 items-center justify-center rounded-lg"
          :class="
            failedSyncCount
              ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300'
              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
          "
        >
          <PosIcon name="refresh-cw" :size="17" :class="{ 'animate-spin': syncing }" />
          <span
            v-if="pendingSyncCount || failedSyncCount"
            class="absolute -right-1.5 -top-1.5 flex min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-slate-800 px-1 text-[9px] font-extrabold leading-[13px] text-white dark:border-slate-900"
          >
            {{ (pendingSyncCount || 0) + (failedSyncCount || 0) > 99 ? '99+' : (pendingSyncCount || 0) + (failedSyncCount || 0) }}
          </span>
        </span>
        <span class="min-w-0">
          <span class="block truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">{{ syncing ? 'Sync...' : 'Sync' }}</span>
          <span class="block truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {{
              online === false
                ? 'Offline'
                : failedSyncCount
                  ? failedSyncCount + ' gagal'
                  : pendingSyncCount
                    ? pendingSyncCount + ' antre'
                    : 'Terkini'
            }}
          </span>
        </span>
      </button>
    </nav>
    <!-- AREA KONTEN -->
    <div
      class="min-h-0 flex-1 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
    >
      <!-- TOOLBAR -->
      <div
        class="px-4 py-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-sm"
      >
        <div class="flex items-center gap-3">
          <div
            class="flex size-9 items-center justify-center rounded-lg bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400"
          >
            <PosIcon :name="keyword && results.length ? 'search' : 'shopping-cart'" :size="18" />
          </div>

          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs text-slate-800 dark:text-slate-100 m-0">
                {{ saleNumber || 'Transaksi baru' }}
              </span>
            </div>

            <span class="text-[11px] text-slate-500 font-medium">
              {{ keyword && results.length ? 'Hasil Pencarian' : 'Item Transaksi' }}
              -
              {{
                keyword && results.length ? `${results.length} produk ditemukan` : `${items.length} Item · ${totalItems} Baris Transaksi`
              }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            v-if="keyword && results.length"
            type="button"
            class="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm border border-slate-200 hover:bg-slate-50 hover:text-rose-600 transition-colors dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
            @click="clearSearch"
          >
            <PosIcon name="x" :size="14" />
            Tutup
            <kbd class="ml-1 text-[9px] bg-slate-100 dark:bg-slate-900 px-1 rounded">Esc</kbd>
          </button>

          <div
            v-else
            class="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 border border-slate-200 dark:bg-slate-800 dark:border-slate-700"
          >
            <PosIcon name="package" :size="14" class="text-slate-400" />

            <div class="flex flex-col leading-tight">
              <span class="text-[9px] font-semibold uppercase tracking-wider text-slate-400">Subtotal</span>

              <span class="text-sm font-bold tabular-nums text-primary-600">
                {{ formatCurrency(subtotal) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- HASIL PENCARIAN -->
      <div v-if="keyword && results.length" class="flex-1 min-h-0 overflow-y-auto">
        <table class="w-full border-collapse text-left">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 shadow-sm">
            <tr class="border-b border-slate-200 dark:border-slate-800">
              <th class="w-10 px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">#</th>

              <th class="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Produk / Item</th>

              <th class="w-28 px-2 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Barcode</th>

              <th class="w-24 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Stok</th>

              <th class="w-24 px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Harga</th>

              <th class="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>

          <tbody ref="resultsRef">
            <tr
              v-for="(product, index) in results"
              :key="product.id"
              class="cursor-pointer border-t border-slate-100 dark:border-slate-800 transition-colors"
              :class="[
                isOutOfStock(product)
                  ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400'
                  : index === activeIndex
                    ? 'bg-primary-50 dark:bg-primary-500/20 ring-1 ring-inset ring-primary-500'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50',
              ]"
              @click="selectProduct(product)"
              @mouseenter="activeIndex = index"
            >
              <td class="px-3 py-2 text-center text-slate-400">
                {{ index + 1 }}
              </td>

              <td class="px-3 py-1.5">
                <div class="flex flex-col">
                  <span class="font-semibold text-[12px] text-slate-800 dark:text-slate-100 leading-tight">
                    {{ product.name }}
                  </span>

                  <span class="text-[9px] text-slate-400 font-mono leading-tight">
                    {{ product.sku || '-' }}
                  </span>
                </div>
              </td>

              <td class="px-2 py-2 text-right text-xs font-semibold tabular-nums">
                {{ product.barcode || '-' }}
              </td>

              <td class="px-2 py-2 text-center text-xs">
                {{ formatNumber(Number(product.stock_available)) }}
              </td>

              <td class="px-3 py-2 text-right text-xs font-semibold tabular-nums">
                {{ formatCurrency(product.selling_price) }}
              </td>

              <td class="px-2 py-2 text-center">
                <button
                  type="button"
                  class="pos-button pos-button-sm"
                  :class="isOutOfStock(product) ? 'pos-button-soft-secondary' : 'pos-button-primary'"
                  :disabled="disabled || isOutOfStock(product)"
                  @click.stop="selectProduct(product)"
                  :title="isOutOfStock(product) ? 'Stok habis' : 'Pilih satuan'"
                >
                  <PosIcon :name="isOutOfStock(product) ? 'x' : 'plus'" :size="14" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- PEMILIHAN SATUAN -->
        <div
          v-if="selectedProduct"
          class="sticky bottom-0 z-20 border-t border-primary-200 bg-white p-4 shadow-lg dark:border-primary-900 dark:bg-slate-900"
        >
          <div class="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold text-slate-800 dark:text-white">Pilih Satuan Penjualan</h3>

              <p class="text-xs text-slate-500">
                {{ selectedProduct.name }}
              </p>
            </div>

            <button
              type="button"
              class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              @click="selectedProduct = null"
              title="Tutup pilihan satuan"
            >
              <PosIcon name="x" :size="16" />
            </button>
          </div>

          <div v-if="availableUnits.length" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              v-for="unit in availableUnits"
              :key="unit.unit_id"
              type="button"
              class="flex flex-col items-start gap-1 rounded-xl border border-slate-200 p-3 text-left transition hover:border-primary-500 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-primary-900/20"
              :disabled="disabled"
              @click="addSelectedUnit(unit)"
            >
              <span class="text-sm font-bold text-slate-800 dark:text-white">
                {{ unit.unit_name }}
                <span class="text-xs font-normal text-slate-500">({{ unit.abbreviation || '-' }})</span>
              </span>

              <strong class="text-base font-extrabold text-primary-600">
                {{ formatCurrency(Number(unit.selling_price)) }}
              </strong>

              <span class="text-[10px] text-slate-500">
                1 {{ unit.unit_name }} =
                {{ formatNumber(Number(unit.conversion_factor)) }}
                satuan dasar
              </span>
            </button>
          </div>

          <p v-else class="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            Belum ada satuan dengan harga jual yang tersedia. Periksa pengaturan harga produk.
          </p>
        </div>
      </div>

      <!-- KERANJANG KOSONG -->
      <div v-else-if="!items.length" class="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div
          class="relative mb-6 flex size-28 items-center justify-center rounded-full bg-linear-to-br from-slate-50 to-slate-100 shadow-inner dark:from-slate-800 dark:to-slate-900"
        >
          <div
            class="absolute inset-0 rounded-full border-2 border-dashed border-slate-200 dark:border-slate-700 opacity-50 animate-[spin_10s_linear_infinite]"
          ></div>

          <PosIcon name="shopping-cart" :size="48" class="text-slate-300 dark:text-slate-600" />
        </div>

        <h3 class="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">Keranjang masih kosong</h3>

        <p class="text-sm text-slate-500 dark:text-slate-400 max-w-[280px] leading-relaxed mb-6">
          Scan barcode produk atau cari nama item di atas untuk memulai transaksi.
        </p>

        <div class="flex flex-wrap items-center justify-center gap-2">
          <span
            class="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
          >
            <PosIcon name="scan-line" :size="14" class="text-primary-500" />
            Scan
          </span>

          <span
            class="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
          >
            <PosIcon name="keyboard" :size="14" class="text-primary-500" />
            Ketik
          </span>

          <span
            class="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
          >
            <PosIcon name="mouse-pointer-click" :size="14" class="text-primary-500" />
            Klik
          </span>
        </div>
      </div>

      <!-- KERANJANG BERISI -->
      <div v-else class="flex-1 min-h-0 flex flex-col">
        <div class="flex-1 min-h-0 overflow-y-auto">
          <table class="w-full border-collapse text-left">
            <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
              <tr class="border-b border-slate-200 dark:border-slate-800">
                <th class="w-10 px-2 py-1.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">#</th>

                <th class="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Produk / Item</th>

                <th class="w-24 px-2 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Harga</th>

                <th class="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Qty</th>

                <th class="w-20 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Disc</th>

                <th class="w-28 px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Sub</th>

                <th class="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Aksi</th>
              </tr>
            </thead>

            <tbody>
              <PosCartItem
                v-for="(item, index) in items"
                :key="`${item.product_id}-${item.unit_id}`"
                :item="item"
                :index="index"
                :discount-mode="item.discount_mode ?? 'amount'"
                :discount-input="item.discount_value ?? item.discount_amount"
                :note="item.notes ?? ''"
                :disabled="disabled"
                @quantity-change="emit('quantityChange', item.product_id, item.unit_id, $event)"
                @price-change="emit('priceChange', item.product_id, item.unit_id, $event)"
                @discount-mode-change="emit('discountModeChange', item.product_id, item.unit_id, $event)"
                @discount-change="emit('discountChange', item.product_id, item.unit_id, $event)"
                @note-change="emit('noteChange', item.product_id, item.unit_id, $event)"
                @remove="emit('remove', item.product_id, item.unit_id)"
              />
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pos-panel {
  animation: slideDown 0.2s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* tbody tr:not(.no-hover) {
  transition:
    transform 0.1s ease,
    background-color 0.15s ease;
} */

tbody tr:not(.no-hover):hover {
  transform: scale(1.002);
  background-color: rgb(248 250 252);
}

.dark tbody tr:not(.no-hover):hover {
  background-color: rgb(30 41 59);
}

@keyframes softPulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.7;
  }
}

.pos-empty strong {
  animation: softPulse 2s infinite ease-in-out;
}

::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 10px;
}

::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}
</style>
