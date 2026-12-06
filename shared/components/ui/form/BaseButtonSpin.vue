<script setup lang="ts">
import { computed } from 'vue'
import { Minus, Plus } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: number | null
    min?: number
    max?: number
    step?: number
    size?: 'sm' | 'md'
    width?: string
    disabled?: boolean
    variant?: 'default' | 'pill' // Opsi styling baru
  }>(),
  {
    min: 0,
    step: 1,
    size: 'md',
    width: 'w-full',
    disabled: false,
    variant: 'default',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
}>()

// Fungsi utama untuk mengubah nilai
function updateValue(amount: number) {
  const current = Number(props.modelValue || 0)
  const next = Math.max(props.min, Math.min(props.max ?? Number.MAX_SAFE_INTEGER, current + amount))
  emit('update:modelValue', Number(next.toFixed(4)))
}

function change(amount: number) {
  updateValue(amount)
}

function onInput(event: Event) {
  const val = (event.target as HTMLInputElement).value
  if (val === '') {
    emit('update:modelValue', props.min ?? 0)
    return
  }
  let num = Number(val)
  if (isNaN(num)) return
  emit('update:modelValue', Number(num.toFixed(4)))
}

function onBlur() {
  let val = Number(props.modelValue ?? props.min)
  if (val < props.min) val = props.min
  if (props.max !== undefined && val > props.max) val = props.max
  emit('update:modelValue', Number(val.toFixed(4)))
}

// LOGIKA BARU: Menangani panah atas/bawah dengan modifier Shift & Ctrl/Cmd
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return

  // Cegah perilaku default browser (agar tidak dobel)
  event.preventDefault()

  let multiplier = 1

  if (event.shiftKey) {
    multiplier = 10
  } else if (event.ctrlKey || event.metaKey) {
    multiplier = 0.5
  }

  const direction = event.key === 'ArrowUp' ? 1 : -1
  const amount = props.step * multiplier * direction

  updateValue(amount)
}

const isAtMin = computed(() => props.disabled || Number(props.modelValue ?? 0) <= props.min)
const isAtMax = computed(() => props.disabled || (props.max !== undefined && Number(props.modelValue ?? 0) >= props.max))

// Helper untuk class tombol berdasarkan variant
const btnClass = computed(() => {
  if (props.variant === 'pill') {
    return 'inline-flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors disabled:opacity-40 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300'
  }
  // Default: tombol kotak menyatu
  return 'inline-flex shrink-0 items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800 transition-colors'
})

// Helper untuk ukuran tombol & ikon
const btnSizeClass = computed(() => {
  if (props.variant === 'pill') {
    return props.size === 'sm' ? 'h-6 w-6' : 'h-8 w-8'
  }
  return props.size === 'sm' ? 'w-5 h-full' : 'w-6 h-full'
})

const iconSizeClass = computed(() => {
  return props.size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'
})
</script>

<template>
  <!-- Container Utama -->
  <div
    class="flex items-center bg-white transition dark:bg-slate-900"
    :class="[
      disabled ? 'opacity-50' : '',
      variant === 'pill'
        ? 'rounded-full border border-slate-200 p-1 dark:border-slate-700 shadow-sm'
        : 'rounded-lg border border-slate-300 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:border-slate-700',
      size === 'sm' ? 'h-8' : 'h-10', // Sedikit lebih tinggi untuk pill agar padding pas
      width,
    ]"
  >
    <!-- Tombol Minus -->
    <button type="button" :class="[btnClass, btnSizeClass]" :disabled="isAtMin" @click="change(-step)">
      <Minus :class="iconSizeClass" />
    </button>

    <!-- Input -->
    <input
      type="number"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue ?? ''"
      :disabled="disabled"
      class="w-full min-w-0 flex-1 border-0 bg-transparent text-center font-semibold text-slate-800 outline-none dark:text-slate-100 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      :class="[
        size === 'sm' ? 'text-[11px] px-0.5' : 'text-sm px-2',
        variant === 'pill' ? 'mx-1' : '', // Beri jarak di mode pill
      ]"
      @input="onInput"
      @blur="onBlur"
      @keydown="onKeydown"
    />

    <!-- Tombol Plus -->
    <button type="button" :class="[btnClass, btnSizeClass]" :disabled="isAtMax" @click="change(step)">
      <Plus :class="iconSizeClass" />
    </button>
  </div>
</template>
