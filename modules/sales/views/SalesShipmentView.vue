<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { salesFulfillmentService, type SalesFulfillment } from '../services/salesWorkflowService'
import { salesShipmentService, type SalesShipment } from '../services/salesShipmentService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'

defineOptions({ name: 'SalesShipmentView' })
const fulfillments = ref<SalesFulfillment[]>([])
const shipments = ref<SalesShipment[]>([])
const loading = ref(false)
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
const shipmentByFulfillment = computed(() => new Map(shipments.value.map((item) => [item.sales_fulfillment_id, item])))
function reset(): void {
  deliveryDate.value = new Date().toISOString().slice(0, 10)
  recipient.value = ''; phone.value = ''; address.value = ''; carrier.value = ''; tracking.value = ''; receivedBy.value = ''; proof.value = ''; notes.value = ''
}
async function load(): Promise<void> {
  loading.value = true; error.value = ''
  try {
    const [f, d] = await Promise.all([salesFulfillmentService.list({ page: 1, per_page: 100 }), salesShipmentService.list({ page: 1, per_page: 100 })])
    fulfillments.value = f.items ?? []
    shipments.value = d.items ?? []
  } catch (e) { error.value = e instanceof Error ? e.message : 'Gagal memuat data pengiriman.' }
  finally { loading.value = false }
}
function openCreate(item: SalesFulfillment): void { selected.value = item; action.value = 'create'; reset(); modalOpen.value = true }
function openAction(item: SalesShipment, next: 'ship' | 'deliver' | 'cancel'): void { selected.value = item; action.value = next; reset(); carrier.value = item.carrier_name ?? ''; tracking.value = item.tracking_number ?? ''; modalOpen.value = true }
async function submit(): Promise<void> {
  if (!selected.value || saving.value) return
  saving.value = true; error.value = ''
  try {
    if (action.value === 'create') {
      const f = selected.value as SalesFulfillment
      await salesShipmentService.create(f.id, { delivery_date: deliveryDate.value, recipient_name: recipient.value || undefined, recipient_phone: phone.value || undefined, shipping_address: address.value || undefined, carrier_name: carrier.value || undefined, tracking_number: tracking.value || undefined, notes: notes.value || undefined })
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
onMounted(load)
</script>

<template>
  <section class="space-y-5 p-4 sm:p-6">
    <header class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><p class="text-sm font-medium text-primary-600">Sales / Fulfillment</p><h1 class="text-2xl font-semibold text-gray-900 dark:text-white">Riwayat Pengiriman</h1><p class="mt-1 text-sm text-gray-500">Distribution mengelola kurir, pelacakan, dan bukti penerimaan. Stok serta jurnal tidak diposting ulang dari dokumen pengiriman.</p></div><BaseButton variant="secondary" :disabled="loading" @click="load">Muat ulang</BaseButton></header>
    <div v-if="error" role="alert" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{{ error }}</div>
    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"><h2 class="font-semibold">Fulfillment siap dikirim</h2><div class="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
      <div v-for="item in fulfillments" :key="item.id" class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"><div><div class="font-medium">{{ item.fulfillment_number }}</div><div class="text-xs text-slate-500">Fulfillment #{{ item.id }} · {{ item.fulfilled_at }}</div></div><div><BaseButton v-if="!shipmentByFulfillment.has(item.id)" size="sm" @click="openCreate(item)">Buat dokumen pengiriman</BaseButton><span v-else class="text-xs text-slate-500">Dokumen {{ shipmentByFulfillment.get(item.id)?.delivery_number }}</span></div></div>
      <p v-if="!loading && fulfillments.length===0" class="py-6 text-center text-sm text-slate-500">Belum ada fulfillment.</p>
    </div></section>
    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"><div class="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">Dokumen Distribution / Delivery</div><div class="overflow-x-auto"><table class="w-full min-w-[850px] text-left text-sm"><thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th class="px-4 py-3">Nomor pengiriman</th><th class="px-4 py-3">Fulfillment / SO</th><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Ekspedisi</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Tindakan</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="item in shipments" :key="item.id"><td class="px-4 py-3 font-semibold">{{ item.delivery_number }}</td><td class="px-4 py-3">{{ item.fulfillment_number }}<div class="text-xs text-slate-500">{{ item.order_number }}</div></td><td class="px-4 py-3">{{ item.delivery_date }}</td><td class="px-4 py-3">{{ item.carrier_name || '—' }}<div class="text-xs text-slate-500">{{ item.tracking_number || '' }}</div></td><td class="px-4 py-3">{{ item.status === 'in_transit' ? 'Dalam perjalanan' : item.status === 'delivered' ? 'Diterima' : item.status === 'cancelled' ? 'Dibatalkan' : 'Draft' }}</td><td class="px-4 py-3"><div class="flex justify-end gap-2"><BaseButton v-if="item.status==='draft'" size="sm" @click="openAction(item,'ship')">Berangkatkan</BaseButton><BaseButton v-if="item.status==='in_transit'" size="sm" @click="openAction(item,'deliver')">Konfirmasi diterima</BaseButton><BaseButton v-if="item.status==='draft'" size="sm" variant="danger" @click="openAction(item,'cancel')">Batalkan</BaseButton></div></td></tr><tr v-if="!loading && shipments.length===0"><td colspan="6" class="px-4 py-8 text-center text-slate-500">Belum ada dokumen pengiriman.</td></tr></tbody></table></div></section>
    <BaseModal :open="modalOpen" :title="title" :description="action==='create' ? (selected as any)?.fulfillment_number : (selected as any)?.delivery_number" max-width="lg" :busy="saving" @close="modalOpen=false">
      <div v-if="action==='create'" class="space-y-3"><BaseInput v-model="deliveryDate" label="Tanggal pengiriman" type="date" required /><BaseInput v-model="recipient" label="Nama penerima" /><BaseInput v-model="phone" label="Nomor telepon penerima" /><BaseTextarea v-model="address" label="Alamat pengiriman" :rows="2" /><BaseInput v-model="carrier" label="Ekspedisi / kurir" /><BaseInput v-model="tracking" label="Nomor resi" /><BaseTextarea v-model="notes" label="Catatan" :rows="2" /></div>
      <div v-else-if="action==='ship'" class="space-y-3"><BaseInput v-model="carrier" label="Ekspedisi / kurir" required /><BaseInput v-model="tracking" label="Nomor resi" /></div>
      <div v-else-if="action==='deliver'" class="space-y-3"><BaseInput v-model="receivedBy" label="Diterima oleh" required /><BaseTextarea v-model="proof" label="Bukti penerimaan / catatan POD" :rows="3" /></div>
      <p v-else class="text-sm text-slate-600">Dokumen pengiriman draft akan dibatalkan. Stok dan jurnal penjualan tidak berubah.</p>
      <template #footer><BaseButton variant="secondary" :disabled="saving" @click="modalOpen=false">Kembali</BaseButton><BaseButton :variant="action==='cancel'?'danger':'primary'" :loading="saving" @click="submit">{{ action==='create'?'Buat pengiriman':action==='ship'?'Berangkatkan':action==='deliver'?'Konfirmasi diterima':'Batalkan pengiriman' }}</BaseButton></template>
    </BaseModal>
  </section>
</template>
