<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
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
const skippedPositions = ref<number[]>([])
const printSlots = computed(() => selectedPrintProducts.value.flatMap((product, productIndex) =>
  Array.from({ length: labelQuantity.value }, (_, copyIndex) => ({
    position: (productIndex * labelQuantity.value) + copyIndex + 1,
    product,
    copy: copyIndex + 1,
  })),
))
const skippedPositionSet = computed(() => new Set(skippedPositions.value))
const printableSlotCount = computed(() => printSlots.value.filter(slot => !skippedPositionSet.value.has(slot.position)).length)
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
function toggleProductSelection(productId: number, checked: boolean | number | string): void {
  const isSelected = checked === true
  if (isSelected) {
    if (selectedPrintIds.value.length >= MAX_LABELS_PER_JOB) {
      toast.warning('Maksimal 500 produk dapat dipilih dalam satu pekerjaan cetak.')
      return
    }
    if (!selectedPrintIds.value.includes(productId)) selectedPrintIds.value = [...selectedPrintIds.value, productId]
    return
  }
  selectedPrintIds.value = selectedPrintIds.value.filter(id => id !== productId)
}
function toggleSkippedPosition(position: number, checked: boolean | number | string): void {
  const shouldSkip = checked === true
  skippedPositions.value = shouldSkip
    ? [...new Set([...skippedPositions.value, position])]
    : skippedPositions.value.filter(item => item !== position)
}
const templates = ref<PrintTemplate[]>([])
const templateOptions = computed(() => templates.value.map(item => ({ label: `${item.name}${item.is_default ? ' (Default)' : ''}`, value: item.id })))
const printerOptions = computed(() => printers.value.map(printer => ({ label: printer.name, value: printer.name })))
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
  const inlineStyles = Array.from(computed)
    .map(property => property + ':' + computed.getPropertyValue(property) + ';')
    .join('')
  target.setAttribute('style', (target.getAttribute('style') ?? '') + ';' + inlineStyles)
  Array.from(source.children).forEach((child, index) => {
    const targetChild = target.children[index]
    if (targetChild) copyComputedStyles(child, targetChild)
  })
}

function buildPrintableHtml(): string {
  const sheets = Array.from(printRoot.value?.querySelectorAll<HTMLElement>('.label-sheet') ?? [])
  if (!sheets.length) throw new Error('Tidak ada label untuk dicetak.')

  const printableSheets = sheets.map(sheet => {
    const clone = sheet.cloneNode(true) as HTMLElement
    copyComputedStyles(sheet, clone)
    clone.style.setProperty('box-shadow', 'none', 'important')
    clone.style.setProperty('outline', 'none', 'important')

    const sourceCanvases = Array.from(sheet.querySelectorAll('canvas'))
    const targetCanvases = Array.from(clone.querySelectorAll('canvas'))
    sourceCanvases.forEach((canvas, index) => {
      const target = targetCanvases[index]
      if (!target) return
      const image = document.createElement('img')
      image.src = canvas.toDataURL('image/png')
      image.width = canvas.width
      image.height = canvas.height
      image.style.width = canvas.style.width || canvas.width + 'px'
      image.style.height = canvas.style.height || canvas.height + 'px'
      image.style.maxWidth = '100%'
      image.style.maxHeight = '100%'
      target.replaceWith(image)
    })
    clone.querySelectorAll<HTMLElement>('*').forEach(element => {
      element.style.setProperty('box-shadow', 'none', 'important')
      element.style.setProperty('text-shadow', 'none', 'important')
    })
    return clone.outerHTML
  }).join('')

  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    '@page{size:' + mediaWidthMm.value + 'mm ' + mediaHeightMm.value + 'mm;margin:' + mediaMarginMm.value + 'mm}' +
    'html,body{margin:0!important;padding:0!important;background:#fff!important}' +
    '*,*::before,*::after{box-sizing:border-box!important;box-shadow:none!important;text-shadow:none!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}' +
    '.label-sheet{position:relative!important;display:block!important;flex:none!important;width:' + mediaWidthMm.value + 'mm!important;height:' + mediaHeightMm.value + 'mm!important;min-width:0!important;min-height:0!important;margin:0!important;overflow:hidden!important;background:#fff!important;break-after:page!important;page-break-after:always!important}' +
    '.label-sheet:last-child{break-after:auto!important;page-break-after:auto!important}' +
    '.label-sheet [data-label-text]{display:flex!important;align-items:center!important}' +
    '</style></head><body>' + printableSheets + '</body></html>'
}

