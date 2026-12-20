<script setup lang="ts">
import FieldPanel from '../components/label/FieldPanel.vue'
import LabelCanvas from '../components//label/LabelCanvas.vue'
import PropertiesPanel from '../components//label/PropertiesPanel.vue'
import { useLabelStore } from '../stores/useLabelStore'
import { useToast } from '@/shared/composables/useToast'
import { Save, RotateCcw, Printer, FolderOpen } from 'lucide-vue-next'
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import productService, { type Product } from '@/modules/master/services/productService'
import type { PrintTemplate } from '../services/printTemplateService'

const route = useRoute()
const store = useLabelStore()
const selectedProducts = ref<Product[]>([])
let productLoadVersion = 0
async function loadSelectedProducts(): Promise<void> {
  const requestVersion = ++productLoadVersion
  const raw = route.query.product_ids
  const ids = [...new Set(String(Array.isArray(raw) ? raw.join(',') : raw || '').split(',').map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))]
  if (!ids.length) {
    selectedProducts.value = []
    return
  }
  try {
    const responses = await Promise.all(ids.map((id) => productService.getById(id)))
    if (requestVersion !== productLoadVersion) return
    selectedProducts.value = responses
      .map((response) => response.data.data)
      .filter((product): product is Product => Boolean(product))
    if (selectedProducts.value.length) {
      toast.success(String(selectedProducts.value.length) + ' produk dimuat untuk cetak label.')
    } else {
      toast.error('Produk yang dipilih tidak ditemukan atau tidak dapat diakses.')
    }
  } catch (error) {
    if (requestVersion !== productLoadVersion) return
    selectedProducts.value = []
    toast.error(error instanceof Error ? error.message : 'Gagal memuat produk untuk label.')
  }
}
const toast = useToast()
const savedTemplates = ref<PrintTemplate[]>([])
const selectedTemplateId = ref<number | ''>('')
const busy = ref(false)

async function refreshTemplates() {
  try { savedTemplates.value = await store.listTemplates() }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal memuat daftar template label.') }
}

async function saveDesign() {
  if (busy.value) return
  busy.value = true
  try {
    const saved = await store.saveTemplate()
    await refreshTemplates()
    selectedTemplateId.value = saved.id
    toast.success('Template label berhasil disimpan ke server.')
  } catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal menyimpan template label.') }
  finally { busy.value = false }
}

async function loadDesign() {
  if (!selectedTemplateId.value) return
  try {
    if (await store.loadTemplate(Number(selectedTemplateId.value))) toast.success('Template label berhasil dimuat.')
    else toast.error('Format template label tidak didukung.')
  } catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal memuat template label.') }
}

function resetDesign() {
  if (window.confirm('Reset desain label saat ini? Perubahan yang belum disimpan akan hilang.')) { store.reset(); toast.success('Desain label direset.') }
}

watch(() => route.query.product_ids, () => { void loadSelectedProducts() }, { immediate: true })
onMounted(async () => { await refreshTemplates() })

function printPreview() {
  window.print()
}
</script>

<template>
  <div class="flex h-screen w-full flex-col overflow-hidden bg-slate-100 font-sans">
    <!-- Header Toolbar -->
    <header class="flex h-14 shrink-0 items-center justify-between border-b border-slate-300 bg-white px-4 shadow-sm z-10">
      <div class="flex items-center gap-3">
        <h1 class="text-base font-bold text-slate-800">Edit: Shipping Labels</h1>
        <input v-model="store.templateName" type="text" maxlength="100" class="w-56 rounded border border-slate-300 px-2 py-1 text-xs" placeholder="Nama template label" />
        <span v-if="store.isDirty" class="rounded bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">Belum disimpan</span>
      </div>
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1">
          <select v-model="selectedTemplateId" class="max-w-56 rounded border border-slate-300 px-2 py-1.5 text-xs">
            <option value="">Pilih template tersimpan</option>
            <option v-for="tpl in savedTemplates" :key="tpl.id" :value="tpl.id">{{ tpl.name }}</option>
          </select>
          <button @click="loadDesign" :disabled="!selectedTemplateId" class="flex items-center gap-1 rounded border border-slate-300 px-2 py-1.5 text-xs disabled:opacity-40"><FolderOpen class="h-3.5 w-3.5" />Load</button>
        </div>
        <button
          @click="saveDesign" :disabled="busy"
          class="flex items-center gap-1.5 rounded bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
        >
          <Save class="w-3.5 h-3.5" />
          Save Design
        </button>
        <button @click="resetDesign" class="flex items-center gap-1.5 rounded bg-orange-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-orange-600">
          <RotateCcw class="w-3.5 h-3.5" />
          Reset
        </button>
        <button
          @click="printPreview"
          class="flex items-center gap-1.5 rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          <Printer class="w-3.5 h-3.5" />
          {{ selectedProducts.length ? 'Cetak Label (' + selectedProducts.length + ')' : 'Print Preview' }}
        </button>
      </div>
    </header>

    <!-- Main Content (3 Panel) -->
    <div class="flex flex-1 overflow-hidden">
      <FieldPanel />
      <LabelCanvas :products="selectedProducts" />
      <PropertiesPanel />
    </div>
  </div>
</template>

<style>
@media print {
  @page { margin: 0; }
  body * { visibility: hidden !important; }
  .label-print-sheet, .label-print-sheet * { visibility: visible !important; }
  .label-print-sheet {
    page-break-after: always !important;
    break-after: page !important;
    position: relative !important;
    display: block !important;
    left: auto !important;
    top: auto !important;
    margin: 0 auto !important;
    page-break-after: always !important;
    break-after: page !important;
    margin: 0 !important;
    border: 0 !important;
    box-shadow: none !important;
    transform: none !important;
    transition: none !important;
    overflow: hidden !important;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  #label-print-sheet .group button { display: none !important; }
}
</style>
