<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { PackageX, RefreshCw, Save, Settings2, ShoppingCart } from '@lucide/vue'
import { http as api } from '@/core/api/client'
import { useToast } from '@/shared/composables/useToast'
import { useModal } from '@/shared/composables/useModal'
import { createEnvelopeError, getApiErrorMessage } from '@/core/api/errors'
import PurchaseOrderFormModal from '@/modules/procurement/components/PurchaseOrderFormModal.vue'
import PurchaseOrderDetailModal from '@/modules/procurement/components/PurchaseOrderDetailModal.vue'
import purchaseOrderService from '@/modules/procurement/services/purchaseOrderService'
import type { CreatePurchaseOrderPayload } from '@/modules/procurement/types/purchaseOrder'
import { formatCurrency, formatNumber } from '@/core/utils/formatter'
import replenishmentService, { type ReplenishmentItem, type ReplenishmentResult } from '../services/replenishmentService'

defineOptions({ name: 'PharmacyReplenishmentView' })

const toast = useToast()
const modalStore = useModal()
const loading = ref(false)
const saving = ref(false)
const creatingPO = ref(false)
const result = ref<ReplenishmentResult | null>(null)
const search = ref('')
const historyDays = ref(90)
const selectedProductIds = ref<number[]>([])
const selectedSupplierId = ref('')
const suppliers = ref<Array<{ id: number; name: string; code?: string }>>([])
const editingProduct = ref<ReplenishmentItem | null>(null)
const form = reactive({
  minimum_stock: '0',
  safety_stock: '0',
  lead_time_days: 7,
  target_cover_days: 30,
  preferred_supplier_id: '',
})

const items = computed(() => result.value?.items ?? [])
const selectedItems = computed(() => items.value.filter((item) => selectedProductIds.value.includes(item.product_id)))

async function load(): Promise<void> {
  if (loading.value || saving.value) return
  loading.value = true
  try {
    result.value = await replenishmentService.getRecommendations({
      search: search.value.trim() || undefined,
      history_days: historyDays.value,
    })
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat rekomendasi pengadaan.')
  } finally {
    loading.value = false
  }
}

function extractList<T>(response: any): T[] {
  const data = response?.data?.data ?? response?.data ?? response
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.data)) return data.data
  return []
}

async function loadSuppliers(): Promise<void> {
  try {
    const response = await api.get('/master/supplier-api')
    suppliers.value = extractList<{ id: number; name: string; code?: string }>(response)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal memuat daftar supplier.'))
  }
}

async function createPurchaseOrderFromSelection(): Promise<void> {
  if (creatingPO.value) return
  if (selectedItems.value.length === 0 || !selectedSupplierId.value) {
    toast.warning('Pilih produk dan supplier terlebih dahulu.')
    return
  }

  creatingPO.value = true
  try {
    const selected = selectedItems.value
    const supplierId = Number(selectedSupplierId.value)
    const products = selected.map((item) => ({
      id: item.product_id,
      name: item.product_name,
      sku: item.sku,
      purchase_price: item.purchase_price,
    }))

    // Rekomendasi dihitung dalam satuan dasar. Konversikan ke satuan beli PO.
    const initialItems = await Promise.all(selected.map(async (item) => {
      const response = await api.get(`/master/product-api/purchaseUnits/${item.product_id}`)
      const units = extractList<{
        unit_id: number
        conversion_factor: number | string
        is_active: number | string
        is_purchase_unit: number | string
      }>(response).filter((unit) =>
        Number(unit.is_active) === 1
        && Number(unit.is_purchase_unit) === 1
        && Number(unit.unit_id) > 0
        && Number(unit.conversion_factor) > 0
      )
      const unit = units.find((candidate) => Number(candidate.unit_id) === item.unit_id) ?? units[0]
      if (!unit) {
        throw new Error(`Produk ${item.product_name} belum memiliki satuan pembelian aktif.`)
      }

      const conversionFactor = Number(unit.conversion_factor)
      return {
        product_id: item.product_id,
        unit_id: Number(unit.unit_id),
        quantity: Number((item.suggested_order_quantity / conversionFactor).toFixed(3)),
        unit_cost: Number((item.purchase_price * conversionFactor).toFixed(2)),
      }
    }))

    await modalStore.open({
      title: 'Purchase Order dari Rekomendasi Defekta',
      component: PurchaseOrderFormModal,
      size: 'xl',
      centered: true,
      props: {
        suppliers: suppliers.value,
        products,
        initialSupplierId: supplierId,
        initialItems,
      },
      onSelect: async (value: unknown) => {
        const payload = value as CreatePurchaseOrderPayload
        modalStore.setBusy(true)
        try {
          const created = await purchaseOrderService.create(payload)
          if (created.error || !created.data?.id) {
            throw createEnvelopeError(created.message || 'Purchase Order tidak berhasil disimpan.')
          }

          toast.success(`Purchase Order ${created.data.order_number} berhasil dibuat sebagai Draft.`)
          selectedProductIds.value = []
          await load()

          const detail = await purchaseOrderService.getById(Number(created.data.id))
          if (!detail.error && detail.data) {
            await modalStore.open({
              title: `Purchase Order - ${detail.data.order_number}`,
              component: PurchaseOrderDetailModal,
              size: 'xl',
              centered: true,
              props: { order: detail.data },
            })
          }
        } catch (error) {
          toast.error(getApiErrorMessage(error, 'Gagal membuat Purchase Order dari rekomendasi.'))
        } finally {
          modalStore.setBusy(false)
        }
      },
    })
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Gagal menyiapkan Purchase Order dari rekomendasi.'))
  } finally {
    creatingPO.value = false
  }
}

