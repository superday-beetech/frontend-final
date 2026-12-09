<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-vue-next'

import { http as api } from '@/core/api/client'
import { useToast } from '@/shared/composables/useToast'
import distributionService from '../services/distributionService'
import type { DistributionOrderItemPayload, DistributionOrderPayload } from '../types/distribution'
import { formatCurrency } from '@/modules/sales/utils/format'

import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

const toast = useToast()
const emit = defineEmits<{ close: []; select: [id: number] }>()

// ── Helper ──
function getTodayDate(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function normalizeList<T>(response: any): T[] {
  const data = response?.data?.data
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  return []
}

// ── Tipe Data ──
interface CustomerOption {
  id: number
  code?: string
  name: string
}

interface ProductOption {
  id: number
  sku?: string
  name: string
  selling_price: number | string
  unit_name?: string
}

interface OrderItemForm {
  product_id: number | null
  quantity: number
  unit_price: number
  discount_amount: number
  notes: string
}

// ── State ──
const loadingMaster = ref(false)
const saving = ref(false)
const customers = ref<CustomerOption[]>([])
const products = ref<ProductOption[]>([])
const today = getTodayDate()

const form = ref({
  number_mode: 'automatic' as 'automatic' | 'manual',
  order_number: '',
  customer_id: null as number | null,
  order_date: today,
  requested_delivery_date: today,
  discount_amount: 0,
  tax_amount: 0,
  notes: '',
})

const items = ref<OrderItemForm[]>([{ product_id: null, quantity: 1, unit_price: 0, discount_amount: 0, notes: '' }])

// ── Computed ──
const subtotal = computed(() => items.value.reduce((total, item) => total + item.quantity * item.unit_price, 0))
const itemDiscountTotal = computed(() => items.value.reduce((total, item) => total + Number(item.discount_amount || 0), 0))
const totalDiscount = computed(() => itemDiscountTotal.value + Number(form.value.discount_amount || 0))
const totalAmount = computed(() => subtotal.value - totalDiscount.value + Number(form.value.tax_amount || 0))

// ── Actions ──
async function refreshPreviewNumber() {
  try {
    form.value.order_number = await distributionService.previewOrderNumber()
  } catch (error: any) {
    form.value.order_number = ''
    toast.error(error?.response?.data?.message || error?.message || 'Gagal mengambil nomor pesanan otomatis.')
  }
}

async function toggleNumberMode() {
  if (form.value.number_mode === 'automatic') {
    form.value.number_mode = 'manual'
    form.value.order_number = ''
    return
  }

  form.value.number_mode = 'automatic'
  await refreshPreviewNumber()
}

async function loadMasterData() {
  loadingMaster.value = true
  try {
    const [customerResponse, productResponse] = await Promise.all([api.get('/pharmacy/customer-api'), api.get('/pharmacy/product-api')])
    customers.value = normalizeList<CustomerOption>(customerResponse)
    products.value = normalizeList<ProductOption>(productResponse)
  } catch (error: any) {
    toast.error(error?.message || 'Gagal memuat data pelanggan dan produk.')
  } finally {
    loadingMaster.value = false
  }

  await refreshPreviewNumber()
}

function addItem() {
  items.value.push({ product_id: null, quantity: 1, unit_price: 0, discount_amount: 0, notes: '' })
}

function removeItem(index: number) {
  if (items.value.length === 1) {
    toast.warning('Pesanan minimal harus memiliki satu produk.')
    return
  }
  items.value.splice(index, 1)
}

function onProductChange(item: OrderItemForm) {
  const product = products.value.find((p) => p.id === Number(item.product_id))
  if (product) {
    item.unit_price = Number(product.selling_price || 0)
  }
}

function lineSubtotal(item: OrderItemForm): number {
  return Number(item.quantity || 0) * Number(item.unit_price || 0) - Number(item.discount_amount || 0)
}

function validateForm(): boolean {
  if (!form.value.customer_id) {
    toast.warning('Pilih pelanggan terlebih dahulu.')
    return false
  }
  if (!form.value.order_date) {
    toast.warning('Tanggal pesanan wajib diisi.')
    return false
  }
  if (form.value.number_mode === 'manual' && !form.value.order_number.trim()) {
    toast.warning('Nomor pesanan manual wajib diisi.')
    return false
  }
  if (items.value.length === 0) {
    toast.warning('Tambahkan minimal satu produk.')
    return false
  }

  for (let index = 0; index < items.value.length; index++) {
    const item = items.value[index]
    if (!item.product_id) {
      toast.warning(`Pilih produk pada baris ${index + 1}.`)
      return false
    }
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      toast.warning(`Kuantitas baris ${index + 1} tidak valid.`)
      return false
    }
    if (!Number.isFinite(item.unit_price) || item.unit_price < 0) {
      toast.warning(`Harga baris ${index + 1} tidak valid.`)
      return false
    }
    if (!Number.isFinite(item.discount_amount) || item.discount_amount < 0 || item.discount_amount > item.quantity * item.unit_price) {
      toast.warning(`Diskon baris ${index + 1} tidak valid.`)
      return false
    }
  }

  if (form.value.discount_amount < 0 || form.value.tax_amount < 0 || totalAmount.value < 0) {
    toast.warning('Periksa kembali diskon, pajak, dan total pesanan.')
    return false
  }

  return true
}

