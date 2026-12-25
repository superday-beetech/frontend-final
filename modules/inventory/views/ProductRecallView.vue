<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AlertTriangle, Eye, Plus, RefreshCw, ShieldCheck } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { useModal } from '@/shared/composables/useModal'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { inventoryService } from '../services/inventoryService'
import type { ProductBatch } from '../types/inventory'
import { productRecallService, type ProductRecall, type ProductRecallDetail } from '../services/productRecallService'
import ProductRecallFormModal from '../components/ProductRecallFormModal.vue'

const { open, close, setBusy } = useModal()
const { confirm } = useConfirm()
const toast = useToast()
const recalls = ref<ProductRecall[]>([])
const batches = ref<ProductBatch[]>([])
const selected = ref<ProductRecallDetail | null>(null)
const loading = ref(false)
const saving = ref(false)
const search = ref('')
const status = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const totalPages = ref(1)
const pendingBatches = computed(() => selected.value?.batches.filter(batch => batch.action_taken !== 'quarantined').length ?? 0)
const statusOptions = [{ label: 'Semua status', value: '' }, { label: 'Berjalan', value: 'open' }, { label: 'Ditutup', value: 'closed' }]
let sequence = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined

async function load() {
  const current = ++sequence
  loading.value = true
  try {
    const [result, batchResult] = await Promise.all([
      productRecallService.list({ page: page.value, per_page: perPage.value, search: search.value.trim() || undefined, status: status.value || undefined }),
      inventoryService.getBatches({ page: 1, per_page: 100, status: 'available' }),
    ])
    if (current !== sequence) return
    recalls.value = result.items ?? []
    total.value = result.pagination.total
    totalPages.value = Math.max(1, result.pagination.total_pages)
    batches.value = batchResult.items ?? []
  } catch (error) {
    if (current === sequence) toast.error(error instanceof Error ? error.message : 'Gagal memuat data recall.')
  } finally { if (current === sequence) loading.value = false }
}
async function openDetail(item: ProductRecall) {
  try { selected.value = await productRecallService.detail(item.id) }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal memuat detail recall.') }
}
async function createRecall() {
  if (saving.value) return
  await open({
    title: 'Buat Product Recall',
    description: 'Catat produk dan batch yang harus ditarik atau dikarantina.',
    component: ProductRecallFormModal,
    size: 'lg',
    props: { batches },
    onSelect: async value => {
      if (saving.value) return
      saving.value = true
      setBusy(true)
      try {
        const result = value as { recall_number: string; reason: string; severity: string; source: string; notes: string; batch_ids: number[] }
        const created = await productRecallService.create(result)
        toast.success('Product Recall dibuat', result.recall_number)
        close()
        await load()
        const id = Number((created as { id?: number })?.id)
        if (id) {
          const row = recalls.value.find(item => item.id === id)
          if (row) await openDetail(row)
        }
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal membuat recall.'); throw error }
      finally { saving.value = false; setBusy(false) }
    },
  })
}
async function applyRecall() {
  if (!selected.value || saving.value) return
  const recallId = selected.value.id
  const accepted = await confirm({ title: 'Terapkan karantina batch?', message: 'Batch terdampak akan ditandai recalled dan tidak boleh dipakai pada transaksi stok normal. Jumlah stok fisik tidak dihapus.', confirmText: 'Terapkan Karantina', variant: 'warning' })
  if (!accepted) return
  saving.value = true
  try { await productRecallService.apply(recallId); toast.success('Karantina recall diterapkan.'); const refreshed = recalls.value.find(item => item.id === recallId); if (refreshed) await openDetail(refreshed); await load() }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal menerapkan recall.') }
  finally { saving.value = false }
}
async function closeRecall() {
  if (!selected.value || saving.value) return
  const recallId = selected.value.id
  const accepted = await confirm({ title: 'Tutup Product Recall?', message: 'Pastikan seluruh tindak lanjut batch sudah selesai. Recall yang ditutup tidak dapat diterapkan kembali.', confirmText: 'Tutup Recall', variant: 'danger' })
  if (!accepted) return
  saving.value = true
  try { await productRecallService.close(recallId); toast.success('Product Recall ditutup.'); const refreshed = recalls.value.find(item => item.id === recallId); if (refreshed) await openDetail(refreshed); await load() }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal menutup recall.') }
  finally { saving.value = false }
}
function changePage(value: number) { if (value >= 1 && value <= totalPages.value && value !== page.value) { page.value = value; void load() } }
function changePerPage(value: number) { if (value > 0 && value !== perPage.value) { perPage.value = value; page.value = 1; void load() } }
watch([search, status], () => { if (searchTimer) clearTimeout(searchTimer); searchTimer = setTimeout(() => { page.value = 1; void load() }, 300) })
onMounted(() => void load())
onBeforeUnmount(() => { sequence++; if (searchTimer) clearTimeout(searchTimer) })
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3"><div class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-300"><AlertTriangle class="size-5" /></div><div><h1 class="text-xl font-semibold text-slate-800 dark:text-white">Product Recall</h1><p class="mt-1 text-sm text-slate-500">Penarikan dan karantina produk atau batch bermasalah.</p></div></div>
      <BaseButton :disabled="saving" @click="createRecall"><Plus class="size-4" /> Buat Recall</BaseButton>
    </header>
    <section class="grid gap-3 sm:grid-cols-2"><div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-xs text-slate-500">Dokumen ditemukan</p><p class="mt-2 text-2xl font-semibold tabular-nums">{{ total.toLocaleString('id-ID') }}</p></div><div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p class="text-xs text-slate-500">Batch tersedia untuk recall baru</p><p class="mt-2 text-2xl font-semibold tabular-nums">{{ batches.length.toLocaleString('id-ID') }}</p></div></section>
    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"><div><h2 class="text-sm font-semibold">Daftar recall</h2><p class="mt-1 text-xs text-slate-500">Status, tingkat risiko, dan cakupan batch.</p></div><div class="flex gap-2 sm:w-[28rem]"><BaseInput v-model="search" placeholder="Cari nomor atau alasan..." class="min-w-0 flex-1" /><BaseSelect v-model="status" :options="statusOptions" class="w-36" /><BaseButton variant="secondary" icon-only aria-label="Muat ulang" :disabled="loading" @click="load"><RefreshCw class="size-4" /></BaseButton></div></div>
      <div v-if="loading && recalls.length === 0" class="py-14 text-center text-sm text-slate-500"><RefreshCw class="mx-auto mb-2 size-5 animate-spin" />Memuat recall...</div>
      <div v-else class="overflow-x-auto"><table class="w-full min-w-[760px] text-left text-sm"><thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70"><tr><th class="px-4 py-3">Nomor / Alasan</th><th class="px-4 py-3">Risiko</th><th class="px-4 py-3">Produk</th><th class="px-4 py-3">Batch</th><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Detail</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="item in recalls" :key="item.id"><td class="px-4 py-3"><p class="font-semibold">{{ item.recall_number }}</p><p class="mt-1 max-w-xs truncate text-xs text-slate-500">{{ item.reason }}</p></td><td class="px-4 py-3 capitalize">{{ item.severity }}</td><td class="px-4 py-3">{{ item.total_products }}</td><td class="px-4 py-3">{{ item.total_batches }}</td><td class="px-4 py-3">{{ item.recalled_at }}</td><td class="px-4 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-medium" :class="item.status === 'closed' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'">{{ item.status === 'closed' ? 'Ditutup' : 'Berjalan' }}</span></td><td class="px-4 py-3 text-right"><BaseButton variant="ghost" size="sm" icon-only :aria-label="'Detail ' + item.recall_number" @click="openDetail(item)"><Eye class="size-4" /></BaseButton></td></tr><tr v-if="recalls.length === 0"><td colspan="7" class="px-4 py-12 text-center text-sm text-slate-500">Belum ada dokumen recall.</td></tr></tbody></table></div>
      <div class="px-4 pb-4"><TablePaginationBar :current-page="page" :total-pages="totalPages" :total-items="total" :per-page="perPage" :loading="loading" item-label="recall" @update:page="changePage" @update:per-page="changePerPage" /></div>
    </section>
    <BaseOffcanvas :model-value="!!selected" title="Detail Product Recall" size="xl" @update:model-value="value => { if (!value) selected = null }">
      <template v-if="selected"><div class="space-y-4"><div class="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60"><div><p class="text-xs text-slate-500">Nomor</p><p class="mt-1 font-semibold">{{ selected.recall_number }}</p></div><div><p class="text-xs text-slate-500">Status</p><p class="mt-1 font-semibold">{{ selected.status }}</p></div><div class="col-span-2"><p class="text-xs text-slate-500">Alasan</p><p class="mt-1">{{ selected.reason }}</p></div><div><p class="text-xs text-slate-500">Tingkat risiko</p><p class="mt-1 capitalize">{{ selected.severity }}</p></div><div><p class="text-xs text-slate-500">Sumber</p><p class="mt-1">{{ selected.source || '—' }}</p></div></div><div><h3 class="mb-2 text-sm font-semibold">Batch terdampak</h3><div class="space-y-2"><div v-for="batch in selected.batches" :key="batch.id" class="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><div class="flex items-start justify-between gap-3"><div><p class="text-sm font-semibold">{{ batch.product_name }}</p><p class="mt-1 text-xs text-slate-500">{{ batch.sku }} · {{ batch.batch_number || 'Batch #' + batch.batch_id }}</p></div><span class="rounded-full px-2 py-1 text-xs" :class="batch.action_taken === 'quarantined' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'">{{ batch.action_taken || 'pending' }}</span></div><p class="mt-2 text-xs text-slate-500">Sisa saat ini {{ batch.quantity_remaining }} · Kedaluwarsa {{ batch.expired_at || '—' }}</p></div></div></div><div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"><BaseButton v-if="selected.status !== 'closed' && pendingBatches > 0" variant="secondary" :loading="saving" @click="applyRecall"><ShieldCheck class="size-4" /> Terapkan Karantina</BaseButton><BaseButton v-if="selected.status !== 'closed' && pendingBatches === 0" variant="danger" :loading="saving" @click="closeRecall">Tutup Recall</BaseButton></div></div></template>
    </BaseOffcanvas>
  </div>
</template>
