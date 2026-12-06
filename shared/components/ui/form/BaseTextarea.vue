<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useAttrs, watch } from 'vue'
import type { Component } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue: string | null
    label?: string
    placeholder?: string
    rows?: number
    error?: string
    required?: boolean
    disabled?: boolean
    readonly?: boolean
    maxlength?: number
    showCounter?: boolean
    floating?: boolean
    icon?: Component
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
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const uid = `ta-${Math.random().toString(36).slice(2, 9)}`
const errorId = `${uid}-error`

const hasValue = computed(() => props.modelValue !== null && props.modelValue !== undefined && String(props.modelValue).trim() !== '')

const charCount = computed(() => String(props.modelValue ?? '').length)

const describedBy = computed(() => (props.error ? errorId : undefined))

const stateClass = computed(() =>
  props.error
    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
    : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/20'
)

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
  if (props.autoResize) resize()
}

function resize(): void {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

watch(
  () => props.modelValue,
  () => {
    if (props.autoResize) void nextTick(resize)
  }
)

onMounted(() => {
  if (props.autoResize) resize()
})
</script>

<template>
  <div class="w-full">
    <!-- FLOATING -->
    <div v-if="floating" class="relative mt-2">
      <div class="relative">
        <component
          v-if="iconTop"
          :is="iconTop"
          class="pointer-events-none absolute left-3.5 top-3.5 h-4.5 w-4.5 transition-colors"
          :class="hasValue ? 'text-primary-500' : 'text-slate-400'"
        />

        <textarea
          :id="uid"
          ref="textareaRef"
          v-bind="attrs"
          :rows="rows"
          :value="modelValue ?? ''"
          :placeholder="placeholder || ' '"
          :disabled="disabled"
          :readonly="readonly"
          :maxlength="maxlength"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="describedBy"
          class="peer w-full resize-none rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-800 transition-all placeholder:text-transparent focus:outline-none focus:ring-3 disabled:bg-slate-100 disabled:text-slate-500"
          :class="[iconTop ? 'pl-10' : '', stateClass]"
          @input="onInput"
        />

        <label
          :for="uid"
          class="pointer-events-none absolute text-sm text-slate-500 transition-all"
          :class="[
            iconTop ? 'left-10' : 'left-3.5',
            hasValue
              ? '-top-2 rounded-md bg-white px-1 text-[11px] font-semibold text-primary-600'
              : 'peer-focus:-top-2 peer-focus:rounded-md peer-focus:bg-white peer-focus:px-1 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:text-primary-600 top-3 text-sm',
          ]"
        >
          {{ label }}
          <span v-if="required" class="text-rose-500">*</span>
        </label>
      </div>
    </div>

    <!-- STANDARD -->
    <div v-else>
      <label v-if="label" :for="uid" class="mb-1 block text-sm font-medium text-slate-700">
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>

      <div class="relative flex items-start">
        <component v-if="icon" :is="icon" class="pointer-events-none absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400" />

        <textarea
          :id="uid"
          ref="textareaRef"
          v-bind="attrs"
          :rows="rows"
          :value="modelValue ?? ''"
          :placeholder="placeholder"
          :disabled="disabled"
          :readonly="readonly"
          :maxlength="maxlength"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="describedBy"
          class="w-full resize-none rounded-lg border bg-white py-2 text-sm text-slate-800 transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-3 disabled:bg-slate-100 disabled:text-slate-500"
          :class="[icon ? 'pl-10 pr-3' : 'px-3', stateClass]"
          @input="onInput"
        />
      </div>
    </div>

    <!-- FOOTER: error + counter -->
    <div class="mt-1 flex items-start justify-between gap-2">
      <p v-if="error" :id="errorId" class="text-xs text-rose-600">{{ error }}</p>
      <span v-if="showCounter && maxlength" class="ml-auto text-[11px] tabular-nums text-slate-400">{{ charCount }}/{{ maxlength }}</span>
    </div>
  </div>
</template>
