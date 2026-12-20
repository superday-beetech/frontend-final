import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { defaultTemplates as defaultTemplatesSource } from './defaultTemplates'
import { printTemplateService } from '../services/printTemplateService'

export interface TemplateBlock {
  id: string
  type: string
  label: string
  props: Record<string, any>
}

export interface TemplateColumn {
  id: string
  blocks: TemplateBlock[]
}

export interface TemplateRow {
  id: string
  columns: TemplateColumn[]
}

export type { DefaultTemplate } from './defaultTemplates'

export const useTemplateStore = defineStore('receipt-designer', () => {
  // ── STATE GLOBAL ──
  const paperSettings = ref({ size: '80mm', width: 80, padding: 10 })
  const zoomLevel = ref(1)
  const isDirty = ref(false)
  const templateName = ref('Struk POS Standar ACN')
  watch(templateName, () => { isDirty.value = true }, { flush: 'sync' })
  watch(paperSettings, () => { isDirty.value = true }, { deep: true, flush: 'sync' })
  const selectedBlock = ref<TemplateBlock | null>(null)
  const isPropertiesPanelOpen = ref(true)

  // ── STATE LAYOUT ──
  const rows = ref<TemplateRow[]>([{ id: 'row-1', columns: [{ id: 'col-1', blocks: [] }] }])
  watch(rows, () => { isDirty.value = true }, { deep: true, flush: 'sync' })

  // Default template definitions are maintained in one canonical file.
  const activeTemplateId = ref<number | null>(null)
  const presets = defaultTemplatesSource

  // ── AVAILABLE BLOCKS ──
  const availableBlocks = [
    { type: 'company', label: 'Company Info', category: 'Header & Company' },
    { type: 'logo', label: 'Logo / Image', category: 'Header & Company' },
    { type: 'divider', label: 'Divider Line', category: 'Header & Company' },
    { type: 'sale_info', label: 'Sale Info', category: 'Sale & Customer' },
    { type: 'customer', label: 'Customer Info', category: 'Sale & Customer' },
    { type: 'items_table', label: 'Items Table', category: 'Items & Totals' },
    { type: 'totals', label: 'Totals', category: 'Items & Totals' },
    { type: 'barcode', label: 'Barcode', category: 'Footer & Media' },
    { type: 'qr_code', label: 'QR Code', category: 'Footer & Media' },
    { type: 'spacer', label: 'Spacer', category: 'Footer & Media' },
    { type: 'text', label: 'Custom Text', category: 'Footer & Media' },
  ]

  const paperWidthPx = computed(() => paperSettings.value.width * 3.7795275591)

  // ── ACTIONS: GLOBAL ──
  function setPaperSize(size: string) {
    if (paperSettings.value.size !== size) activeTemplateId.value = null
    paperSettings.value.size = size
    if (size === '58mm') paperSettings.value.width = 58
    if (size === '80mm') paperSettings.value.width = 80
    if (size === 'A4') paperSettings.value.width = 210
    if (size === 'Label') paperSettings.value.width = 100
    isDirty.value = true
  }

  function markDirty() {
    isDirty.value = true
  }

  function setZoom(level: number) {
    zoomLevel.value = Math.min(Math.max(level, 0.5), 2)
  }

  function togglePropertiesPanel() {
    isPropertiesPanelOpen.value = !isPropertiesPanelOpen.value
  }

  // ── ACTIONS: BLOCK ──
  function selectBlock(block: TemplateBlock | null) {
    selectedBlock.value = block
    if (block) isPropertiesPanelOpen.value = true
  }

  function addBlock(rowId: string, colId: string, type: string, label: string) {
    const row = rows.value.find((r) => r.id === rowId)
    const col = row?.columns.find((c) => c.id === colId)
    if (col) {
      const defaults: Record<string, any> = {
        align: 'left',
        bold: false,
        fontSize: 13,
        fontFamily: 'monospace',
      }
      if (type === 'divider') defaults.style = 'solid'
      if (type === 'spacer') defaults.height = 20
      if (type === 'logo') {
        defaults.url = ''
        defaults.align = 'center'
      }
      if (type === 'barcode') defaults.value = ''
      if (type === 'qr_code') defaults.value = 'https://example.com'

      col.blocks.push({ id: `b-${Date.now()}-${Math.random().toString(36).slice(2)}`, type, label, props: defaults })
      isDirty.value = true
    }
  }

  function removeBlock(blockId: string) {
    for (const row of rows.value) {
      for (const col of row.columns) {
        const idx = col.blocks.findIndex((b) => b.id === blockId)
        if (idx !== -1) {
          col.blocks.splice(idx, 1)
          if (selectedBlock.value?.id === blockId) selectedBlock.value = null
          isDirty.value = true
          return
        }
      }
    }
  }

  function moveBlock(blockId: string, sourceRowId: string, sourceColId: string, targetRowId: string, targetColId: string) {
    if (sourceRowId === targetRowId && sourceColId === targetColId) return
    const sRow = rows.value.find((r) => r.id === sourceRowId)
    const sCol = sRow?.columns.find((c) => c.id === sourceColId)
    if (!sCol) return
    const idx = sCol.blocks.findIndex((b) => b.id === blockId)
    if (idx === -1) return
    const [moved] = sCol.blocks.splice(idx, 1)

    const tRow = rows.value.find((r) => r.id === targetRowId)
    const tCol = tRow?.columns.find((c) => c.id === targetColId)
    if (!tCol) {
      sCol.blocks.splice(idx, 0, moved)
      return
    }
    tCol.blocks.push(moved)
    isDirty.value = true
  }

  // ── ACTIONS: ROW & COLUMN ──
  function setRowColumns(rowId: string, columnCount: number) {
    const row = rows.value.find((r) => r.id === rowId)
    if (!row || row.columns.length === columnCount) return

    if (columnCount > row.columns.length) {
      for (let i = row.columns.length; i < columnCount; i++) {
        row.columns.push({ id: `col-${Date.now()}-${i}`, blocks: [] })
      }
    } else {
      const removed = row.columns.splice(columnCount)
      const firstCol = row.columns[0]
      removed.forEach((col) => {
        if (col.blocks.length > 0) firstCol.blocks.push(...col.blocks)
      })
    }
    isDirty.value = true
  }

  function addRow() {
    rows.value.push({ id: `row-${Date.now()}`, columns: [{ id: `col-${Date.now()}`, blocks: [] }] })
    isDirty.value = true
  }

  function removeRow(rowId: string) {
    if (rows.value.length <= 1) return
    rows.value = rows.value.filter((r) => r.id !== rowId)
    isDirty.value = true
  }

  // ── ACTIONS: TEMPLATE (SAVE/LOAD/RESET) ──
  async function saveTemplate(name = templateName.value) {
    const normalizedName = name.trim()
    if (!normalizedName) throw new Error('Nama template wajib diisi.')
    const payload = {
      ...(activeTemplateId.value ? { id: activeTemplateId.value } : {}),
      name: normalizedName,
      type: 'pos' as const,
      paper_type: ({ '58mm': '58mm', '80mm': '80mm', A4: 'a4', Label: 'custom' } as const)[paperSettings.value.size as '58mm' | '80mm' | 'A4' | 'Label'],
      paper_config: { type: paperSettings.value.size === 'A4' ? 'A4' : paperSettings.value.size, width: paperSettings.value.width, padding: paperSettings.value.padding, orientation: 'portrait' },
      design_json: { version: 2, rows: JSON.parse(JSON.stringify(rows.value)), paperSettings: { ...paperSettings.value } },
    }
    const saved = await printTemplateService.save(payload)
    activeTemplateId.value = saved.id
    templateName.value = saved.name
    isDirty.value = false
    return true
  }

  async function loadSavedTemplate() {
    const saved = await printTemplateService.getDefault()
    if (!saved) return false
    const design = saved.design_json
    if (!Array.isArray(design?.rows)) return false
    rows.value = JSON.parse(JSON.stringify(design.rows))
    templateName.value = saved.name
    if (design.paperSettings && typeof design.paperSettings === 'object') {
      paperSettings.value = { ...paperSettings.value, ...design.paperSettings }
    }
    activeTemplateId.value = saved.id
    selectedBlock.value = null
    isDirty.value = false
    return true
  }

  async function loadTemplate(id: number) {
    const saved = await printTemplateService.get(id)
    const design = saved.design_json
    if (!Array.isArray(design?.rows)) return false
    rows.value = JSON.parse(JSON.stringify(design.rows))
    templateName.value = saved.name
    if (design.paperSettings && typeof design.paperSettings === 'object') {
      paperSettings.value = { ...paperSettings.value, ...design.paperSettings }
    } else if (saved.paper_config) {
      const config = saved.paper_config as Record<string, unknown>
      const type = String(config.type || saved.paper_type)
      const width = Number(config.width) || (type === '58mm' ? 58 : type === '80mm' ? 80 : type === 'A4' ? 210 : 100)
      paperSettings.value = { ...paperSettings.value, size: type === 'a4' ? 'A4' : type === 'custom' ? 'Label' : type, width, padding: Number(config.padding) || 3 }
    }
    activeTemplateId.value = saved.organization_id ? saved.id : null
    selectedBlock.value = null
    isDirty.value = false
    return true
  }

  async function makeDefaultTemplate(id: number) {
    const saved = await printTemplateService.setDefault(id)
    activeTemplateId.value = saved.id
    return saved
  }

  function loadDefaultTemplate(id: string) {
    const tpl = presets.find((t) => t.id === id)
    if (!tpl) return false
    rows.value = JSON.parse(JSON.stringify(tpl.rows))
    templateName.value = tpl.name
    activeTemplateId.value = null
    setPaperSize(tpl.paperSize)
    selectedBlock.value = null
    isDirty.value = false
    return true
  }

  function resetTemplate() {
    rows.value = [{ id: `row-${Date.now()}`, columns: [{ id: `col-${Date.now()}`, blocks: [] }] }]
    selectedBlock.value = null
    isDirty.value = true
  }

  return {
    paperSettings,
    templateName,
    zoomLevel,
    isDirty,
    selectedBlock,
    isPropertiesPanelOpen,
    rows,
    presets,
    activeTemplateId,
    availableBlocks,
    paperWidthPx,
    setPaperSize,
    markDirty,
    setZoom,
    togglePropertiesPanel,
    selectBlock,
    addBlock,
    removeBlock,
    moveBlock,
    setRowColumns,
    addRow,
    removeRow,
    saveTemplate,
    loadSavedTemplate,
    loadTemplate,
    makeDefaultTemplate,
    loadDefaultTemplate,
    resetTemplate,
  }
})
