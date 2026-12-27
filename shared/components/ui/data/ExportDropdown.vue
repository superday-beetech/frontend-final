<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle } from '@lucide/vue'

const props = withDefaults(defineProps<{
  disabled?: boolean
  loading?: boolean
  label?: string
  formats?: Array<'pdf' | 'excel' | 'csv'>
}>(), {
  disabled: false,
  loading: false,
  label: 'Ekspor',
  formats: () => ['pdf', 'excel', 'csv'],
})
const emit = defineEmits<{ select: [format: 'pdf' | 'excel' | 'csv'] }>()
const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})

const formatMeta = {
  pdf: { label: 'PDF', description: 'Dokumen siap cetak', icon: FileText },
  excel: { label: 'Excel (.xlsx)', description: 'Spreadsheet', icon: FileSpreadsheet },
  csv: { label: 'CSV', description: 'Data terstruktur', icon: Download },
} as const

function updatePosition(): void {
  const rect = trigger.value?.getBoundingClientRect()
  if (!rect) return
  const width = 224
  const margin = 8
  const maxHeight = Math.max(120, window.innerHeight - margin * 2)
  const estimatedHeight = Math.min(props.formats.length * 64 + 16, maxHeight)
  const below = window.innerHeight - rect.bottom - margin
  const above = rect.top - margin
  const placeAbove = below < estimatedHeight && above > below
  const left = Math.min(Math.max(margin, rect.right - width), window.innerWidth - width - margin)
  panelStyle.value = {
    position: 'fixed',
    left: left + 'px',
    width: width + 'px',
    zIndex: '10080',
    maxHeight: maxHeight + 'px',
    ...(placeAbove
      ? { bottom: window.innerHeight - rect.top + 6 + 'px' }
      : { top: rect.bottom + 6 + 'px' }),
  }
}
function close(): void { open.value = false }
function toggle(): void {
  if (props.disabled || props.loading) return
  open.value = !open.value
}
function select(format: 'pdf' | 'excel' | 'csv'): void {
  close()
  emit('select', format)
}
function onPointerDown(event: PointerEvent): void {
  const target = event.target
  if (target instanceof Node && (trigger.value?.contains(target) || panel.value?.contains(target))) return
  close()
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close()
}
function onReposition(): void { if (open.value) updatePosition() }

watch(open, async (value) => {
  if (!value) return
  await nextTick()
  updatePosition()
})
watch(() => props.disabled, (value) => { if (value) close() })
if (typeof window !== 'undefined') {
  window.addEventListener('resize', onReposition)
  window.addEventListener('scroll', onReposition, true)
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeydown)
}
onBeforeUnmount(() => {
  window.removeEventListener('resize', onReposition)
  window.removeEventListener('scroll', onReposition, true)
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="inline-flex">
    <button
      ref="trigger"
      type="button"
      :disabled="disabled || loading"
      :aria-expanded="open"
      aria-haspopup="menu"
      class="inline-flex h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      @click="toggle"
    >
      <LoaderCircle v-if="loading" class="size-4 animate-spin" />
      <Download v-else class="size-4" />
      {{ loading ? 'Menyiapkan…' : label }}
      <ChevronDown class="size-3.5 transition-transform" :class="{ 'rotate-180': open }" />
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        ref="panel"
        :style="panelStyle"
        role="menu"
        aria-label="Pilihan ekspor"
        class="overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <button
          v-for="format in formats"
          :key="format"
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none dark:hover:bg-slate-800 dark:focus:bg-slate-800"
          @click="select(format)"
        >
          <component :is="formatMeta[format].icon" class="size-4 shrink-0 text-slate-500 dark:text-slate-400" />
          <span class="min-w-0">
            <span class="block text-sm font-medium text-slate-800 dark:text-slate-100">{{ formatMeta[format].label }}</span>
            <span class="block text-xs text-slate-500 dark:text-slate-400">{{ formatMeta[format].description }}</span>
          </span>
        </button>
      </div>
    </Teleport>
  </div>
</template>
