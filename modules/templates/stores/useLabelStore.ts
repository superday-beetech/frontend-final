import { defineStore } from 'pinia'
import { computed, nextTick, ref, watch } from 'vue'
import { printTemplateService, type PrintTemplate } from '../services/printTemplateService'

export interface LabelElement {
  id: string
  type: 'text' | 'barcode' | 'qrcode' | 'image'
  label: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  props: {
    text?: string
    fontSize?: number
    fontWeight?: string
    textAlign?: 'left' | 'center' | 'right'
    url?: string
    barcodeValue?: string
    qrValue?: string
    binding?: string
  }
}

export const useLabelStore = defineStore('label-designer', () => {
  const elements = ref<LabelElement[]>([
    {
      id: 'el-1', type: 'text', label: 'Nama Perusahaan',
      x: 50, y: 40, width: 200, height: 30, rotation: 0,
      props: { text: 'PT ADI CAKRA NATA', fontSize: 14, fontWeight: 'bold', textAlign: 'center' },
    },
    {
      id: 'el-2', type: 'barcode', label: 'Barcode',
      x: 75, y: 80, width: 150, height: 50, rotation: 0,
      props: { barcodeValue: '1234567890', binding: 'product.barcode' },
    },
    {
      id: 'el-3', type: 'text', label: 'Harga',
      x: 125, y: 140, width: 80, height: 20, rotation: 0,
      props: { text: 'Rp 0', fontSize: 12, fontWeight: 'normal', textAlign: 'center', binding: 'product.selling_price' },
    },
    ,{
      id: 'el-4', type: 'text', label: 'Nama Produk',
      x: 50, y: 165, width: 200, height: 24, rotation: 0,
      props: { text: 'Nama Produk', fontSize: 13, fontWeight: 'bold', textAlign: 'center', binding: 'product.name' },
    },
  ])
  const paperPresets = [
    { label: 'Label 100 × 100 mm', width: 378, height: 378 },
    { label: 'Label 100 × 150 mm', width: 378, height: 567 },
    { label: 'Thermal 80 mm', width: 302, height: 600 },
    { label: 'A4 (Portrait)', width: 794, height: 1123 },
  ]
  const selectedId = ref<string | null>(null)
  const templateName = ref('Label Produk ACN')
  const activeTemplateId = ref<number | null>(null)
  const isDirty = ref(false)
  const isHydrating = ref(false)
  const zoom = ref(1)
  const paperWidth = ref(350)
  const paperHeight = ref(200)
  const selectedElement = computed(() => elements.value.find((el) => el.id === selectedId.value) || null)

  watch([elements, paperWidth, paperHeight, templateName], () => { if (!isHydrating.value) isDirty.value = true }, { deep: true })

  function addElement(type: string, label: string, binding?: string) {
    const newEl: LabelElement = {
      id: `el-${Date.now()}`, type: type as LabelElement['type'], label,
      x: 20, y: 20, width: 120, height: 40, rotation: 0,
      props: { text: label, fontSize: 12, fontWeight: 'normal', textAlign: 'left', barcodeValue: '', qrValue: '', url: '', ...(binding ? { binding } : {}) },
    }
    elements.value.push(newEl)
    selectedId.value = newEl.id
  }

  function removeElement(id: string) {
    elements.value = elements.value.filter((el) => el.id !== id)
    if (selectedId.value === id) selectedId.value = null
  }

  function selectElement(id: string | null) { selectedId.value = id }
  function changeZoom(amount: number) { zoom.value = Math.min(Math.max(zoom.value + amount, 0.5), 2) }
  function setPaperSize(width: number, height: number) {
    paperWidth.value = Math.max(1, Math.min(3000, Math.round(width)))
    paperHeight.value = Math.max(1, Math.min(3000, Math.round(height)))
  }

  async function saveTemplate(): Promise<PrintTemplate> {
    const name = templateName.value.trim()
    if (!name) throw new Error('Nama template label wajib diisi.')
    const saved = await printTemplateService.save({
      ...(activeTemplateId.value ? { id: activeTemplateId.value } : {}),
      name,
      type: 'label',
      paper_type: 'custom',
      paper_config: { type: 'custom', width: paperWidth.value, height: paperHeight.value, unit: 'px', orientation: 'portrait' },
      design_json: {
        version: 1,
        elements: JSON.parse(JSON.stringify(elements.value)),
        paperSettings: { width: paperWidth.value, height: paperHeight.value, unit: 'px' },
      },
    })
    activeTemplateId.value = saved.id
    isDirty.value = false
    return saved
  }

  async function loadTemplate(id: number): Promise<boolean> {
    const saved = await printTemplateService.get(id)
    const design = saved.design_json as Record<string, any>
    if (saved.type !== 'label' || !Array.isArray(design?.elements)) return false
    isHydrating.value = true
    elements.value = JSON.parse(JSON.stringify(design.elements)) as LabelElement[]
    const settings = design.paperSettings || saved.paper_config || {}
    paperWidth.value = Number(settings.width) || 378
    paperHeight.value = Number(settings.height) || 567
    templateName.value = saved.name
    await nextTick()
    isHydrating.value = false
    activeTemplateId.value = saved.organization_id ? saved.id : null
    selectedId.value = null
    isDirty.value = false
    return true
  }

  async function listTemplates(): Promise<PrintTemplate[]> {
    return printTemplateService.list('label')
  }

  function reset() {
    elements.value = []
    selectedId.value = null
    activeTemplateId.value = null
    isDirty.value = true
  }

  return {
    elements, selectedId, selectedElement, zoom, paperWidth, paperHeight, paperPresets,
    templateName, activeTemplateId, isDirty,
    addElement, removeElement, selectElement, changeZoom, setPaperSize,
    saveTemplate, loadTemplate, listTemplates, reset,
  }
})
