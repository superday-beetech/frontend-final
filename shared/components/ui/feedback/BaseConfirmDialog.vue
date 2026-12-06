<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AlertTriangle } from 'lucide-vue-next'
import { useConfirm } from '@/shared/composables/useConfirm'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'

const { isOpen, options, resolveConfirm } = useConfirm()

const dialogRef = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault()
    resolveConfirm(false)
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

watch(
  isOpen,
  (open) => {
    if (open) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      document.addEventListener('keydown', onKeydown)
      void nextTick(() => {
        const confirmBtn = dialogRef.value?.querySelector<HTMLElement>('[data-confirm]')
        confirmBtn?.focus()
      })
    } else {
      document.removeEventListener('keydown', onKeydown)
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
})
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
        v-if="isOpen"
        class="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
        @click.self="options.closeOnBackdrop !== false && resolveConfirm(false)"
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
            v-if="isOpen"
            ref="dialogRef"
            role="alertdialog"
            aria-modal="true"
            :aria-label="options.title"
            class="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl outline-none"
          >
            <div class="flex items-start gap-3">
              <div
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                :class="options.variant === 'primary' ? 'bg-primary-50 text-primary-600' : 'bg-rose-50 text-rose-600'"
              >
                <AlertTriangle class="h-5 w-5" />
              </div>
              <div class="min-w-0">
                <h3 class="text-sm font-semibold text-slate-800">{{ options.title }}</h3>
                <p class="mt-1 text-xs leading-relaxed text-slate-500">{{ options.message }}</p>
              </div>
            </div>

            <div class="mt-5 flex justify-end gap-2">
              <BaseButton variant="secondary" size="sm" :disabled="options.loading" @click="resolveConfirm(false)">
                {{ options.cancelText }}
              </BaseButton>
              <BaseButton
                data-confirm
                :variant="options.variant || 'danger'"
                size="sm"
                :disabled="options.loading"
                @click="resolveConfirm(true)"
              >
                {{ options.loading ? 'Memproses...' : options.confirmText }}
              </BaseButton>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
