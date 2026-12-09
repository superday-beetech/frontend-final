<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AlertTriangle, CheckCircle2, Info, X, LoaderCircle } from 'lucide-vue-next'
import { useConfirm } from '@/shared/composables/useConfirm'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'

const { isOpen, options, resolveConfirm } = useConfirm()

const dialogRef = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null

// ==================================================
// Konfigurasi Visual (Position, Size, Variant)
// ==================================================
const positionClass = computed(() => {
  switch (options.position) {
    case 'top':
      return 'items-start pt-16 sm:pt-24'
    case 'bottom':
      return 'items-end pb-16 sm:pb-24'
    case 'center':
    default:
      return 'items-center'
  }
})

const sizeClass = computed(() => {
  switch (options.size) {
    case 'sm':
      return 'max-w-sm'
    case 'lg':
      return 'max-w-xl'
    case 'md':
    default:
      return 'max-w-md'
  }
})

const variantConfig = computed(() => {
  switch (options.variant) {
    case 'danger':
      return {
        icon: AlertTriangle,
        iconBg: 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400',
        btnVariant: 'danger', // Asumsi BaseButton punya varian ini
      }
    case 'warning':
      return {
        icon: AlertTriangle,
        iconBg: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
        btnVariant: 'warning',
      }
    case 'success':
      return {
        icon: CheckCircle2,
        iconBg: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
        btnVariant: 'success',
      }
    case 'primary':
    default:
      return {
        icon: Info,
        iconBg: 'bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400',
        btnVariant: 'primary',
      }
  }
})

// ==================================================
// Focus Trap & Keyboard Navigation
// ==================================================
function onKeydown(e: KeyboardEvent): void {
  if (!isOpen.value) return

  if (e.key === 'Escape') {
    e.preventDefault()
    if (!options.loading) resolveConfirm(false)
    return
  }

  if (e.key !== 'Tab' || !dialogRef.value) return

  const focusable = Array.from(dialogRef.value.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
  if (focusable.length === 0) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement

  if (e.shiftKey && active === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

function handleBackdropClick() {
  if (options.closeOnBackdrop !== false && !options.loading) {
    resolveConfirm(false)
  }
}

// ==================================================
// Lifecycle (Watch isOpen)
// ==================================================
watch(
  isOpen,
  (open) => {
    if (open) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

      // Pasang listener keydown
      document.addEventListener('keydown', onKeydown)

      // Kunci scroll body
      document.body.style.overflow = 'hidden'

      // Fokus otomatis ke tombol confirm setelah animasi render
      void nextTick(() => {
        const confirmBtn = dialogRef.value?.querySelector<HTMLElement>('[data-confirm]')
        confirmBtn?.focus()
      })
    } else {
      document.removeEventListener('keydown', onKeydown)
      document.body.style.overflow = ''

      if (previousFocus?.isConnected) {
        void nextTick(() => previousFocus?.focus())
      }
      previousFocus = null
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="fixed inset-0 z-100 flex justify-center bg-slate-900/60 p-4 backdrop-blur-sm sm:p-6"
        :class="positionClass"
        role="presentation"
        @click.self="handleBackdropClick"
      >
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 scale-95 translate-y-4"
          enter-to-class="opacity-100 scale-100 translate-y-0"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="opacity-100 scale-100 translate-y-0"
          leave-to-class="opacity-0 scale-95 translate-y-4"
        >
          <div
            v-if="isOpen"
            ref="dialogRef"
            role="alertdialog"
            aria-modal="true"
            :aria-labelledby="`confirm-title-${options.title}`"
            :aria-describedby="`confirm-desc-${options.title}`"
            tabindex="-1"
            class="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none dark:border-slate-800 dark:bg-slate-900"
            :class="sizeClass"
          >
            <!-- Body -->
            <div class="p-5 sm:p-6">
              <div class="flex items-start gap-4">
                <!-- Icon -->
                <div class="flex shrink-0 items-center justify-center rounded-full p-2.5" :class="variantConfig.iconBg">
                  <component :is="variantConfig.icon" class="size-6" aria-hidden="true" />
                </div>

                <!-- Text -->
                <div class="min-w-0 flex-1 pt-0.5">
                  <h3 :id="`confirm-title-${options.title}`" class="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {{ options.title }}
                  </h3>
                  <p :id="`confirm-desc-${options.title}`" class="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    {{ options.message }}
                  </p>
                </div>

                <!-- Close Button (X) -->
                <button
                  v-if="!options.hideCancel"
                  type="button"
                  class="-mr-2 -mt-2 shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                  :disabled="options.loading"
                  @click="resolveConfirm(false)"
                >
                  <X class="size-5" />
                </button>
              </div>
            </div>

            <!-- Footer -->
            <div
              class="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <BaseButton
                v-if="!options.hideCancel"
                variant="secondary"
                size="sm"
                :disabled="options.loading"
                @click="resolveConfirm(false)"
              >
                {{ options.cancelText }}
              </BaseButton>

              <BaseButton
                data-confirm
                :variant="variantConfig.btnVariant as any"
                size="sm"
                :disabled="options.loading"
                @click="resolveConfirm(true)"
              >
                <LoaderCircle v-if="options.loading" class="mr-2 size-4 animate-spin" aria-hidden="true" />
                {{ options.loading ? 'Memproses...' : options.confirmText }}
              </BaseButton>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
