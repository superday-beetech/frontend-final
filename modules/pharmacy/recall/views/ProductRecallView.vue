<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import { inventoryService } from '@/modules/inventory/services/inventoryService'
import type { ProductBatch } from '@/modules/inventory/types/inventory'
import { productRecallService, type ProductRecall, type ProductRecallDetail } from '../services/productRecallService'

const toast = useToast()
const recalls = ref<ProductRecall[]>([])
const batches = ref<ProductBatch[]>([])
const selected = ref<ProductRecallDetail | null>(null)
const loading = ref(false)
const saving = ref(false)
const showForm = ref(false)
const search = ref('')
const statusFilter = ref('')
const selectedBatchIds = ref<number[]>([])
const form = ref({ recall_number: '', reason: '', severity: 'medium', source: '', notes: '' })

const availableBatches = computed(() => batches.value.filter(batch => batch.status !== 'recalled'))
const pendingBatches = computed(() => selected.value?.batches.filter(batch => batch.action_taken !== 'quarantined').length ?? 0)

async function load(): Promise<void> {
  loading.value = true
  try {
    const [result, batchResult] = await Promise.all([
      productRecallService.list({ page: 1, per_page: 100, search: search.value.trim(), status: statusFilter.value || undefined }),
      inventoryService.getBatches({ page: 1, per_page: 100 }),
    ])
    recalls.value = result.items
    batches.value = batchResult.items
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    loading.value = false
  }
}
async function openDetail(item: ProductRecall): Promise<void> {
  try {
    selected.value = await productRecallService.detail(item.id)
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  }
}
function resetForm(): void {
  form.value = { recall_number: '', reason: '', severity: 'medium', source: '', notes: '' }
  selectedBatchIds.value = []
  showForm.value = false
}
async function createRecall(): Promise<void> {
  if (!form.value.recall_number.trim() || !form.value.reason.trim() || selectedBatchIds.value.length === 0) {
    toast.error('Nomor, alasan, dan minimal satu batch wajib dipilih.')
    return
  }
  saving.value = true
  try {
    await productRecallService.create({ ...form.value, batch_ids: selectedBatchIds.value })
    toast.success('Recall berhasil dibuat. Terapkan recall untuk mengarantina batch terpilih.')
    resetForm()
    await load()
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}
async function applyRecall(): Promise<void> {
  if (!selected.value || !window.confirm('Terapkan recall? Batch terkait akan dikarantina dan tidak dapat digunakan untuk transaksi stok.')) return
  saving.value = true
  try {
    await productRecallService.apply(selected.value.id)
    toast.success('Batch terdampak berhasil dikarantina.')
    await openDetail(selected.value)
    await load()
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}
async function closeRecall(): Promise<void> {
  if (!selected.value || !window.confirm('Tutup recall ini? Penutupan tidak mengaktifkan kembali batch yang dikarantina.')) return
  saving.value = true
  try {
    await productRecallService.close(selected.value.id)
    toast.success('Recall berhasil ditutup.')
    await openDetail(selected.value)
    await load()
  } catch (error) {
    toast.error(getApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Product Recall</h1>
        <p class="mt-1 text-sm text-slate-500">Kelola penarikan produk dan karantina batch. Stok fisik tidak dihapus atau dikurangi.</p>
      </div>
      <button class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700" @click="showForm = !showForm">Buat Recall</button>
    </header>

    <section v-if="showForm" class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <h2 class="mb-4 font-semibold text-slate-900 dark:text-white">Pencatatan Recall Baru</h2>
      <div class="grid gap-3 md:grid-cols-2">
        <label class="space-y-1 text-sm">Nomor Recall<input v-model="form.recall_number" maxlength="100" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600" placeholder="REC-2026-0001"></label>
        <label class="space-y-1 text-sm">Tingkat Risiko<select v-model="form.severity" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600"><option value="low">Rendah</option><option value="medium">Sedang</option><option value="high">Tinggi</option><option value="critical">Kritis</option></select></label>
        <label class="space-y-1 text-sm md:col-span-2">Alasan Recall<textarea v-model="form.reason" rows="2" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600" /></label>
        <label class="space-y-1 text-sm">Sumber / Penerbit<input v-model="form.source" maxlength="150" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600" placeholder="BPOM / Principal / Internal"></label>
        <label class="space-y-1 text-sm">Catatan<input v-model="form.notes" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600"></label>
        <label class="space-y-1 text-sm md:col-span-2">Batch terdampak (bisa pilih beberapa)
          <select v-model="selectedBatchIds" multiple size="6" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-600">
            <option v-for="batch in availableBatches" :key="batch.id" :value="Number(batch.id)">{{ batch.product_name }} · {{ batch.sku }} · Batch {{ batch.batch_number || batch.lot_code || batch.id }} · Sisa {{ batch.quantity_remaining }} · {{ batch.expired_at || 'Tanpa kedaluwarsa' }}</option>
          </select>
          <span class="text-xs text-slate-500">Pilih dengan Ctrl (Windows) atau Cmd (Mac) untuk memilih beberapa batch.</span>
        </label>
      </div>
      <div class="mt-4 flex justify-end gap-2">
        <button class="rounded-lg border border-slate-300 px-4 py-2 text-sm" @click="resetForm">Batal</button>
        <button :disabled="saving" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="createRecall">{{ saving ? 'Menyimpan...' : 'Simpan Recall' }}</button>
      </div>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-700 sm:flex-row">
        <input v-model="search" class="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-600" placeholder="Cari nomor atau alasan recall">
        <select v-model="statusFilter" class="rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-600"><option value="">Semua status</option><option value="open">Berjalan</option><option value="closed">Ditutup</option></select>
        <button class="rounded-lg border border-slate-300 px-4 py-2 text-sm" @click="load">Terapkan</button>
      </div>
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Memuat data recall...</div>
      <div v-else-if="recalls.length === 0" class="p-8 text-center text-sm text-slate-500">Belum ada data recall.</div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th class="px-4 py-3">Nomor</th><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Risiko</th><th class="px-4 py-3">Produk / Batch</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Aksi</th></tr></thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="item in recalls" :key="item.id">
            <td class="px-4 py-3 font-semibold">{{ item.recall_number }}<div class="max-w-xs truncate text-xs font-normal text-slate-500">{{ item.reason }}</div></td>
            <td class="px-4 py-3">{{ item.recalled_at }}</td><td class="px-4 py-3 capitalize">{{ item.severity }}</td>
            <td class="px-4 py-3">{{ item.total_products }} / {{ item.total_batches }}</td>
            <td class="px-4 py-3"><span :class="item.status === 'closed' ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-800'" class="rounded-full px-2 py-1 text-xs">{{ item.status === 'closed' ? 'Ditutup' : 'Berjalan' }}</span></td>
            <td class="px-4 py-3"><button class="text-primary-600 hover:underline" @click="openDetail(item)">Detail</button></td>
          </tr></tbody>
        </table>
      </div>
    </section>

    <section v-if="selected" class="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-semibold text-slate-900 dark:text-white">{{ selected.recall_number }}</h2><p class="text-sm text-slate-500">{{ selected.reason }}</p><p class="mt-1 text-xs text-slate-500">Sumber: {{ selected.source || '-' }} · Risiko: {{ selected.severity }}</p></div>
        <div class="flex gap-2">
          <button v-if="selected.status !== 'closed' && selected.batches.some(batch => batch.action_taken !== 'quarantined')" :disabled="saving" class="rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="applyRecall">Terapkan Karantina</button>
          <button v-if="selected.status !== 'closed' && pendingBatches === 0" :disabled="saving" class="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="closeRecall">Tutup Recall</button>
          <button class="rounded-lg border border-slate-300 px-3 py-2 text-sm" @click="selected = null">Tutup Detail</button>
        </div>
      </div>
      <div class="overflow-x-auto"><table class="w-full text-left text-sm"><thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th class="px-3 py-2">Produk</th><th class="px-3 py-2">Batch</th><th class="px-3 py-2">ED</th><th class="px-3 py-2">Qty saat recall</th><th class="px-3 py-2">Status batch</th><th class="px-3 py-2">Tindakan</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="batch in selected.batches" :key="batch.id"><td class="px-3 py-2">{{ batch.product_name }}<div class="text-xs text-slate-500">{{ batch.sku }}</div></td><td class="px-3 py-2">{{ batch.batch_number || batch.batch_id }}</td><td class="px-3 py-2">{{ batch.expired_at || '-' }}</td><td class="px-3 py-2">{{ batch.quantity_at_recall }}</td><td class="px-3 py-2">{{ batch.batch_status }}</td><td class="px-3 py-2">{{ batch.action_taken || 'Menunggu' }}</td></tr></tbody></table></div>
      <p class="text-xs text-slate-500">Catatan: penutupan recall bersifat administratif. Batch yang dikarantina tetap berstatus recalled dan tidak otomatis dikembalikan ke stok tersedia.</p>
    </section>
  </div>
</template>
