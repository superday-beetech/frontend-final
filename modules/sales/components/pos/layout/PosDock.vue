<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { DockEdge } from '../../../composables/ui/usePosDock.ts'
import type { DockItem } from '../../../composables/menu/usePosMenus.ts'
import PosIcon from '../shared/PosIcon.vue'

type DockPosition = DockEdge | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
type Corner = Exclude<DockPosition, DockEdge>

/* ================================================================== */
/* Props & emits                                                       */
/* ================================================================== */

interface Props {
  open: boolean
  edge: DockEdge
  offset: number
  items?: DockItem[]
  position?: DockPosition
  disabled?: boolean
  closeOnOutside?: boolean
  closeOnEscape?: boolean
  snapThreshold?: number
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  position: undefined,
  disabled: false,
  closeOnOutside: true,
  closeOnEscape: true,
  snapThreshold: 8,
})

const emit = defineEmits<{
  (e: 'toggle'): void
  (e: 'move', edge: DockEdge, offset: number): void
  (e: 'move:corner', corner: Corner): void
  (e: 'action', item: DockItem): void
  (e: 'close'): void
  (e: 'open'): void
}>()

/* ================================================================== */
/* Refs & device detection                                             */
/* ================================================================== */

const rootEl = ref<HTMLElement | null>(null)
const panelEl = ref<HTMLElement | null>(null)
const handleEl = ref<HTMLElement | null>(null)
const collapsed = ref(false)
const hovered = ref(false)

/** Deteksi perangkat touch (HP/tablet) — tidak ada hover. */
const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)

const isVerticalEdge = computed(() => props.edge === 'left' || props.edge === 'right')
const currentPosition = computed<DockPosition>(() => props.position ?? props.edge)
const isCorner = computed(() => String(currentPosition.value).includes('-'))

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/* ================================================================== */
/* Geometry                                                            */
/* ================================================================== */

const dockStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    position: 'fixed',
    zIndex: '9999',
    touchAction: 'none',
  }

  // Jika sedang di pojok
  if (props.position && String(props.position).includes('-')) {
    const pos = props.position as Corner
    const isTop = pos.startsWith('top')
    const isLeft = pos.endsWith('left')

    style.top = isTop ? '0' : 'auto'
    style.bottom = isTop ? 'auto' : '0'
    style.left = isLeft ? '0' : 'auto'
    style.right = isLeft ? 'auto' : '0'

    // Pastikan transform tidak mengganggu posisi
    style.transform = 'none'
    return style
  }

  // Tepi biasa
  const pct = `${clamp(props.offset, 0, 100)}%`
  switch (props.edge) {
    case 'left':
      style.left = '0'
      style.top = pct
      style.transform = 'translateY(-50%)'
      break
    case 'right':
      style.right = '0'
      style.top = pct
      style.transform = 'translateY(-50%)'
      break
    case 'top':
      style.top = '0'
      style.left = pct
      style.transform = 'translateX(-50%)'
      break
    case 'bottom':
      style.bottom = '0'
      style.left = pct
      style.transform = 'translateX(-50%)'
      break
  }
  return style
})

const panelStyle = computed<Record<string, string>>(() => {
  const base: Record<string, string> = { position: 'absolute' }
  const offset = '8px'

  if (props.position && String(props.position).includes('-')) {
    const pos = props.position as Corner
    const isTop = pos.startsWith('top')
    const isLeft = pos.endsWith('left')
    base.top = isTop ? '100%' : 'auto'
    base.bottom = isTop ? 'auto' : '100%'
    base.left = isLeft ? '100%' : 'auto'
    base.right = isLeft ? 'auto' : '100%'
    base.marginTop = isTop ? offset : '0'
    base.marginBottom = isTop ? '0' : offset
    base.marginLeft = isLeft ? offset : '0'
    base.marginRight = isLeft ? '0' : offset
    return base
  }

  switch (props.edge) {
    case 'left':
      Object.assign(base, { left: '100%', top: '50%', transform: 'translateY(-50%)', marginLeft: offset })
      break
    case 'right':
      Object.assign(base, { right: '100%', top: '50%', transform: 'translateY(-50%)', marginRight: offset })
      break
    case 'top':
      Object.assign(base, { top: '100%', left: '50%', transform: 'translateX(-50%)', marginTop: offset })
      break
    case 'bottom':
      Object.assign(base, { bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: offset })
      break
  }
  return base
})

/* ================================================================== */
/* Collapse / expand                                                   */
/* ================================================================== */

