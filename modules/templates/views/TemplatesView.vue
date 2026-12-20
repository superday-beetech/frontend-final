<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import BlockLibrary from '../components/templates/BlockLibrary.vue'
import DesignerCanvas from '../components/templates/DesignerCanvas.vue'
import PropertiesPanel from '../components/templates/PropertiesPanel.vue'
import { useTemplateStore } from '../stores/useTemplateStore'
import { printTemplateService, type PrintTemplate } from '../services/printTemplateService'
import { useToast } from '@/shared/composables/useToast'
// ✨ Tambahkan ChevronDown & ChevronUp di sini
import {
  Save,
  FolderOpen,
  RotateCcw,
  Printer,
  ZoomIn,
  ZoomOut,
  LayoutTemplate,
  X,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-vue-next'

const store = useTemplateStore()
const toast = useToast()
const showTemplatesModal = ref(false)
const savedTemplates = ref<PrintTemplate[]>([])

async function refreshSavedTemplates() {
  try { savedTemplates.value = await printTemplateService.list() }
  catch { savedTemplates.value = [] }
}

async function loadServerTemplate(id: number) {
  try {
    const loaded = await store.loadTemplate(id)
    if (!loaded) {
      toast.error('Template lama belum menggunakan format designer terbaru dan tidak dapat diedit di sini.')
      return
    }
    showTemplatesModal.value = false
    toast.success('Template berhasil dimuat dari server.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat template.')
  }
}

async function setServerDefault(id: number) {
  try {
    await store.makeDefaultTemplate(id)
    await refreshSavedTemplates()
    toast.success('Default POS 80mm berhasil diperbarui.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal mengubah template default.')
  }
}

async function removeServerTemplate(id: number) {
  if (!window.confirm('Hapus template tersimpan ini?')) return
  try {
    await printTemplateService.remove(id)
    await refreshSavedTemplates()
    if (store.activeTemplateId === id) await store.loadSavedTemplate()
    toast.success('Template berhasil dihapus.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal menghapus template.')
  }
}

onMounted(async () => {
  try {
    await refreshSavedTemplates()
    const loaded = await store.loadSavedTemplate()
    if (!loaded) store.loadDefaultTemplate('standard-80mm')
  } catch {
    store.loadDefaultTemplate('standard-80mm')
  }
})

// ✨ State untuk Kotak Output (Collapsible)
const isOutputOpen = ref(false)
const isCopied = ref(false)

const outputData = computed(() => {
  return {
    name: store.templateName,
    type: 'pos',
    paper_type: ({ '58mm': '58mm', '80mm': '80mm', A4: 'a4', Label: 'custom' } as const)[store.paperSettings.size as '58mm' | '80mm' | 'A4' | 'Label'],
    paper_config: { type: store.paperSettings.size, width: store.paperSettings.width, padding: store.paperSettings.padding, orientation: 'portrait' },
    design_json: { version: 2, rows: store.rows, paperSettings: store.paperSettings },
  }
})

const jsonString = computed(() => JSON.stringify(outputData.value, null, 2))

const paperSizes = [
  { label: '58mm', value: '58mm' },
  { label: '80mm', value: '80mm' },
  { label: 'A4', value: 'A4' },
  { label: 'Label', value: 'Label' },
]

function copyToClipboard() {
  navigator.clipboard.writeText(jsonString.value)
  isCopied.value = true
  setTimeout(() => {
    isCopied.value = false
  }, 2000)
  toast.success('JSON berhasil dicopy!')
}

async function handleSave() {
  try {
    await store.saveTemplate()
    await refreshSavedTemplates()
    toast.success('Template struk berhasil disimpan ke server.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal menyimpan template ke server.')
  }
}

async function handleLoadSaved() {
  try {
    if (await store.loadSavedTemplate()) toast.success('Template default POS berhasil dimuat dari server.')
    else toast.error('Template default POS belum tersedia. Simpan desain 80mm terlebih dahulu.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat template dari server.')
  }
}

function handleReset() {
  store.resetTemplate()
  toast.success('Kanvas direset.')
}

function handlePrint() {
  const printArea = document.getElementById('print-area')
  if (!printArea) return
  const iframe = document.createElement('iframe')
  iframe.style.position = 'absolute'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = 'none'
  document.body.appendChild(iframe)
  const doc = iframe.contentWindow?.document
  if (doc) {
    doc.open()
    doc.write(`
      <html><head><title>Print</title>
      <style>
        @page { margin: 0; } body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        #print-area { box-sizing: border-box; color: #000; }
        #print-area, #print-area * { box-sizing: border-box; }
        #print-area .group\\/block { white-space: normal; }
        #print-area .whitespace-pre-line { white-space: pre-line !important; }
        #print-area canvas { max-width: 100%; height: auto; }
        #print-area img { max-width: 100%; height: auto; }
        @media print { body { margin: 0; } #print-area { break-inside: avoid; page-break-inside: avoid; } }
        .flex { display: flex; } .flex-1 { flex: 1 1 0%; } .flex-col { flex-direction: column; }
        .gap-1 { gap: 0.25rem; } .gap-2 { gap: 0.5rem; } .mb-1 { margin-bottom: 0.25rem; }
        .my-1 { margin-top: 0.25rem; margin-bottom: 0.25rem; } .py-1 { padding-top: 0.25rem; padding-bottom: 0.25rem; }
        .justify-center { justify-content: center; } .justify-between { justify-content: space-between; }
        .items-center { align-items: center; } .text-center { text-align: center; }
        .text-right { text-align: right; } .font-bold { font-weight: 700; }
        .text-\\[12px\\] { font-size: 12px; } .text-\\[13px\\] { font-size: 13px; } .leading-tight { line-height: 1.3; }
        .border-t { border-top: 1px solid black; } .border-b { border-bottom: 1px solid black; }
        .max-h-16 { max-height: 4rem; } .object-contain { object-fit: contain; }
        /* Designer-only controls must never appear on printed paper. */
        #print-area button, #print-area .absolute { display: none !important; }
        #print-area { box-shadow: none !important; transition: none !important; }
        #print-area .border-dashed, #print-area .border-slate-300 { border-color: transparent !important; }
        #print-area .ring-2 { box-shadow: none !important; outline: none !important; }
        #print-area .cursor-pointer { cursor: default !important; }
      </style></head><body>${printArea.outerHTML}</body></html>
    `)
    doc.close()
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
        setTimeout(() => document.body.removeChild(iframe), 1000)
      }, 300)
    }
  }
}

