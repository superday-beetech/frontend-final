<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Eye, Plus, RefreshCw, RotateCcw } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import PurchaseReturnCreateView from './PurchaseReturnCreateView.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { returnsService } from '../services/returnsService'

interface PurchaseReturn { id:number; return_number:string; supplier_name?:string; receipt_number?:string; return_date:string; status:string; reason?:string; total_amount:number; total_items?:number; items?: any[] }
const createModalOpen = ref(false)
const { confirm } = useConfirm()
const toast = useToast()
const rows = ref<PurchaseReturn[]>([])
const selected = ref<PurchaseReturn | null>(null)
const loading = ref(false)
const detailLoading = ref(false)
const postingId = ref<number | null>(null)
const search = ref('')
const status = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const totalPages = ref(1)
let seq = 0
let timer: ReturnType<typeof setTimeout> | undefined
const statusOptions = [{label:'Semua status',value:''},{label:'Draft',value:'draft'},{label:'Posted',value:'posted'},{label:'Dibatalkan',value:'cancelled'}]
const formatCurrency = (value:number|string) => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(value||0))
const formatDate = (value:string) => value ? new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(value)) : '—'
function unwrap(response:any) { return response?.data?.data }
async function load() {
 const current=++seq; loading.value=true
 try {
  const result=unwrap(await returnsService.listPurchase())
  if(current!==seq)return
  const data=Array.isArray(result)?result:Array.isArray(result?.items)?result.items:[]
  const filtered=data.filter((row:PurchaseReturn)=> (!status.value||row.status===status.value) && (!search.value.trim()||[row.return_number,row.supplier_name,row.receipt_number].some(v=>String(v||'').toLowerCase().includes(search.value.trim().toLowerCase()))))
  total.value=filtered.length; totalPages.value=Math.max(1,Math.ceil(total.value/perPage.value))
  if(page.value>totalPages.value)page.value=totalPages.value
  rows.value=filtered.slice((page.value-1)*perPage.value,page.value*perPage.value)
 } catch(e) { if(current===seq)toast.error(e instanceof Error?e.message:'Gagal memuat Purchase Return.') }
 finally { if(current===seq)loading.value=false }
}
async function detail(id:number) {
 detailLoading.value=true; selected.value=null
 try { selected.value=unwrap(await returnsService.showPurchase(id)) }
 catch(e){toast.error(e instanceof Error?e.message:'Gagal memuat detail retur.')}
 finally{detailLoading.value=false}
}
async function post(row:PurchaseReturn) {
 if(postingId.value!==null||row.status!=='draft')return
 const ok=await confirm({title:'Posting Purchase Return?',message:'Stok batch akan dikurangi sesuai detail retur. Pastikan kuantitas dan batch sudah benar.',confirmText:'Posting Retur',variant:'warning'})
 if(!ok)return
 postingId.value=row.id
 try { await returnsService.postPurchase(row.id); toast.success('Purchase Return berhasil diposting.'); await load(); if(selected.value?.id===row.id)await detail(row.id) }
 catch(e){toast.error(e instanceof Error?e.message:'Gagal posting Purchase Return.')}
 finally{postingId.value=null}
}
function create(){createModalOpen.value=true}
function handleCreated(){createModalOpen.value=false;page.value=1;void load()}
function changePage(v:number){if(v>=1&&v<=totalPages.value&&v!==page.value){page.value=v;void load()}}
function changePerPage(v:number){if(v>0&&v!==perPage.value){perPage.value=v;page.value=1;void load()}}
watch([search,status],()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>{page.value=1;void load()},300)})
onMounted(()=>void load())
onBeforeUnmount(()=>{seq++;if(timer)clearTimeout(timer)})
</script>
<template>
 <div class="space-y-5">
  <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 class="text-xl font-semibold text-slate-800 dark:text-white">Purchase Return</h1><p class="mt-1 text-sm text-slate-500">Pengembalian barang kepada supplier dari penerimaan yang sudah diposting.</p></div><BaseButton @click="create"><Plus class="size-4"/> Buat Purchase Return</BaseButton></header>
  <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div class="grid gap-3 sm:grid-cols-[1fr_12rem_auto]"><BaseInput v-model="search" label="Cari retur" placeholder="Nomor retur, supplier, atau penerimaan..."/><BaseSelect v-model="status" label="Status" :options="statusOptions"/><BaseButton variant="secondary" :loading="loading" @click="load"><RefreshCw class="size-4"/> Refresh</BaseButton></div></section>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div class="border-b border-slate-100 px-4 py-3 dark:border-slate-800"><h2 class="text-sm font-semibold">Daftar Purchase Return</h2><p class="mt-1 text-xs text-slate-500">{{total}} dokumen</p></div><div class="overflow-x-auto"><table class="w-full min-w-[760px] text-left text-sm"><thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70"><tr><th class="px-4 py-3">Nomor / Tanggal</th><th class="px-4 py-3">Supplier</th><th class="px-4 py-3">Goods Receipt</th><th class="px-4 py-3 text-right">Nilai</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Aksi</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800"><tr v-for="row in rows" :key="row.id"><td class="px-4 py-3"><p class="font-semibold">{{row.return_number}}</p><p class="mt-1 text-xs text-slate-500">{{formatDate(row.return_date)}}</p></td><td class="px-4 py-3">{{row.supplier_name||'—'}}</td><td class="px-4 py-3">{{row.receipt_number||'—'}}</td><td class="px-4 py-3 text-right tabular-nums">{{formatCurrency(row.total_amount)}}</td><td class="px-4 py-3"><span class="rounded-full px-2.5 py-1 text-xs" :class="row.status==='posted'?'bg-emerald-50 text-emerald-700':row.status==='draft'?'bg-amber-50 text-amber-700':'bg-slate-100 text-slate-600'">{{row.status}}</span></td><td class="px-4 py-3"><div class="flex justify-end gap-1"><BaseButton variant="ghost" size="sm" icon-only :aria-label="'Detail '+row.return_number" @click="detail(row.id)"><Eye class="size-4"/></BaseButton><BaseButton v-if="row.status==='draft'" variant="secondary" size="sm" :loading="postingId===row.id" @click="post(row)"><RotateCcw class="size-4"/> Posting</BaseButton></div></td></tr><tr v-if="!loading&&rows.length===0"><td colspan="6" class="px-4 py-12 text-center text-sm text-slate-500">Tidak ada Purchase Return pada filter ini.</td></tr><tr v-if="loading"><td colspan="6" class="px-4 py-10 text-center text-sm text-slate-500"><RefreshCw class="mx-auto mb-2 size-5 animate-spin"/>Memuat data...</td></tr></tbody></table></div><div class="px-4 pb-4"><TablePaginationBar :current-page="page" :total-pages="totalPages" :total-items="total" :per-page="perPage" :loading="loading" item-label="Purchase Return" @update:page="changePage" @update:per-page="changePerPage"/></div></section>
  <BaseOffcanvas :model-value="!!selected||detailLoading" title="Detail Purchase Return" size="xl" @update:model-value="v=>{if(!v)selected=null}"><div v-if="detailLoading" class="py-12 text-center text-sm text-slate-500">Memuat detail...</div><div v-else-if="selected" class="space-y-4"><div class="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60"><div><p class="text-xs text-slate-500">Nomor</p><p class="font-semibold">{{selected.return_number}}</p></div><div><p class="text-xs text-slate-500">Status</p><p class="font-semibold">{{selected.status}}</p></div><div><p class="text-xs text-slate-500">Supplier</p><p class="font-semibold">{{selected.supplier_name||'—'}}</p></div><div><p class="text-xs text-slate-500">Goods Receipt</p><p class="font-semibold">{{selected.receipt_number||'—'}}</p></div></div><div class="space-y-2"><div v-for="item in selected.items||[]" :key="item.id" class="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><p class="font-semibold">{{item.product_name||'Produk'}}</p><p class="mt-1 text-xs text-slate-500">SKU {{item.sku||'—'}} · Batch {{item.batch_number||item.batch_id}}</p><div class="mt-2 flex justify-between"><span>Qty {{item.quantity}}</span><strong>{{formatCurrency(item.subtotal)}}</strong></div><p v-if="item.notes" class="mt-1 text-xs text-slate-500">{{item.notes}}</p></div></div><div class="flex justify-between border-t border-slate-100 pt-3 text-sm dark:border-slate-800"><span>Total retur</span><strong>{{formatCurrency(selected.total_amount)}}</strong></div><BaseButton v-if="selected.status==='draft'" block :loading="postingId===selected.id" @click="post(selected)"><RotateCcw class="size-4"/> Posting Purchase Return</BaseButton></div></BaseOffcanvas>
  <BaseModal :open="createModalOpen" title="Buat Purchase Return" description="Form pembuatan dokumen retur" max-width="full" :busy="false" @close="createModalOpen=false">
    <PurchaseReturnCreateView @created="handleCreated" />
  </BaseModal>
 </div>
</template>
