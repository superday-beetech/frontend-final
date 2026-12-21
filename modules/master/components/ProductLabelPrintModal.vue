<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import BaseModal from '@/shared/components/ui/overlay/BaseModal.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import productService, { type Product } from '@/modules/master/services/productService'
import { printTemplateService, type PrintTemplate } from '@/modules/templates/services/printTemplateService'
import type { LabelElement } from '@/modules/templates/stores/useLabelStore'
import { formatCurrency } from '@/modules/sales/utils/format'
import { useToast } from '@/shared/composables/useToast'

const props = defineProps<{ productIds: number[] }>()
const emit = defineEmits<{ close: [] }>()
const toast = useToast()
const products = ref<Product[]>([])
const templates = ref<PrintTemplate[]>([])
const templateId = ref<number | ''>('')
const elements = ref<LabelElement[]>([])
const paperWidth = ref(378)
const paperHeight = ref(567)
const quantity = ref(1)
const loading = ref(true)
const error = ref('')
const selectedTemplate = computed(() => templates.value.find(item => item.id === Number(templateId.value)) ?? null)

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
  void QRCode.toCanvas(canvas, value, { width: 100, margin: 0 }).catch(() => undefined)
}
async function loadTemplate(id: number): Promise<void> {
  const template = await printTemplateService.get(id)
  if (template.type !== 'label' || !Array.isArray(template.design_json?.elements)) throw new Error('Format template label tidak valid.')
  elements.value = template.design_json.elements as LabelElement[]
  const settings = template.design_json.paperSettings ?? template.paper_config ?? {}
  paperWidth.value = Number(settings.width) || 378
  paperHeight.value = Number(settings.height) || 567
}
async function initialize(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [available, details] = await Promise.all([
      printTemplateService.list('label'),
      Promise.all(props.productIds.map(async id => {
        const response = await productService.getById(id)
        if (response.data.error || !response.data.data) throw new Error(response.data.message || 'Gagal memuat produk.')
        return response.data.data
      })),
    ])
    templates.value = available.filter(item => Boolean(item.is_active) && item.type === 'label')
    products.value = details
    const preferred = templates.value.find(item => Boolean(item.is_default)) ?? templates.value[0]
    if (preferred) {
      templateId.value = preferred.id
      await loadTemplate(preferred.id)
    } else {
      error.value = 'Belum ada template label aktif. Buat dan simpan template melalui menu Templates → Label.'
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal menyiapkan preview label.'
    toast.error(error.value)
  } finally { loading.value = false }
}
watch(templateId, async id => {
  if (!id) return
  try { await loadTemplate(Number(id)) }
  catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Gagal memuat template label.') }
})
onMounted(() => { void initialize() })
function printLabels(): void {
  if (!elements.value.length || !products.value.length) return
  window.print()
}
</script>

<template>
  <BaseModal :open="true" title="Preview & Cetak Label Produk" max-width="full" centered :scrollable="true" @close="emit('close')">
    <div class="space-y-4">
      <div class="flex flex-wrap items-end gap-3 print:hidden">
        <label class="min-w-64 flex-1 text-xs font-medium text-slate-600">Template Label
          <select v-model="templateId" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">Pilih template</option>
            <option v-for="item in templates" :key="item.id" :value="item.id">{{ item.name }}{{ item.is_default ? ' (Default)' : '' }}</option>
          </select>
        </label>
        <label class="w-28 text-xs font-medium text-slate-600">Jumlah / produk
          <input v-model.number="quantity" type="number" min="1" max="500" class="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm">
        </label>
        <div class="text-sm text-slate-500">{{ products.length }} produk · {{ products.length * Math.max(1, Math.min(500, Number(quantity) || 1)) }} label</div>
        <BaseButton :disabled="loading || !elements.length || !products.length" @click="printLabels">Cetak Label</BaseButton>
      </div>
      <div v-if="loading" class="py-12 text-center text-sm text-slate-500">Menyiapkan data produk dan template...</div>
      <div v-else-if="error" class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{{ error }}</div>
      <div v-else class="rounded-lg bg-slate-100 p-4">
        <p class="mb-3 text-xs text-slate-500 print:hidden">Preview menggunakan ukuran desain tersimpan ({{ paperWidth }} × {{ paperHeight }} px). Setiap produk dicetak sesuai jumlah yang ditentukan.</p>
        <div class="flex flex-wrap items-start justify-center gap-4">
          <template v-for="product in products" :key="product.id">
            <div v-for="copy in Math.max(1, Math.min(500, Number(quantity) || 1))" :key="product.id + '-' + copy" class="label-sheet relative shrink-0 overflow-hidden bg-white" :style="{ width: paperWidth + 'px', height: paperHeight + 'px' }">
              <div v-for="element in elements" :key="element.id" class="absolute overflow-hidden" :style="{ left: element.x + 'px', top: element.y + 'px', width: element.width + 'px', height: element.height + 'px', transform: 'rotate(' + element.rotation + 'deg)' }">
                <div v-if="element.type === 'text'" class="flex h-full w-full items-center" :style="{ fontSize: (element.props.fontSize || 12) + 'px', fontWeight: element.props.fontWeight || 'normal', textAlign: element.props.textAlign || 'left' }">{{ fieldValue(element, product) }}</div>
                <div v-else-if="element.type === 'barcode'" class="flex h-full w-full items-center justify-center"><canvas :ref="node => renderBarcode(node as Element, element.props.binding ? fieldValue(element, product) : (element.props.barcodeValue || product.barcode || ''))" class="max-h-full max-w-full" /></div>
                <div v-else-if="element.type === 'qrcode'" class="flex h-full w-full items-center justify-center"><canvas :ref="node => renderQr(node as Element, element.props.binding ? fieldValue(element, product) : (element.props.qrValue || ''))" class="max-h-full max-w-full" /></div>
                <img v-else-if="element.type === 'image' && element.props.url" :src="element.props.url" alt="" class="h-full w-full object-contain">
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
    <template #footer>
      <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm" @click="emit('close')">Tutup</button>
      <BaseButton :disabled="loading || !elements.length || !products.length" @click="printLabels">Cetak Label</BaseButton>
    </template>
  </BaseModal>
</template>

<style>
@media print {
  @page { margin: 0; }
  body * { visibility: hidden !important; }
  .label-sheet, .label-sheet * { visibility: visible !important; }
  .label-sheet { position: relative !important; display: block !important; margin: 0 !important; page-break-after: always !important; break-after: page !important; box-shadow: none !important; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}
</style>
