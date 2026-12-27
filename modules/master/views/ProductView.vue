<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Plus, RotateCcw, Eye, Pencil, Trash2, RefreshCw, MoreHorizontal, Printer } from '@lucide/vue'

import { useToast } from '@/shared/composables/useToast'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useModal } from '@/shared/composables/useModal'
import { useMasterOptions } from '@/modules/master/composables/useMasterOptions.ts'

import productService, { type Product, type ProductPagination } from '../services/productService.ts'

import ProductFormModal from '../components/ProductFormModal.vue'
import ProductDetailModal from '../components/ProductDetailModal.vue'
import ProductLabelPrintModal from '../components/ProductLabelPrintModal.vue'

// Komponen UI
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseBadge from '@/shared/components/ui/feedback/BaseBadge.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'

import type { OptionItem } from '@/shared/composables/useOption'
import { getApiErrorMessage } from '@/core/api/errors.ts'
import { formatCurrency } from '@/modules/sales/utils/format.ts'

const toast = useToast()
const { confirm } = useConfirm()
const modalStore = useModal()
const masterOptions = useMasterOptions()

// ── State ──
const products = ref<Product[]>([])
const loading = ref(false)
const exporting = ref(false)
const selectedProductIds = ref<number[]>([])
const openActionId = ref<number | null>(null)
const actionTriggerRef = ref<HTMLElement | null>(null)
const actionPanelRef = ref<HTMLElement | null>(null)
const actionMenuStyle = ref<Record<string, string>>({})

const search = ref('')
const currentPage = ref(1)
const perPage = ref(10)

const pagination = ref<ProductPagination>({
  current_page: 1,
  per_page: 10,
  total: 0,
  total_pages: 0,
})

const status = ref<string>('')
const categoryId = ref<number | string>('')

// ── Opsi Filter ──
const statusOptions: OptionItem[] = [
  { value: '', label: 'Semua Status' },
  { value: '1', label: 'Aktif' },
  { value: '0', label: 'Tidak Aktif' },
]

const categoryFilterOptions = computed<OptionItem[]>(() => [{ value: '', label: 'Semua Kategori' }, ...masterOptions.categoryOptions.value])

const perPageOptions = [
  { label: '10', value: 10 },
  { label: '25', value: 25 },
  { label: '50', value: 50 },
  { label: '100', value: 100 },
]


function updateActionMenuPosition(): void {
  const rect = actionTriggerRef.value?.getBoundingClientRect()
  if (!rect) return
  const width = 176
  const padding = 8
  const height = Math.min(220, window.innerHeight - padding * 2)
  const below = window.innerHeight - rect.bottom - padding
  const above = rect.top - padding
  const placeAbove = below < Math.min(height, 150) && above > below
  const left = Math.min(Math.max(padding, rect.right - width), window.innerWidth - width - padding)
  actionMenuStyle.value = {
    position: 'fixed',
    left: left + 'px',
    width: width + 'px',
    zIndex: '10070',
    maxHeight: height + 'px',
    ...(placeAbove ? { bottom: window.innerHeight - rect.top + 4 + 'px' } : { top: rect.bottom + 4 + 'px' }),
  }
}
function toggleProductAction(event: MouseEvent, productId: number): void {
  if (openActionId.value === productId) {
    openActionId.value = null
    actionTriggerRef.value = null
    return
  }
  actionTriggerRef.value = event.currentTarget as HTMLElement
  openActionId.value = productId
  void nextTick().then(updateActionMenuPosition)
}
function handleProductActionOutside(event: PointerEvent): void {
  const target = event.target as Node
  if (actionTriggerRef.value?.contains(target) || actionPanelRef.value?.contains(target)) return
  openActionId.value = null
  actionTriggerRef.value = null
}
function handleProductActionReposition(): void {
  if (openActionId.value !== null) updateActionMenuPosition()
}

// ── Helper ──
let searchTimeout: ReturnType<typeof setTimeout> | undefined

// ── Actions ──

let productListRequestVersion = 0

async function loadProducts(page = currentPage.value): Promise<void> {
  const requestVersion = ++productListRequestVersion

  loading.value = true

  try {
    const response = await productService.getAll({
      page,
      per_page: perPage.value,
      search: search.value.trim(),
      is_active: status.value === '' ? undefined : Number(status.value) === 1 ? 1 : 0,
      category_id: categoryId.value === '' ? undefined : Number(categoryId.value),
    })

    if (requestVersion !== productListRequestVersion) return

    const result = response.data

    if (result.error || !result.data) {
      throw new Error(typeof result.message === 'string' ? result.message : 'Gagal mengambil data produk.')
    }

    products.value = result.data.items
    pagination.value = result.data.pagination
    currentPage.value = result.data.pagination.current_page
  } catch (error: unknown) {
    if (requestVersion !== productListRequestVersion) return
    toast.error(getApiErrorMessage(error))
  } finally {
    if (requestVersion === productListRequestVersion) {
      loading.value = false
    }
  }
}


