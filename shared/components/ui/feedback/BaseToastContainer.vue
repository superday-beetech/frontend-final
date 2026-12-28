<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from '@lucide/vue'
import { useToast } from '@/shared/composables/useToast'

const { toasts, remove } = useToast()

const styles = {
  success: { border: 'border-emerald-200', icon: CheckCircle2, color: 'text-emerald-600' },
  error: { border: 'border-rose-200', icon: XCircle, color: 'text-rose-600' },
  warning: { border: 'border-amber-200', icon: AlertTriangle, color: 'text-amber-600' },
  info: { border: 'border-blue-200', icon: Info, color: 'text-blue-600' },
} as const

const hasToasts = computed(() => toasts.value.length > 0)
</script>

<template>
  <Teleport to="body">
    <div v-if="hasToasts" class="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[150] mx-auto flex w-auto max-w-80 flex-col gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:mx-0">
      <TransitionGroup name="toast" tag="div" class="flex max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col gap-2 overflow-y-auto overscroll-contain">
        <div
          v-for="item in toasts"
          :key="item.id"
          class="pointer-events-auto flex min-w-0 items-start gap-2.5 rounded-xl border bg-white p-3.5 shadow-xl ring-1 ring-black/5"
          :class="styles[item.type].border"
          :role="item.type === 'error' ? 'alert' : 'status'"
          :aria-live="item.type === 'error' ? 'assertive' : 'polite'"
        >
          <component :is="styles[item.type].icon" class="mt-0.5 h-4 w-4 shrink-0" :class="styles[item.type].color" aria-hidden="true" />

          <div class="min-w-0 flex-1 text-xs">
            <div class="wrap-break-word font-semibold text-slate-800">
              {{ item.title }}
            </div>
            <p v-if="item.message" class="mt-0.5 wrap-break-word text-slate-600">
              {{ item.message }}
            </p>
          </div>

          <button
            type="button"
            class="shrink-0 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            aria-label="Tutup notifikasi"
            @click="remove(item.id)"
          >
            <X class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active,
.toast-move {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
