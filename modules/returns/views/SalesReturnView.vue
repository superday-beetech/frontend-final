<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Plus, RefreshCw, RotateCcw } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import SalesReturnCreateView from './SalesReturnCreateView.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import TableRowActionMenu from '@/shared/components/ui/data/TableRowActionMenu.vue'
import type { TableRowAction } from '@/shared/components/ui/data/tableRowAction'
import SalesPageHeader from '@/modules/sales/components/shared/SalesPageHeader.vue'
import SalesStatusBadge from '@/modules/sales/components/shared/SalesStatusBadge.vue'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { returnsService } from '../services/returnsService'

interface SalesReturn { id:number; return_number:string; customer_id:number; delivery_id:number; return_date:string; status:string; reason:string|null; total_amount:number; total_items:number; total_quantity:number; restockable_quantity:number; customer_name?:string; delivery_number?:string }
const createModalOpen=ref(false); const {confirm}=useConfirm(); const toast=useToast()
const rows=ref<SalesReturn[]>([]); const selected=ref<Record<string,any>|null>(null)
const loading=ref(false); const detailLoading=ref(false); const postingId=ref<number|null>(null)
const search=ref(''); const status=ref(''); const page=ref(1); const perPage=ref(20); const total=ref(0); const totalPages=ref(1)
let seq=0; let timer:ReturnType<typeof setTimeout>|undefined
const statusOptions=[{label:'Semua status',value:''},{label:'Draft',value:'draft'},{label:'Posted',value:'posted'},{label:'Dibatalkan',value:'cancelled'}]
const formatCurrency=(v:number|string)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(v||0))
const formatDate=(v:string)=>v?new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(v)):'—'
function unwrap(r:any){return r?.data?.data}
async function load(){const current=++seq;loading.value=true;try{const result=unwrap(await returnsService.listSales());if(current!==seq)return;const data=Array.isArray(result?.items)?result.items:Array.isArray(result)?result:[];const filtered=data.filter((r:SalesReturn)=>(!status.value||r.status===status.value)&&(!search.value.trim()||[r.return_number,r.customer_name,r.delivery_number,String(r.delivery_id)].some(v=>String(v||'').toLowerCase().includes(search.value.trim().toLowerCase()))));total.value=filtered.length;totalPages.value=Math.max(1,Math.ceil(total.value/perPage.value));if(page.value>totalPages.value)page.value=totalPages.value;rows.value=filtered.slice((page.value-1)*perPage.value,page.value*perPage.value)}catch(e){if(current===seq)toast.error(e instanceof Error?e.message:'Gagal memuat Sales Return.')}finally{if(current===seq)loading.value=false}}
async function detail(id:number){detailLoading.value=true;selected.value=null;try{selected.value=unwrap(await returnsService.showSales(id))}catch(e){toast.error(e instanceof Error?e.message:'Gagal memuat detail Sales Return.')}finally{detailLoading.value=false}}
function returnActions(row: SalesReturn): TableRowAction[] {
  const actions: TableRowAction[] = [{ key: 'detail', label: 'Detail' }]
  if (row.status === 'draft') actions.push({ key: 'post', label: 'Posting retur', danger: false, disabled: postingId.value === row.id })
  return actions
}
function handleReturnAction(row: SalesReturn, action: string): void {
  if (action === 'detail') void detail(row.id)
  else if (action === 'post') void post(row)
}
async function post(row:SalesReturn){if(postingId.value!==null||row.status!=='draft')return;const ok=await confirm({title:'Posting Sales Return?',message:'Kuantitas yang dinyatakan layak restock akan kembali ke persediaan dan jurnal retur akan dibuat. Pastikan detail sudah benar.',confirmText:'Posting Retur',variant:'warning'});if(!ok)return;postingId.value=row.id;try{await returnsService.postSales(row.id);toast.success('Sales Return berhasil diposting.');await load();if(selected.value?.id===row.id)await detail(row.id)}catch(e){toast.error(e instanceof Error?e.message:'Gagal posting Sales Return.')}finally{postingId.value=null}}
function create(){createModalOpen.value=true}
function handleCreated(){createModalOpen.value=false;page.value=1;void load()}
function changePage(v:number){if(v>=1&&v<=totalPages.value&&v!==page.value){page.value=v;void load()}}
function changePerPage(v:number){if(v>0&&v!==perPage.value){perPage.value=v;page.value=1;void load()}}
watch([search,status],()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>{page.value=1;void load()},300)})
onMounted(()=>void load());onBeforeUnmount(()=>{seq++;if(timer)clearTimeout(timer)})
</script>
<template>
  <section class="space-y-5">
    <SalesPageHeader title="Sales Return" subtitle="Kelola pengembalian barang pelanggan berdasarkan dokumen pengiriman yang telah diposting. Barang layak restock dikembalikan ke persediaan saat retur diposting." :breadcrumbs="[{ label: 'Sales' }, { label: 'Returns' }]">
      <template #actions><BaseButton variant="secondary" :loading="loading" @click="load"><RefreshCw class="size-4" /> Muat ulang</BaseButton><BaseButton @click="create"><Plus class="size-4" /> Buat Sales Return</BaseButton></template>
    </SalesPageHeader>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
        <BaseInput v-model="search" label="Cari dokumen retur" placeholder="Nomor retur, pelanggan, atau delivery…" />
        <BaseSelect v-model="status" label="Status" :options="statusOptions" />
        <div class="flex items-end"><BaseButton class="w-full" variant="secondary" :loading="loading" @click="load">Terapkan filter</BaseButton></div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02] dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800"><div><h2 class="font-semibold text-slate-900 dark:text-white">Daftar Sales Return</h2><p class="mt-1 text-xs text-slate-500">{{ total.toLocaleString('id-ID') }} dokumen ditemukan</p></div><span v-if="loading" class="text-xs text-slate-400">Memuat…</span></div>
      <div class="hidden overflow-x-auto lg:block"><table class="w-full min-w-[900px] text-left text-sm">
        <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400"><tr><th class="px-5 py-3">Nomor retur</th><th class="px-5 py-3">Delivery sumber</th><th class="px-5 py-3 text-right">Item / kuantitas</th><th class="px-5 py-3 text-right">Nilai retur</th><th class="px-5 py-3">Status</th><th class="px-5 py-3 text-right">Tindakan</th></tr></thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-for="row in rows" :key="row.id" class="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
            <td class="px-5 py-4"><p class="font-semibold text-slate-900 dark:text-white">{{ row.return_number }}</p><p class="mt-1 text-xs text-slate-500">{{ formatDate(row.return_date) }}</p></td><td class="px-5 py-4">{{ row.delivery_number || ('Delivery #' + row.delivery_id) }}<p class="mt-1 text-xs text-slate-400">Pelanggan {{ row.customer_name || ('#' + row.customer_id) }}</p></td><td class="px-5 py-4 text-right tabular-nums">{{ row.total_items }} item · {{ row.total_quantity }} qty</td><td class="px-5 py-4 text-right font-semibold tabular-nums">{{ formatCurrency(row.total_amount) }}</td><td class="px-5 py-4"><SalesStatusBadge :status="row.status" /></td>
            <td class="px-5 py-4"><div class="flex justify-end"><TableRowActionMenu :actions="returnActions(row)" :disabled="postingId === row.id" @select="action => handleReturnAction(row, action)" /></div></td>
          </tr>
          <tr v-if="!loading && rows.length===0"><td colspan="6" class="px-5 py-14 text-center"><p class="font-medium text-slate-700 dark:text-slate-200">Tidak ada Sales Return</p><p class="mt-1 text-sm text-slate-500">Ubah filter atau buat dokumen retur baru.</p></td></tr>
          <tr v-if="loading && rows.length===0"><td colspan="6" class="px-5 py-12 text-center text-sm text-slate-500">Memuat data retur…</td></tr>
        </tbody>
      </table></div>
      <div class="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
        <article v-for="row in rows" :key="row.id" class="space-y-3 p-4">
          <div class="flex items-start justify-between gap-3"><div><p class="font-semibold text-slate-900 dark:text-white">{{ row.return_number }}</p><p class="mt-1 text-xs text-slate-500">{{ formatDate(row.return_date) }} · {{ row.delivery_number || ('Delivery #' + row.delivery_id) }}</p></div><SalesStatusBadge :status="row.status" size="sm" /></div>
          <div class="flex items-center justify-between gap-3"><span class="text-xs text-slate-500">{{ row.total_items }} item · {{ row.total_quantity }} qty</span><strong class="tabular-nums">{{ formatCurrency(row.total_amount) }}</strong></div>
          <div class="flex gap-2"><BaseButton variant="secondary" size="sm" @click="detail(row.id)">Detail</BaseButton><BaseButton v-if="row.status==='draft'" size="sm" :loading="postingId===row.id" @click="post(row)">Posting retur</BaseButton></div>
        </article>
        <div v-if="!loading && rows.length===0" class="px-4 py-10 text-center text-sm text-slate-500">Tidak ada Sales Return pada filter ini.</div>
      </div>
      <div class="border-t border-slate-200 p-4 dark:border-slate-800 sm:px-5"><TablePaginationBar :current-page="page" :total-pages="totalPages" :total-items="total" :per-page="perPage" :loading="loading" item-label="Sales Return" @update:page="changePage" @update:per-page="changePerPage"/></div>
    </section>

    <BaseOffcanvas :model-value="!!selected||detailLoading" title="Detail Sales Return" size="xl" @update:model-value="v=>{if(!v)selected=null}">
      <div v-if="detailLoading" class="py-12 text-center text-sm text-slate-500">Memuat detail…</div>
      <div v-else-if="selected" class="space-y-5">
        <div class="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60">
          <div><p class="text-xs text-slate-500">Nomor retur</p><p class="mt-1 font-semibold">{{ selected.return?.return_number }}</p></div><div><p class="text-xs text-slate-500">Status</p><div class="mt-1"><SalesStatusBadge :status="selected.return?.status || 'draft'" /></div></div>
          <div><p class="text-xs text-slate-500">Delivery sumber</p><p class="mt-1 font-semibold">#{{ selected.return?.delivery_id }}</p></div><div><p class="text-xs text-slate-500">Pelanggan</p><p class="mt-1 font-semibold">#{{ selected.return?.customer_id }}</p></div>
        </div>
        <div><h3 class="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Barang yang dikembalikan</h3><div class="space-y-2">
          <div v-for="item in selected.items||[]" :key="item.id" class="rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-800">
            <div class="flex flex-wrap items-center justify-between gap-2"><p class="font-semibold text-slate-800 dark:text-slate-200">Delivery item #{{ item.delivery_item_id }}</p><span class="text-xs font-medium" :class="item.restockable?'text-emerald-600':'text-slate-500'">{{ item.restockable?'Layak restock':'Tidak restock' }}</span></div>
            <p class="mt-1 text-xs text-slate-500">Batch #{{ item.batch_id }} · Kuantitas {{ item.quantity }}</p><div class="mt-3 flex justify-between border-t border-slate-100 pt-2 dark:border-slate-800"><span class="text-slate-500">Subtotal</span><strong>{{ formatCurrency(item.subtotal) }}</strong></div><p v-if="item.condition_notes" class="mt-2 text-xs text-slate-500">{{ item.condition_notes }}</p>
          </div>
        </div></div>
        <BaseButton v-if="selected.return?.status==='draft'" block :loading="postingId===selected.return.id" @click="post(selected.return)"><RotateCcw class="size-4"/> Posting Sales Return</BaseButton>
      </div>
    </BaseOffcanvas>

    <BaseModal :open="createModalOpen" title="Buat Sales Return" description="Form pengembalian barang pelanggan" max-width="full" :busy="false" @close="createModalOpen=false"><SalesReturnCreateView @created="handleCreated" /></BaseModal>
  </section>
</template>