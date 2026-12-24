<script setup lang="ts">
import { ZoomIn, ZoomOut, AlignLeft, AlignCenter, AlignRight, Image as ImageIcon, Trash2 } from '@lucide/vue'
import { useLabelStore, type LabelElement } from '../../stores/useLabelStore'
import { computed, ref } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'

const props = defineProps<{ products?: Array<{ id: number; name: string; sku?: string | null; barcode?: string | null; selling_price?: number | string; unit_name?: string | null }> }>()
const store = useLabelStore()
const printProducts = computed(() => props.products?.length ? props.products : [null])
const activeHorizontalAlignment = computed<'left' | 'center' | 'right' | null>(() => {
  const el = store.selectedElement
  if (!el) return null
  const centerX = Math.round((store.paperWidth - el.width) / 2)
  if (Math.abs(el.x) <= 1) return 'left'
  if (Math.abs(el.x - centerX) <= 1) return 'center'
  if (Math.abs(el.x - (store.paperWidth - el.width)) <= 1) return 'right'
  return null
})
function fieldValue(el: LabelElement, product: { id: number; name: string; sku?: string | null; barcode?: string | null; selling_price?: number | string; unit_name?: string | null } | null): string {
  if (!el.props.binding || !product) return el.props.text || ''
  const key = el.props.binding.replace('product.', '')
  const value = product[key as keyof typeof product]
  if (key === 'selling_price') return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0))
  return value == null || value === '' ? '-' : String(value)
}

// ── Drag & Drop Logic ──
let isDragging = false
let startX = 0
let startY = 0
let initialElX = 0
let initialElY = 0
const alignmentGuides = ref<{ x: number | null; y: number | null }>({ x: null, y: null })
const snapThreshold = 6

// Resize state is transient: only the selected element is mutated; no history
// snapshots or per-pointer-event objects are retained.
const resizeMode = ref<'scale' | 'manual'>('scale')
const lockAspectRatio = ref(true)
const resizeHandles = [
  { id: 'nw', cursor: 'nwse-resize' }, { id: 'n', cursor: 'ns-resize' },
  { id: 'ne', cursor: 'nesw-resize' }, { id: 'e', cursor: 'ew-resize' },
  { id: 'se', cursor: 'nwse-resize' }, { id: 's', cursor: 'ns-resize' },
  { id: 'sw', cursor: 'nesw-resize' }, { id: 'w', cursor: 'ew-resize' },
] as const
type ResizeHandle = typeof resizeHandles[number]['id']
let isResizing = false
let resizeStartX = 0
let resizeStartY = 0
let resizeStartWidth = 0
let resizeStartHeight = 0
let resizeStartLeft = 0
let resizeStartTop = 0
let resizeStartFontSize = 12
let resizingElement: LabelElement | null = null
let activeResizeHandle: ResizeHandle | null = null

function startResize(event: MouseEvent, el: LabelElement, handle: ResizeHandle) {
  event.stopPropagation()
  store.selectElement(el.id)
  isResizing = true
  resizingElement = el
  activeResizeHandle = handle
  resizeStartX = event.clientX
  resizeStartY = event.clientY
  resizeStartWidth = el.width
  resizeStartHeight = el.height
  resizeStartLeft = el.x
  resizeStartTop = el.y
  resizeStartFontSize = Number(el.props.fontSize) || 12
  window.addEventListener('mousemove', onResize)
  window.addEventListener('mouseup', stopResize)
}

