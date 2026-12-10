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
    variant?: 'default' | 'pill'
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

function clamp(value: number): number {
  const max = props.max ?? Number.MAX_SAFE_INTEGER
  return Math.min(max, Math.max(props.min, value))
}

function toEmitted(value: number): number {
  return Number(value.toFixed(4))
}

// Fungsi utama untuk mengubah nilai lewat tombol / panah
function updateValue(amount: number) {
  const current = Number(props.modelValue || 0)
  emit('update:modelValue', toEmitted(clamp(current + amount)))
}

function change(amount: number) {
  updateValue(amount)
}

/**
 * Saat mengetik: hanya teruskan angka yang valid.
 * Kolom kosong DIBIARKAN kosong (tidak langsung dipaksa ke min), supaya user bisa
 * menghapus isi lalu mengetik angka baru. Nilai dirapikan saat blur.
 */
function onInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  if (raw === '') return

  const num = Number(raw)
  if (!Number.isFinite(num)) return

  emit('update:modelValue', toEmitted(num))
}

function onBlur(event: FocusEvent) {
  const el = event.target as HTMLInputElement
  const typed = Number(el.value)
  const fallback = Number(props.modelValue ?? props.min)
  const next = toEmitted(clamp(el.value === '' || !Number.isFinite(typed) ? fallback : typed))

  emit('update:modelValue', next)
  // Jika nilai prop tidak berubah, Vue tidak meng-patch DOM: sinkronkan manual.
  el.value = String(next)
}

// Panah atas/bawah. Shift = x10. (Kelipatan 0,5 dengan Ctrl/Cmd dihapus agar qty tidak pecahan tanpa disengaja.)
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return

  event.preventDefault()

  const multiplier = event.shiftKey ? 10 : 1
  const direction = event.key === 'ArrowUp' ? 1 : -1

  updateValue(props.step * multiplier * direction)
}

const isAtMin = computed(() => props.disabled || Number(props.modelValue ?? 0) <= props.min)
const isAtMax = computed(() => props.disabled || (props.max !== undefined && Number(props.modelValue ?? 0) >= props.max))

// Helper untuk class tombol berdasarkan variant
const btnClass = computed(() => {
  if (props.variant === 'pill') {
    return 'inline-flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors disabled:opacity-40 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300'
  }
  return 'inline-flex shrink-0 items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800 transition-colors'
})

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
      size === 'sm' ? 'h-8' : 'h-10',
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
      :class="[size === 'sm' ? 'text-[11px] px-0.5' : 'text-sm px-2', variant === 'pill' ? 'mx-1' : '']"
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