const isCollapsed = computed(() => {
  if (isTouch) return collapsed.value && !props.open
  return collapsed.value && !hovered.value
})

const handleStyle = computed<Record<string, string>>(() => {
  // Efek Kaca (Glassmorphism)
  const glassBg = 'rgba(255, 255, 255, 0.75)'
  const glassBorder = '1px solid rgba(255, 255, 255, 0.9)'
  const glassShadow = '0 4px 12px rgba(0, 0, 0, 0.1)'
  const glassBlur = 'blur(8px)'

  if (isCollapsed.value) {
    const pos = props.position
    const isCornerPos = pos && String(pos).includes('-')
    const isVertical = isVerticalEdge.value

    if (isCornerPos) {
      const isTop = pos!.startsWith('top')
      const isLeft = pos!.endsWith('left')

      // ⬇️ KETIK EKSPLISIT Record<string, string>
      const cornerStyle: Record<string, string> = {
        width: '32px',
        height: '32px',
        borderRadius: isTop && isLeft ? '0 0 100% 0' : isTop && !isLeft ? '0 0 0 100%' : !isTop && isLeft ? '0 100% 0 0' : '100% 0 0 0',
        background: glassBg,
        border: glassBorder,
        boxShadow: glassShadow,
        backdropFilter: glassBlur,
        WebkitBackdropFilter: glassBlur,
        opacity: '1',
        transform: 'scale(1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }
      return cornerStyle
    }

    // Tepi tengah
    const edgeStyle: Record<string, string> = {
      width: isVertical ? '10px' : '48px',
      height: isVertical ? '48px' : '10px',
      borderRadius: isVertical
        ? props.edge === 'left'
          ? '0 8px 8px 0'
          : '8px 0 0 8px'
        : props.edge === 'top'
          ? '0 0 8px 8px'
          : '8px 8px 0 0',
      background: glassBg,
      border: glassBorder,
      boxShadow: glassShadow,
      backdropFilter: glassBlur,
      WebkitBackdropFilter: glassBlur,
      opacity: '1',
      transform: 'scale(1)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }
    return edgeStyle
  }

  // Handle normal
  const normalStyle: Record<string, string> = {
    width: '44px',
    height: '44px',
    borderRadius: '12px',
    background: glassBg,
    border: glassBorder,
    boxShadow: glassShadow,
    backdropFilter: glassBlur,
    WebkitBackdropFilter: glassBlur,
    opacity: '1',
    transform: 'scale(1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  }
  return normalStyle
})

/* ================================================================== */
/* Drag + snap                                                         */
/* ================================================================== */

const dragging = ref(false)
const snapPreview = ref<Corner | null>(null)

const dragState = {
  pointerId: -1,
  startX: 0,
  startY: 0,
  moved: false,
  raf: 0,
  pendingX: 0,
  pendingY: 0,
  lastOffset: 0,
  lastCorner: null as Corner | null,
}

const DRAG_THRESHOLD = 4
const EDGE_HOLD_ZONE = 64

const activeEdge = ref<DockEdge>(props.edge)

function scheduleFrame(fn: () => void): void {
  if (dragState.raf) cancelAnimationFrame(dragState.raf)
  dragState.raf = requestAnimationFrame(() => {
    dragState.raf = 0
    fn()
  })
}

function distancesToEdges(clientX: number, clientY: number) {
  const w = window.innerWidth
  const h = window.innerHeight
  return {
    left: clientX,
    right: w - clientX,
    top: clientY,
    bottom: h - clientY,
  }
}

function detectNearestEdge(clientX: number, clientY: number): DockEdge | null {
  const d = distancesToEdges(clientX, clientY)
  const min = Math.min(d.left, d.right, d.top, d.bottom)
  if (min > EDGE_HOLD_ZONE) return null
  if (min === d.left) return 'left'
  if (min === d.right) return 'right'
  if (min === d.top) return 'top'
  return 'bottom'
}

function offsetForEdge(edge: DockEdge, clientX: number, clientY: number): number {
  if (edge === 'left' || edge === 'right') {
    return clamp((clientY / Math.max(1, window.innerHeight)) * 100, 0, 100)
  }
  return clamp((clientX / Math.max(1, window.innerWidth)) * 100, 0, 100)
}

/* ================================================================== */
/* Pointer handlers                                                    */
/* ================================================================== */

function onPointerDown(e: PointerEvent): void {
  if (props.disabled || e.button !== 0) return
  if (!handleEl.value) return

  collapsed.value = false
  hovered.value = true

  dragState.pointerId = e.pointerId
  dragState.startX = e.clientX
  dragState.startY = e.clientY
  dragState.moved = false
  dragState.lastOffset = props.offset
  dragState.lastCorner = null
  dragging.value = true

  try {
    handleEl.value.setPointerCapture(e.pointerId)
  } catch {
    /* Safari fallback */
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
}

function onPointerMove(e: PointerEvent): void {
  if (!dragging.value || e.pointerId !== dragState.pointerId) return

  const dx = e.clientX - dragState.startX
  const dy = e.clientY - dragState.startY
  if (!dragState.moved) {
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    dragState.moved = true
  }

  dragState.pendingX = e.clientX
  dragState.pendingY = e.clientY

  scheduleFrame(() => {
    const x = dragState.pendingX
    const y = dragState.pendingY

    const nearest = detectNearestEdge(x, y)
    const edge = nearest ?? activeEdge.value
    activeEdge.value = edge

    const raw = offsetForEdge(edge, x, y)
    snapPreview.value = null // preview dihapus agar bersih, atau hitung pojok di sini jika perlu
    dragState.lastOffset = clamp(raw, 8, 92)

    emit('move', edge, dragState.lastOffset)
  })
}

function onPointerUp(e: PointerEvent): void {
  if (!dragging.value || e.pointerId !== dragState.pointerId) return

  dragging.value = false
  dragState.pointerId = -1
  if (dragState.raf) {
    cancelAnimationFrame(dragState.raf)
    dragState.raf = 0
  }

  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)

  try {
    handleEl.value?.releasePointerCapture(e.pointerId)
  } catch {
    /* ignore */
  }

  const wasDrag = dragState.moved
  dragState.moved = false

  if (wasDrag) {
    const x = e.clientX
    const y = e.clientY
    const nearest = detectNearestEdge(x, y)
    const edge = nearest ?? activeEdge.value
    const raw = offsetForEdge(edge, x, y)

    // Deteksi pojok layar dengan toleransi 80px
    const ZONE = 80
    const w = window.innerWidth
    const h = window.innerHeight
    let corner: Corner | null = null
    if (x <= ZONE && y <= ZONE) corner = 'top-left'
    else if (x >= w - ZONE && y <= ZONE) corner = 'top-right'
    else if (x <= ZONE && y >= h - ZONE) corner = 'bottom-left'
    else if (x >= w - ZONE && y >= h - ZONE) corner = 'bottom-right'

    collapsed.value = nearest !== null

    if (!isTouch) {
      const rect = rootEl.value?.getBoundingClientRect()
      const stillOver = !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
      hovered.value = stillOver
    } else {
      hovered.value = false
    }

    if (corner) {
      emit('move:corner', corner)
    } else {
      emit('move', edge, clamp(raw, 8, 92))
    }
  } else {
    emit('toggle')
    if (isTouch) {
      collapsed.value = false
      hovered.value = true
    } else {
      hovered.value = true
    }
  }

  snapPreview.value = null
}

/* ================================================================== */
/* Keyboard a11y                                                       */
/* ================================================================== */

function onHandleKeydown(e: KeyboardEvent): void {
  if (props.disabled) return
  const vertical = isVerticalEdge.value
  const step = e.shiftKey ? 10 : 2
  let handled = false

  switch (e.key) {
    case 'Enter':
    case ' ':
      emit('toggle')
      handled = true
      break
    case 'ArrowUp':
      if (vertical) {
        emit('move', props.edge, clamp(props.offset - step, 8, 92))
        handled = true
      }
      break
    case 'ArrowDown':
      if (vertical) {
        emit('move', props.edge, clamp(props.offset + step, 8, 92))
        handled = true
      }
      break
    case 'ArrowLeft':
      if (!vertical) {
        emit('move', props.edge, clamp(props.offset - step, 8, 92))
        handled = true
      }
      break
    case 'ArrowRight':
      if (!vertical) {
        emit('move', props.edge, clamp(props.offset + step, 8, 92))
        handled = true
      }
      break
    case 'Escape':
      if (props.open) {
        emit('close')
        handled = true
      }
      break
  }

  if (handled) e.preventDefault()
}

/* ================================================================== */
/* Item click                                                          */
/* ================================================================== */

function onItemClick(item: DockItem): void {
  if (item.disabled) return
  emit('action', item)
}

/* ================================================================== */
/* Outside click + Escape + open/close events                          */
/* ================================================================== */

function onDocPointerDown(e: PointerEvent): void {
  if (!props.closeOnOutside || !props.open) return
  const t = e.target as Node | null
  if (!t) return
  if (rootEl.value?.contains(t)) return
  if (panelEl.value?.contains(t)) return
  emit('close')
}

function onGlobalKeydown(e: KeyboardEvent): void {
  if (!props.closeOnEscape || !props.open) return
  if (e.key === 'Escape') {
    e.stopPropagation()
    emit('close')
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      emit('open')
      collapsed.value = false
    } else {
      emit('close')
      collapsed.value = true
    }

    if (typeof document === 'undefined') return

    if (open) {
      document.addEventListener('pointerdown', onDocPointerDown, true)
      document.addEventListener('keydown', onGlobalKeydown)
      nextTick(() => panelEl.value?.focus())
    } else {
      document.removeEventListener('pointerdown', onDocPointerDown, true)
      document.removeEventListener('keydown', onGlobalKeydown)
    }
  },
  { immediate: true }
)

watch(
  () => props.edge,
  (edge) => {
    if (!dragging.value) activeEdge.value = edge
  }
)

/* ================================================================== */
/* Resize (re-clamp) + cleanup                                         */
/* ================================================================== */

let resizeRaf = 0
function onResize(): void {
  if (resizeRaf) return
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0
    const clamped = clamp(props.offset, 8, 92)
    if (clamped !== props.offset) emit('move', props.edge, clamped)
  })
}

