<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CustomerAutocomplete from '../components/pos/customer/posCustomerAutocomplete.vue'
import InventoryLocationSelect from '@/modules/inventory/components/InventoryLocationSelect.vue'
import productService, { type Product } from '@/modules/master/services/productService'
import { salesOrderService, type CreateSalesOrderPayload } from '../services/salesOrderService'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import MobileDateCanvasInput from '@/shared/components/ui/mobile/MobileDateCanvasInput.vue'
import SalesPageHeader from '../components/shared/SalesPageHeader.vue'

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
function onProductChange(line: DraftLine, value: string | number | null): void {
  line.productId = value === null ? null : Number(value)
  const product = productFor(line.productId)
  line.unitPrice = Number(product?.selling_price ?? 0)
}
const productOptions = computed(() => products.value.map((product) => ({ label: `${product.sku} · ${product.name}`, value: Number(product.id) })))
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
  if (!customers.value || !locationId.value || lines.value.some((line) => !line.productId || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitPrice) || line.unitPrice < 0) || !Number.isFinite(discount.value) || discount.value < 0 || discount.value > subtotal.value || !Number.isFinite(tax.value) || tax.value < 0) {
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
  <section class="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    <SalesPageHeader title="Buat Sales Order" subtitle="Susun pesanan pelanggan dengan detail produk, kuantitas, harga, dan jadwal pengiriman." :breadcrumbs="[{ label: 'Sales', to: '/sales' }, { label: 'Sales Orders', to: '/sales/orders' }, { label: 'Buat pesanan' }]">
      <template #actions><BaseButton variant="secondary" :disabled="saving" @click="router.push('/sales/orders')">Kembali ke daftar</BaseButton></template>
    </SalesPageHeader>

    <div v-if="errorMessage" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ errorMessage }}</div>

    <form class="space-y-5" @submit.prevent="save">
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
        <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold text-slate-900 dark:text-white">Informasi pesanan</h2><p class="mt-1 text-xs text-slate-500">Nomor pesanan dibuat otomatis oleh server setelah draft berhasil disimpan.</p></div>
        <div class="grid gap-5 p-5 md:grid-cols-2">
          <div class="md:col-span-2"><CustomerAutocomplete v-model="customers" label="Pelanggan" :required="true" /></div>
          <div class="md:col-span-2"><InventoryLocationSelect v-model="locationId" :required="true" empty-label="Pilih lokasi stok" /></div>
          <MobileDateCanvasInput v-model="orderDate" label="Tanggal pesanan" title="Pilih tanggal pesanan" :required="true" />
          <MobileDateCanvasInput v-model="deliveryDate" label="Tanggal pengiriman diminta" title="Pilih tanggal pengiriman" placeholder="Tidak ditentukan" :min="orderDate" />
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div><h2 class="font-semibold text-slate-900 dark:text-white">Rincian item</h2><p class="mt-1 text-xs text-slate-500">Pilih produk dan tentukan kuantitas serta harga jual untuk setiap baris.</p></div>
          <BaseButton type="button" variant="secondary" size="sm" :disabled="loadingProducts" @click="addLine">＋ Tambah item</BaseButton>
        </div>
        <div class="space-y-3 p-4 sm:p-5">
          <div v-for="(line, index) in lines" :key="line.key" class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div class="mb-3 flex items-center justify-between"><span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Item {{ String(index + 1).padStart(2, '0') }}</span><button type="button" class="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-rose-950/30" :disabled="lines.length === 1 || saving" @click="removeLine(line.key)">Hapus item</button></div>
            <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_150px_190px]">
              <label class="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">Produk
                <BaseSelect :model-value="line.productId" :options="productOptions" :required="true" :disabled="loadingProducts || saving" :placeholder="loadingProducts ? 'Memuat katalog…' : 'Pilih produk'" @update:model-value="onProductChange(line, $event)" />
              </label>
              <label class="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">Kuantitas
                <BaseInput :model-value="line.quantity" type="number" size="md" required min="0.001" step="0.001" :disabled="saving" @update:model-value="line.quantity = Number($event)" />
              </label>
              <label class="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">Harga satuan (Rp)
                <BaseInput :model-value="line.unitPrice" type="number" size="md" required min="0" step="0.01" :disabled="saving" @update:model-value="line.unitPrice = Number($event)" />
              </label>
            </div>
            <div class="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-sm dark:border-slate-800"><span class="text-slate-500">Subtotal item</span><span class="font-semibold tabular-nums text-slate-900 dark:text-white">{{ formatMoney(line.quantity * line.unitPrice) }}</span></div>
          </div>
          <div v-if="loadingProducts" class="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-950">Memuat katalog produk…</div>
          <div v-else-if="products.length === 0" class="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-4 py-6 text-center text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-300">Belum ada produk aktif yang dapat dipilih. Periksa Master Produk sebelum membuat pesanan.</div>
        </div>
      </section>

      <section class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
          <h2 class="font-semibold text-slate-900 dark:text-white">Catatan pesanan</h2>
          <p class="mt-1 text-xs text-slate-500">Informasi tambahan untuk tim penjualan dan pemenuhan.</p>
          <BaseTextarea v-model="notes" class="mt-4" :rows="5" placeholder="Tambahkan instruksi atau catatan…" :disabled="saving" />
        </div>
        <div class="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
          <h2 class="font-semibold text-slate-900 dark:text-white">Ringkasan nilai</h2>
          <div class="mt-4 space-y-3">
            <div class="flex items-center justify-between text-sm"><span class="text-slate-500">Subtotal</span><span class="font-medium tabular-nums">{{ formatMoney(subtotal) }}</span></div>
            <label class="flex items-center justify-between gap-3 text-sm"><span class="text-slate-500">Diskon (Rp)</span><BaseInput :model-value="discount" class="max-w-36" type="number" size="sm" min="0" :max="subtotal" :disabled="saving" @update:model-value="discount = Number($event)" /></label>
            <label class="flex items-center justify-between gap-3 text-sm"><span class="text-slate-500">Pajak (Rp)</span><BaseInput :model-value="tax" class="max-w-36" type="number" size="sm" min="0" :disabled="saving" @update:model-value="tax = Number($event)" /></label>
            <div class="border-t border-slate-200 pt-4 dark:border-slate-800"><div class="flex items-center justify-between gap-3"><span class="text-sm font-semibold text-slate-700 dark:text-slate-200">Total pesanan</span><span class="text-lg font-bold tabular-nums text-primary-700 dark:text-primary-300">{{ formatMoney(total) }}</span></div></div>
          </div>
          <div class="mt-4 rounded-lg bg-blue-50 px-3 py-3 text-xs leading-5 text-blue-800 dark:bg-blue-950/30 dark:text-blue-200"><strong>Informasi stok:</strong> menyimpan pesanan sebagai draft tidak mengurangi stok. Reservasi dilakukan setelah pesanan disetujui.</div>
        </div>
      </section>

      <footer class="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
        <BaseButton type="button" variant="secondary" :disabled="saving" @click="router.push('/sales/orders')">Batal</BaseButton>
        <BaseButton type="submit" :loading="saving" :disabled="loadingProducts || products.length === 0 || saving">Simpan sebagai Draft</BaseButton>
      </footer>
    </form>
  </section>
</template>