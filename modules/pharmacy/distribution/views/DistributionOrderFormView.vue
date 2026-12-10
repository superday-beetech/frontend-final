<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-vue-next'

import { http as api } from '@/core/api/client'
import { useToast } from '@/shared/composables/useToast'
import distributionService from '../services/distributionService'
import type { DistributionOrderItemPayload, DistributionOrderPayload } from '../types/distribution'
import { formatCurrency } from '@/modules/sales/utils/format'

import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import CurrencyInput from '@/shared/components/ui/form/CurrencyInput.vue'
import DiscountInput from '@/shared/components/ui/form/DiscountInput.vue'
import { useDiscount, type DiscountMode } from '@/shared/composables/useDiscount'
import MobileDateCanvasInput from '@/shared/components/ui/mobile/MobileDateCanvasInput.vue'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'

const toast = useToast()
const { calculateDiscount, isDiscountValid } = useDiscount()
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
  discount_value: number
  discount_mode: DiscountMode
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
  discount_value: 0,
  discount_mode: 'amount' as DiscountMode,
  tax_amount: 0,
  notes: '',
})

const items = ref<OrderItemForm[]>([
  { product_id: null, quantity: 1, unit_price: 0, discount_value: 0, discount_mode: 'amount', notes: '' },
])

// ── Computed ──
const subtotal = computed(() => items.value.reduce((total, item) => total + Number(item.quantity || 0) * Number(item.unit_price || 0), 0))
const itemDiscountTotal = computed(() => items.value.reduce((total, item) => total + itemDiscountAmount(item), 0))
const orderDiscountBase = computed(() => Math.max(0, subtotal.value - itemDiscountTotal.value))
const orderDiscountAmount = computed(() =>
  Math.round(calculateDiscount(orderDiscountBase.value, form.value.discount_value, form.value.discount_mode))
)
const totalDiscount = computed(() => itemDiscountTotal.value + orderDiscountAmount.value)
const totalAmount = computed(() => Math.max(0, subtotal.value - totalDiscount.value + Number(form.value.tax_amount || 0)))

function itemGross(item: OrderItemForm): number {
  return Math.max(0, Number(item.quantity || 0) * Number(item.unit_price || 0))
}

