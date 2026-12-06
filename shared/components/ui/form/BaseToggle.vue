<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    label?: string
    activeText?: string
    inactiveText?: string
    disabled?: boolean
  }>(),
  {
    disabled: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  change: [value: boolean]
}>()

const statusText = computed(() => (props.modelValue ? props.activeText || 'Aktif' : props.inactiveText || 'Nonaktif'))

function toggle(): void {
  if (props.disabled) return
  const next = !props.modelValue
  emit('update:modelValue', next)
  emit('change', next)
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    toggle()
  }
}
</script>

<template>
  <div class="space-y-1.5">
    <label v-if="label" class="block text-xs font-medium text-slate-700">{{ label }}</label>
    <div
      class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
      :class="{ 'opacity-60': disabled }"
    >
      <span class="text-xs font-semibold text-slate-700">{{ statusText }}</span>
      <button
        type="button"
        role="switch"
        :aria-checked="modelValue"
        :aria-label="label || statusText"
        :disabled="disabled"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed"
        :class="modelValue ? 'bg-emerald-600' : 'bg-slate-300'"
        @click="toggle"
        @keydown="onKeydown"
      >
        <span
          class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out"
          :class="modelValue ? 'translate-x-5' : 'translate-x-0'"
        />
      </button>
    </div>
  </div>
</template>