function editSettings(item: ReplenishmentItem): void {
  editingProduct.value = item
  form.minimum_stock = String(item.minimum_stock)
  form.safety_stock = String(item.safety_stock)
  form.lead_time_days = item.lead_time_days
  form.target_cover_days = item.target_cover_days
  form.preferred_supplier_id = item.preferred_supplier_id === null ? '' : String(item.preferred_supplier_id)
}

function closeSettings(): void {
  editingProduct.value = null
}

async function saveSettings(): Promise<void> {
  const product = editingProduct.value
  if (!product || saving.value) return
  saving.value = true
  try {
    await replenishmentService.saveSettings({
      product_id: product.product_id,
      minimum_stock: Number(form.minimum_stock),
      safety_stock: Number(form.safety_stock),
      lead_time_days: Number(form.lead_time_days),
      target_cover_days: Number(form.target_cover_days),
      preferred_supplier_id: form.preferred_supplier_id ? Number(form.preferred_supplier_id) : null,
    })
    toast.success('Parameter pengadaan produk berhasil disimpan.')
    editingProduct.value = null
    await load()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal menyimpan parameter pengadaan.')
  } finally {
    saving.value = false
  }
}

function urgencyLabel(value: ReplenishmentItem['urgency']): string {
  return value === 'out_of_stock' ? 'Stok habis' : value === 'critical' ? 'Kritis' : 'Perlu pesan'
}

function urgencyClass(value: ReplenishmentItem['urgency']): string {
  return value === 'out_of_stock'
    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
    : value === 'critical'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
      : 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
}