async function saveOrder() {
  if (!validateForm()) return

  const payload: DistributionOrderPayload = {
    number_mode: form.value.number_mode,
    ...(form.value.number_mode === 'manual' ? { order_number: form.value.order_number.trim() } : {}),
    customer_id: Number(form.value.customer_id),
    order_date: form.value.order_date,
    requested_delivery_date: form.value.requested_delivery_date || null,
    discount_amount: Number(form.value.discount_amount || 0),
    tax_amount: Number(form.value.tax_amount || 0),
    notes: form.value.notes || null,
    items: items.value.map((item): DistributionOrderItemPayload => ({
      product_id: Number(item.product_id),
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      discount_amount: Number(item.discount_amount || 0),
      notes: item.notes || null,
    })),
  }

  saving.value = true
  try {
    const result = await distributionService.createOrder(payload)
    form.value.order_number = result.order_number
    toast.success(`Pesanan distribusi ${result.order_number} berhasil dibuat.`)
    emit('select', Number(result.id))
  } catch (error: any) {
    toast.error(error?.response?.data?.message || error?.message || 'Gagal membuat pesanan distribusi.')
  } finally {
    saving.value = false
  }
}

onMounted(loadMasterData)
</script>

<template>
  <div class="w-full space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
      <div>
        <div class="mb-2 inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/10 dark:text-primary-300"><span class="h-1.5 w-1.5 rounded-full bg-primary-500"></span>DISTRIBUTION MANAGEMENT</div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Buat Pesanan Distribusi</h1>
        <p class="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Catat pelanggan, jadwal pemenuhan, dan rincian produk dalam satu dokumen pesanan.</p>
      </div>
      <BaseButton variant="secondary" @click="emit('close')">
        <ArrowLeft class="w-4 h-4 mr-1.5" />
        Kembali
      </BaseButton>
    </div>

    <div v-if="loadingMaster" class="rounded-2xl border bg-white p-8 text-center dark:bg-slate-900">
      <div class="inline-block h-6 w-6 animate-spin rounded-full border-2 border-primary-600 border-r-transparent"></div>
      <p class="mt-3 text-slate-500">Memuat data master...</p>
    </div>

    <template v-else>
      <!-- Informasi Pesanan -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div class="border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 dark:text-white">Informasi Pesanan</h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Identitas pelanggan dan tanggal pemesanan.</p>
        </div>
        <div class="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 sm:p-6">
          <div class="md:col-span-2">
            <label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nomor Pesanan
            </label>
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div class="min-w-0 flex-1">
                <BaseInput
                  v-model="form.order_number"
                  :readonly="form.number_mode === 'automatic'"
                  :placeholder="form.number_mode === 'automatic' ? 'Memuat nomor dari server...' : 'Masukkan nomor pesanan'"
                />
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="form.number_mode === 'automatic'"
                :aria-label="form.number_mode === 'automatic' ? 'Gunakan nomor otomatis' : 'Gunakan nomor manual'"
                class="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 sm:self-auto"
                @click="toggleNumberMode"
              >
                <span class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                  :class="form.number_mode === 'automatic' ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'">
                  <span
                    class="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform"
                    :class="form.number_mode === 'automatic' ? 'translate-x-4' : 'translate-x-0.5'"
                  ></span>
                </span>
                <span>{{ form.number_mode === 'automatic' ? 'Otomatis' : 'Manual' }}</span>
              </button>
            </div>
            <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {{ form.number_mode === 'automatic'
                ? 'Nomor dibuat oleh server dan tidak dapat diedit.'
                : 'Masukkan nomor pesanan sendiri.' }}
            </p>
          </div>
          <BaseSelect
            v-model="form.customer_id"
            label="Pelanggan"
            required
            :options="customers.map((c) => ({ label: c.name, value: c.id }))"
            placeholder="Pilih pelanggan"
          />
          <BaseInput v-model="form.order_date" type="date" label="Tanggal Pesanan" required />
          <BaseInput v-model="form.requested_delivery_date" type="date" label="Rencana Pengiriman" />
          <div class="md:col-span-2">
            <BaseInput v-model="form.notes" label="Catatan" placeholder="Catatan pesanan..." />
          </div>
        </div>
      </div>

      <!-- Detail Produk -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <h2 class="text-sm font-bold tracking-wide text-slate-900 dark:text-white">Detail Produk</h2>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Tambahkan produk dan tentukan kuantitas serta harga.</p>
          </div>
          <BaseButton variant="secondary" size="sm" @click="addItem">
            <Plus class="w-4 h-4 mr-1" />
            Tambah
          </BaseButton>
        </div>

        <div class="space-y-4 p-5 sm:p-6">
          <div
            v-for="(item, index) in items"
            :key="index"
            class="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/70 dark:hover:border-slate-600 sm:p-5"
          >
            <div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div class="flex items-center gap-3">
                <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">{{ String(index + 1).padStart(2, '0') }}</span>
                <div>
                  <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Item Pesanan {{ index + 1 }}</h3>
                  <p class="text-xs text-slate-500 dark:text-slate-400">Rincian produk dan nilai transaksi</p>
                </div>
              </div>
              <BaseButton variant="secondary" size="sm" class="!rounded-lg !text-rose-600 hover:!bg-rose-50 dark:hover:!bg-rose-500/10" @click="removeItem(index)">
                <Trash2 class="w-4 h-4" />
              </BaseButton>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div class="sm:col-span-4">
                <BaseSelect
                  v-model="item.product_id"
                  label="Produk"
                  :options="products.map((p) => ({ label: p.name, value: p.id }))"
                  @update:model-value="onProductChange(item)"
                />
              </div>
              <div class="sm:col-span-2">
                <BaseInput v-model.number="item.quantity" type="number" label="Qty" min="1" />
              </div>
              <div class="sm:col-span-2">
                <BaseInput v-model.number="item.unit_price" type="number" label="Harga" />
              </div>
              <div class="sm:col-span-2">
                <BaseInput v-model.number="item.discount_amount" type="number" label="Diskon" />
              </div>
              <div class="sm:col-span-2">
                <label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Subtotal Baris</label>
                <div class="flex h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                  {{ formatCurrency(lineSubtotal(item)) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Ringkasan -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div class="border-b border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <h2 class="text-sm font-bold tracking-wide text-slate-900 dark:text-white">Ringkasan Pembayaran</h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Periksa diskon, pajak, dan nilai akhir pesanan.</p>
        </div>
        <div class="flex flex-col items-start justify-between gap-6 p-5 md:flex-row sm:p-6">
          <div class="w-full space-y-4 md:w-1/2">
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <BaseInput v-model.number="form.discount_amount" type="number" label="Diskon Pesanan" />
              <BaseInput v-model.number="form.tax_amount" type="number" label="Pajak" />
            </div>
          </div>

          <div class="w-full space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm dark:border-slate-700 dark:bg-slate-800/60 md:w-1/2 lg:w-2/5">
            <div class="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Subtotal</span>
              <span class="font-medium">{{ formatCurrency(subtotal) }}</span>
            </div>
            <div class="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Diskon</span>
              <span class="font-medium text-rose-600">- {{ formatCurrency(totalDiscount) }}</span>
            </div>
            <div class="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Pajak</span>
              <span class="font-medium">{{ formatCurrency(form.tax_amount) }}</span>
            </div>
            <div class="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
              <span class="font-bold text-base dark:text-white">Total</span>
              <span class="text-xl font-extrabold tracking-tight text-primary-600 dark:text-primary-400">{{ formatCurrency(totalAmount) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Action -->
      <div class="sticky bottom-0 z-10 -mx-1 flex flex-col-reverse gap-3 border-t border-slate-200 bg-white/95 px-4 py-4 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-2xl sm:border sm:px-5 dark:border-slate-800 dark:bg-slate-950/90 dark:shadow-none">
        <BaseButton variant="secondary" :disabled="saving" @click="emit('close')">Batal</BaseButton>
        <BaseButton variant="primary" :loading="saving" @click="saveOrder">
          <Save class="w-4 h-4 mr-2" />
          Simpan Pesanan
        </BaseButton>
      </div>
    </template>
  </div>
</template>
