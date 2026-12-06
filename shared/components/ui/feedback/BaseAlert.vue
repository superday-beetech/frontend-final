<script setup lang="ts">
import { computed } from 'vue'
import { Info, CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    variant?: 'info' | 'success' | 'warning' | 'danger'
    title?: string
    dismissible?: boolean
    role?: 'alert' | 'status'
  }>(),
  {
    variant: 'info',
    dismissible: false,
    role: undefined,
  }
)

const emit = defineEmits<{ dismiss: [] }>()

const config = computed(
  () =>
    ({
      info: { box: 'bg-blue-50 border-blue-200 text-blue-800', icon: Info },
      success: { box: 'bg-emerald-50 border-emerald-200 text-emerald-800', icon: CheckCircle2 },
      warning: { box: 'bg-amber-50 border-amber-200 text-amber-800', icon: AlertTriangle },
      danger: { box: 'bg-rose-50 border-rose-200 text-rose-800', icon: XCircle },
    })[props.variant]
)

/** Default role: danger → alert, lainnya status. Bisa di-override via prop. */
const resolvedRole = computed(() => props.role ?? (props.variant === 'danger' ? 'alert' : 'status'))
</script>

<template>
  <div
    :role="resolvedRole"
    :aria-live="resolvedRole === 'alert' ? 'assertive' : 'polite'"
    class="flex items-start gap-3 rounded-xl border p-3.5 text-xs"
    :class="config.box"
  >
    <component :is="config.icon" class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />

    <div class="min-w-0 flex-1">
      <div v-if="title" class="mb-0.5 font-semibold">{{ title }}</div>
      <div class="leading-relaxed"><slot /></div>
      <div v-if="$slots.actions" class="mt-2 flex gap-2">
        <slot name="actions" />
      </div>
    </div>

    <button
      v-if="dismissible"
      type="button"
      class="shrink-0 rounded p-1 text-current/60 transition hover:bg-black/5 hover:text-current focus:outline-none focus-visible:ring-2 focus-visible:ring-current/40"
      aria-label="Tutup"
      @click="emit('dismiss')"
    >
      <X class="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  </div>
</template>
