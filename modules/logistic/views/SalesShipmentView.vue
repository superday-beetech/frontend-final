<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import { salesFulfillmentService, type SalesFulfillment } from '@/modules/sales/services/salesWorkflowService'
import { salesShipmentService, type SalesShipment, type SalesShipmentDetail } from '@/modules/logistic/services/salesShipmentService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import SalesPageHeader from '@/modules/sales/components/shared/SalesPageHeader.vue'
import SalesStatusBadge from '@/modules/sales/components/shared/SalesStatusBadge.vue'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderLogisticDocument } from '@/modules/logistic/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

defineOptions({ name: 'SalesShipmentView' })
const fulfillments = ref<SalesFulfillment[]>([])
const shipments = ref<SalesShipment[]>([])
const loading = ref(false)
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const lastPage = ref(1)
const statusFilter = ref('')
const saving = ref(false)
const error = ref('')
const selected = ref<SalesFulfillment | SalesShipment | null>(null)
const action = ref<'create' | 'ship' | 'deliver' | 'cancel'>('create')
const modalOpen = ref(false)
const deliveryDate = ref(new Date().toISOString().slice(0, 10))
const recipient = ref('')
const phone = ref('')
const address = ref('')
const carrier = ref('')
const tracking = ref('')
const receivedBy = ref('')
const proof = ref('')
const notes = ref('')
const shipmentQuantities = ref<Record<number, number>>({})
const idempotencyKey = ref('')
const detail = ref<SalesShipmentDetail | null>(null)
const detailOpen = ref(false)
const detailLoading = ref(false)
function reset(): void {
  deliveryDate.value = new Date().toISOString().slice(0, 10)
  recipient.value = ''; phone.value = ''; address.value = ''; carrier.value = ''; tracking.value = ''; receivedBy.value = ''; proof.value = ''; notes.value = ''
}
async function load(): Promise<void> {
  loading.value = true; error.value = ''
  try {
    const [f, d] = await Promise.all([salesFulfillmentService.list({ page: 1, per_page: 100 }), salesShipmentService.list({ page: page.value, per_page: perPage.value, status: statusFilter.value || undefined })])
    fulfillments.value = f.items ?? []
    shipments.value = d.items ?? []
    total.value = d.pagination?.total ?? shipments.value.length
    lastPage.value = Math.max(1, d.pagination?.last_page ?? 1)
  } catch (e) { error.value = e instanceof Error ? e.message : 'Gagal memuat data pengiriman.' }
  finally { loading.value = false }
}
function applyStatusFilter(): void { page.value = 1; void load() }
function changePage(value: number): void { page.value = value; void load() }
function changePerPage(value: number): void { perPage.value = value; page.value = 1; void load() }
function openCreate(item: SalesFulfillment): void {
  selected.value = item; action.value = 'create'; reset()
  idempotencyKey.value = uuidv4()
  shipmentQuantities.value = Object.fromEntries((item.items ?? []).filter((line) => line.remaining_quantity > 0).map((line) => [line.id, line.remaining_quantity]))
  modalOpen.value = true
}
function openAction(item: SalesShipment, next: 'ship' | 'deliver' | 'cancel'): void { selected.value = item; action.value = next; reset(); carrier.value = item.carrier_name ?? ''; tracking.value = item.tracking_number ?? ''; modalOpen.value = true }
async function openDetail(item: SalesShipment): Promise<void> {
  detailLoading.value = true
  detailOpen.value = true
  detail.value = null
  try { detail.value = await salesShipmentService.detail(item.id) }
  catch (e) { error.value = e instanceof Error ? e.message : 'Gagal memuat detail pengiriman.'; detailOpen.value = false }
  finally { detailLoading.value = false }
}
async function submit(): Promise<void> {
  if (!selected.value || saving.value) return
  saving.value = true; error.value = ''
  try {
    if (action.value === 'create') {
      const f = selected.value as SalesFulfillment
      const items = (f.items ?? []).map((line) => ({ sales_fulfillment_item_id: line.id, quantity: Number(shipmentQuantities.value[line.id] ?? 0) })).filter((line) => Number.isFinite(line.quantity) && line.quantity > 0)
      if (items.length === 0) throw new Error('Pilih minimal satu item dengan kuantitas pengiriman lebih dari nol.')
      await salesShipmentService.create(f.id, { delivery_date: deliveryDate.value, recipient_name: recipient.value, recipient_phone: phone.value || undefined, shipping_address: address.value, carrier_name: carrier.value || undefined, tracking_number: tracking.value || undefined, notes: notes.value || undefined, idempotency_key: idempotencyKey.value, items })
    } else {
      const d = selected.value as SalesShipment
      if (action.value === 'ship') {
        if (!carrier.value.trim()) throw new Error('Nama ekspedisi/kurir wajib diisi.')
        await salesShipmentService.ship(d.id, { carrier_name: carrier.value.trim(), tracking_number: tracking.value || undefined })
      } else if (action.value === 'deliver') {
        if (!receivedBy.value.trim()) throw new Error('Nama penerima barang wajib diisi.')
        await salesShipmentService.deliver(d.id, { received_by: receivedBy.value.trim(), proof_of_delivery: proof.value || undefined })
      } else await salesShipmentService.cancel(d.id)
    }
    modalOpen.value = false
    await load()
  } catch (e) { error.value = e instanceof Error ? e.message : 'Aksi pengiriman gagal.' }
  finally { saving.value = false }
}
const title = computed(() => action.value === 'create' ? 'Buat Dokumen Pengiriman' : action.value === 'ship' ? 'Berangkatkan Pengiriman' : action.value === 'deliver' ? 'Konfirmasi Barang Diterima' : 'Batalkan Pengiriman')
const printDeliveryDocument = computed<PrintDocumentData>(() => ({
  title: 'Surat Jalan / Bukti Pengiriman',
  number: detail.value?.delivery.delivery_number ?? '—',
  date: detail.value?.delivery.delivery_date ?? '—',
  status: detail.value?.delivery.status ?? '—',
  partyLabel: 'Penerima',
  partyName: detail.value?.delivery.recipient_name ?? '—',
  partyDetails: [detail.value?.delivery.recipient_phone ?? '', detail.value?.delivery.shipping_address ?? ''].filter(Boolean),
  metadata: [
    { label: 'Sales Order', value: detail.value?.delivery.order_number ?? '—' },
    { label: 'Fulfillment', value: detail.value?.delivery.fulfillment_number ?? '—' },
    { label: 'Ekspedisi', value: detail.value?.delivery.carrier_name ?? '—' },
    { label: 'Nomor resi', value: detail.value?.delivery.tracking_number ?? '—' },
    { label: 'Diterima oleh', value: detail.value?.delivery.received_by ?? '—' },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' },
    { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Produk' },
    { key: 'batch', label: 'Batch' },
    { key: 'quantity', label: 'Qty dikirim', align: 'right' },
  ],
  rows: (detail.value?.items ?? []).map((line, index) => ({
    no: index + 1,
    sku: line.sku ?? '—',
    product: line.product_name ?? ('Produk #' + line.product_id),
    batch: line.batch_id ? 'Batch #' + line.batch_id : '—',
    quantity: String(line.quantity_dispatched),
  })),
  totals: [{
    label: 'Total kuantitas dikirim',
    value: String((detail.value?.items ?? []).reduce((sum, line) => sum + Number(line.quantity_dispatched || 0), 0)),
  }],
  notes: [detail.value?.delivery.notes ?? '', detail.value?.delivery.proof_of_delivery ? 'POD: ' + detail.value.delivery.proof_of_delivery : ''].filter(Boolean).join('\\n'),
  footer: 'Surat jalan ACN ERP. Lengkapi tanda tangan penerima pada dokumen fisik bila diperlukan.',
}))
onMounted(load)
</script>

<template>
  <section class="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">
    <SalesPageHeader title="Sales Deliveries" subtitle="Kelola dokumen pengiriman dari Sales Fulfillment, termasuk pengiriman parsial, pelacakan, dan bukti penerimaan." :breadcrumbs="[{ label: 'Sales' }, { label: 'Sales Deliveries' }]">
      <template #actions><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton></template>
    </SalesPageHeader>
    <div v-if="error" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>

    <section class="rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold text-slate-900 dark:text-white">Fulfillment siap dikirim</h2><p class="mt-1 text-xs text-slate-500">Buat satu atau beberapa dokumen pengiriman sesuai kuantitas yang masih tersedia pada fulfillment.</p></div>
      <div class="grid gap-3 p-4 sm:p-5 xl:grid-cols-2">
        <article v-for="item in fulfillments" :key="item.id" class="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center">
          <div class="min-w-0"><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Fulfillment</p><h3 class="mt-1 font-semibold text-slate-900 dark:text-white">{{ item.fulfillment_number }}</h3><p class="mt-1 text-xs text-slate-500">Dokumen #{{ item.id }} · {{ item.fulfilled_at }}</p><p class="mt-1 text-xs text-slate-500">{{ (item.items ?? []).filter(line => line.remaining_quantity > 0).length }} item masih dapat dikirim</p></div>
          <div class="flex shrink-0 items-center gap-2"><BaseButton v-if="item.remaining_delivery && item.status==='posted'" size="sm" @click="openCreate(item)">Buat pengiriman</BaseButton><span v-else class="text-xs text-slate-500">Seluruh kuantitas telah dialokasikan ke pengiriman</span></div>
        </article>
        <div v-if="loading && fulfillments.length===0" class="col-span-full py-8 text-center text-sm text-slate-500">Memuat fulfillment…</div>
        <div v-else-if="!loading && fulfillments.length===0" class="col-span-full rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700">Belum ada fulfillment yang siap dikirim.</div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><h2 class="font-semibold text-slate-900 dark:text-white">Daftar Sales Deliveries</h2><p class="mt-1 text-xs text-slate-500">{{ total }} dokumen pengiriman ditemukan.</p></div>
      <div class="grid gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:grid-cols-[220px_auto] sm:items-end"><BaseSelect v-model="statusFilter" label="Status pengiriman" :options="[{ label: 'Semua status', value: '' }, { label: 'Draft', value: 'draft' }, { label: 'Dalam perjalanan', value: 'in_transit' }, { label: 'Diterima', value: 'delivered' }, { label: 'Dibatalkan', value: 'cancelled' }]" :clearable="false" /><div><BaseButton variant="secondary" :disabled="loading" @click="applyStatusFilter">Terapkan filter</BaseButton></div></div>
      <div class="hidden overflow-x-auto lg:block"><table class="w-full min-w-[1000px] text-left text-sm">
        <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400"><tr><th class="px-5 py-3">Nomor pengiriman</th><th class="px-5 py-3">Fulfillment / SO</th><th class="px-5 py-3">Tanggal</th><th class="px-5 py-3">Ekspedisi / resi</th><th class="px-5 py-3">Status</th><th class="px-5 py-3 text-right">Tindakan</th></tr></thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-for="item in shipments" :key="item.id" class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
            <td class="px-5 py-4 font-semibold text-slate-900 dark:text-white">{{ item.delivery_number }}</td><td class="px-5 py-4">{{ item.fulfillment_number }}<p class="mt-1 text-xs text-slate-500">{{ item.order_number }}</p></td><td class="px-5 py-4 text-slate-600 dark:text-slate-400">{{ item.delivery_date }}</td><td class="px-5 py-4">{{ item.carrier_name || 'Belum ditentukan' }}<p v-if="item.tracking_number" class="mt-1 text-xs text-slate-500">{{ item.tracking_number }}</p></td><td class="px-5 py-4"><SalesStatusBadge :status="item.status" /></td>
            <td class="px-5 py-4"><div class="flex justify-end gap-2"><BaseButton size="sm" variant="secondary" @click="openDetail(item)">Detail</BaseButton><BaseButton v-if="item.status==='draft'" size="sm" @click="openAction(item,'ship')">Berangkatkan</BaseButton><BaseButton v-if="item.status==='in_transit'" size="sm" @click="openAction(item,'deliver')">Konfirmasi diterima</BaseButton><BaseButton v-if="item.status==='draft'" size="sm" variant="danger" @click="openAction(item,'cancel')">Batalkan</BaseButton></div></td>
          </tr>
          <tr v-if="!loading && shipments.length===0"><td colspan="6" class="px-5 py-12 text-center text-sm text-slate-500">Belum ada dokumen pengiriman.</td></tr>
        </tbody>
      </table></div>
      <div class="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
        <article v-for="item in shipments" :key="item.id" class="space-y-3 p-4">
          <div class="flex items-start justify-between gap-3"><div><p class="font-semibold text-slate-900 dark:text-white">{{ item.delivery_number }}</p><p class="mt-1 text-xs text-slate-500">{{ item.delivery_date }} · {{ item.fulfillment_number }}</p></div><SalesStatusBadge :status="item.status" size="sm" /></div>
          <div class="text-sm"><p>{{ item.carrier_name || 'Ekspedisi belum ditentukan' }}</p><p v-if="item.tracking_number" class="mt-1 text-xs text-slate-500">Resi: {{ item.tracking_number }}</p></div>
          <div class="flex flex-wrap gap-2"><BaseButton size="sm" variant="secondary" @click="openDetail(item)">Detail</BaseButton><BaseButton v-if="item.status==='draft'" size="sm" @click="openAction(item,'ship')">Berangkatkan</BaseButton><BaseButton v-if="item.status==='in_transit'" size="sm" @click="openAction(item,'deliver')">Konfirmasi diterima</BaseButton><BaseButton v-if="item.status==='draft'" size="sm" variant="danger" @click="openAction(item,'cancel')">Batalkan</BaseButton></div>
        </article>
        <div v-if="!loading && shipments.length===0" class="px-4 py-10 text-center text-sm text-slate-500">Belum ada dokumen pengiriman.</div>
      </div>
      <div class="border-t border-slate-200 p-4 dark:border-slate-800 sm:px-5"><TablePaginationBar :current-page="page" :total-pages="lastPage" :total-items="total" :per-page="perPage" :loading="loading" item-label="pengiriman" @update:page="changePage" @update:per-page="changePerPage" /></div>
    </section>

    <BaseModal :open="modalOpen" :title="title" :description="action==='create' ? (selected as any)?.fulfillment_number : (selected as any)?.delivery_number" max-width="lg" :busy="saving" @close="modalOpen=false">
      <div v-if="error" role="alert" class="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
      <div v-if="action==='create'" class="space-y-4">
        <div class="rounded-xl border border-slate-200 dark:border-slate-700">
          <div class="border-b border-slate-200 px-4 py-3 dark:border-slate-700"><h3 class="text-sm font-semibold text-slate-900 dark:text-white">Alokasi kuantitas pengiriman</h3><p class="mt-1 text-xs text-slate-500">Isi kuantitas yang dikirim sekarang. Sisa kuantitas dapat dibuatkan dokumen pengiriman berikutnya.</p></div>
          <div class="divide-y divide-slate-100 dark:divide-slate-800">
            <div v-for="line in (selected as SalesFulfillment)?.items ?? []" :key="line.id" class="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_110px_130px] sm:items-center">
              <div class="min-w-0"><p class="text-sm font-medium text-slate-900 dark:text-white">{{ line.product_name || ('Produk #' + line.product_id) }}</p><p class="mt-1 text-xs text-slate-500">{{ line.sku || 'Tanpa SKU' }} · Fulfilled {{ line.quantity }} · Sudah dialokasikan {{ line.dispatched_quantity }} · Sisa {{ line.remaining_quantity }}</p></div>
              <div class="text-xs text-slate-500">Kirim (maks. {{ line.remaining_quantity }})</div>
              <BaseInput v-model.number="shipmentQuantities[line.id]" type="number" min="0" :max="line.remaining_quantity" step="0.001" :disabled="line.remaining_quantity <= 0" />
            </div>
          </div>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
        <BaseInput v-model="deliveryDate" label="Tanggal pengiriman" type="date" required />
        <BaseInput v-model="recipient" label="Nama penerima" required />
        <BaseInput v-model="phone" label="Nomor telepon penerima" />
        <BaseInput v-model="carrier" label="Ekspedisi / kurir" />
        <div class="sm:col-span-2"><BaseTextarea v-model="address" label="Alamat pengiriman" :rows="2" required /></div>
        <BaseInput v-model="tracking" label="Nomor resi" />
        <div class="sm:col-span-2"><BaseTextarea v-model="notes" label="Catatan pengiriman" :rows="2" /></div>
        </div>
      </div>
      <div v-else-if="action==='ship'" class="space-y-4"><p class="text-sm leading-6 text-slate-600 dark:text-slate-300">Periksa informasi ekspedisi sebelum status pengiriman diubah menjadi dalam perjalanan.</p><BaseInput v-model="carrier" label="Ekspedisi / kurir" required /><BaseInput v-model="tracking" label="Nomor resi" /></div>
      <div v-else-if="action==='deliver'" class="space-y-4"><p class="text-sm leading-6 text-slate-600 dark:text-slate-300">Catat pihak yang menerima barang dan bukti penerimaan bila tersedia.</p><BaseInput v-model="receivedBy" label="Diterima oleh" required /><BaseTextarea v-model="proof" label="Bukti penerimaan / catatan POD" :rows="3" /></div>
      <div v-else class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">Dokumen pengiriman draft akan dibatalkan. Stok dan jurnal penjualan tidak diposting ulang.</div>
      <template #footer><BaseButton variant="secondary" :disabled="saving" @click="modalOpen=false">Kembali</BaseButton><BaseButton :variant="action==='cancel'?'danger':'primary'" :loading="saving" @click="submit">{{ action==='create'?'Buat pengiriman':action==='ship'?'Berangkatkan':action==='deliver'?'Konfirmasi diterima':'Batalkan pengiriman' }}</BaseButton></template>
    </BaseModal>

    <BaseModal :open="detailOpen" title="Detail Sales Delivery" :description="detail?.delivery.delivery_number ?? 'Memuat dokumen…'" max-width="xl" @close="detailOpen=false">
      <div v-if="detailLoading" class="py-10 text-center text-sm text-slate-500">Memuat detail pengiriman…</div>
      <div v-else-if="detail" class="space-y-5">
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p class="text-xs text-slate-500">Sales Order / Fulfillment</p><p class="mt-1 font-semibold text-slate-900 dark:text-white">{{ detail.delivery.order_number }} / {{ detail.delivery.fulfillment_number }}</p></div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p class="text-xs text-slate-500">Status</p><div class="mt-1"><SalesStatusBadge :status="detail.delivery.status" /></div></div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p class="text-xs text-slate-500">Ekspedisi / Resi</p><p class="mt-1 text-sm font-medium text-slate-900 dark:text-white">{{ detail.delivery.carrier_name || '—' }} / {{ detail.delivery.tracking_number || '—' }}</p></div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p class="text-xs text-slate-500">Penerima</p><p class="mt-1 text-sm font-medium text-slate-900 dark:text-white">{{ detail.delivery.received_by || detail.delivery.recipient_name || '—' }}</p></div>
        </div>
        <div><h3 class="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Item dikirim</h3><div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"><table class="w-full min-w-[480px] text-left text-sm"><thead class="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800"><tr><th class="px-3 py-2">Produk</th><th class="px-3 py-2">Batch</th><th class="px-3 py-2 text-right">Kuantitas</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="line in detail.items" :key="line.id"><td class="px-3 py-2">{{ line.product_name || ('Produk #' + line.product_id) }}<p class="text-xs text-slate-500">{{ line.sku || '' }}</p></td><td class="px-3 py-2">{{ line.batch_id || '—' }}</td><td class="px-3 py-2 text-right tabular-nums">{{ line.quantity_dispatched }}</td></tr></tbody></table></div></div>
        <div><h3 class="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Riwayat pengiriman</h3><ol class="space-y-3 border-l border-slate-200 pl-4 dark:border-slate-700"><li v-for="event in detail.events" :key="event.id" class="relative"><span class="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-slate-400"></span><p class="text-sm font-medium text-slate-900 dark:text-white">{{ event.action }} · {{ event.from_status || '—' }} → {{ event.to_status }}</p><p class="mt-1 text-xs text-slate-500">{{ event.created_at }} · User #{{ event.actor_id }}</p><p v-if="event.notes" class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ event.notes }}</p></li></ol></div>
        <div v-if="detail.delivery.proof_of_delivery" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"><p class="font-semibold">Proof of Delivery</p><p class="mt-1">{{ detail.delivery.proof_of_delivery }}</p></div>
      </div>
      <template #footer><PrintDocumentButton v-if="detail" :renderer="renderLogisticDocument" :document="printDeliveryDocument" purpose="document" label="Cetak surat jalan" /><BaseButton variant="secondary" @click="detailOpen=false">Tutup</BaseButton></template>
    </BaseModal>
  </section>
</template>