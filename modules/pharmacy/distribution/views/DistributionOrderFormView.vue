<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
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
function generateOrderNumber(date: string): string {
  const now = new Date()
  const [year, month, day] = (date || '').split('-').map(Number)

  const datePart =
    year && month && day
      ? `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`
      : `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`

  const timePart = [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('')

  const randomPart = String(Math.floor(1000 + Math.random() * 9000))
  return `DO-${datePart}-${timePart}-${randomPart}`
}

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
  order_number: '',
  customer_id: null as number | null,
  order_date: today,
  requested_delivery_date: today,
  discount_amount: 0,
  tax_amount: 0,
  notes: '',
})

const items = ref<OrderItemForm[]>([{ product_id: null, quantity: 1, unit_price: 0, discount_amount: 0, notes: '' }])

watch(
  () => form.value.order_date,
  (date) => {
    if (date) form.value.order_number = generateOrderNumber(date)
  },
  { immediate: true }
)

// ── Computed ──
const subtotal = computed(() => items.value.reduce((total, item) => total + item.quantity * item.unit_price, 0))
const itemDiscountTotal = computed(() => items.value.reduce((total, item) => total + Number(item.discount_amount || 0), 0))
const totalDiscount = computed(() => itemDiscountTotal.value + Number(form.value.discount_amount || 0))
const totalAmount = computed(() => subtotal.value - totalDiscount.value + Number(form.value.tax_amount || 0))

// ── Actions ──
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
  if (!form.value.order_number.trim()) {
    toast.warning('Nomor pesanan wajib diisi.')
    return false
  }
  if (!form.value.customer_id) {
    toast.warning('Pilih pelanggan terlebih dahulu.')
    return false
  }
  if (!form.value.order_date) {
    toast.warning('Tanggal pesanan wajib diisi.')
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
    order_number: form.value.order_number.trim(),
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
    const id = await distributionService.createOrder(payload)
    toast.success('Pesanan distribusi berhasil dibuat.')
    emit('select', Number(id))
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
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Buat Pesanan Distribusi</h1>
        <p class="text-sm text-slate-500 mt-1">Masukkan informasi pelanggan dan produk yang dipesan.</p>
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
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 p-5">
        <h2 class="text-lg font-semibold mb-4 dark:text-white">Informasi Pesanan</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <BaseInput v-model="form.order_number" label="Nomor Pesanan" required placeholder="DO-..." />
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
        <div class="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <h2 class="text-lg font-semibold dark:text-white">Detail Produk</h2>
          <BaseButton variant="secondary" size="sm" @click="addItem">
            <Plus class="w-4 h-4 mr-1" />
            Tambah
          </BaseButton>
        </div>

        <div class="p-5 space-y-4">
          <div
            v-for="(item, index) in items"
            :key="index"
            class="relative rounded-xl border border-slate-200 p-4 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/30"
          >
            <div class="flex justify-between items-center mb-3">
              <h3 class="text-sm font-semibold dark:text-slate-200">Produk {{ index + 1 }}</h3>
              <BaseButton variant="secondary" size="sm" class="text-rose-600 hover:bg-rose-50" @click="removeItem(index)">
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
                <label class="block text-xs font-medium text-slate-500 mb-1.5">Subtotal</label>
                <div class="h-10 flex items-center px-3 rounded-lg border bg-slate-100 dark:bg-slate-800 text-sm font-semibold">
                  {{ formatCurrency(lineSubtotal(item)) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Ringkasan -->
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 p-5">
        <div class="flex flex-col md:flex-row gap-6 justify-between items-start">
          <div class="w-full md:w-1/2 space-y-4">
            <h2 class="text-lg font-semibold dark:text-white">Ringkasan Pembayaran</h2>
            <div class="grid grid-cols-2 gap-4">
              <BaseInput v-model.number="form.discount_amount" type="number" label="Diskon Pesanan" />
              <BaseInput v-model.number="form.tax_amount" type="number" label="Pajak" />
            </div>
          </div>

          <div class="w-full md:w-1/2 lg:w-1/3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl space-y-3 text-sm">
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
            <div class="border-t pt-3 flex justify-between items-center dark:border-slate-700">
              <span class="font-bold text-base dark:text-white">Total</span>
              <span class="font-bold text-lg text-primary-600">{{ formatCurrency(totalAmount) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Action -->
      <div class="flex justify-end gap-3">
        <BaseButton variant="secondary" :disabled="saving" @click="emit('close')">Batal</BaseButton>
        <BaseButton variant="primary" :loading="saving" @click="saveOrder">
          <Save class="w-4 h-4 mr-2" />
          Simpan Pesanan
        </BaseButton>
      </div>
    </template>
  </div>
</template>