onMounted(() => {
  window.addEventListener('resize', onResize, { passive: true })
  window.addEventListener('orientationchange', onResize, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('orientationchange', onResize)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', onDocPointerDown, true)
    document.removeEventListener('keydown', onGlobalKeydown)
  }
  if (resizeRaf) cancelAnimationFrame(resizeRaf)
  if (dragState.raf) cancelAnimationFrame(dragState.raf)
})
</script>

<template>
  <div
    ref="rootEl"
    class="pos-dock"
    :data-edge="edge"
    :class="{
      'pos-dock--dragging': dragging,
      'pos-dock--corner': isCorner,
      'pos-dock--open': open,
      'pos-dock--collapsed': isCollapsed,
    }"
    :style="dockStyle"
    @pointerenter="hovered = true"
    @pointerleave="hovered = false"
    role="region"
    aria-label="POS dock"
  >
    <!-- Snap preview -->
    <div v-if="snapPreview" class="pos-dock__snap-preview" :class="`pos-dock__snap-preview--${snapPreview}`" aria-hidden="true" />

    <!-- Panel -->
    <Transition name="dock-panel">
      <div v-if="open" ref="panelEl" class="pos-dock__panel" :style="panelStyle" tabindex="-1" role="dialog" aria-modal="false">
        <slot>
          <div class="pos-dock__grid">
            <button
              v-for="item in items"
              :key="item.id"
              type="button"
              class="pos-dock__tile"
              :disabled="item.disabled"
              :title="item.label"
              @click="onItemClick(item)"
            >
              <PosIcon :name="item.icon" :size="22" class="pos-dock__tile-icon" />
              <span class="pos-dock__tile-label">{{ item.label }}</span>
              <span v-if="item.badge !== undefined" class="pos-dock__tile-badge">{{ item.badge }}</span>
              <span v-if="item.shortcut" class="pos-dock__tile-shortcut">{{ item.shortcut }}</span>
            </button>
          </div>
        </slot>
      </div>
    </Transition>

    <!-- Handle -->
    <button
      ref="handleEl"
      class="pos-dock__handle"
      :style="handleStyle"
      type="button"
      :aria-expanded="open"
      :aria-pressed="open"
      :disabled="disabled"
      @pointerdown.prevent="onPointerDown"
      @keydown="onHandleKeydown"
    >
      <slot name="handle">
        <span v-if="isCollapsed" class="pos-dock__grip" aria-hidden="true" />
        <span v-else class="pos-dock__dots" aria-hidden="true">⋮</span>
        <!-- Ganti "Menu" jadi ikon titik -->
      </slot>
    </button>
  </div>
