<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AlertTriangle, CheckCircle2, Info, X, LoaderCircle } from '@lucide/vue'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useBodyScrollLock } from '@/shared/composables/useBodyScrollLock'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

const { isOpen, options, resolveConfirm } = useConfirm()
const { lock, unlock } = useBodyScrollLock()
const dialogRef = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null

const positionClass = computed(() => {
  switch (options.position) {
    case 'top': return 'items-start pt-[max(1rem,env(safe-area-inset-top))] sm:pt-24'
    case 'bottom': return 'items-end pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-24'
    default: return 'items-center'
  }
})

const sizeClass = computed(() => {
  switch (options.size) {
    case 'sm': return 'max-w-sm'
    case 'lg': return 'max-w-xl'
    default: return 'max-w-md'
  }
})

const variantConfig = computed((): {
  icon: typeof AlertTriangle | typeof CheckCircle2 | typeof Info
  iconBg: string
  btnVariant: 'danger' | 'primary'
} => {
  switch (options.variant) {
    case 'danger':
      return { icon: AlertTriangle, iconBg: 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400', btnVariant: 'danger' }
    case 'warning':
      return { icon: AlertTriangle, iconBg: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400', btnVariant: 'primary' }
    case 'success':
      return { icon: CheckCircle2, iconBg: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400', btnVariant: 'primary' }
    default:
      return { icon: Info, iconBg: 'bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400', btnVariant: 'primary' }
  }
})

function getFocusableElements(): HTMLElement[] {
  if (!dialogRef.value) return []
  return Array.from(dialogRef.value.querySelectorAll<HTMLElement>(
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
  )).filter((element) => element.getClientRects().length > 0)
}

function onKeydown(event: KeyboardEvent): void {
  if (!isOpen.value) return

  if (event.key === 'Escape') {
    if (!options.loading) {
      event.preventDefault()
      resolveConfirm(false)
    }
    return
  }

  if (event.key !== 'Tab') return
  const focusable = getFocusableElements()
  if (!focusable.length) {
    event.preventDefault()
    dialogRef.value?.focus()
    return
  }

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement

  if (event.shiftKey && (active === first || active === dialogRef.value)) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first?.focus()
  }
}

function handleBackdropClick(): void {
  if (options.closeOnBackdrop && !options.loading) resolveConfirm(false)
}

watch(isOpen, async (open) => {
  if (open) {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    lock()
    document.addEventListener('keydown', onKeydown)
    await nextTick()
    if (isOpen.value) {
      const confirmButton = dialogRef.value?.querySelector<HTMLElement>('[data-confirm]')
      confirmButton?.focus()
    }
    return
  }

  document.removeEventListener('keydown', onKeydown)
  unlock()
  const target = previousFocus
  previousFocus = null
  if (target?.isConnected) await nextTick().then(() => target.focus())
}, { immediate: true })

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  unlock()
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
        class="fixed inset-0 z-[140] flex justify-center overflow-y-auto overscroll-contain bg-slate-900/60 px-3 py-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-6"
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
            :aria-labelledby="'confirm-dialog-title'"
            :aria-describedby="'confirm-dialog-description'"
            tabindex="-1"
            class="my-auto max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none dark:border-slate-800 dark:bg-slate-900"
            :class="sizeClass"
          >
            <div class="p-4 sm:p-6">
              <div class="flex items-start gap-3 sm:gap-4">
                <div class="flex shrink-0 items-center justify-center rounded-full p-2.5" :class="variantConfig.iconBg">
                  <component :is="variantConfig.icon" class="size-6" aria-hidden="true" />
                </div>
                <div class="min-w-0 flex-1 pt-0.5">
                  <h3 id="confirm-dialog-title" class="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {{ options.title }}
                  </h3>
                  <p id="confirm-dialog-description" class="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    {{ options.message }}
                  </p>
                </div>
                <button
                  v-if="!options.hideCancel"
                  type="button"
                  class="-mr-2 -mt-2 shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                  :disabled="options.loading"
                  aria-label="Tutup dialog konfirmasi"
                  @click="resolveConfirm(false)"
                >
                  <X class="size-5" />
                </button>
              </div>
            </div>

            <div class="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900/50">
              <BaseButton
                v-if="!options.hideCancel"
                variant="secondary"
                size="sm"
                class="w-full sm:w-auto"
                :disabled="options.loading"
                @click="resolveConfirm(false)"
              >
                {{ options.cancelText }}
              </BaseButton>
              <BaseButton
                data-confirm
                :variant="variantConfig.btnVariant"
                size="sm"
                class="w-full sm:w-auto"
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