onMounted(async () => { await Promise.all([load(), loadSuppliers()]) })
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-slate-100">Defekta & Perencanaan Pengadaan</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Rekomendasi pemesanan berdasarkan stok tersedia, barang dalam pesanan, dan histori penjualan/distribusi.
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
        :disabled="loading"
        @click="load"
      >
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        Perbarui
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Produk diperiksa</p>
        <p class="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{{ result?.summary.product_count ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Perlu pengadaan</p>
        <p class="mt-1 text-2xl font-semibold text-amber-600">{{ result?.summary.needs_reorder ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Stok habis</p>
        <p class="mt-1 text-2xl font-semibold text-rose-600">{{ result?.summary.out_of_stock ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Estimasi nilai pengadaan</p>
        <p class="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">{{ formatCurrency(result?.summary.estimated_order_value ?? 0) }}</p>
      </div>
    </div>

    <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
        <div class="md:col-span-6">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Cari produk</label>
          <input
            v-model="search"
            type="search"
            placeholder="Nama, SKU, atau barcode"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            @keyup.enter="load"
          />
        </div>
        <div class="md:col-span-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Periode histori</label>
          <select v-model.number="historyDays" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
            <option :value="30">30 hari</option>
            <option :value="60">60 hari</option>
            <option :value="90">90 hari</option>
            <option :value="180">180 hari</option>
            <option :value="365">365 hari</option>
          </select>
        </div>
        <div class="md:col-span-3">
          <button type="button" class="w-full rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200" :disabled="loading" @click="load">
            Terapkan filter
          </button>
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-500">
        Rata-rata kebutuhan dihitung dari mutasi keluar bertipe penjualan dan pengiriman. Transfer serta penyesuaian stok tidak dihitung sebagai permintaan.
      </p>
    </div>

    <div class="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="min-w-[220px] flex-1">
        <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Supplier Purchase Order</label>
        <select v-model="selectedSupplierId" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
          <option value="">Pilih supplier</option>
          <option v-for="supplier in suppliers" :key="supplier.id" :value="String(supplier.id)">{{ supplier.name }}{{ supplier.code ? ' · ' + supplier.code : '' }}</option>
        </select>
      </div>
      <div class="text-sm text-slate-500">{{ selectedItems.length }} produk dipilih</div>
      <button type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="selectedItems.length === 0 || !selectedSupplierId || loading || creatingPO || suppliers.length === 0" @click="createPurchaseOrderFromSelection">
        <ShoppingCart class="h-4 w-4" />
        {{ creatingPO ? 'Menyiapkan...' : 'Buat Purchase Order' }}
      </button>
    </div>

    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-slate-100">Rekomendasi pemesanan</h2>
          <p class="text-xs text-slate-500">Jumlah saran memperhitungkan stok tersedia dan kuantitas PO yang masih terbuka.</p>
        </div>
        <span class="text-xs text-slate-500">{{ items.length }} produk</span>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/50">
            <tr>
              <th class="px-3 py-3 text-center">Pilih</th>
              <th class="px-3 py-3 text-left">Produk</th>
              <th class="px-3 py-3 text-right">Stok tersedia</th>
              <th class="px-3 py-3 text-right">Dalam PO</th>
              <th class="px-3 py-3 text-right">Rata-rata/hari</th>
              <th class="px-3 py-3 text-right">Cakupan hari</th>
              <th class="px-3 py-3 text-right">Titik pesan</th>
              <th class="px-3 py-3 text-right">Saran pesan</th>
              <th class="px-3 py-3 text-left">Prioritas</th>
              <th class="px-3 py-3 text-center">Pengaturan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="10" class="px-3 py-8 text-center text-slate-500">Menghitung kebutuhan pengadaan...</td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="10" class="px-3 py-10 text-center text-slate-500">
                <div class="flex flex-col items-center gap-2">
                  <PackageX class="h-8 w-8 text-slate-400" />
                  <span>Tidak ada produk yang perlu dipesan berdasarkan parameter saat ini.</span>
                </div>
              </td>
            </tr>
            <tr v-for="item in items" :key="item.product_id" class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <td class="px-3 py-3 text-center">
                <input v-model="selectedProductIds" type="checkbox" :value="item.product_id" class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
              </td>
              <td class="px-3 py-3">
                <div class="font-medium text-slate-900 dark:text-slate-100">{{ item.product_name }}</div>
                <div class="text-xs text-slate-500">{{ item.sku }} · {{ item.unit_abbreviation || '-' }}</div>
                <div v-if="item.preferred_supplier_name" class="mt-1 text-xs text-slate-500">Supplier: {{ item.preferred_supplier_name }}</div>
              </td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.available_stock) }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.incoming_quantity) }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.average_daily_demand) }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ item.days_of_cover === null ? '—' : formatNumber(item.days_of_cover) }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.reorder_point) }}</td>
              <td class="px-3 py-3 text-right">
                <div class="font-semibold tabular-nums text-slate-900 dark:text-slate-100">{{ formatNumber(item.suggested_order_quantity) }} {{ item.unit_abbreviation || '' }}</div>
                <div class="text-xs text-slate-500">{{ formatCurrency(item.estimated_order_value) }}</div>
              </td>
              <td class="px-3 py-3">
                <span class="inline-flex rounded-full px-2 py-1 text-xs font-medium" :class="urgencyClass(item.urgency)">
                  {{ urgencyLabel(item.urgency) }}
                </span>
              </td>
              <td class="px-3 py-3 text-center">
                <button type="button" class="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200" @click="editSettings(item)">
                  <Settings2 class="h-3.5 w-3.5" />
                  Atur
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="editingProduct" class="rounded-xl border border-primary-200 bg-primary-50/50 p-4 dark:border-primary-900 dark:bg-primary-950/20">
      <div class="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 class="font-semibold text-slate-900 dark:text-slate-100">Parameter pengadaan: {{ editingProduct.product_name }}</h3>
          <p class="text-xs text-slate-500">Parameter disimpan untuk produk pada unit aktif.</p>
        </div>
        <button type="button" class="text-sm text-slate-500 hover:text-slate-800" @click="closeSettings">Tutup</button>
      </div>
      <form class="grid grid-cols-1 gap-3 md:grid-cols-6" @submit.prevent="saveSettings">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Stok minimum</label>
          <input v-model="form.minimum_stock" type="number" min="0" step="0.001" required class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Stok pengaman</label>
          <input v-model="form.safety_stock" type="number" min="0" step="0.001" required class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Lead time (hari)</label>
          <input v-model.number="form.lead_time_days" type="number" min="0" max="180" required class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Target cakupan (hari)</label>
          <input v-model.number="form.target_cover_days" type="number" min="1" max="365" required class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Supplier utama</label>
          <select v-model="form.preferred_supplier_id" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
            <option value="">Belum ditentukan</option>
            <option v-for="supplier in suppliers" :key="supplier.id" :value="String(supplier.id)">{{ supplier.name }}</option>
          </select>
        </div>
        <div class="flex items-end gap-2">
          <button type="button" class="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200" :disabled="saving" @click="closeSettings">Batal</button>
          <button type="submit" class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="saving">
            <Save class="h-4 w-4" />
            Simpan
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