</template>

<style scoped>
.pos-dock {
  user-select: none;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}

/* ================================================================== */
/* Handle                                                              */
/* ================================================================== */

.pos-dock__handle {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #334155;
  border: none;
  cursor: grab;
  /* Hapus background dan box-shadow default karena sudah diatur di handleStyle */
  transition:
    width 0.2s ease,
    height 0.2s ease,
    opacity 0.2s ease,
    transform 0.2s ease,
    border-radius 0.2s ease,
    background 0.15s ease,
    box-shadow 0.15s ease;
}

/* Efek saat di-drag */
.pos-dock--dragging .pos-dock__handle {
  cursor: grabbing;
  transform: scale(1.05);
  background: rgba(255, 255, 255, 0.95) !important;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15) !important;
}

/* Ikon titik-titik (normal) */
.pos-dock__dots {
  font-size: 14px;
  font-weight: bold;
  line-height: 1;
  color: #64748b; /* Warna abu-abu */
}

/* Grip (saat collapsed) */
.pos-dock__grip {
  display: block;
  width: 3px;
  height: 18px;
  border-radius: 2px;
  background: #94a3b8; /* Warna abu-abu yang menyatu dengan kaca */
  transition:
    width 0.2s ease,
    height 0.2s ease;
}

.pos-dock[data-edge='top'] .pos-dock__grip,
.pos-dock[data-edge='bottom'] .pos-dock__grip {
  width: 18px;
  height: 3px;
}