async function printInIsolatedBrowserFrame(html: string): Promise<void> {
  const frame = document.createElement('iframe')
  frame.title = 'Pratinjau cetak label'
  frame.setAttribute('aria-hidden', 'true')
  frame.style.position = 'fixed'
  frame.style.width = '100vw'
  frame.style.height = '100vh'
  frame.style.left = '-10000px'
  frame.style.top = '0'
  frame.style.border = '0'
  frame.style.zIndex = '-1'
  document.body.appendChild(frame)

  try {
    const printWindow = frame.contentWindow
    const printDocument = frame.contentDocument
    if (!printWindow || !printDocument) throw new Error('Dokumen cetak Browser tidak dapat disiapkan.')
    printDocument.open()
    printDocument.write(html)
    printDocument.close()
    await new Promise<void>(resolve => {
      if (printDocument.readyState === 'complete') resolve()
      else printWindow.addEventListener('load', () => resolve(), { once: true })
    })
    if (printDocument.fonts?.ready) await printDocument.fonts.ready
    const images = Array.from(printDocument.images)
    await Promise.all(images.map(image => image.decode().catch(() => undefined)))
    printWindow.focus()
    printWindow.print()
    printWindow.addEventListener('afterprint', () => frame.remove(), { once: true })
    window.setTimeout(() => frame.remove(), 60000)
  } catch (cause) {
    frame.remove()
    throw cause
  }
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
  let html: string
  try {
    html = buildPrintableHtml()
  } catch (cause) {
    printerError.value = cause instanceof Error ? cause.message : 'Gagal menyiapkan dokumen cetak.'
    toast.error(printerError.value)
    return
  }

  if (mappedPrinterProfile.value) {
    try {
      await printerConfigurationService.printHtml({ ...mappedPrinterProfile.value, paperWidthMm: mediaWidthMm.value, paperHeightMm: mediaHeightMm.value, marginMm: mediaMarginMm.value }, html)
      toast.success('Pekerjaan cetak label dikirim melalui profil ' + mappedPrinterProfile.value.name + '.')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Gagal mengirim pekerjaan cetak.'
      try {
        await printInIsolatedBrowserFrame(html)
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
    try {
      await printerService.printHtml(selectedPrinter.value, html, mediaWidthMm.value, mediaHeightMm.value)
      toast.success('Pekerjaan cetak dikirim ke ' + selectedPrinter.value + '.')
    } catch (cause) {
      printerError.value = cause instanceof Error ? cause.message : 'Gagal mengirim pekerjaan cetak.'
      toast.error(printerError.value)
    }
    return
  }

  try {
    await printInIsolatedBrowserFrame(html)
  } catch (cause) {
    printerError.value = cause instanceof Error ? cause.message : 'Gagal membuka dialog cetak Browser.'
    toast.error(printerError.value)
  }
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
          <BaseSelect  :model-value="templateId" :options="templateOptions" placeholder="Pilih template" :disabled="printing" @update:model-value="value => { if (typeof value === 'number') { templateId = value; void handleTemplateChange() } }" />
        </label>
        <div v-if="mappedPrinterProfile" class="min-w-56 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
          <strong>Printer terpetakan</strong><p class="mt-0.5">{{ mappedPrinterProfile.name }} · {{ mappedPrinterProfile.adapter.toUpperCase() }}</p>
        </div>
        <label v-else class="min-w-40 text-xs font-medium text-slate-600">Metode cetak
          <BaseSelect  :model-value="printMode" :options="[{ label: 'Browser (default)', value: 'browser' }, { label: 'Printer lokal (QZ Tray)', value: 'qz' }]" :disabled="printing" @update:model-value="value => { if (value === 'browser' || value === 'qz') { printMode = value; if (value === 'qz') void loadPrinters() } }" />
        </label>
        <label v-if="printMode === 'qz'" class="min-w-52 text-xs font-medium text-slate-600">Printer
          <BaseSelect  :model-value="selectedPrinter" :options="printerOptions" placeholder="Pilih printer" :disabled="printing" @update:model-value="value => { if (typeof value === 'string') selectedPrinter = value }" />
        </label>
        <button v-if="printMode === 'qz'" type="button" class="h-10 rounded-lg border border-slate-300 px-3 text-xs" :disabled="printerLoading || printing" @click="loadPrinters">{{ printerLoading ? 'Mencari...' : 'Deteksi printer' }}</button>
        <label class="w-28 text-xs font-medium text-slate-600">Jumlah / produk
          <input v-model.number="quantity" :disabled="printing" type="number" min="1" max="500" class="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm">
        </label>
        <div class="text-sm text-slate-500">{{ selectedPrintProducts.length }} dari {{ products.length }} produk dipilih · {{ printableSlotCount }} posisi dicetak<span v-if="labelQuantity < Number(quantity)" class="block text-xs text-amber-700">Jumlah dibatasi agar satu pekerjaan tidak melebihi 500 label.</span></div>
        <BaseButton :disabled="loading || printing || !elements.length || !printableSlotCount" @click="printLabels">Cetak Label</BaseButton>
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
            <label v-for="(product, index) in products" :key="product.id" class="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm transition-colors hover:border-primary-300 hover:bg-primary-50/30">
              <BaseCheckbox :model-value="selectedPrintIds.includes(product.id)" :disabled="printing" variant="svg-draw" @update:model-value="toggleProductSelection(product.id, $event)" />
              <span class="min-w-0 truncate"><span class="mr-1 text-slate-400">{{ index + 1 }}.</span>{{ product.name }}</span>
            </label>
          </div>
        </section>
        <div class="rounded-lg bg-slate-100 p-4">
        <p class="mb-3 text-xs text-slate-500 print:hidden">Preview {{ props.purpose === 'shelf' ? 'label rak' : 'label barang' }} · media fisik {{ mediaWidthMm }} × {{ mediaHeightMm }} mm · {{ mediaType === 'thermal-gap' ? 'Thermal sticker (gap)' : mediaType === 'thermal-continuous' ? 'Thermal continuous' : 'Label sheet' }}. Setiap produk dicetak sesuai jumlah yang ditentukan.</p>
        <div class="flex flex-wrap items-start justify-center gap-4">
          <div v-for="slot in printSlots" :key="slot.position" class="flex flex-col gap-1">
            <div class="print:hidden">
              <BaseCheckbox :model-value="skippedPositionSet.has(slot.position)" :disabled="printing" variant="svg-draw" :label="`Lewati posisi ${slot.position}`" @update:model-value="toggleSkippedPosition(slot.position, $event)" />
            </div>
            <div class="label-sheet relative shrink-0 overflow-hidden bg-white" :class="skippedPositionSet.has(slot.position) ? 'label-sheet-skipped' : ''" :data-label-position="slot.position" :style="{ width: mediaWidthMm + 'mm', height: mediaHeightMm + 'mm' }">
              <template v-if="!skippedPositionSet.has(slot.position)">
                <div v-for="element in elements" :key="element.id" class="absolute overflow-hidden" :style="{ left: element.x + 'px', top: element.y + 'px', width: element.width + 'px', height: element.height + 'px', transform: 'rotate(' + element.rotation + 'deg)' }">
                  <div v-if="element.type === 'text'" data-label-text class="flex h-full w-full items-center" :style="{ display: 'flex', alignItems: 'center', fontSize: (element.props.fontSize || 12) + 'px', fontWeight: element.props.fontWeight || 'normal', textAlign: element.props.textAlign || 'left', justifyContent: element.props.textAlign === 'center' ? 'center' : element.props.textAlign === 'right' ? 'flex-end' : 'flex-start', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.2 }">{{ fieldValue(element, slot.product) }}</div>
                  <div v-else-if="element.type === 'barcode'" class="flex h-full w-full items-center justify-center"><canvas :ref="node => renderBarcode(node as Element, element.props.binding ? fieldValue(element, slot.product) : (element.props.barcodeValue || slot.product.barcode || ''))" class="max-h-full max-w-full" /></div>
                  <div v-else-if="element.type === 'qrcode'" class="flex h-full w-full items-center justify-center"><canvas :ref="node => renderQr(node as Element, element.props.binding ? fieldValue(element, slot.product) : (element.props.qrValue || ''))" class="max-h-full max-w-full" /></div>
                  <img v-else-if="element.type === 'image' && element.props.url" :src="element.props.url" alt="" class="h-full w-full object-contain">
                </div>
              </template>
            </div>
          </div>
        </div>
        <p class="mt-2 text-xs text-slate-500 print:hidden">{{ printableSlotCount }} posisi dicetak · {{ skippedPositions.length }} posisi dilewati. Posisi yang dilewati tetap kosong dan tidak menggeser label berikutnya.</p>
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
  .acn-label-print-root .label-sheet-skipped { background: #fff !important; border: 0 !important; }
}
</style>
