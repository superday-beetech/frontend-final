<script setup lang="ts">
import { nextTick, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    editing: boolean
    disabled?: boolean
    align?: 'center' | 'end'
  }>(),
  { align: 'end' }
)

const emit = defineEmits<{
  start: []
  stop: []
}>()

const displayBtn = ref<HTMLButtonElement | null>(null)
const editorRoot = ref<HTMLElement | null>(null)

let pointerInside = false

function focusEditorInput() {
  const input = editorRoot.value?.querySelector<HTMLInputElement>('input')
  if (!input) return
  input.focus()
  input.select?.()
}

async function onStart() {
  if (props.disabled) return
  emit('start')
  await nextTick()
  focusEditorInput()
}

function onPointerDown() {
  pointerInside = true
  window.addEventListener(
    'mouseup',
    () => {
      setTimeout(() => {
        pointerInside = false
        const active = document.activeElement
        if (props.editing && editorRoot.value && !editorRoot.value.contains(active)) {
          focusEditorInput()
        }
      }, 0)
    },
    { once: true }
  )
}

function onFocusOut(event: FocusEvent) {
  if (pointerInside) return
  const wrapper = event.currentTarget as HTMLElement
  const next = event.relatedTarget as Node | null
  if (next && wrapper.contains(next)) return
  emit('stop')
}

async function onKeyStop() {
  emit('stop')
  await nextTick()
  displayBtn.value?.focus()
}
</script>

<template>
  <!-- MODE DISPLAY: Tombol transparan yang menyatu dengan tabel -->
  <button
    v-if="!editing"
    ref="displayBtn"
    type="button"
    class="group/display flex w-full cursor-text items-center gap-1 rounded px-1 py-0.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-primary-500 disabled:cursor-default"
    :class="align === 'center' ? 'justify-center' : 'justify-end'"
    :disabled="disabled"
    @click="onStart"
  >
    <slot name="display" />
  </button>

  <!-- MODE EDIT: Membungkus slot editor dengan border tipis agar terlihat menyatu -->
  <div
    v-else
    ref="editorRoot"
    class="relative flex w-full items-center"
    :class="align === 'center' ? 'justify-center' : 'justify-end'"
    @mousedown="onPointerDown"
    @focusout="onFocusOut"
    @keydown.enter="onKeyStop"
    @keydown.esc="onKeyStop"
  >
    <!-- Garis bawah tipis sebagai indikator "sedang edit" (bukan kotak penuh) -->
    <div class="w-full border-b-2 border-primary-500 pb-0.5">
      <slot name="editor" />
    </div>
  </div>
</template>

<style scoped>
/* Pastikan wrapper editor memenuhi lebar sel */
div[ref='editorRoot'] {
  width: 100%;
}

/* Override input agar menyatu dengan tabel */
:deep(input) {
  border: none !important;
  box-shadow: none !important;
  background: transparent !important;
  padding: 0 !important;
  font-size: inherit !important;
  text-align: inherit !important;
  width: 100% !important;
  min-width: 0 !important; /* Penting: agar input bisa menyusut di flexbox */
}

:deep(input:focus) {
  outline: none !important;
}

/* Untuk spinner (tombol +/-), pastikan tidak menutupi input */
:deep(.spinner-container) {
  flex-shrink: 0;
}
</style>