.pos-dock__handle:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

.pos-dock--collapsed {
  pointer-events: auto;
}

.pos-dock--collapsed .pos-dock__handle {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.pos-dock--dragging .pos-dock__handle {
  cursor: grabbing;
  background: #111827;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  transform: scale(1.05);
}

.pos-dock__dots {
  font-size: 14px;
  font-weight: bold;
  line-height: 1;
}

.pos-dock__grip {
  display: block;
  width: 3px;
  height: 18px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.85);
  transition:
    width 0.2s ease,
    height 0.2s ease;
}

.pos-dock[data-edge='top'] .pos-dock__grip,
.pos-dock[data-edge='bottom'] .pos-dock__grip {
  width: 18px;
  height: 3px;
}

/* ================================================================== */
/* Panel                                                               */
/* ================================================================== */

.pos-dock__panel {
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
  padding: 10px;
  outline: none;
  touch-action: auto;
  width: max-content;
  max-width: min(320px, calc(100vw - 24px));
  max-height: min(70vh, 500px);
  overflow-y: auto;
  overflow-x: hidden;
}

.pos-dock__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  width: 100%;
}

.pos-dock__tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 80px;
  height: 80px;
  padding: 8px 4px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
  color: #1e293b;
  cursor: pointer;
  font: inherit;
  transition: all 0.15s ease;
}

.pos-dock__tile:hover:not(:disabled),
.pos-dock__tile:focus-visible {
  background: #f1f5f9;
  border-color: #cbd5e1;
  outline: none;
  transform: translateY(-1px);
}

.pos-dock__tile:active:not(:disabled) {
  transform: scale(0.96);
}

.pos-dock__tile:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: #f1f5f9;
}

.pos-dock__tile-icon {
  color: #475569;
}

.pos-dock__tile-label {
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  color: #334155;
  width: 100%;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pos-dock__tile-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}

.pos-dock__tile-shortcut {
  position: absolute;
  bottom: 3px;
  left: 4px;
  font-size: 9px;
  font-weight: 700;
  color: #64748b;
  background: rgba(255, 255, 255, 0.85);
  border-radius: 3px;
  padding: 0 3px;
  line-height: 12px;
}

/* ================================================================== */
/* Snap preview                                                        */
/* ================================================================== */

.pos-dock__snap-preview {
  position: fixed;
  width: 64px;
  height: 64px;
  border-radius: 16px;
  border: 2px dashed #3b82f6;
  background: rgba(59, 130, 246, 0.12);
  pointer-events: none;
  transition: all 0.12s ease;
}

.pos-dock__snap-preview--top-left {
  top: 8px;
  left: 8px;
}
.pos-dock__snap-preview--top-right {
  top: 8px;
  right: 8px;
}
.pos-dock__snap-preview--bottom-left {
  bottom: 8px;
  left: 8px;
}
.pos-dock__snap-preview--bottom-right {
  bottom: 8px;
  right: 8px;
}

/* ================================================================== */
/* Transition                                                          */
/* ================================================================== */

.dock-panel-enter-active,
.dock-panel-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.dock-panel-enter-from,
.dock-panel-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .pos-dock__handle,
  .pos-dock__grip,
  .pos-dock__snap-preview,
  .dock-panel-enter-active,
  .dock-panel-leave-active {
    transition: none !important;
  }
}
</style>