function itemDiscountAmount(item: OrderItemForm): number {
  return Math.round(calculateDiscount(itemGross(item), item.discount_value, item.discount_mode))
}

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
    const [customerResponse, productResponse] = await Promise.all([api.get('/master/customer-api'), api.get('/master/product-api')])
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
  items.value.push({ product_id: null, quantity: 1, unit_price: 0, discount_value: 0, discount_mode: 'amount', notes: '' })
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
  return Math.max(0, itemGross(item) - itemDiscountAmount(item))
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
    if (!isDiscountValid(itemGross(item), item.discount_value, item.discount_mode)) {
      toast.warning(`Diskon baris ${index + 1} tidak valid.`)
      return false
    }
  }

  if (
    !isDiscountValid(orderDiscountBase.value, form.value.discount_value, form.value.discount_mode) ||
    form.value.tax_amount < 0 ||
    totalAmount.value < 0
  ) {
    toast.warning('Periksa kembali diskon pesanan, pajak, dan total akhir.')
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
    discount_amount: Math.round(orderDiscountAmount.value),
    tax_amount: Number(form.value.tax_amount || 0),
    notes: form.value.notes || null,
    items: items.value.map((item): DistributionOrderItemPayload => ({
      product_id: Number(item.product_id),
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      discount_amount: Math.round(itemDiscountAmount(item)),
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
  <div class="w-full mx-auto space-y-4">
    <!-- Header (Compact) -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Buat Pesanan Distribusi</h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Lengkapi data pelanggan dan produk yang akan didistribusikan.</p>
      </div>
      <BaseButton variant="secondary" @click="emit('close')">
        <ArrowLeft class="w-4 h-4 mr-1.5" />
        Kembali
      </BaseButton>
    </div>

    <div
      v-if="loadingMaster"
      class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900"
    >
      <div
        class="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-r-primary-600 dark:border-slate-700 dark:border-r-primary-500"
      ></div>
      <p class="mt-3 text-sm text-slate-500">Memuat data master...</p>
    </div>

    <template v-else>
      <!-- Informasi Pesanan -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div class="p-4 sm:p-5">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
            <!-- Nomor Pesanan -->
            <div class="md:col-span-3">
              <!-- Header Label & Badge Mode -->
              <div class="mb-1.5 flex items-center justify-between gap-3">
                <label class="block text-xs font-semibold tracking-wide text-slate-500">
                  Nomor Pesanan
                  <span class="text-rose-500">*</span>
                </label>
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors"
                  :class="
                    form.number_mode === 'automatic'
                      ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                  "
                >
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    :class="form.number_mode === 'automatic' ? 'bg-primary-500' : 'bg-amber-500'"
                  ></span>
                  {{ form.number_mode === 'automatic' ? 'Nomor sistem' : 'Nomor manual' }}
                </span>
              </div>

              <!-- Wrapper utama dengan border -->
              <div
                class="group flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white transition focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900"
              >
                <!-- Input (Tanpa Border) -->
                <input
                  v-model="form.order_number"
                  type="text"
                  :readonly="form.number_mode === 'automatic'"
                  :placeholder="form.number_mode === 'automatic' ? 'Memuat nomor dari server...' : 'Masukkan nomor pesanan'"
                  class="w-full min-w-0 flex-1 border-0 bg-transparent px-3.5 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:text-slate-500 dark:text-slate-100"
                  :class="{
                    'bg-slate-50 text-slate-500 dark:bg-slate-800/50 cursor-not-allowed': form.number_mode === 'automatic',
                  }"
                />

                <!-- Pembatas tipis -->
                <div class="h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-700"></div>

                <!-- Tombol Switch (di dalam input) -->
                <button
                  type="button"
                  role="switch"
                  :aria-checked="form.number_mode === 'automatic'"
                  @click="toggleNumberMode"
                  class="flex shrink-0 items-center gap-1.5 px-1 transition-colors hover:bg-slate-50 focus:outline-none dark:hover:bg-slate-800/50"
                  title="Ubah mode penomoran"
                >
                  <!-- Lebar teks dibuat stabil (min-w-[64px]) agar switch tidak bergeser -->
                  <!-- <span class="text-right text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {{ form.number_mode === 'automatic' ? '' : '' }}
                  </span> -->

                  <!-- Switch Visual -->
                  <span
                    class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200"
                    :class="form.number_mode === 'automatic' ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'"
                  >
                    <span
                      class="h-4 w-4 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-transform duration-200"
                      :class="form.number_mode === 'automatic' ? 'translate-x-4' : 'translate-x-0.5'"
                    ></span>
                  </span>
                </button>
              </div>

              <!-- Hint -->
              <!--  <p class="mt-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                {{
                  form.number_mode === 'automatic'
                    ? 'Nomor unik dibuat otomatis oleh sistem dan tidak dapat diedit.'
                    : 'Gunakan nomor internal yang belum pernah dipakai.'
                }}
              </p> -->
            </div>

            <!-- Pelanggan -->
            <div class="md:col-span-3">
              <BaseSelect
                v-model="form.customer_id"
                label="Pelanggan"
                size="md"
                required
                :options="customers.map((c) => ({ label: c.name, value: c.id }))"
                placeholder="Pilih pelanggan"
              />
            </div>

            <!-- Tanggal -->
            <div class="md:col-span-3">
              <MobileDateCanvasInput
                :model-value="form.order_date"
                label="Tanggal Pesanan"
                placeholder="Pilih tanggal pesanan"
                @update:model-value="
                  (value) => {
                    form.order_date = typeof value === 'string' ? value : ''
                  }
                "
              />
            </div>
            <div class="md:col-span-3">
              <MobileDateCanvasInput
                :model-value="form.requested_delivery_date"
                label="Rencana Pengiriman"
                placeholder="Pilih tanggal pengiriman"
                :min="form.order_date"
                @update:model-value="
                  (value) => {
                    form.requested_delivery_date = typeof value === 'string' ? value : ''
                  }
                "
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Detail Produk -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h2 class="text-sm font-bold text-slate-900 dark:text-white">Detail Produk</h2>
          <BaseButton variant="secondary" size="sm" @click="addItem" class="h-8! px-3! text-xs!">
            <Plus class="w-3.5 h-3.5 mr-1" />
            Tambah Produk
          </BaseButton>
        </div>

        <div class="p-4 sm:p-5 space-y-3">
          <div
            v-for="(item, index) in items"
            :key="index"
            class="group relative flex flex-col sm:flex-row gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:items-end dark:border-slate-700 dark:bg-slate-800/30 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <!-- Indikator Nomor (Kiri) -->
            <div
              class="hidden sm:flex h-10 w-8 items-center justify-center font-bold text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-700 pr-2"
            >
              #{{ index + 1 }}
            </div>

            <!-- Fields (Grid) -->
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 flex-1">
              <div class="sm:col-span-5">
                <BaseSelect
                  v-model="item.product_id"
                  label="Produk"
                  :options="products.map((p) => ({ label: p.name, value: p.id }))"
                  @update:model-value="onProductChange(item)"
                />
              </div>
              <div class="sm:col-span-2">
                <BaseButtonSpin v-model.number="item.quantity" type="number" label="Kuantitas" :min="1" :step="1" inputmode="decimal" />
              </div>
              <div class="sm:col-span-2">
                <CurrencyInput v-model="item.unit_price" label="Harga Satuan" prefix="Rp" size="md" />
              </div>
              <div class="sm:col-span-3">
                <DiscountInput
                  v-model="item.discount_value"
                  v-model:mode="item.discount_mode"
                  :base="itemGross(item)"
                  label="Diskon Produk"
                  size="lg"
                />
              </div>
            </div>

            <!-- Subtotal & Hapus (Kanan) -->
            <div class="flex items-end gap-2 shrink-0 sm:pb-0.5">
              <div class="w-full sm:w-36">
                <label class="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Subtotal Bersih</label>
                <div
                  class="flex h-10 items-center justify-end rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {{ formatCurrency(lineSubtotal(item)) }}
                </div>
              </div>
              <BaseButton
                variant="secondary"
                class="h-10! w-10! p-0! text-rose-600! hover:bg-rose-50! dark:hover:bg-rose-500/10! shrink-0"
                @click="removeItem(index)"
              >
                <Trash2 class="w-4 h-4" />
              </BaseButton>
            </div>
          </div>
        </div>
      </div>

      <!-- Ringkasan & Action (Digabung) -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div class="flex flex-col md:flex-row">
          <!-- Input Kiri -->
          <div
            class="flex-1 p-5 border-b md:border-b-0 md:border-r border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/10"
          >
            <h2 class="text-sm font-bold text-slate-900 dark:text-white mb-3">Penyesuaian Biaya</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DiscountInput
                v-model="form.discount_value"
                v-model:mode="form.discount_mode"
                :base="orderDiscountBase"
                label="Diskon Pesanan"
                size="lg"
              />
              <CurrencyInput v-model="form.tax_amount" label="Pajak (Nominal)" prefix="Rp" size="md" />
            </div>
            <p class="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Diskon pesanan dihitung setelah diskon produk. Pajak dimasukkan sebagai nominal rupiah sesuai ketentuan transaksi.
            </p>
          </div>

          <!-- Ringkasan Kanan -->
          <div class="w-full md:w-[400px] p-5 flex flex-col justify-between bg-white dark:bg-slate-900">
            <div class="space-y-2 text-sm">
              <div class="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span class="font-medium">{{ formatCurrency(subtotal) }}</span>
              </div>
              <div class="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Total Diskon</span>
                <span class="font-medium text-rose-600">- {{ formatCurrency(totalDiscount) }}</span>
              </div>
              <div class="flex justify-between text-slate-600 dark:text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-800">
                <span>Pajak</span>
                <span class="font-medium">{{ formatCurrency(form.tax_amount) }}</span>
              </div>
              <!-- Catatan -->
              <div class="md:col-span-12">
                <BaseTextarea v-model="form.notes" label="Catatan" floating :rows="2" placeholder="Opsional..." />
              </div>
            </div>

            <div class="flex items-end justify-between mt-4">
              <span class="font-bold text-slate-900 dark:text-white">Total Akhir</span>
              <span class="text-2xl font-extrabold tracking-tight text-primary-600 dark:text-primary-400">
                {{ formatCurrency(totalAmount) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Action Sticky Bottom -->
      <div
        class="relative z-10 flex flex-col-reverse sm:flex-row justify-end gap-3 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lg shadow-slate-200/50 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none"
      >
        <BaseButton variant="secondary" :disabled="saving" @click="emit('close')">Batal</BaseButton>
        <BaseButton variant="primary" :loading="saving" @click="saveOrder">
          <Save class="w-4 h-4 mr-2" />
          Simpan Pesanan
        </BaseButton>
      </div>
    </template>
  </div>
</template>
