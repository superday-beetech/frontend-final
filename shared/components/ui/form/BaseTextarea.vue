<!-- shared/components/ui/form/BaseTextarea.vue -->
<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useAttrs, useId, watch } from 'vue'
import type { Component, StyleValue } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue: string | null
    label?: string
    placeholder?: string
    hint?: string
    rows?: number
    error?: string
    success?: boolean
    required?: boolean
    disabled?: boolean
    readonly?: boolean
    maxlength?: number
    showCounter?: boolean
    floating?: boolean
    icon?: Component
    /** @deprecated pakai `icon` (posisinya sudah di atas) */
    iconTop?: Component
    autoResize?: boolean
  }>(),
  {
    rows: 3,
    disabled: false,
    readonly: false,
    floating: false,
    showCounter: false,
    autoResize: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const attrs = useAttrs()

// ==================================================
// ID & aksesibilitas
// ==================================================
const uid = useId()
const textareaId = `textarea-${uid}`
const errorId = `${textareaId}-error`
const hintId = `${textareaId}-hint`

const describedBy = computed(() => {
  if (props.error) return errorId
  if (props.hint) return hintId
  return undefined
})

// ==================================================
// State & nilai
// ==================================================
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const focused = ref(false)

const leadIcon = computed(() => props.icon ?? props.iconTop)
const rawString = computed(() => props.modelValue ?? '')
const charCount = computed(() => rawString.value.length)

// Label mengambang saat ada isi atau sedang fokus
const floated = computed(() => rawString.value.length > 0 || focused.value)

const nearLimit = computed(() => !!props.maxlength && charCount.value >= props.maxlength)

// ==================================================
// Handlers
// ==================================================
function resize(): void {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
  if (props.autoResize) resize()
}

// Perubahan dari luar (reset form, load data) juga perlu menyesuaikan tinggi
watch(
  () => props.modelValue,
  () => {
    if (props.autoResize) void nextTick(resize)
  }
)

onMounted(() => {
  if (props.autoResize) resize()
})

// class & style dari parent ke root; sisanya (name, spellcheck, dll.) ke <textarea>
const textareaAttrs = computed(() => {
  const { class: _c, style: _s, ...rest } = attrs as Record<string, unknown>
  return rest
})

defineExpose({
  focus: () => textareaRef.value?.focus(),
  blur: () => textareaRef.value?.blur(),
  el: textareaRef,
})

// ==================================================
// Kelas tampilan
// ==================================================
const surfaceBg = computed(() => (props.disabled ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-slate-900'))

const borderClass = computed(() => {
  if (props.error) return 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/20'
  if (props.success) return 'border-emerald-400 focus-within:border-emerald-500 focus-within:ring-emerald-500/20'
  return 'border-slate-300 dark:border-slate-700 focus-within:border-primary-500 focus-within:ring-primary-500/20'
})

const iconColor = computed(() =>
  props.disabled ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 group-focus-within:text-primary-500'
)

const labelColor = computed(() => {
  if (props.disabled) return 'text-slate-400'
  if (props.error) return 'text-rose-600'
  if (focused.value) return props.success ? 'text-emerald-600' : 'text-primary-600 dark:text-primary-400'
  return 'text-slate-500 dark:text-slate-400'
})

// Posisi horizontal label = padding kiri textarea
const labelLeft = computed(() => (leadIcon.value ? 'left-10' : 'left-3.5'))
</script>

<template>
  <div class="w-full" :class="attrs.class as string | undefined" :style="attrs.style as StyleValue">
    <!-- Label standar -->
    <label
      v-if="label && !floating"
      :for="textareaId"
      class="mb-1.5 block text-xs font-medium"
      :class="disabled ? 'text-slate-400' : 'text-slate-700 dark:text-slate-300'"
    >
      {{ label }}
      <span v-if="required" class="text-rose-500">*</span>
    </label>

    <!-- Kotak: border, ring, dan background ada di sini; textarea transparan di dalamnya -->
    <div class="group relative rounded-xl border transition-all duration-200 focus-within:ring-[3px]" :class="[borderClass, surfaceBg]">
      <component
        :is="leadIcon"
        v-if="leadIcon"
        class="pointer-events-none absolute left-3.5 top-3 size-[18px] transition-colors"
        :class="iconColor"
        aria-hidden="true"
      />

      <textarea
        v-bind="textareaAttrs"
        :id="textareaId"
        ref="textareaRef"
        :rows="rows"
        :value="modelValue ?? ''"
        :placeholder="floating && !floated ? undefined : placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :maxlength="maxlength"
        :aria-invalid="!!error"
        :aria-describedby="describedBy"
        :aria-required="required || undefined"
        class="block w-full resize-none rounded-xl bg-transparent py-3 pr-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:text-slate-500 dark:text-slate-100"
        :class="leadIcon ? 'pl-10' : 'pl-3.5'"
        @input="onInput"
        @focus="focused = true"
        @blur="focused = false"
      />

      <!-- Label mengambang (notched): background menutup garis border di belakang label -->
      <label
        v-if="floating && label"
        :for="textareaId"
        class="pointer-events-none absolute z-10 origin-left whitespace-nowrap text-sm transition-all duration-200 ease-out"
        :class="[
          labelLeft,
          labelColor,
          floated
            ? ['-top-px -ml-1.5 -translate-y-1/2 scale-75 px-1.5 font-semibold', surfaceBg]
            : ['top-3 -ml-1 translate-y-0 scale-100 px-1'],
        ]"
      >
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>
    </div>

    <!-- Pesan + counter -->
    <div v-if="error || hint || (showCounter && maxlength)" class="mt-1.5 flex items-start justify-between gap-2">
      <p v-if="error" :id="errorId" role="alert" class="text-xs font-medium text-rose-600">{{ error }}</p>
      <p v-else-if="hint" :id="hintId" class="text-xs text-slate-500 dark:text-slate-400">{{ hint }}</p>

      <span
        v-if="showCounter && maxlength"
        class="ml-auto shrink-0 text-[11px] tabular-nums"
        :class="nearLimit ? 'font-semibold text-rose-500' : 'text-slate-400'"
      >
        {{ charCount }}/{{ maxlength }}
      </span>
    </div>
  </div>
</template>