const allVisibleSelected = computed(() => products.value.length > 0 && products.value.every((product) => selectedProductIds.value.includes(product.id)))
function toggleProductSelection(id: number): void {
  selectedProductIds.value = selectedProductIds.value.includes(id) ? selectedProductIds.value.filter((selectedId) => selectedId !== id) : [...selectedProductIds.value, id]
}
function toggleVisibleSelection(checked: boolean): void {
  const visibleIds = products.value.map((product) => product.id)
  selectedProductIds.value = checked ? [...new Set([...selectedProductIds.value, ...visibleIds])] : selectedProductIds.value.filter((id) => !visibleIds.includes(id))
}
function printSelectedLabels(purpose: 'product' | 'shelf' = 'product'): void {
  if (!selectedProductIds.value.length) return
  modalStore.open({
    title: purpose === 'shelf' ? 'Preview & Cetak Label Rak' : 'Preview & Cetak Label Barang',
    component: ProductLabelPrintModal,
    props: { productIds: [...selectedProductIds.value], purpose },
    size: 'full',
    centered: true,
    scrollable: true,
  })
}
function getExportFilters() {
  return {
    search: search.value.trim() || undefined,
    is_active: status.value === '' ? undefined : Number(status.value) as 0 | 1,
    category_id: categoryId.value === '' ? undefined : Number(categoryId.value),
  }
}

function saveExportBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `master-produk.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportProducts(format: 'csv' | 'excel'): Promise<void> {
  if (loading.value || exporting.value) return
  exporting.value = true
  try {
    const blob = format === 'csv'
      ? await productService.downloadCsv(getExportFilters())
      : await productService.downloadExcel(getExportFilters())
    saveExportBlob(blob, format === 'csv' ? 'csv' : 'xlsx')
    toast.success(`Ekspor ${format.toUpperCase()} produk berhasil disiapkan.`)
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    exporting.value = false
  }
}

async function printProducts(): Promise<void> {
  if (loading.value || exporting.value) return
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    toast.error('Jendela PDF diblokir browser. Izinkan pop-up untuk mencetak laporan.')
    return
  }

  exporting.value = true
  try {
    printWindow.document.write('<!doctype html><html><head><title>Menyiapkan PDF</title></head><body style="font-family:Arial,sans-serif;padding:24px">Menyiapkan laporan produk...</body></html>')
    printWindow.document.close()
    const blob = await productService.downloadPdf(getExportFilters())
    printWindow.location.href = URL.createObjectURL(blob)
  } catch (error: unknown) {
    printWindow.close()
    toast.error(getApiErrorMessage(error))
  } finally {
    exporting.value = false
  }
}

function openCreateForm(): void {
  modalStore.open({
    title: 'Tambah Produk',
    component: ProductFormModal,
    props: { product: null },
    size: 'xl',
    centered: true,
    scrollable: true,
    onSelect: async () => {
      await loadProducts(1)
    },
  })
}

function openEditForm(product: Product): void {
  modalStore.open({
    title: 'Ubah Produk',
    component: ProductFormModal,
    props: { product },
    size: 'xl',
    centered: true,
    scrollable: true,
    onSelect: async () => {
      await loadProducts(currentPage.value)
    },
  })
}

async function openDetail(product: Product): Promise<void> {
  try {
    const response = await productService.getById(product.id)
    const result = response.data

    if (result.error || !result.data) {
      throw new Error(typeof result.message === 'string' ? result.message : 'Gagal mengambil detail produk.')
    }

    modalStore.open({
      title: 'Detail Produk',
      component: ProductDetailModal,
      props: { product: result.data },
      size: 'lg',
      centered: true,
      scrollable: true,
      onSelect: (value) => {
        openEditForm(value as Product)
      },
    })
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  }
}

async function deleteProduct(product: Product): Promise<void> {
  const confirmed = await confirm({
    title: 'Konfirmasi Hapus',
    message: `Hapus produk "${product.name}"?`,
    confirmText: 'Ya, Hapus',
    variant: 'danger',
  })
  if (!confirmed) return

  try {
    const response = await productService.delete(product.id)
    const result = response.data

    if (result.error) {
      throw new Error(typeof result.message === 'string' ? result.message : 'Gagal menghapus produk.')
    }

    toast.success('Produk berhasil dihapus.')

    const nextPage = products.value.length === 1 && currentPage.value > 1 ? currentPage.value - 1 : currentPage.value
    await loadProducts(nextPage)
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  }
}
function reloadData(): void {
  // Jika halaman saat ini melebihi total halaman (mis. setelah data menyusut),
  // fallback ke halaman terakhir yang valid.
  const maxPage = Math.max(1, pagination.value.total_pages || 1)
  const target = Math.min(currentPage.value, maxPage)
  loadProducts(target)
}

function resetFilters(): void {
  search.value = ''
  status.value = ''
  categoryId.value = ''
}

// ── Watchers ──
watch([search, status, categoryId], () => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    loadProducts(1)
  }, 350)
})

watch(perPage, () => {
  loadProducts(1)
})

onUnmounted(() => {
  if (searchTimeout) clearTimeout(searchTimeout)
  document.removeEventListener('pointerdown', handleProductActionOutside, true)
  document.removeEventListener('keydown', handleProductActionKeydown)
  window.removeEventListener('resize', handleProductActionReposition)
  window.removeEventListener('scroll', handleProductActionReposition, true)
})

function handleProductActionKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    openActionId.value = null
    actionTriggerRef.value = null
  }
}

onMounted(async () => {
  document.addEventListener('pointerdown', handleProductActionOutside, true)
  document.addEventListener('keydown', handleProductActionKeydown)
  window.addEventListener('resize', handleProductActionReposition)
  window.addEventListener('scroll', handleProductActionReposition, true)
  await masterOptions.load()
  await loadProducts(1)
})
function openDetailFromAction(product: Product) {
  openActionId.value = null
  openDetail(product)
}

function openEditFromAction(product: Product) {
  openActionId.value = null
  openEditForm(product)
}

function deleteFromAction(product: Product) {
  openActionId.value = null
  deleteProduct(product)
}

</script>

<template>
  <div class="w-full space-y-4">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Produk</h1>
        <p class="text-sm text-slate-500">Kelola data produk.</p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button type="button" :disabled="loading || exporting" class="flex h-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" @click="printProducts">Cetak / PDF</button>
        <button type="button" :disabled="!selectedProductIds.length" class="flex h-[38px] items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-medium text-blue-700 disabled:opacity-50" @click="printSelectedLabels('product')"><Printer class="h-4 w-4" />Label Barang ({{ selectedProductIds.length }})</button>
        <button type="button" :disabled="!selectedProductIds.length" class="flex h-[38px] items-center justify-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 text-sm font-medium text-violet-700 disabled:opacity-50" @click="printSelectedLabels('shelf')"><Printer class="h-4 w-4" />Label Rak ({{ selectedProductIds.length }})</button>
        <button type="button" :disabled="loading || exporting" class="flex h-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" @click="exportProducts('csv')">CSV</button>
        <button type="button" :disabled="loading || exporting" class="flex h-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" @click="exportProducts('excel')">Excel</button>
        <!-- Tombol Reload di Header -->
        <button
          @click="reloadData"
          :disabled="loading"
          class="flex h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          title="Muat Ulang Data"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        </button>

        <BaseButton :disabled="exporting" @click="openCreateForm">
          <Plus class="w-4 h-4" />
          Tambah Produk
        </BaseButton>
      </div>
    </div>

    <!-- Main Card -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="p-5 space-y-4">
        <!-- Container Filter -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
          <!-- 1. Tampilkan (Pakai OptionSelect) -->
          <div class="md:col-span-2">
            <OptionSelect v-model="perPage" label="Tampilkan" :options="perPageOptions" :searchable="false" :floating="false" />
          </div>

          <!-- 2. Kategori -->
          <div class="md:col-span-3">
            <OptionSelect
              v-model="categoryId"
              label="Kategori"
              :options="categoryFilterOptions"
              placeholder="Semua kategori"
              search-placeholder="Cari kategori..."
              :floating="false"
            />
          </div>

          <!-- 3. Status -->
          <div class="md:col-span-3">
            <OptionSelect
              v-model="status"
              label="Status"
              :options="statusOptions"
              placeholder="Semua status"
              :searchable="false"
              :floating="false"
            />
          </div>

          <!-- 4. Pencarian (Pakai BaseInput) -->
          <div class="md:col-span-4 flex items-end gap-2">
            <!-- Pencarian -->
            <div class="flex-1">
              <BaseInput v-model="search" label="Pencarian" placeholder="SKU, barcode, produk..." :floating="false" />
            </div>

            <!-- Tombol Reset -->
            <button
              @click="resetFilters"
              class="flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
              title="Reset Filter"
            >
              <RotateCcw class="h-4 w-4" />
              <span class="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        <!-- Table Section -->
        <div class="w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table class="w-full text-left text-sm text-slate-600 dark:text-slate-300">
            <thead class="bg-slate-50 text-xs uppercase font-semibold text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
              <tr>
                <th class="px-3 py-3 w-10 text-center"><input type="checkbox" aria-label="Pilih semua produk pada halaman" :checked="allVisibleSelected" @change="toggleVisibleSelection(($event.target as HTMLInputElement).checked)" /></th>
                <th class="px-4 py-3 w-12 text-center">No.</th>
                <th class="px-4 py-3">Produk</th>
                <th class="px-4 py-3">SKU / Barcode</th>
                <th class="px-4 py-3">Kategori</th>
                <th class="px-4 py-3">Satuan</th>
                <th class="px-4 py-3 text-right">Harga Beli</th>
                <th class="px-4 py-3 text-right">Harga Jual</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-center w-20">Aksi</th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <!-- Loading -->
              <tr v-if="loading">
                <td colspan="10" class="px-4 py-8 text-center">
                  <div class="flex items-center justify-center gap-2">
                    <span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary-600 border-r-transparent"></span>
                    <span>Memuat data...</span>
                  </div>
                </td>
              </tr>

              <!-- Empty -->
              <tr v-else-if="products.length === 0">
                <td colspan="10" class="px-4 py-8 text-center text-slate-500">Data produk tidak ditemukan.</td>
              </tr>

              <!-- Data Rows -->
              <tr
                v-for="(product, index) in products"
                :key="product.id"
                class="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <td class="px-3 py-3 text-center"><input type="checkbox" :aria-label="product.name" :checked="selectedProductIds.includes(product.id)" @change="toggleProductSelection(product.id)" /></td>
                <td class="px-4 py-3 text-center text-slate-500">{{ (currentPage - 1) * perPage + index + 1 }}</td>

                <td class="px-4 py-3">
                  <div class="font-semibold text-slate-900 dark:text-white">{{ product.name }}</div>
                  <div class="text-xs text-slate-500">{{ product.description || '-' }}</div>
                </td>

                <td class="px-4 py-3">
                  <div class="font-medium">{{ product.sku || '-' }}</div>
                  <div class="text-xs text-slate-500">{{ product.barcode || '-' }}</div>
                </td>

                <td class="px-4 py-3">{{ product.category_name || '-' }}</td>
                <td class="px-4 py-3">{{ product.unit_name || '-' }}</td>

                <td class="px-4 py-3 text-right whitespace-nowrap">{{ formatCurrency(product.purchase_price) }}</td>
                <td class="px-4 py-3 text-right whitespace-nowrap">{{ formatCurrency(product.selling_price) }}</td>

                <!-- Status (BaseBadge) -->
                <td class="px-4 py-3">
                  <BaseBadge :variant="Number(product.is_active) === 1 ? 'success' : 'neutral'">
                    {{ Number(product.is_active) === 1 ? 'Aktif' : 'Tidak Aktif' }}
                  </BaseBadge>
                </td>

                <!-- Aksi (BaseButton) -->
                <td class="px-4 py-3 text-center">
                  <div class="relative inline-flex">
                    <button type="button" class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Menu aksi produk" :aria-expanded="openActionId === product.id" @click.stop="toggleProductAction($event, product.id)">
                      <MoreHorizontal class="h-5 w-5" />
                    </button>
                    <Teleport to="body">
                      <div v-if="openActionId === product.id" ref="actionPanelRef" :style="actionMenuStyle" class="max-h-[min(60vh,220px)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 text-left shadow-2xl dark:border-slate-700 dark:bg-slate-900" @click="openActionId = null">
                        <button type="button" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800" @click="openDetailFromAction(product)"><Eye class="h-4 w-4" />Detail</button>
                        <button type="button" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800" @click="openEditFromAction(product)"><Pencil class="h-4 w-4" />Edit</button>
                        <button type="button" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30" @click="deleteFromAction(product)"><Trash2 class="h-4 w-4" />Hapus</button>
                      </div>
                    </Teleport>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- ✨ PAGINATION BAR (Menggunakan Komponen Terpisah) ✨ -->
        <TablePaginationBar
          :current-page="currentPage"
          :total-pages="pagination.total_pages"
          :total-items="pagination.total"
          :per-page="perPage"
          :loading="loading"
          item-label="produk"
          @update:page="loadProducts($event)"
          @update:per-page="perPage = $event"
        />
      </div>
    </div>
  </div>
</template>
