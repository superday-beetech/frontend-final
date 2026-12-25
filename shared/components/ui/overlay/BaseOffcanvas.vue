<script lang="ts">
// Counter modul-level agar scroll lock aman jika ada beberapa offcanvas bertumpuk
let lockCount = 0
let prevBodyOverflow = ''
let uid = 0
</script>

<script setup lang="ts">
import { X } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

type Position = 'start' | 'end' | 'top' | 'bottom'
type SizePreset = 'auto' | 'sm' | 'md' | 'lg' | 'xl' | 'full'
type ScrollMode = 'body' | 'panel' | 'none'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    position?: Position
    /**
     * Ukuran panel (lebar untuk start/end, tinggi untuk top/bottom).
     * - preset: 'auto' | 'sm' | 'md' | 'lg' | 'xl' | 'full'
     * - custom: '480px' | '40vw' | '60dvh' | 'clamp(20rem, 40vw, 48rem)' | number (px)
     */
    size?: SizePreset | (string & {}) | number
    /**
     * - 'body'  : header & footer tetap (fixed), hanya isi yang scroll (default)
     * - 'panel' : seluruh panel scroll (header sticky)
     * - 'none'  : tidak ada scroll; slot mengatur sendiri (mis. tabel/peta penuh)
     */
    scroll?: ScrollMode
    /** @deprecated pakai `size`. Tetap didukung sebagai override class mentah. */
    widthClass?: string
    panelClass?: string
    bodyClass?: string
    hideCloseButton?: boolean
    hideHeader?: boolean
    closeOnBackdrop?: boolean
    closeOnEsc?: boolean
    lockBodyScroll?: boolean
    teleportTo?: string
    /** Lapisan z-index untuk overlay yang perlu tampil di atas modal lain. */
    zIndex?: number
  }>(),
  {
    position: 'end',
    size: 'md',
    scroll: 'body',
    hideCloseButton: false,
    hideHeader: false,
    closeOnBackdrop: true,
    closeOnEsc: true,
    lockBodyScroll: true,
    teleportTo: 'body',
    zIndex: 100,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  opened: []
  closed: []
}>()

const slots = defineSlots<{
  default(): any
  header?(): any
  footer?(): any
}>()

const panelRef = ref<HTMLElement | null>(null)
const titleId = `offcanvas-title-${++uid}`
let lastFocused: HTMLElement | null = null
let locked = false

const isVertical = computed(() => props.position === 'top' || props.position === 'bottom')

// ==================================================
// Close
// ==================================================
function close() {
  emit('update:modelValue', false)
}

function onBackdropClick() {
  if (props.closeOnBackdrop) close()
}

// ==================================================
// Ukuran dinamis
// ==================================================
const SIDE_PRESETS: Record<Exclude<SizePreset, 'auto'>, string> = {
  sm: '20rem',
  md: '28rem',
  lg: '36rem',
  xl: '48rem',
  full: '100vw',
}

const VERTICAL_PRESETS: Record<Exclude<SizePreset, 'auto'>, string> = {
  sm: '30dvh',
  md: '50dvh',
  lg: '70dvh',
  xl: '85dvh',
  full: '100dvh',
}

const resolvedSize = computed<string | null>(() => {
  const s = props.size
  if (s === 'auto') return null
  if (typeof s === 'number') return `${s}px`
  const presets = isVertical.value ? VERTICAL_PRESETS : SIDE_PRESETS
  return (presets as Record<string, string>)[s] ?? s // custom CSS value
})

const sizeStyle = computed(() => {
  const size = resolvedSize.value
  if (isVertical.value) {
    return {
      // vertikal: lebar selalu penuh, tinggi dinamis
      height: size ?? undefined,
      maxHeight: '100dvh',
    }
  }
  return {
    // samping: lebar dinamis tapi tidak pernah melebihi layar (aman di mobile)
    width: size ? `min(${size}, 100vw)` : undefined,
    maxWidth: '100vw',
  }
})

// widthClass lama (jika diisi) menggantikan style ukuran
const useLegacyWidth = computed(() => !!props.widthClass)

// ==================================================
// Posisi & animasi
// ==================================================
const positionClass = computed(() => {
  switch (props.position) {
    case 'start':
      return 'inset-y-0 left-0 border-r'
    case 'top':
      return 'inset-x-0 top-0 w-full border-b'
    case 'bottom':
      return 'inset-x-0 bottom-0 w-full border-t rounded-t-2xl sm:rounded-t-3xl pb-[env(safe-area-inset-bottom)]'
    case 'end':
    default:
      return 'inset-y-0 right-0 border-l'
  }
})