function onResize(event: MouseEvent) {
  if (!isResizing || !resizingElement || !activeResizeHandle) return
  const el = resizingElement
  const dx = (event.clientX - resizeStartX) / store.zoom
  const dy = (event.clientY - resizeStartY) / store.zoom
  const handle = activeResizeHandle
  const west = handle.includes('w')
  const east = handle.includes('e')
  const north = handle.includes('n')
  const south = handle.includes('s')

  let width = resizeStartWidth + (east ? dx : west ? -dx : 0)
  let height = resizeStartHeight + (south ? dy : north ? -dy : 0)
  width = Math.max(8, width)
  height = Math.max(8, height)

  if (lockAspectRatio.value) {
    const ratio = resizeStartWidth / Math.max(1, resizeStartHeight)
    const widthChanged = east || west
    const heightChanged = north || south
    if (widthChanged && heightChanged) {
      const scaleX = width / resizeStartWidth
      const scaleY = height / resizeStartHeight
      const scale = Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY
      width = resizeStartWidth * scale
      height = resizeStartHeight * scale
    } else if (widthChanged) {
      height = width / ratio
    } else if (heightChanged) {
      width = height * ratio
    }
  }

  width = Math.round(width)
  height = Math.round(height)
  el.width = width
  el.height = height
  el.x = Math.round(west ? resizeStartLeft + resizeStartWidth - width : resizeStartLeft)
  el.y = Math.round(north ? resizeStartTop + resizeStartHeight - height : resizeStartTop)

  if (resizeMode.value === 'scale' && el.type === 'text') {
    const scaleX = width / Math.max(1, resizeStartWidth)
    const scaleY = height / Math.max(1, resizeStartHeight)
    const fontScale = lockAspectRatio.value ? (east || west || north || south ? Math.sqrt(scaleX * scaleY) : 1) : Math.sqrt(scaleX * scaleY)
    el.props.fontSize = Math.max(4, Math.min(300, Math.round(resizeStartFontSize * fontScale * 10) / 10))
  }
}

function stopResize() {
  isResizing = false
  resizingElement = null
  activeResizeHandle = null
  window.removeEventListener('mousemove', onResize)
  window.removeEventListener('mouseup', stopResize)
}


function findSnap(position: number, candidates: number[]) {
  const nearest = candidates.reduce<{ value: number; distance: number } | null>((best, value) => {
    const distance = Math.abs(position - value)
    return distance <= snapThreshold / store.zoom && (!best || distance < best.distance) ? { value, distance } : best
  }, null)
  return nearest?.value ?? position
}

function startDrag(event: MouseEvent, el: LabelElement) {
  store.selectElement(el.id)
  isDragging = true
  startX = event.clientX
  startY = event.clientY
  initialElX = el.x
  initialElY = el.y

  window.addEventListener('mousemove', onDrag)
  window.addEventListener('mouseup', stopDrag)
}

function onDrag(event: MouseEvent) {
  if (!isDragging || !store.selectedElement) return
  const dx = (event.clientX - startX) / store.zoom
  const dy = (event.clientY - startY) / store.zoom

  const el = store.selectedElement
  const x = Math.round(initialElX + dx)
  const y = Math.round(initialElY + dy)
  const centerX = Math.round((store.paperWidth - el.width) / 2)
  const centerY = Math.round((store.paperHeight - el.height) / 2)
  const xCandidates = [0, centerX, store.paperWidth - el.width]
  const yCandidates = [0, centerY, store.paperHeight - el.height]
  const snappedX = findSnap(x, xCandidates)
  const snappedY = findSnap(y, yCandidates)
  alignmentGuides.value = {
    x: snappedX !== x ? (snappedX === 0 ? 0 : snappedX === store.paperWidth - el.width ? store.paperWidth : Math.round(store.paperWidth / 2)) : null,
    y: snappedY !== y ? (snappedY === 0 ? 0 : snappedY === store.paperHeight - el.height ? store.paperHeight : Math.round(store.paperHeight / 2)) : null,
  }
  el.x = Math.max(0, Math.min(store.paperWidth - el.width, snappedX))
  el.y = Math.max(0, Math.min(store.paperHeight - el.height, snappedY))
}

function stopDrag() {
  isDragging = false
  alignmentGuides.value = { x: null, y: null }
  window.removeEventListener('mousemove', onDrag)
  window.removeEventListener('mouseup', stopDrag)
}

// ── Alignment & Rotate ──
function alignElement(position: 'left' | 'center' | 'right') {
  if (!store.selectedElement) return
  const el = store.selectedElement
  if (position === 'left') el.x = 0
  if (position === 'center') el.x = Math.round((store.paperWidth - el.width) / 2)
  if (position === 'right') el.x = store.paperWidth - el.width
}

