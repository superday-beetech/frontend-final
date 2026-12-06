<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link,
  Code,
  FileCode,
  Minus,
  Undo2,
  Redo2,
} from 'lucide-vue-next'

import BaseRichEditor from './BaseRichEditor.vue'
import { DEFAULT_EDITOR_FEATURES, type EditorFeature, type EditorToolbarItem } from './editor.types'
import { getEditorToolbar } from './editor.toolbar'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    label?: string
    placeholder?: string
    features?: EditorFeature[]
    disabled?: boolean
    minHeight?: number
  }>(),
  {
    modelValue: '',
    label: '',
    placeholder: 'Mulai menulis...',
    features: () => [...DEFAULT_EDITOR_FEATURES],
    disabled: false,
    minHeight: 180,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  focus: []
  blur: []
}>()

// State untuk memicu re-render tombol toolbar saat kursor bergerak
const revision = ref(0)

const toolbar = computed(() => getEditorToolbar(props.features))

const icons: Record<string, Component> = {
  bold: Bold,
  italic: Italic,
  underline: Underline,
  strike: Strikethrough,
  heading1: Heading1,
  h1: Heading1,
  heading2: Heading2,
  h2: Heading2,
  heading3: Heading3,
  h3: Heading3,
  bulletlist: List,
  orderedlist: ListOrdered,
  blockquote: Quote,
  link: Link,
  code: Code,
  codeblock: FileCode,
  horizontalrule: Minus,
  undo: Undo2,
  redo: Redo2,
}

function iconFor(item: EditorToolbarItem): Component {
  const name = item.name.toLowerCase().replace(/[-_\s]/g, '')
  return icons[name] ?? icons[item.feature] ?? Bold
}

function groupFor(feature: EditorFeature): string {
  if (['bold', 'italic', 'underline', 'strike'].includes(feature)) return 'text'
  if (['heading', 'bulletList', 'orderedList', 'blockquote'].includes(feature)) return 'block'
  if (['link', 'code', 'codeBlock', 'horizontalRule'].includes(feature)) return 'insert'
  return 'history'
}

function isGroupStart(index: number): boolean {
  if (index === 0) return false
  return groupFor(toolbar.value[index].feature) !== groupFor(toolbar.value[index - 1].feature)
}

function isActive(item: EditorToolbarItem, editor: any): boolean {
  void revision.value // Memaksa Vue melacak perubahan state dari editor
  return item.isActive?.(editor) ?? false
}

function isDisabled(item: EditorToolbarItem, editor: any): boolean {
  return item.isDisabled?.(editor) ?? false
}

function run(item: EditorToolbarItem, editor: any): void {
  if (props.disabled || isDisabled(item, editor)) return
  item.action(editor)
}
</script>

<template>
  <div class="rich-editor-field">
    <label v-if="label" class="rich-editor-label">
      {{ label }}
    </label>

    <div class="rich-editor-shell" :class="{ 'is-disabled': disabled, 'has-toolbar': !disabled && toolbar.length }">
      <BaseRichEditor
        :model-value="modelValue"
        :placeholder="placeholder"
        :features="features"
        :editable="!disabled"
        :min-height="minHeight"
        @update:model-value="emit('update:modelValue', $event)"
        @focus="emit('focus')"
        @blur="emit('blur')"
        @transaction="revision++"
      >
        <!-- Slot Toolbar -->
        <template #toolbar="{ editor }">
          <div v-if="!disabled && toolbar.length" class="rich-editor-toolbar" role="toolbar" aria-label="Format teks">
            <button
              v-for="(item, index) in toolbar"
              :key="item.name"
              type="button"
              class="toolbar-button"
              :class="{
                'is-active': isActive(item, editor),
                'toolbar-group-start': isGroupStart(index),
              }"
              :title="item.label"
              :aria-label="item.label"
              :aria-pressed="isActive(item, editor)"
              :disabled="isDisabled(item, editor)"
              @mousedown.prevent
              @click.prevent="run(item, editor)"
            >
              <component :is="iconFor(item)" :size="16" :stroke-width="2" />
            </button>
          </div>
        </template>
      </BaseRichEditor>
    </div>
  </div>
</template>

<style scoped>
.rich-editor-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.rich-editor-label {
  color: var(--color-text, #344054);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

/*
 * 🟢 PEMBUNGKUS LUAR
 * Kita tetap butuh ini untuk state 'disabled',
 * tapi kita serahkan urusan border & focus ke BaseRichEditor
 */
.rich-editor-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: 8px;
  transition: opacity 160ms ease;
}

.rich-editor-shell.is-disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

/* 🟢 TOOLBAR STYLING */
.rich-editor-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px 8px;
  /* Border bawah tipis agar terpisah dari area ketik */
  border-bottom: 1px solid var(--color-border, #eaecf0);
  background: var(--color-surface-muted, #f9fafb);
}

/* Karena BaseRichEditor punya border luar, kita bikin sudut toolbar rata atas */
.rich-editor-shell.has-toolbar :deep(.base-rich-editor) {
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}

.rich-editor-shell.has-toolbar .rich-editor-toolbar {
  border-top-left-radius: 7px; /* Sedikit dikurangi dari border utama (8px) */
  border-top-right-radius: 7px;
}

.toolbar-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  color: var(--color-text-secondary, #667085);
  background: transparent;
  cursor: pointer;
  transition: all 140ms ease;
}

.toolbar-button:hover:not(:disabled) {
  color: var(--color-text, #344054);
  background: var(--color-hover, #eaecf0);
}

.toolbar-button.is-active {
  color: var(--color-primary, #4f46e5);
  background: color-mix(in srgb, var(--color-primary, #4f46e5) 10%, transparent);
}

.toolbar-button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* Garis Pemisah Antar Grup Toolbar */
.toolbar-group-start {
  margin-left: 6px;
}

.toolbar-group-start::before {
  position: absolute;
  left: -6px;
  width: 1px;
  height: 16px;
  background: var(--color-border, #d0d5dd);
  content: '';
}

/* Responsive Mobile */
@media (max-width: 480px) {
  .rich-editor-toolbar {
    padding-inline: 4px;
  }
  .toolbar-button {
    width: 28px;
    height: 28px;
  }
  .toolbar-group-start {
    margin-left: 4px;
  }
  .toolbar-group-start::before {
    left: -4px;
    height: 14px;
  }
}
</style>
