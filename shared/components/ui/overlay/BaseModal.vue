<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { X } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
    centered?: boolean
    scrollable?: boolean
    closeOnBackdrop?: boolean
    closeOnEscape?: boolean
    busy?: boolean
  }>(),
  {
    maxWidth: 'md',
    centered: false,
    scrollable: true,
    closeOnBackdrop: true,
    closeOnEscape: true,
    busy: false,
  }
)

const emit = defineEmits<{
  close: []
}>()

// -----------------------------------------------------------------------------
// Modal registry — HMR-safe, shared antar instance
// -----------------------------------------------------------------------------

interface ModalRegistry {
  stack: symbol[]
  lockCount: number
  previousOverflow: string
  revision: ReturnType<typeof ref<number>>
}

const REGISTRY_KEY = '__baseModalRegistry__'

function getRegistry(): ModalRegistry {
  const g = globalThis as Record<string, unknown>
  if (!g[REGISTRY_KEY]) {
    g[REGISTRY_KEY] = { stack: [], lockCount: 0, previousOverflow: '', revision: ref(0) }
  }
  return g[REGISTRY_KEY] as ModalRegistry
}

function isTopModal(token: symbol): boolean {
  const { stack } = getRegistry()
  return stack[stack.length - 1] === token
}

function registerModal(token: symbol): void {
  const reg = getRegistry()
  if (reg.stack.includes(token)) return

  reg.stack.push(token)
  reg.revision.value++

  if (reg.lockCount === 0) {
    reg.previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }

  reg.lockCount++
}

function unregisterModal(token: symbol): void {
  const reg = getRegistry()
  const index = reg.stack.indexOf(token)
  if (index === -1) return

  reg.stack.splice(index, 1)
  reg.revision.value++
  reg.lockCount = Math.max(0, reg.lockCount - 1)

  if (reg.lockCount === 0) {
    document.body.style.overflow = reg.previousOverflow
    reg.previousOverflow = ''
  }
}

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const dialogRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
const titleId = useId()
const descriptionId = useId()
const modalToken = Symbol('base-modal')
const modalZIndex = computed(() => {
  const registry = getRegistry()
  registry.revision.value
  const layer = registry.stack.indexOf(modalToken)
  return 120 + Math.max(0, layer) * 20
})

let previousFocus: HTMLElement | null = null
let isRegistered = false

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function getFocusableElements(): HTMLElement[] {
  if (!dialogRef.value) return []

  return Array.from(dialogRef.value.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    return !element.hasAttribute('disabled') && element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0
  })
}

// -----------------------------------------------------------------------------
// Focus management
// -----------------------------------------------------------------------------

function focusInitialElement(): void {
  if (!dialogRef.value || !isTopModal(modalToken)) return

  // 1. Prioritas: elemen bertanda data-autofocus
  const autoFocus = dialogRef.value.querySelector<HTMLElement>('[data-autofocus]')
  if (autoFocus) {
    autoFocus.focus()
    return
  }

  // 2. Elemen focusable pertama, kecuali tombol close di header
  const focusableElements = getFocusableElements().filter((el) => !el.closest('[data-modal-close]'))
  if (focusableElements.length > 0) {
    focusableElements[0].focus()
    return
  }

  // 3. Fallback: dialog itu sendiri
  dialogRef.value.focus()
}

function restorePreviousFocus(): void {
  const target = previousFocus
  previousFocus = null

  if (!target || !target.isConnected) return

  void nextTick(() => {
    if (target.isConnected) target.focus()
  })
}

// -----------------------------------------------------------------------------
// Keyboard handling
// -----------------------------------------------------------------------------

function onKeydown(event: KeyboardEvent): void {
  if (!props.open || !isTopModal(modalToken)) return

  if (event.key === 'Escape') {
    if (!props.closeOnEscape || props.busy) return
    event.preventDefault()
    emit('close')
    return
  }

  if (event.key !== 'Tab') return

  const focusableElements = getFocusableElements()

  if (focusableElements.length === 0) {
    event.preventDefault()
    dialogRef.value?.focus()
    return
  }

  const firstElement = focusableElements[0]
  const lastElement = focusableElements[focusableElements.length - 1]
  const activeElement = document.activeElement

  if (event.shiftKey) {
    if (activeElement === firstElement || !dialogRef.value?.contains(activeElement)) {
      event.preventDefault()
      lastElement.focus()
    }
    return
  }

  if (activeElement === lastElement || !dialogRef.value?.contains(activeElement)) {
    event.preventDefault()
    firstElement.focus()
  }
}

// -----------------------------------------------------------------------------
// Lifecycle
// -----------------------------------------------------------------------------

function activateModal(): void {
  if (isRegistered) return

  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

  registerModal(modalToken)
  isRegistered = true

  document.addEventListener('keydown', onKeydown)

  void nextTick(() => {
    if (props.open) focusInitialElement()
  })
}

function deactivateModal(): void {
  if (!isRegistered) return

  document.removeEventListener('keydown', onKeydown)

  unregisterModal(modalToken)
  isRegistered = false

  restorePreviousFocus()
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      activateModal()
      // A modal host can replace its content without unmounting BaseModal.
      // Reset the shared scroll container so the next document opens at its start.
      void nextTick(() => {
        if (props.open && bodyRef.value) bodyRef.value.scrollTop = 0
      })
    } else {
      deactivateModal()
    }
  },
  { immediate: true, flush: 'post' }
)

onBeforeUnmount(() => {
  deactivateModal()
})

// -----------------------------------------------------------------------------
// Presentation
// -----------------------------------------------------------------------------

const widthClass = computed(() => {
  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
    full: 'max-w-[95vw] md:max-w-[90vw]',
  }
  return widths[props.maxWidth]
})

const containerAlignment = computed(() => {
  if (props.centered || props.maxWidth === 'full') return 'items-center justify-center'
  return 'items-start justify-center pt-10 sm:pt-16'
})

const modalSizeClass = computed(() => (props.maxWidth === 'full' ? 'h-[95vh]' : 'max-h-[90vh]'))

const bodyScrollClass = computed(() => (props.scrollable ? 'min-h-0 overflow-y-auto' : 'min-h-0 overflow-visible'))
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 flex bg-slate-900/50 p-4 backdrop-blur-[1px]"
        :style="{ zIndex: modalZIndex }"
        :class="containerAlignment"
        @click.self="closeOnBackdrop && !busy && emit('close')"
      >
        <Transition
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition duration-100 ease-in"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div
            v-if="open"
            ref="dialogRef"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="titleId"
            :aria-describedby="description ? descriptionId : undefined"
            :aria-busy="busy || undefined"
            tabindex="-1"
            class="flex w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl outline-none"
            :class="[widthClass, modalSizeClass]"
          >
            <div class="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h3 :id="titleId" class="text-sm font-semibold text-slate-800">
                {{ title }}
              </h3>

              <button
                type="button"
                data-modal-close
                aria-label="Tutup"
                :disabled="busy"
                class="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                @click="emit('close')"
              >
                <X class="h-4 w-4" />
              </button>
            </div>

            <p v-if="description" :id="descriptionId" class="sr-only">{{ description }}</p>

            <div ref="bodyRef" class="smooth-scroll flex-1 p-5" :class="bodyScrollClass">
              <slot />
            </div>

            <div
              v-if="$slots.footer"
              class="flex shrink-0 items-center justify-end gap-2 rounded-b-xl border-t border-slate-100 bg-slate-50/60 px-5 py-3"
            >
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