// ── Barcode & QR Render ──
function renderBarcode(canvas: HTMLCanvasElement | null, value: string) {
  if (!canvas) return
  try {
    JsBarcode(canvas, value || '1234567890', { format: 'CODE128', displayValue: false, height: 40, width: 1.5 })
  } catch {
    /* ignore */
  }
}
async function renderQRCode(canvas: HTMLCanvasElement | null, value: string) {
  if (!canvas) return
  try {
    await QRCode.toCanvas(canvas, value || 'https://example.com', { width: 80, margin: 0 })
  } catch {
    /* ignore */
  }
}
</script>

<template>
  <div class="relative flex flex-1 flex-col overflow-hidden bg-slate-200">
    <!-- Toolbar Desain (Atas) -->
    <div class="border-b border-slate-300 bg-white p-2 flex items-center justify-between shadow-sm z-10">
      <div class="flex items-center gap-2 bg-slate-100 rounded px-2 py-1 border border-slate-200">
        <span class="text-xs font-bold text-slate-500 mr-2">ZOOM</span>
        <button @click="store.changeZoom(-0.1)" class="p-1 hover:bg-white rounded"><ZoomOut class="w-3.5 h-3.5" /></button>
        <input type="range" min="0.5" max="2" step="0.1" v-model.number="store.zoom" class="w-24" />
        <button @click="store.changeZoom(0.1)" class="p-1 hover:bg-white rounded"><ZoomIn class="w-3.5 h-3.5" /></button>
        <span class="text-xs w-10 text-right">{{ Math.round(store.zoom * 100) }}%</span>
      </div>

      <div class="flex items-center gap-2" v-if="store.selectedElement">
        <span class="text-xs font-bold text-slate-500">RESIZE:</span>
        <button @click="resizeMode = 'scale'" :aria-pressed="resizeMode === 'scale'" :class="resizeMode === 'scale' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-600'" class="px-2 py-1 border rounded text-[11px] font-medium">Scale</button>
        <button @click="resizeMode = 'manual'" :aria-pressed="resizeMode === 'manual'" :class="resizeMode === 'manual' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-600'" class="px-2 py-1 border rounded text-[11px] font-medium">Manual</button>
        <label class="flex items-center gap-1 text-[11px] text-slate-600 select-none">
          <input v-model="lockAspectRatio" type="checkbox" class="rounded border-slate-300" />
          Kunci rasio
        </label>
        <div class="w-px h-5 bg-slate-300 mx-1"></div>
        <span class="text-xs font-bold text-slate-500">ALIGN:</span>
        <button @click="alignElement('left')" title="Rata kiri" :aria-pressed="activeHorizontalAlignment === 'left'" :class="activeHorizontalAlignment === 'left' ? 'border-blue-600 bg-blue-600 text-white shadow-sm' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'" class="p-1.5 border rounded transition-colors">
          <AlignLeft class="w-3.5 h-3.5" />
        </button>
        <button @click="alignElement('center')" title="Rata tengah" :aria-pressed="activeHorizontalAlignment === 'center'" :class="activeHorizontalAlignment === 'center' ? 'border-blue-600 bg-blue-600 text-white shadow-sm' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'" class="p-1.5 border rounded transition-colors">
          <AlignCenter class="w-3.5 h-3.5" />
        </button>
        <button @click="alignElement('right')" title="Rata kanan" :aria-pressed="activeHorizontalAlignment === 'right'" :class="activeHorizontalAlignment === 'right' ? 'border-blue-600 bg-blue-600 text-white shadow-sm' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'" class="p-1.5 border rounded transition-colors">
          <AlignRight class="w-3.5 h-3.5" />
        </button>

        <div class="w-px h-5 bg-slate-300 mx-1"></div>

        <span class="text-xs font-bold text-slate-500">ROTATE:</span>
        <button @click="store.selectedElement.rotation = 0" class="px-2 py-1 bg-white border rounded text-xs hover:bg-slate-50">0°</button>
        <button @click="store.selectedElement.rotation = 90" class="px-2 py-1 bg-white border rounded text-xs hover:bg-slate-50">
          90°
        </button>
        <button @click="store.selectedElement.rotation = 180" class="px-2 py-1 bg-white border rounded text-xs hover:bg-slate-50">
          180°
        </button>
      </div>
    </div>

    <!-- Canvas Area -->
    <div class="flex-1 overflow-auto p-8 flex flex-col items-center justify-center gap-6" @click="store.selectElement(null)">
      <!-- Kertas Label -->
      <template v-for="product in printProducts" :key="product?.id || 'designer-preview'">
      <div
        id="label-print-sheet" class="relative bg-white border-2 border-slate-500 shadow-xl transition-transform duration-200"
        :style="{
          width: `${store.paperWidth}px`,
          height: `${store.paperHeight}px`,
          transform: `scale(${store.zoom})`,
          transformOrigin: 'center center',
          backgroundColor: '#fff',
          backgroundImage: 'linear-gradient(to right, rgba(148,163,184,.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,.22) 1px, transparent 1px), linear-gradient(to right, rgba(100,116,139,.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,.22) 1px, transparent 1px)',
          backgroundSize: '10px 10px, 10px 10px, 50px 50px, 50px 50px',
        }"
        @click.stop
      >
        <!-- Rulers: minor ticks every 10 px, numbered every 50 px -->
        <div class="pointer-events-none absolute -top-6 left-0 h-5 w-full border-b border-slate-400 bg-slate-100/95" :style="{ backgroundImage: 'repeating-linear-gradient(to right, transparent 0, transparent 9px, #94a3b8 9px, #94a3b8 10px), repeating-linear-gradient(to right, transparent 0, transparent 49px, #475569 49px, #475569 50px)' }">
          <span v-for="tick in Math.floor(store.paperWidth / 50) + 1" :key="'x'+tick" class="absolute top-0 text-[8px] leading-none text-slate-600" :style="{ left: `${(tick - 1) * 50 + 2}px` }">{{ (tick - 1) * 50 }}</span>
        </div>
        <div class="pointer-events-none absolute -left-6 top-0 h-full w-5 border-r border-slate-400 bg-slate-100/95" :style="{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 9px, #94a3b8 9px, #94a3b8 10px), repeating-linear-gradient(to bottom, transparent 0, transparent 49px, #475569 49px, #475569 50px)' }">
          <span v-for="tick in Math.floor(store.paperHeight / 50) + 1" :key="'y'+tick" class="absolute left-0 text-[8px] leading-none text-slate-600" :style="{ top: `${(tick - 1) * 50 + 2}px` }">{{ (tick - 1) * 50 }}</span>
        </div>
        <!-- Center reference lines and midpoint targets on the paper edge -->
        <div class="pointer-events-none absolute -top-[5px] left-1/2 z-30 h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-slate-500 bg-white" :class="{ '!border-fuchsia-600 !bg-fuchsia-500 ring-2 ring-fuchsia-200': alignmentGuides.x === Math.round(store.paperWidth / 2) }"></div>
        <div class="pointer-events-none absolute -bottom-[5px] left-1/2 z-30 h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-slate-500 bg-white" :class="{ '!border-fuchsia-600 !bg-fuchsia-500 ring-2 ring-fuchsia-200': alignmentGuides.x === Math.round(store.paperWidth / 2) }"></div>
        <div class="pointer-events-none absolute -left-[5px] top-1/2 z-30 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-slate-500 bg-white" :class="{ '!border-fuchsia-600 !bg-fuchsia-500 ring-2 ring-fuchsia-200': alignmentGuides.y === Math.round(store.paperHeight / 2) }"></div>
        <div class="pointer-events-none absolute -right-[5px] top-1/2 z-30 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-slate-500 bg-white" :class="{ '!border-fuchsia-600 !bg-fuchsia-500 ring-2 ring-fuchsia-200': alignmentGuides.y === Math.round(store.paperHeight / 2) }"></div>
        <div class="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-slate-300/80"></div>
        <div class="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-300/80"></div>
        <!-- Smart guides appear while snapping -->
        <div v-if="alignmentGuides.x !== null" class="pointer-events-none absolute inset-y-0 z-30 border-l border-dashed border-fuchsia-600" :style="{ left: `${alignmentGuides.x}px` }"></div>
        <div v-if="alignmentGuides.y !== null" class="pointer-events-none absolute inset-x-0 z-30 border-t border-dashed border-fuchsia-600" :style="{ top: `${alignmentGuides.y}px` }"></div>
        <!-- Loop Elements -->
        <div
          v-for="el in store.elements"
          :key="el.id"
          @mousedown.prevent="startDrag($event, el)"
          class="absolute cursor-move group border border-transparent hover:border-blue-400"
          :class="{ 'border-blue-500 ring-1 ring-blue-500 z-20 bg-blue-50/20': store.selectedId === el.id }"
          :style="{
            left: `${el.x}px`,
            top: `${el.y}px`,
            width: `${el.width}px`,
            height: `${el.height}px`,
            transform: `rotate(${el.rotation}deg)`,
          }"
        >
          <!-- Teks -->
          <div
            v-if="el.type === 'text'"
            class="w-full h-full flex items-center pointer-events-none"
            :style="{ fontSize: `${el.props.fontSize}px`, fontWeight: el.props.fontWeight, textAlign: el.props.textAlign, justifyContent: el.props.textAlign === 'center' ? 'center' : el.props.textAlign === 'right' ? 'flex-end' : 'flex-start' }"
          >
            {{ fieldValue(el, product) }}
          </div>

          <!-- Barcode -->
          <div v-else-if="el.type === 'barcode'" class="w-full h-full flex items-center justify-center pointer-events-none">
            <canvas
              :ref="(canvas) => renderBarcode(canvas as HTMLCanvasElement, el.props.binding ? fieldValue(el, product) : (el.props.barcodeValue || ''))"
              class="max-w-full max-h-full"
            ></canvas>
          </div>

          <!-- QR Code -->
          <div v-else-if="el.type === 'qrcode'" class="w-full h-full flex items-center justify-center pointer-events-none">
            <canvas
              :ref="(canvas) => renderQRCode(canvas as HTMLCanvasElement, el.props.binding ? fieldValue(el, product) : (el.props.qrValue || ''))"
              class="max-w-full max-h-full"
            ></canvas>
          </div>

          <!-- Gambar -->
          <div
            v-else-if="el.type === 'image'"
            class="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400 pointer-events-none"
          >
            <img v-if="el.props.url" :src="el.props.url" alt="Label image" class="h-full w-full object-contain" />
            <ImageIcon v-else class="w-6 h-6" />
          </div>

          <button
            @click.stop="store.removeElement(el.id)"
            class="absolute -top-3 -right-3 hidden group-hover:flex bg-red-500 text-white rounded-full p-1 shadow-md"
          >
            <Trash2 class="w-3 h-3" />
          </button>

          <!-- Eight lightweight resize handles; rendered only for the selected element. -->
          <template v-if="store.selectedId === el.id">
            <button
              v-for="handle in resizeHandles"
              :key="handle.id"
              type="button"
              :aria-label="`Resize ${handle.id}`"
              @mousedown.stop.prevent="startResize($event, el, handle.id)"
              class="absolute z-40 h-2.5 w-2.5 rounded-sm border border-blue-700 bg-white shadow-sm"
              :class="{
                '-left-1.5 -top-1.5': handle.id === 'nw',
                'left-1/2 -top-1.5 -translate-x-1/2': handle.id === 'n',
                '-right-1.5 -top-1.5': handle.id === 'ne',
                '-right-1.5 top-1/2 -translate-y-1/2': handle.id === 'e',
                '-bottom-1.5 -right-1.5': handle.id === 'se',
                '-bottom-1.5 left-1/2 -translate-x-1/2': handle.id === 's',
                '-bottom-1.5 -left-1.5': handle.id === 'sw',
                '-left-1.5 top-1/2 -translate-y-1/2': handle.id === 'w',
              }"
              :style="{ cursor: handle.cursor }"
            ></button>
          </template>
        </div>
      </div>
      </template>
    </div>
  </div>
</template>
