<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronDown, MoreHorizontal } from '@lucide/vue'

export interface TableRowAction {
  key: string
  label: string
  disabled?: boolean
  danger?: boolean
  separator?: boolean
}

const props = defineProps<{
  actions: TableRowAction[]
  disabled?: boolean
  label?: string
}>()
const emit = defineEmits<{ select: [key: string] }>()
const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const style = ref<Record<string, string>>({})

function position(): void {
  const rect = trigger.value?.getBoundingClientRect()
  if (!rect) return
  const width = 196
  const padding = 8
  const maxHeight = Math.max(120, window.innerHeight - padding * 2)
  const estimatedHeight = Math.min(props.actions.length * 40 + 12, maxHeight)
  const below = window.innerHeight - rect.bottom - padding
  const above = rect.top - padding
  const placeAbove = below < estimatedHeight && above > below
  style.value = {
    position: 'fixed',
    width: width + 'px',
    left: Math.min(Math.max(padding, rect.right - width), window.innerWidth - width - padding) + 'px',
    zIndex: '10080',
    maxHeight: maxHeight + 'px',
    ...(placeAbove ? { bottom: window.innerHeight - rect.top + 4 + 'px' } : { top: rect.bottom + 4 + 'px' }),
  }
}
function close(): void { open.value = false }
async function toggle(): Promise<void> {
  if (props.disabled || !props.actions.length) return
  open.value = !open.value
  if (open.value) {
    await nextTick()
    position()
  }
}
function select(action: TableRowAction): void {
  if (action.disabled) return
  close()
  emit('select', action.key)
}
function outside(event: PointerEvent): void {
  const target = event.target
  if (target instanceof Node && (trigger.value?.contains(target) || panel.value?.contains(target))) return
  close()
}
function keydown(event: KeyboardEvent): void { if (event.key === 'Escape') close() }
function reposition(): void { if (open.value) position() }

watch(() => props.actions.length, (count) => { if (!count) close() })
if (typeof window !== 'undefined') {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', keydown)
  window.addEventListener('resize', reposition)
  window.addEventListener('scroll', reposition, true)
}
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', keydown)
  window.removeEventListener('resize', reposition)
  window.removeEventListener('scroll', reposition, true)
})
</script>

<template>
  <button
    v-if="actions.length"
    ref="trigger"
    type="button"
    :disabled="disabled"
    :aria-label="label || 'Aksi lainnya'"
    :aria-expanded="open"
    aria-haspopup="menu"
    class="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
    @click="toggle"
  >
    <MoreHorizontal class="size-5" />
  </button>

  <Teleport to="body">
    <div
      v-if="open"
      ref="panel"
      :style="style"
      role="menu"
      class="overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
    >
      <template v-for="action in actions" :key="action.key">
        <div v-if="action.separator" class="my-1 border-t border-slate-100 dark:border-slate-800" />
        <button
          v-else
          type="button"
          role="menuitem"
          :disabled="action.disabled"
          class="flex w-full items-center rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
          :class="action.danger ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'"
          @click="select(action)"
        >
          {{ action.label }}
        </button>
      </template>
    </div>
  </Teleport>
</template>