function openTemplatesModal() {
  showTemplatesModal.value = true
  void refreshSavedTemplates()
}

function loadDefault(id: string) {
  if (store.loadDefaultTemplate(id)) toast.success('Template default dimuat.')
  showTemplatesModal.value = false
}
</script>

<template>
  <div class="relative flex h-screen w-full flex-col overflow-hidden bg-slate-50">
    <!-- HEADER TOOLBAR -->
    <header class="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 z-10">
      <div class="flex items-center gap-4">
        <h1 class="text-sm font-bold text-slate-800">Designer Struk</h1>
        <div class="flex rounded-md bg-slate-100 p-1">
          <button
            v-for="size in paperSizes"
            :key="size.value"
            @click="store.setPaperSize(size.value)"
            class="rounded px-3 py-1 text-xs font-medium transition"
            :class="store.paperSettings.size === size.value ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          >
            {{ size.label }}
          </button>
        </div>
        <input v-model="store.templateName" type="text" maxlength="100" aria-label="Nama template struk" class="w-52 rounded-md border border-slate-300 px-2 py-1.5 text-xs text-slate-700" placeholder="Nama template struk" />
        <div v-if="store.isDirty" class="rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-600">Unsaved changes</div>
      </div>

      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1">
          <button @click="store.setZoom(store.zoomLevel - 0.1)" class="p-1 text-slate-500 hover:text-slate-800">
            <ZoomOut class="h-4 w-4" />
          </button>
          <span class="w-12 text-center text-xs font-medium">{{ Math.round(store.zoomLevel * 100) }}%</span>
          <button @click="store.setZoom(store.zoomLevel + 0.1)" class="p-1 text-slate-500 hover:text-slate-800">
            <ZoomIn class="h-4 w-4" />
          </button>
        </div>

        <button
          @click="openTemplatesModal"
          class="flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LayoutTemplate class="h-3.5 w-3.5" />
          Templates
        </button>
        <button
          @click="handleLoadSaved"
          class="flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <FolderOpen class="h-3.5 w-3.5" />
          Load
        </button>
        <button
          @click="handlePrint"
          class="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          <Printer class="h-3.5 w-3.5" />
          Print
        </button>
        <button
          @click="handleSave"
          class="flex items-center gap-1.5 rounded bg-emerald-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-600"
        >
          <Save class="h-3.5 w-3.5" />
          Save
        </button>
        <button
          @click="handleReset"
          class="flex items-center gap-1.5 rounded bg-orange-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-orange-600"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Reset
        </button>
      </div>
    </header>

    <!-- MAIN 3 PANEL -->
    <div class="relative flex flex-1 overflow-hidden">
      <BlockLibrary />
      <DesignerCanvas />
      <PropertiesPanel />
    </div>

    <!-- KOTAK OUTPUT DATA (Collapsible) -->
    <div
      class="shrink-0 border-t border-slate-300 bg-slate-900 text-slate-300 transition-all duration-300 ease-in-out z-20"
      :class="isOutputOpen ? 'h-64' : 'h-10'"
    >
      <!-- Header Kotak Output -->
      <div
        class="flex h-10 cursor-pointer items-center justify-between border-b border-slate-700 bg-slate-800 px-4 hover:bg-slate-750 transition-colors"
        @click="isOutputOpen = !isOutputOpen"
      >
        <div class="flex items-center gap-2">
          <component :is="isOutputOpen ? ChevronDown : ChevronUp" class="h-4 w-4 text-slate-400" />
          <span class="text-xs font-bold uppercase tracking-wider text-emerald-400">Output Database (Payload JSON)</span>
          <span class="rounded bg-slate-700 px-2 py-0.5 text-[10px] text-slate-300">Ready to API</span>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="isOutputOpen"
            @click.stop="copyToClipboard"
            class="flex items-center gap-1.5 rounded bg-slate-700 px-3 py-1 text-xs font-medium text-white hover:bg-slate-600 transition-colors"
          >
            <Check v-if="isCopied" class="h-3.5 w-3.5 text-emerald-400" />
            <Copy v-else class="h-3.5 w-3.5" />
            {{ isCopied ? 'Copied!' : 'Copy JSON' }}
          </button>
          <span class="text-[10px] text-slate-400">{{ isOutputOpen ? 'Klik untuk menutup' : 'Klik untuk melihat JSON' }}</span>
        </div>
      </div>

      <!-- Isi JSON -->
      <div v-if="isOutputOpen" class="h-[calc(100%-2.5rem)] overflow-y-auto p-4 custom-scrollbar">
        <pre class="text-xs font-mono text-emerald-300">{{ jsonString }}</pre>
      </div>
    </div>

    <!-- PRINT PREVIEW (HIDDEN) -->

    <!-- MODAL TEMPLATE -->
    <div
      v-if="showTemplatesModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      @click.self="showTemplatesModal = false"
    >
      <div class="w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-base font-bold text-slate-800">Pilih Preset Desain</h2>
          <button @click="showTemplatesModal = false" class="text-slate-400 hover:text-slate-600"><X class="h-5 w-5" /></button>
        </div>
        <section v-if="savedTemplates.length" class="mb-6">
          <h3 class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Template tersimpan di server</h3>
          <div class="max-h-56 space-y-2 overflow-y-auto">
            <div v-for="tpl in savedTemplates" :key="tpl.id" class="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
              <button class="min-w-0 flex-1 text-left" :disabled="!Array.isArray(tpl.design_json?.rows)" @click="loadServerTemplate(tpl.id)">
                <span class="block truncate text-sm font-semibold text-slate-800">{{ tpl.name }}</span>
                <span class="text-xs text-slate-500">{{ tpl.paper_type.toUpperCase() }} · {{ tpl.type.toUpperCase() }}</span>
              </button>
              <div class="flex shrink-0 items-center gap-2">
                <span v-if="!tpl.organization_id" class="rounded bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">SHARED</span>
                <span v-else-if="tpl.is_default" class="rounded bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">DEFAULT</span>
                <button v-else-if="tpl.organization_id && tpl.type === 'pos' && tpl.paper_type === '80mm'" class="text-xs font-medium text-blue-600 hover:underline" @click="setServerDefault(tpl.id)">Jadikan default</button>
                <button v-if="tpl.organization_id" class="text-xs text-rose-600 hover:underline" @click="removeServerTemplate(tpl.id)">Hapus</button>
              </div>
            </div>
          </div>
        </section>
        <h3 class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Preset desain</h3>
        <div class="grid grid-cols-2 gap-4">
          <div
            v-for="tpl in store.presets"
            :key="tpl.id"
            @click="loadDefault(tpl.id)"
            class="cursor-pointer rounded-lg border border-slate-200 p-4 transition hover:border-blue-500 hover:shadow-md"
          >
            <div class="mb-2 flex h-24 items-center justify-center rounded bg-slate-50 text-xs text-slate-400">{{ tpl.paperSize }}</div>
            <div class="text-sm font-semibold">{{ tpl.name }}</div>
            <div class="text-xs text-slate-500">{{ tpl.rows.length }} baris</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 9999px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #e8ecf1;
}
</style>
