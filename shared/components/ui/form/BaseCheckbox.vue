<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: boolean | number | string
    label?: string
    description?: string
    disabled?: boolean
    trueValue?: boolean | number | string
    falseValue?: boolean | number | string
    variant?: 'default' | 'rotate' | 'svg-draw'
  }>(),
  {
    trueValue: true,
    falseValue: false,
    variant: 'default',
    disabled: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean | number | string]
}>()

const isChecked = computed(() => props.modelValue === props.trueValue)

function toggle(): void {
  if (props.disabled) return
  emit('update:modelValue', isChecked.value ? props.falseValue : props.trueValue)
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    toggle()
  }
}
</script>

<template>
  <label
    class="group inline-flex select-none items-start gap-3 transition-opacity duration-200"
    :class="disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'"
    @click.prevent="toggle"
  >
    <!-- Hidden native checkbox (untuk form submission & keyboard) -->
    <input type="checkbox" class="sr-only" :checked="isChecked" :disabled="disabled" tabindex="0" @keydown="onKeydown" />
    <!-- VARIAN 1: DEFAULT -->
    <template v-if="variant === 'default'">
      <div
        class="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-300 ease-out peer-focus-visible:ring-4 peer-focus-visible:ring-primary-500/20 peer-focus-visible:ring-offset-1"
        :class="
          isChecked
            ? 'border-primary-600 bg-primary-600 shadow-sm shadow-primary-500/30'
            : 'border-slate-300 bg-white group-hover:border-primary-400'
        "
      >
        <Check
          class="h-3.5 w-3.5 text-white transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          :class="isChecked ? 'rotate-0 scale-100 opacity-100' : '-rotate-12 scale-0 opacity-0'"
          stroke-width="3.5"
        />
      </div>
    </template>

    <!-- VARIAN 2: ROTATE -->
    <template v-else-if="variant === 'rotate'">
      <div class="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
        <span
          class="pointer-events-none block h-full w-full rounded-md border-[2.5px] transition-all duration-300 ease-in-out peer-focus-visible:ring-4 peer-focus-visible:ring-primary-500/20 peer-focus-visible:ring-offset-1"
          :class="
            isChecked
              ? 'ml-[6px] h-[20px]! w-[12px]! rotate-45 rounded-none! border-primary-600 border-l-transparent! border-t-transparent!'
              : 'rotate-0 border-slate-300 bg-white group-hover:border-primary-400'
          "
        />
      </div>
    </template>

    <!-- VARIAN 3: SVG DRAW -->
    <template v-else-if="variant === 'svg-draw'">
      <div class="relative mt-0.5 h-5 w-5 shrink-0">
        <div
          class="absolute inset-0 rounded border transition-all duration-300 peer-focus-visible:ring-4 peer-focus-visible:ring-primary-500/20 peer-focus-visible:ring-offset-1"
          :class="isChecked ? 'border-[2.5px] border-primary-600' : 'border-[1.5px] border-slate-300 group-hover:border-primary-400'"
        />
        <svg viewBox="0 0 22 22" class="pointer-events-none absolute inset-0 h-full w-full" fill="none">
          <path
            d="M5.5,11.3L9,14.8L20.2,3.3"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="text-primary-600 transition-opacity duration-300 ease-out"
            :class="isChecked ? 'opacity-100' : 'opacity-0'"
            :style="{
              strokeDasharray: '20',
              strokeDashoffset: isChecked ? '0' : '20',
              transition: 'stroke-dashoffset 500ms ease-out, opacity 300ms ease-out',
            }"
          />
        </svg>
      </div>
    </template>

    <!-- Teks -->
    <div class="flex flex-col">
      <div class="flex items-center gap-2">
        <span
          v-if="label"
          class="text-xs font-medium leading-5 transition-colors duration-200"
          :class="disabled ? 'text-slate-400' : isChecked ? 'text-slate-900' : 'text-slate-700'"
        >
          {{ label }}
        </span>
        <span
          v-if="description"
          class="inline-flex items-center rounded-md px-1.5 py-0.5 text-[8px] font-semibold transition-colors"
          :class="isChecked ? 'bg-primary-50 text-primary-700' : 'bg-slate-100 text-slate-600'"
        >
          {{ description }}
        </span>
      </div>
    </div>
  </label>
</template>
