<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import productService, { type Product } from '@/modules/master/services/productService'
import { printTemplateService, type PrintTemplate } from '@/modules/templates/services/printTemplateService'
import type { LabelElement } from '@/modules/templates/stores/useLabelStore'
import { formatCurrency } from '@/modules/sales/utils/format'
import { useToast } from '@/shared/composables/useToast'
import { printerService, type PrinterDevice } from '@/modules/templates/services/printerService'
import { printerConfigurationService, type PrinterProfile } from '@/modules/templates/services/printerConfigurationService'

const props = defineProps<{ productIds: number[]; purpose?: 'product' | 'shelf' }>()
const emit = defineEmits<{ close: [] }>()
const toast = useToast()
const products = ref<Product[]>([])
const selectedPrintIds = ref<number[]>([])
const MAX_LABELS_PER_JOB = 500
const selectedPrintProducts = computed(() => products.value.filter(product => selectedPrintIds.value.includes(product.id)).slice(0, MAX_LABELS_PER_JOB))
const labelQuantity = computed(() => {
  const requested = Math.max(1, Math.min(MAX_LABELS_PER_JOB, Math.trunc(Number(quantity.value) || 1)))
  const selectedCount = Math.max(1, selectedPrintProducts.value.length)
  return Math.max(1, Math.min(requested, Math.floor(MAX_LABELS_PER_JOB / selectedCount)))
})
function selectAllProducts(): void {
  selectedPrintIds.value = products.value.slice(0, MAX_LABELS_PER_JOB).map(product => product.id)
  if (products.value.length > MAX_LABELS_PER_JOB) toast.warning('Maksimal 500 produk dapat dipilih dalam satu pekerjaan cetak.')
}
function clearProductSelection(): void { selectedPrintIds.value = [] }
const templates = ref<PrintTemplate[]>([])
const templateId = ref<number | ''>('')
const elements = ref<LabelElement[]>([])
const paperWidth = ref(378)
const paperHeight = ref(567)
const mediaType = ref('thermal-gap')
const mediaWidthMm = ref(100)
const mediaHeightMm = ref(150)
const mediaGapMm = ref(0)
const mediaMarginMm = ref(0)
const quantity = ref(1)
const printMode = ref<'browser' | 'qz'>('browser')
const printers = ref<PrinterDevice[]>([])
const selectedPrinter = ref('')
const mappedPrinterProfile = ref<PrinterProfile | null>(null)
const printerLoading = ref(false)
const printing = ref(false)
const printerError = ref('')
const pendingQrRenders: Promise<void>[] = []
const printRoot = ref<HTMLElement | null>(null)
const loading = ref(true)
const error = ref('')