const hiddenTransformClass = computed(() => {
  switch (props.position) {
    case 'start':
      return '-translate-x-full'
    case 'top':
      return '-translate-y-full'
    case 'bottom':
      return 'translate-y-full'
    default:
      return 'translate-x-full'
  }
})

// Jika size 'auto' di samping, beri batas minimum agar tidak terlalu sempit
const autoSideClass = computed(() => (!isVertical.value && resolvedSize.value === null && !useLegacyWidth.value ? 'min-w-72' : ''))

// ==================================================
// Mode scroll
// ==================================================
const panelScrollClass = computed(() => (props.scroll === 'panel' ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'))

const bodyClassComputed = computed(() => {
  switch (props.scroll) {
    case 'body':
      return 'flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-6 smooth-scroll'
    case 'panel':
      return 'p-5 sm:p-6 space-y-6'
    case 'none':
    default:
      // min-h-0 penting agar anak flex (tabel/peta) bisa mengatur tinggi/scroll sendiri
      return 'flex-1 min-h-0 overflow-hidden'
  }
})

const showHeader = computed(() => !props.hideHeader && (!!props.title || !props.hideCloseButton || !!slots.header))
const headerStickyClass = computed(() => (props.scroll === 'panel' ? 'sticky top-0 z-10 bg-inherit' : ''))

// ==================================================
// Scroll lock body
// ==================================================
function lockScroll() {
  if (!props.lockBodyScroll || locked) return
  if (lockCount === 0) {
    prevBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  lockCount++
  locked = true
}

function unlockScroll() {
  if (!locked) return
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount === 0) document.body.style.overflow = prevBodyOverflow
  locked = false
}

// ==================================================
// Keyboard: ESC + focus trap sederhana
// ==================================================
const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.closeOnEsc) {
    // Jika modal lain dibuka di atas offcanvas (mis. detail transaksi),
    // Escape harus ditangani dialog paling atas terlebih dahulu.
    const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'))
    const topDialog = dialogs[dialogs.length - 1]
    if (topDialog && topDialog !== panelRef.value) return

    e.stopPropagation()
    close()
    return
  }

  if (e.key === 'Tab' && panelRef.value) {
    const items = Array.from(panelRef.value.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (!items.length) {
      e.preventDefault()
      panelRef.value.focus()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panelRef.value)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      lastFocused = document.activeElement as HTMLElement | null
      lockScroll()
      window.addEventListener('keydown', onKeydown)
      await nextTick()
      panelRef.value?.focus()
    } else {
      window.removeEventListener('keydown', onKeydown)
      unlockScroll()
      lastFocused?.focus?.()
      lastFocused = null
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  unlockScroll()
})

defineExpose({ close })
</script>

<template>
  <teleport :to="teleportTo">
    <transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="modelValue" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" :style="{ zIndex: props.zIndex }" @click="onBackdropClick">
        <transition
          appear
          enter-active-class="transition duration-300 transform ease-out"
          :enter-from-class="hiddenTransformClass"
          enter-to-class="translate-x-0 translate-y-0"
          leave-active-class="transition duration-200 transform ease-in"
          leave-from-class="translate-x-0 translate-y-0"
          :leave-to-class="hiddenTransformClass"
          @after-enter="emit('opened')"
          @after-leave="emit('closed')"
        >
          <div
            v-if="modelValue"
            ref="panelRef"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="title ? titleId : undefined"
            tabindex="-1"
            data-inner-dialog="true"
            class="absolute z-[110] flex flex-col bg-white dark:bg-slate-900 shadow-2xl border-slate-200 dark:border-slate-800 outline-none"
            :class="[positionClass, panelScrollClass, autoSideClass, widthClass, panelClass]"
            :style="[{ zIndex: props.zIndex + 10 }, useLegacyWidth ? {} : sizeStyle]"
            @click.stop
          >
            <!-- Header -->
            <div
              v-if="showHeader"
              class="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900"
              :class="headerStickyClass"
            >
              <slot name="header">
                <h3 :id="titleId" class="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {{ title || 'Panel' }}
                </h3>
              </slot>

              <button
                v-if="!hideCloseButton"
                type="button"
                class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
                title="Tutup Panel"
                aria-label="Tutup Panel"
                @click="close"
              >
                <X class="w-5 h-5" />
              </button>
            </div>

            <!-- Body -->
            <div :class="[bodyClassComputed, bodyClass]">
              <slot />
            </div>

            <!-- Footer -->
            <div
              v-if="$slots.footer"
              class="shrink-0 border-t border-slate-100 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-900/50"
              :class="scroll === 'panel' ? 'sticky bottom-0' : ''"
            >
              <slot name="footer" />
            </div>
          </div>
        </transition>
      </div>
    </transition>
  </teleport>
</template>
