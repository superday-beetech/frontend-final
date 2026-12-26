<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CustomerAutocomplete from '../components/pos/customer/posCustomerAutocomplete.vue'
import InventoryLocationSelect from '@/modules/inventory/components/InventoryLocationSelect.vue'
import productService, { type Product } from '@/modules/master/services/productService'
import { salesOrderService, type CreateSalesOrderPayload } from '../services/salesOrderService'

defineOptions({ name: 'SalesOrderCreateView' })
const router = useRouter()
const saving = ref(false)
const loadingProducts = ref(false)
const errorMessage = ref('')
const customers = ref<number | null>(null)
const locationId = ref<number | null>(null)
const orderDate = ref(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`)
const deliveryDate = ref('')
const notes = ref('')
const discount = ref(0)
const tax = ref(0)
const products = ref<Product[]>([])
interface DraftLine { key: number; productId: number | null; quantity: number; unitPrice: number }
const lines = ref<DraftLine[]>([{ key: 1, productId: null, quantity: 1, unitPrice: 0 }])
let nextKey = 2

const subtotal = computed(() => lines.value.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0))
const total = computed(() => Math.max(0, subtotal.value - discount.value + tax.value))
function productFor(id: number | null): Product | undefined { return products.value.find((product) => Number(product.id) === Number(id)) }
function onProductChange(line: DraftLine): void {
  const product = productFor(line.productId)
  line.unitPrice = Number(product?.selling_price ?? 0)
}
function addLine(): void { lines.value.push({ key: nextKey++, productId: null, quantity: 1, unitPrice: 0 }) }
function removeLine(key: number): void { if (lines.value.length > 1) lines.value = lines.value.filter((line) => line.key !== key) }
function formatMoney(value: number): string { return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value) }

async function loadProducts(): Promise<void> {
  loadingProducts.value = true
  try {
    const response = await productService.getAll({ page: 1, per_page: 100, is_active: 1 })
    products.value = response.data.data?.items ?? []
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Katalog produk gagal dimuat.'
  } finally { loadingProducts.value = false }
}

async function save(): Promise<void> {
  errorMessage.value = ''
  if (!customers.value || !locationId.value || lines.value.some((line) => !line.productId || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitPrice) || line.unitPrice < 0) || !Number.isFinite(discount.value) || discount.value < 0 || !Number.isFinite(tax.value) || tax.value < 0) {
    errorMessage.value = 'Lengkapi pelanggan, lokasi, item, dan nilai transaksi yang valid.'
    return
  }
  saving.value = true
  try {
    const payload: CreateSalesOrderPayload = {
      customer_id: customers.value,
      location_id: locationId.value,
      order_date: orderDate.value,
      requested_delivery_date: deliveryDate.value || null,
      discount_amount: discount.value,
      tax_amount: tax.value,
      notes: notes.value || null,
      items: lines.value.map((line) => {
        const product = productFor(line.productId)!
        return { product_id: product.id, unit_id: product.unit_id, quantity: line.quantity, unit_price: line.unitPrice }
      }),
    }
    await salesOrderService.create(payload)
    router.replace('/sales/orders')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Sales Order gagal disimpan.'
  } finally { saving.value = false }
}
onMounted(loadProducts)
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
    <header class="flex items-start justify-between gap-3">
      <div><p class="text-sm font-medium text-primary-600">Sales / Sales Orders</p><h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Buat Sales Order</h1><p class="mt-1 text-sm text-gray-500">Pembuatan pesanan tidak mengurangi stok. Stok baru direservasi setelah persetujuan.</p></div>
      <button type="button" class="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium dark:border-gray-600" @click="router.back()">Kembali</button>
    </header>

    <div v-if="errorMessage" role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{{ errorMessage }}</div>

    <form class="space-y-5" @submit.prevent="save">
      <section class="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900 sm:grid-cols-2">
        <div class="rounded-lg border border-primary-200 bg-primary-50 px-3 py-3 text-sm text-primary-800 dark:border-primary-900 dark:bg-primary-950/30 dark:text-primary-200"><p class="font-semibold">Nomor Sales Order otomatis</p><p class="mt-1 text-xs opacity-80">Nomor resmi dibuat oleh server saat draft berhasil disimpan agar unik dan tidak dapat dimanipulasi.</p></div>
        <div class="sm:col-span-2"><CustomerAutocomplete v-model="customers" label="Pelanggan" :required="true" /></div>
        <div class="sm:col-span-2"><InventoryLocationSelect v-model="locationId" :required="true" empty-label="Pilih lokasi stok" /></div>
        <label class="space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">Tanggal pesanan
          <input v-model="orderDate" type="date" required class="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 font-normal dark:border-gray-600">
        </label>
        <label class="space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">Tanggal pengiriman diminta
          <input v-model="deliveryDate" type="date" :min="orderDate" class="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 font-normal dark:border-gray-600">
        </label>
      </section>

      <section class="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
        <div class="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700"><div><h2 class="font-semibold text-gray-900 dark:text-white">Item pesanan</h2><p class="text-xs text-gray-500">Harga dapat disesuaikan sebelum pesanan diajukan.</p></div><button type="button" class="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium dark:border-gray-600" @click="addLine">Tambah item</button></div>
        <div class="space-y-3 p-4">
          <div v-for="(line, index) in lines" :key="line.key" class="grid gap-3 rounded-lg border border-gray-100 p-3 dark:border-gray-800 sm:grid-cols-[minmax(0,1fr)_110px_160px_auto]">
            <label class="space-y-1 text-xs font-medium text-gray-500">Produk {{ index + 1 }}
              <select v-model.number="line.productId" required class="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 text-sm font-normal text-gray-800 dark:border-gray-600 dark:text-gray-100" :disabled="loadingProducts" @change="onProductChange(line)">
                <option :value="null" disabled>{{ loadingProducts ? 'Memuat produk...' : 'Pilih produk' }}</option>
                <option v-for="product in products" :key="product.id" :value="product.id">{{ product.sku }} · {{ product.name }}</option>
              </select>
            </label>
            <label class="space-y-1 text-xs font-medium text-gray-500">Kuantitas
              <input v-model.number="line.quantity" type="number" min="0.001" step="0.001" required class="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 text-sm font-normal dark:border-gray-600">
            </label>
            <label class="space-y-1 text-xs font-medium text-gray-500">Harga satuan
              <input v-model.number="line.unitPrice" type="number" min="0" step="0.01" required class="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 text-sm font-normal dark:border-gray-600">
            </label>
            <div class="flex items-end"><button type="button" class="rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-30 dark:hover:bg-red-950/30" :disabled="lines.length === 1" @click="removeLine(line.key)">Hapus</button></div>
          </div>
          <p v-if="products.length === 0 && !loadingProducts" class="text-sm text-amber-600">Tidak ada produk aktif yang tersedia.</p>
        </div>
      </section>

      <section class="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900 sm:grid-cols-[1fr_320px]">
        <label class="space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">Catatan
          <textarea v-model="notes" rows="3" class="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 font-normal dark:border-gray-600" placeholder="Catatan pesanan..."></textarea>
        </label>
        <div class="space-y-3">
          <div class="flex justify-between text-sm"><span class="text-gray-500">Subtotal</span><span class="font-medium">{{ formatMoney(subtotal) }}</span></div>
          <label class="flex items-center justify-between gap-3 text-sm"><span class="text-gray-500">Diskon</span><input v-model.number="discount" type="number" min="0" :max="subtotal" class="w-36 rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-right dark:border-gray-600"></label>
          <label class="flex items-center justify-between gap-3 text-sm"><span class="text-gray-500">Pajak</span><input v-model.number="tax" type="number" min="0" class="w-36 rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-right dark:border-gray-600"></label>
          <div class="flex justify-between border-t border-gray-200 pt-3 text-base font-semibold dark:border-gray-700"><span>Total</span><span>{{ formatMoney(total) }}</span></div>
        </div>
      </section>
      <footer class="flex justify-end gap-3"><button type="button" class="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium dark:border-gray-600" @click="router.back()">Batal</button><button type="submit" class="rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" :disabled="saving || loadingProducts || products.length === 0">{{ saving ? 'Menyimpan...' : 'Simpan sebagai Draft' }}</button></footer>
    </form>
  </section>
</template>