function fieldValue(element: LabelElement, product: Product): string {
  const binding = element.props.binding?.replace(/^product\./, '')
  const value = binding ? (product as unknown as Record<string, unknown>)[binding] : element.props.text
  if (binding === 'selling_price') return formatCurrency(Number(value ?? 0))
  return value == null || value === '' ? '-' : String(value)
}
function renderBarcode(canvas: Element | null, value: string): void {
  if (!(canvas instanceof HTMLCanvasElement) || !value || value === '-') return
  try { JsBarcode(canvas, value, { format: 'CODE128', displayValue: false, height: 40, width: 1.5, margin: 0 }) } catch { /* invalid barcode */ }
}
function renderQr(canvas: Element | null, value: string): void {
  if (!(canvas instanceof HTMLCanvasElement) || !value || value === '-') return
  pendingQrRenders.push(QRCode.toCanvas(canvas, value, { width: 100, margin: 0 }).then(() => undefined).catch(() => { throw new Error('QR code gagal dirender. Periksa isi QR pada template sebelum mencetak.') }))
}
async function loadTemplate(id: number): Promise<void> {
  const template = await printTemplateService.get(id)
  if (template.type !== 'label' || !Array.isArray(template.design_json?.elements)) throw new Error('Format template label tidak valid.')
  elements.value = template.design_json.elements as LabelElement[]
  const settings = template.design_json.paperSettings ?? template.paper_config ?? {}
  paperWidth.value = Number(settings.width) || 378
  paperHeight.value = Number(settings.height) || 567
  mediaType.value = String(settings.mediaType ?? template.paper_config?.type ?? 'thermal-gap')
  mediaWidthMm.value = Number(settings.mediaWidthMm ?? (template.paper_config?.unit === 'mm' ? template.paper_config.width : undefined)) || Math.round(paperWidth.value * 25.4 / 96)
  mediaHeightMm.value = Number(settings.mediaHeightMm ?? (template.paper_config?.unit === 'mm' ? template.paper_config.height : undefined)) || Math.round(paperHeight.value * 25.4 / 96)
  mediaGapMm.value = Number(settings.gapMm ?? template.paper_config?.gap) || 0
  mediaMarginMm.value = Number(settings.marginMm ?? template.paper_config?.margin) || 0
}
async function handleTemplateChange(): Promise<void> {
  if (!templateId.value) return
  try { await loadTemplate(Number(templateId.value)) }
  catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Gagal memuat template label.') }
}
async function initialize(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [available, details] = await Promise.all([
      printTemplateService.list('label'),
      Promise.all(props.productIds.map(async id => {
        const response = await productService.getById(id)
        const payload = response.data
        const product = payload.data
        if (payload.error || product == null) {
          const message = payload.message
          throw new Error(typeof message === 'string' && message.trim() ? message : 'Gagal memuat produk.')
        }
        return product
      })),
    ])
    templates.value = available.filter(item => Number(item.is_active) === 1 && item.type === 'label' && (item.design_json?.labelPurpose === 'shelf' ? 'shelf' : 'product') === (props.purpose ?? 'product'))
    products.value = details
    selectedPrintIds.value = details.map(product => product.id)
    try {
      const device = await printerConfigurationService.loadDevice()
      const mappedId = device.configuration.routes.label
      mappedPrinterProfile.value = device.configuration.profiles.find(profile => profile.id === mappedId) ?? null
    } catch {
      mappedPrinterProfile.value = null
      toast.warning('Pemetaan printer terminal tidak tersedia. Cetak label menggunakan pilihan Browser / QZ manual.')
    }
    const preferred = templates.value.find(item => Number(item.is_default) === 1) ?? templates.value[0]
    if (preferred) {
      templateId.value = preferred.id
      await loadTemplate(preferred.id)
    } else {
      error.value = props.purpose === 'shelf' ? 'Belum ada template Label Rak aktif. Buat dan simpan melalui Templates → Label Designer dengan jenis Label Rak.' : 'Belum ada template Label Barang aktif. Buat dan simpan melalui Templates → Label Designer dengan jenis Label Barang.'
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal menyiapkan preview label.'
    toast.error(error.value)
  } finally { loading.value = false }
}
onMounted(() => { void initialize() })
async function loadPrinters(): Promise<void> {
  printerLoading.value = true
  printerError.value = ''
  try {
    printers.value = await printerService.listPrinters()
    if (!printers.value.some(item => item.name === selectedPrinter.value)) selectedPrinter.value = printers.value[0]?.name ?? ''
    if (!printers.value.length) printerError.value = 'QZ Tray terhubung, tetapi tidak ada printer yang terdeteksi oleh sistem operasi.'
  } catch (cause) {
    printerError.value = cause instanceof Error ? cause.message : 'Tidak dapat menghubungkan QZ Tray.'
  } finally { printerLoading.value = false }
}
function copyComputedStyles(source: Element, target: Element): void {
  const computed = window.getComputedStyle(source)
  const inlineStyles = Array.from(computed).map((property) => property + ':' + computed.getPropertyValue(property) + ';').join('')
  target.setAttribute('style', (target.getAttribute('style') ?? '') + ';' + inlineStyles)
  const sourceChildren = Array.from(source.children)
  const targetChildren = Array.from(target.children)
  sourceChildren.forEach((child, index) => {
    const targetChild = targetChildren[index]
    if (targetChild) copyComputedStyles(child, targetChild)
  })
}

