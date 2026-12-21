<script setup lang="ts">
import FieldPanel from '../components/label/FieldPanel.vue'
import LabelCanvas from '../components//label/LabelCanvas.vue'
import PropertiesPanel from '../components//label/PropertiesPanel.vue'
import { useLabelStore } from '../stores/useLabelStore'
import { useToast } from '@/shared/composables/useToast'
import { Save, RotateCcw, FolderOpen } from '@lucide/vue'
import { onMounted, ref } from 'vue'
import type { PrintTemplate } from '../services/printTemplateService'

const store = useLabelStore()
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

onMounted(async () => { await refreshTemplates() })
</script>

<template>
  <div class="flex h-screen w-full flex-col overflow-hidden bg-slate-100 font-sans">
    <!-- Header Toolbar -->
    <header class="flex h-14 shrink-0 items-center justify-between border-b border-slate-300 bg-white px-4 shadow-sm z-10">
      <div class="flex items-center gap-3">
        <h1 class="text-base font-bold text-slate-800">Desain Label</h1>
        <label class="flex items-center gap-2 text-xs font-medium text-slate-600">Jenis
          <select v-model="store.labelPurpose" class="rounded border border-slate-300 px-2 py-1.5 text-xs">
            <option value="product">Label Barang</option>
            <option value="shelf">Label Rak</option>
          </select>
        </label>
        <input v-model="store.templateName" type="text" maxlength="100" class="w-56 rounded border border-slate-300 px-2 py-1 text-xs" :placeholder="store.labelPurpose === 'shelf' ? 'Nama template label rak' : 'Nama template label barang'" />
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
      </div>
    </header>
    <section class="flex shrink-0 flex-wrap items-end gap-3 border-b border-slate-200 bg-white px-4 py-2">
      <label class="text-[11px] font-medium text-slate-600">Media
        <select :value="store.mediaType" class="mt-1 block h-8 rounded border border-slate-300 px-2 text-xs" @change="store.setPhysicalMedia(($event.target as HTMLSelectElement).value as 'thermal-gap' | 'thermal-continuous', store.mediaWidthMm, store.mediaHeightMm)">
          <option value="thermal-gap">Thermal sticker (gap)</option>
          <option value="thermal-continuous">Thermal continuous</option>
          
        </select>
      </label>
      <label class="text-[11px] font-medium text-slate-600">Lebar (mm)
        <input :value="store.mediaWidthMm" type="number" min="20" max="300" class="mt-1 block h-8 w-20 rounded border border-slate-300 px-2 text-xs" @change="store.setPhysicalMedia(store.mediaType, Number(($event.target as HTMLInputElement).value), store.mediaHeightMm)">
      </label>
      <label class="text-[11px] font-medium text-slate-600">Tinggi (mm)
        <input :value="store.mediaHeightMm" type="number" min="10" max="300" class="mt-1 block h-8 w-20 rounded border border-slate-300 px-2 text-xs" @change="store.setPhysicalMedia(store.mediaType, store.mediaWidthMm, Number(($event.target as HTMLInputElement).value))">
      </label>
      <label class="text-[11px] font-medium text-slate-600">Gap (mm)
        <input :value="store.mediaGapMm" type="number" min="0" max="20" class="mt-1 block h-8 w-16 rounded border border-slate-300 px-2 text-xs" @change="store.setPhysicalMedia(store.mediaType, store.mediaWidthMm, store.mediaHeightMm, Number(($event.target as HTMLInputElement).value), store.mediaMarginMm)">
      </label>
      <label class="text-[11px] font-medium text-slate-600">Margin (mm)
        <input :value="store.mediaMarginMm" type="number" min="0" max="20" class="mt-1 block h-8 w-16 rounded border border-slate-300 px-2 text-xs" @change="store.setPhysicalMedia(store.mediaType, store.mediaWidthMm, store.mediaHeightMm, store.mediaGapMm, Number(($event.target as HTMLInputElement).value))">
      </label>
    </section>

    <!-- Main Content (3 Panel) -->
    <div class="flex flex-1 overflow-hidden">
      <FieldPanel />
      <LabelCanvas />
      <PropertiesPanel />
    </div>
  </div>
</template>
