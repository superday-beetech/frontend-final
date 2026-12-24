<script setup lang="ts">
import { computed, useId } from 'vue'

type Variant = 'default' | 'ios' | 'squircle' | 'square' | 'neumorph'
type Size = 'sm' | 'md' | 'lg'
type Accent = 'primary' | 'emerald' | 'amber' | 'rose'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    label?: string
    labelPosition?: 'left' | 'right'
    disabled?: boolean
    loading?: boolean
    size?: Size
    variant?: Variant
    accent?: Accent
  }>(),
  {
    label: '',
    labelPosition: 'right',
    disabled: false,
    loading: false,
    size: 'md',
    variant: 'default',
    accent: 'primary',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const uid = useId()
const switchId = computed(() => `switch-${uid}`)
const isLocked = computed(() => props.disabled || props.loading)

/* ---------- ukuran ---------- */
const dims = computed(() => {
  const map = {
    sm: { track: 'h-4 w-7', knob: 'h-3 w-3', on: 'translate-x-3' },
    md: { track: 'h-5 w-9', knob: 'h-4 w-4', on: 'translate-x-4' },
    lg: { track: 'h-6 w-11', knob: 'h-5 w-5', on: 'translate-x-5' },
  }
  return map[props.size]
})

/* ---------- aksen ---------- */
const accentMap = {
  primary: {
    bg: 'bg-primary-600 dark:bg-primary-500',
    text: 'text-primary-600',
    ring: 'peer-focus-visible:ring-primary-500/40',
    shadow: 'shadow-primary-600/30',
  },
  emerald: {
    bg: 'bg-emerald-600 dark:bg-emerald-500',
    text: 'text-emerald-600',
    ring: 'peer-focus-visible:ring-emerald-500/40',
    shadow: 'shadow-emerald-600/30',
  },
  amber: {
    bg: 'bg-amber-500 dark:bg-amber-400',
    text: 'text-amber-600',
    ring: 'peer-focus-visible:ring-amber-500/40',
    shadow: 'shadow-amber-500/30',
  },
  rose: {
    bg: 'bg-rose-600 dark:bg-rose-500',
    text: 'text-rose-600',
    ring: 'peer-focus-visible:ring-rose-500/40',
    shadow: 'shadow-rose-600/30',
  },
} as const

const accent = computed(() => accentMap[props.accent])

/* ---------- class per varian ---------- */
const trackClass = computed(() => {
  const base = [
    'relative inline-flex shrink-0 items-center transition-all duration-200 ease-out',
    'peer-focus-visible:ring-3',
    accent.value.ring,
    dims.value.track,
  ]

  if (props.modelValue) {
    switch (props.variant) {
      case 'ios':
        return [...base, accent.value.bg, 'border-0']
      case 'squircle':
        return [...base, accent.value.bg, 'rounded-2xl border-2 border-transparent']
      case 'square':
        return [...base, accent.value.bg, 'rounded-md border-2 border-transparent']
      case 'neumorph':
        return [...base, accent.value.bg, 'rounded-full border-0', `shadow-[inset_0_2px_4px_rgba(0,0,0,0.15)]`]
      default:
        return [...base, accent.value.bg, 'rounded-full border-2 border-transparent']
    }
  }

  // OFF state
  switch (props.variant) {
    case 'ios':
      return [...base, 'border-0 bg-slate-200 dark:bg-slate-700']
    case 'squircle':
      return [...base, 'rounded-2xl border-2 border-slate-300 bg-slate-100 dark:border-slate-600 dark:bg-slate-800']
    case 'square':
      return [...base, 'rounded-md border-2 border-slate-300 bg-slate-100 dark:border-slate-600 dark:bg-slate-800']
    case 'neumorph':
      return [...base, 'rounded-full border-0 bg-slate-200 dark:bg-slate-700', 'shadow-[inset_0_2px_4px_rgba(0,0,0,0.12)]']
    default:
      return [...base, 'rounded-full border-2 border-transparent bg-slate-300 dark:bg-slate-600']
  }
})

const knobClass = computed(() => {
  const base = [
    'pointer-events-none inline-flex items-center justify-center transform rounded-full bg-white transition-transform duration-200 ease-out',
    dims.value.knob,
    props.modelValue ? dims.value.on : 'translate-x-0',
  ]

  switch (props.variant) {
    case 'ios':
      return [...base, 'shadow-md']
    case 'squircle':
      return [...base, 'rounded-lg shadow-sm']
    case 'square':
      return [...base, 'rounded shadow-sm']
    case 'neumorph':
      return [...base, 'shadow-md']
    default:
      return [...base, 'shadow-sm']
  }
})

function toggle() {
  if (isLocked.value) return
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <label
    :for="switchId"
    class="relative inline-flex items-center gap-2.5 select-none"
    :class="[isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer', labelPosition === 'left' ? 'flex-row-reverse' : 'flex-row']"
  >
    <input
      :id="switchId"
      type="checkbox"
      role="switch"
      :checked="modelValue"
      :disabled="isLocked"
      :aria-checked="modelValue"
      :aria-busy="loading"
      class="peer absolute left-0 top-0 h-px w-px opacity-0"
      @change="toggle"
    />

    <span :class="trackClass">
      <span :class="knobClass">
        <!-- spinner saat loading (menggantikan warna knob) -->
        <svg v-if="loading" class="h-2.5 w-2.5 animate-spin text-slate-400" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" class="opacity-25" />
          <path fill="currentColor" class="opacity-75" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
      </span>
    </span>

    <span v-if="label" class="text-sm font-medium text-slate-700 dark:text-slate-200">
      {{ label }}
    </span>
  </label>
</template>