async function performPrintLabels(): Promise<void> {
  if (!elements.value.length || !selectedPrintProducts.value.length) return
  await nextTick()
  try { await Promise.all(pendingQrRenders.splice(0)) }
  catch (cause) {
    printerError.value = cause instanceof Error ? cause.message : 'QR code belum siap dicetak.'
    toast.error(printerError.value)
    return
  }
  if (mappedPrinterProfile.value) {
    const sheets = Array.from(printRoot.value?.querySelectorAll<HTMLElement>('.label-sheet') ?? [])
    if (!sheets.length) { printerError.value = 'Tidak ada label untuk dicetak.'; return }
    const printableSheets = sheets.map(sheet => {
      const clone = sheet.cloneNode(true) as HTMLElement
      copyComputedStyles(sheet, clone)
      const sourceCanvases = Array.from(sheet.querySelectorAll('canvas'))
      const targetCanvases = Array.from(clone.querySelectorAll('canvas'))
      sourceCanvases.forEach((canvas, index) => {
        try {
          const image = document.createElement('img')
          image.src = canvas.toDataURL('image/png')
          image.style.width = canvas.style.width || canvas.width + 'px'
          image.style.height = canvas.style.height || canvas.height + 'px'
          targetCanvases[index]?.replaceWith(image)
        } catch { /* Retain remaining label content when a canvas cannot be serialized. */ }
      })
      return clone.outerHTML
    }).join('')
    const html = '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:'+mediaWidthMm.value+'mm '+mediaHeightMm.value+'mm;margin:'+mediaMarginMm.value+'mm}html,body{margin:0;padding:0}.label-sheet{position:relative;width:'+mediaWidthMm.value+'mm!important;height:'+mediaHeightMm.value+'mm!important;overflow:hidden;background:#fff;page-break-after:always;break-after:page}*{box-sizing:border-box}</style></head><body>'+printableSheets+'</body></html>'
    try {
      await printerConfigurationService.printHtml({ ...mappedPrinterProfile.value, paperWidthMm: mediaWidthMm.value, paperHeightMm: mediaHeightMm.value, marginMm: mediaMarginMm.value }, html)
      toast.success('Pekerjaan cetak label dikirim melalui profil ' + mappedPrinterProfile.value.name + '.')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Gagal mengirim pekerjaan cetak.'
      try {
        await printerConfigurationService.printInBrowser(html)
        toast.warning(message + ' Dialog cetak Browser dibuka sebagai fallback.')
      } catch (fallbackError) {
        printerError.value = fallbackError instanceof Error ? fallbackError.message : message
        toast.error(printerError.value)
      }
    }
    return
  }
  if (printMode.value === 'qz') {
    if (!selectedPrinter.value) { printerError.value = 'Pilih printer terlebih dahulu.'; return }
    const sheets = Array.from(printRoot.value?.querySelectorAll<HTMLElement>('.label-sheet') ?? [])
    if (!sheets.length) { printerError.value = 'Tidak ada label untuk dicetak.'; return }
    const printableSheets = sheets.map(sheet => { const clone = sheet.cloneNode(true) as HTMLElement; const sourceCanvases = Array.from(sheet.querySelectorAll('canvas')); const targetCanvases = Array.from(clone.querySelectorAll('canvas')); sourceCanvases.forEach((canvas, index) => { const image = document.createElement('img'); image.src = canvas.toDataURL('image/png'); image.style.width = canvas.style.width || canvas.width + 'px'; image.style.height = canvas.style.height || canvas.height + 'px'; targetCanvases[index]?.replaceWith(image) }); return clone.outerHTML }).join('');
    const html = '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:'+mediaWidthMm.value+'mm '+mediaHeightMm.value+'mm;margin:'+mediaMarginMm.value+'mm}html,body{margin:0;padding:0}.label-sheet{position:relative;width:'+mediaWidthMm.value+'mm!important;height:'+mediaHeightMm.value+'mm!important;overflow:hidden;background:#fff;page-break-after:always;break-after:page}*{box-sizing:border-box}</style></head><body>'+printableSheets+'</body></html>'
    try {
      await printerService.printHtml(selectedPrinter.value, html, mediaWidthMm.value, mediaHeightMm.value)
      toast.success('Pekerjaan cetak dikirim ke ' + selectedPrinter.value + '.')
    } catch (cause) {
      printerError.value = cause instanceof Error ? cause.message : 'Gagal mengirim pekerjaan cetak.'
      toast.error(printerError.value)
    }
    return
  }
  const styleId = 'acn-label-print-media'
  document.getElementById(styleId)?.remove()
  const style = document.createElement('style')
  style.id = styleId
  style.textContent = '@media print { @page { size: ' + mediaWidthMm.value + 'mm ' + mediaHeightMm.value + 'mm; margin: ' + mediaMarginMm.value + 'mm; } .label-sheet { width: ' + mediaWidthMm.value + 'mm !important; height: ' + mediaHeightMm.value + 'mm !important;  } }'
  document.head.appendChild(style)
  window.print()
  window.setTimeout(() => style.remove(), 1000)
}
async function printLabels(): Promise<void> {
  if (printing.value) return
  printing.value = true
  try {
    await performPrintLabels()
  } finally {
    printing.value = false
  }
}
</script>

<template>
  <div ref="printRoot" class="acn-label-print-root space-y-4">
      <div class="flex flex-wrap items-end gap-3 print:hidden">
        <label class="min-w-64 flex-1 text-xs font-medium text-slate-600">{{ props.purpose === 'shelf' ? 'Template Label Rak' : 'Template Label Barang' }}
          <select v-model="templateId" :disabled="printing" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" @change="handleTemplateChange">
            <option value="">Pilih template</option>
            <option v-for="item in templates" :key="item.id" :value="item.id">{{ item.name }}{{ item.is_default ? ' (Default)' : '' }}</option>
          </select>
        </label>
        <div v-if="mappedPrinterProfile" class="min-w-56 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
          <strong>Printer terpetakan</strong><p class="mt-0.5">{{ mappedPrinterProfile.name }} · {{ mappedPrinterProfile.adapter.toUpperCase() }}</p>
        </div>
        <label v-else class="min-w-40 text-xs font-medium text-slate-600">Metode cetak
          <select v-model="printMode" :disabled="printing" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" @change="printMode === 'qz' ? loadPrinters() : undefined">
            <option value="browser">Browser (default)</option>
            <option value="qz">Printer lokal (QZ Tray)</option>
          </select>
        </label>
        <label v-if="printMode === 'qz'" class="min-w-52 text-xs font-medium text-slate-600">Printer
          <select v-model="selectedPrinter" :disabled="printing" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">Pilih printer</option>
            <option v-for="printer in printers" :key="printer.name" :value="printer.name">{{ printer.name }}</option>
          </select>
        </label>
        <button v-if="printMode === 'qz'" type="button" class="h-10 rounded-lg border border-slate-300 px-3 text-xs" :disabled="printerLoading || printing" @click="loadPrinters">{{ printerLoading ? 'Mencari...' : 'Deteksi printer' }}</button>
        <label class="w-28 text-xs font-medium text-slate-600">Jumlah / produk
          <input v-model.number="quantity" :disabled="printing" type="number" min="1" max="500" class="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm">
        </label>
        <div class="text-sm text-slate-500">{{ selectedPrintProducts.length }} dari {{ products.length }} produk dipilih · {{ selectedPrintProducts.length * labelQuantity }} label<span v-if="labelQuantity < Number(quantity)" class="block text-xs text-amber-700">Jumlah dibatasi agar satu pekerjaan tidak melebihi 500 label.</span></div>
        <BaseButton :disabled="loading || printing || !elements.length || !selectedPrintProducts.length" @click="printLabels">Cetak Label</BaseButton>
      </div>
      <div v-if="printMode === 'qz'" class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 print:hidden">
        <p>Mode printer lokal membutuhkan aplikasi QZ Tray aktif pada komputer kasir dan printer sudah terpasang/terdeteksi oleh sistem operasi.</p>
        <p class="mt-1"><a href="https://qz.io/download/" target="_blank" rel="noopener noreferrer" class="font-medium text-blue-700 underline">Unduh QZ Tray</a>. Printer Bluetooth dapat digunakan bila sudah dipasangkan ke sistem operasi; USB dan printer jaringan mengikuti dukungan driver.</p>
        <p v-if="printerError" class="mt-2 text-amber-700">{{ printerError }}</p>
      </div>
      <div v-if="loading" class="py-12 text-center text-sm text-slate-500">Menyiapkan data produk dan template...</div>
      <div v-else-if="error" class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{{ error }}</div>
      <div v-else class="space-y-4">
        <section class="rounded-lg border border-slate-200 bg-white p-3 print:hidden">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-slate-800">Pilih produk yang dicetak</h3>
              <p class="text-xs text-slate-500">Hilangkan centang pada produk yang tidak ingin dicetak.</p>
            </div>
            <div class="flex gap-2">
              <button type="button" class="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium" :disabled="printing" @click="selectAllProducts">Pilih semua</button>
              <button type="button" class="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium" :disabled="printing" @click="clearProductSelection">Kosongkan</button>
            </div>
          </div>
          <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <label v-for="(product, index) in products" :key="product.id" class="flex min-w-0 items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm">
              <input v-model="selectedPrintIds" type="checkbox" :value="product.id" :disabled="printing || (!selectedPrintIds.includes(product.id) && selectedPrintIds.length >= MAX_LABELS_PER_JOB)" class="h-4 w-4 shrink-0 rounded border-slate-300">
              <span class="min-w-0 truncate"><span class="mr-1 text-slate-400">{{ index + 1 }}.</span>{{ product.name }}</span>
            </label>
          </div>
        </section>
        <div class="rounded-lg bg-slate-100 p-4">
        <p class="mb-3 text-xs text-slate-500 print:hidden">Preview {{ props.purpose === 'shelf' ? 'label rak' : 'label barang' }} · media fisik {{ mediaWidthMm }} × {{ mediaHeightMm }} mm · {{ mediaType === 'thermal-gap' ? 'Thermal sticker (gap)' : mediaType === 'thermal-continuous' ? 'Thermal continuous' : 'Label sheet' }}. Setiap produk dicetak sesuai jumlah yang ditentukan.</p>
        <div class="flex flex-wrap items-start justify-center gap-4">
          <template v-for="product in selectedPrintProducts" :key="product.id">
            <div v-for="copy in labelQuantity" :key="product.id + '-' + copy" class="label-sheet relative shrink-0 overflow-hidden bg-white" :style="{ width: mediaWidthMm + 'mm', height: mediaHeightMm + 'mm' }">
              <div v-for="element in elements" :key="element.id" class="absolute overflow-hidden" :style="{ left: element.x + 'px', top: element.y + 'px', width: element.width + 'px', height: element.height + 'px', transform: 'rotate(' + element.rotation + 'deg)' }">
                <div v-if="element.type === 'text'" class="flex h-full w-full items-center" :style="{ fontSize: (element.props.fontSize || 12) + 'px', fontWeight: element.props.fontWeight || 'normal', textAlign: element.props.textAlign || 'left', justifyContent: element.props.textAlign === 'center' ? 'center' : element.props.textAlign === 'right' ? 'flex-end' : 'flex-start', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }">{{ fieldValue(element, product) }}</div>
                <div v-else-if="element.type === 'barcode'" class="flex h-full w-full items-center justify-center"><canvas :ref="node => renderBarcode(node as Element, element.props.binding ? fieldValue(element, product) : (element.props.barcodeValue || product.barcode || ''))" class="max-h-full max-w-full" /></div>
                <div v-else-if="element.type === 'qrcode'" class="flex h-full w-full items-center justify-center"><canvas :ref="node => renderQr(node as Element, element.props.binding ? fieldValue(element, product) : (element.props.qrValue || ''))" class="max-h-full max-w-full" /></div>
                <img v-else-if="element.type === 'image' && element.props.url" :src="element.props.url" alt="" class="h-full w-full object-contain">
              </div>
            </div>
          </template>
        </div>
        </div>
      </div>
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 print:hidden">
      <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm" @click="emit('close')">Tutup</button>
      <BaseButton :disabled="loading || printing || !elements.length || !selectedPrintProducts.length" @click="printLabels">Cetak Label</BaseButton>
    </div>
  </div>
</template>

<style>
@media print {
  @page { margin: 0; }
  body * { visibility: hidden !important; }
  .acn-label-print-root .label-sheet, .acn-label-print-root .label-sheet * { visibility: visible !important; }
  .acn-label-print-root .label-sheet { position: relative !important; display: block !important; margin: 0 !important; page-break-after: always !important; break-after: page !important; box-shadow: none !important; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}
</style>
